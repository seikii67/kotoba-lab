import * as wanakana from 'wanakana';
import type {
  Difficulty,
  FirstTry,
  FuriganaSegment,
  SessionConfig,
  SessionOutcome,
  SessionSummaryData,
  StatRecord,
  StudyCard,
} from '../types';
import { replaceAllStats } from '../lib/db';
import { applyAttempt, isMistake, missWeightFor } from '../lib/grade';
import { normalizeSentenceAnswer } from '../lib/sentence';
import { activeProfileId } from '../lib/storage';
import { CycleQueue } from '../lib/typingQueue';
import {
  ROW_LIMITS,
  WORDS_PER_ROW_AUTO,
  getAppearance,
  onAppearanceChange,
  playKeySound,
  type AppearanceSettings,
} from './appearance';
import { clamp, esc } from './helpers';
import {
  displayTextFor,
  loadKanjiYomi,
  typedRomajiFor,
  wordForCard,
  WordTypingSession,
} from './smart';

export interface BoardProps {
  cards: StudyCard[];
  config: SessionConfig;
  initialStats: StatRecord[];
  onFinish: (summary: SessionSummaryData) => void;
  onMistakeCount: (count: number) => void;
}

export interface BoardHandle {
  destroy(): void;
  setDifficulty(difficulty: Difficulty): void;
  setThreshold(threshold: number): void;
  focus(): void;
}

/** How long a wrong key flashes red on the active tile before the next card comes up. */
const WRONG_FLASH_MS = 140;
const TOAST_MS = 1600;
const NARROW_BREAKPOINT = 680;

interface TouchEntry {
  misses: number;
  firstKind: FirstTry | null;
  firstMs: number;
}

export function sentenceSegmentsHTML(segments: FuriganaSegment[]): string {
  return segments
    .map((segment) => {
      const content =
        segment.reading && segment.reading !== segment.text
          ? `<ruby>${esc(segment.text)}<rt>${esc(segment.reading)}</rt></ruby>`
          : esc(segment.text);
      return segment.target ? `<mark class="kl-target">${content}</mark>` : content;
    })
    .join('');
}

function isSentenceCard(card: StudyCard): boolean {
  return card.kind === 'sentence' && Boolean(card.sentence);
}

function isTouchPointer(): boolean {
  try {
    return window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  } catch {
    return false;
  }
}

function normalizeWhitespaceFree(text: string): string {
  return text.replace(/\s+/g, '');
}

function commonPrefixLength(a: string, b: string): number {
  const left = [...a.toLowerCase()];
  const right = [...b.toLowerCase()];
  let index = 0;
  while (index < left.length && index < right.length && left[index] === right[index]) index += 1;
  return index;
}

function sentenceIsPending(raw: string, normalized: string, accepted: string[]): boolean {
  const rawLower = normalizeWhitespaceFree(raw.normalize('NFKC').toLowerCase());
  let typedRomaji = '';
  try {
    typedRomaji = normalizeWhitespaceFree(wanakana.toRomaji(normalized).toLowerCase());
  } catch {
    typedRomaji = '';
  }
  return accepted.some((reading) => {
    if (reading.startsWith(normalized)) return true;
    let readingRomaji = '';
    try {
      readingRomaji = normalizeWhitespaceFree(wanakana.toRomaji(reading).toLowerCase());
    } catch {
      readingRomaji = '';
    }
    if (!readingRomaji) return false;
    return readingRomaji.startsWith(rawLower) || (typedRomaji !== '' && readingRomaji.startsWith(typedRomaji));
  });
}

/**
 * The live TangoType-style typing board.
 *
 * Loaded cards sit in an endless cycle: the active word is the top-left tile, upcoming
 * words follow after it. A clean clear marks the tile done and moves it behind the rest;
 * a wrong key flashes the tile red and moves on without clearing, so the word comes back
 * later in the cycle. Clearing every card once completes a cycle and starts the next.
 */
export function mountBoard(stage: HTMLElement, props: BoardProps): BoardHandle {
  const { cards, config } = props;
  const profileId = activeProfileId();
  const queue = new CycleQueue<StudyCard>(cards);
  const hasSentenceCards = cards.some(isSentenceCard);

  let difficulty: Difficulty = config.difficulty;
  let threshold = Math.max(1, Math.round(config.mistakeThreshold));
  let appearance: AppearanceSettings = getAppearance();
  let fontClass = appearance.font;
  let currentCols = 6;
  let romajiOn = true;

  /* ------------------------------------------------------------- stats state */

  const stats = new Map<number, StatRecord>();
  for (const row of props.initialStats) stats.set(row.cardId, row);
  let dirty = false;
  let lastMistakeCount = -1;

  function countMistakes(): number {
    let count = 0;
    for (const stat of stats.values()) {
      if (isMistake(stat, threshold)) count += 1;
    }
    return count;
  }

  function notifyMistakeCount(force = false): void {
    const count = countMistakes();
    if (!force && count === lastMistakeCount) return;
    lastMistakeCount = count;
    props.onMistakeCount(count);
  }

  function flushStats(): void {
    if (!dirty) return;
    dirty = false;
    void replaceAllStats([...stats.values()], profileId).catch((error) => {
      console.error('Could not save typing stats', error);
    });
  }

  /* ------------------------------------------------------------ board markup */

  const boardEl = document.createElement('div');
  boardEl.className = 'tt-board';
  boardEl.innerHTML = `
    <div class="tt-hint-row" aria-hidden="true">
      <span class="tt-hint"><kbd class="tt-key">TAB</kbd> TOGGLE ROMAJI READINGS</span>
      <span class="tt-hint-dot">•</span>
      <span class="tt-hint"><kbd class="tt-key">CLICK WORD</kbd> SHOW MEANING</span>
    </div>
    <div class="tt-grid" id="tt-grid"></div>
    <div class="tt-input-wrap">
      <div class="tt-input-box" id="tt-input-box">
        <span class="tt-input-placeholder">Type active word…</span>
        <span class="tt-input-text" id="tt-input-text"></span>
        <span class="tt-caret" aria-hidden="true"></span>
      </div>
    </div>
    <input class="tt-mobile-input" id="tt-mobile-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" tabindex="-1" aria-label="Type the active word" />
    <div class="tt-footer" aria-live="off">
      <span class="tt-foot"><span class="tt-foot-label">WORDS TYPED</span> <span class="tt-foot-num" id="tt-words-typed">0</span></span>
      <span class="tt-foot-sep" aria-hidden="true">/</span>
      <span class="tt-foot"><span class="tt-foot-label">LOADED</span> <span class="tt-foot-num">${cards.length}w</span></span>
      <span class="tt-foot-sep" aria-hidden="true">/</span>
      <span class="tt-foot"><span class="tt-foot-label">CYCLE</span> <span class="tt-foot-num" id="tt-cycle">1</span></span>
      <span class="tt-foot-sep" aria-hidden="true">/</span>
      <span class="tt-foot tt-foot-end">CTRL + ENTER TO END TEST</span>
    </div>
    <div class="tt-toast" id="tt-toast" role="status" aria-live="polite"></div>`;

  stage.appendChild(boardEl);

  const gridEl = boardEl.querySelector<HTMLElement>('#tt-grid') as HTMLElement;
  const inputBoxEl = boardEl.querySelector<HTMLElement>('#tt-input-box') as HTMLElement;
  const inputTextEl = boardEl.querySelector<HTMLElement>('#tt-input-text') as HTMLElement;
  const mobileInput = boardEl.querySelector<HTMLInputElement>('#tt-mobile-input') as HTMLInputElement;
  const wordsTypedEl = boardEl.querySelector<HTMLElement>('#tt-words-typed') as HTMLElement;
  const cycleEl = boardEl.querySelector<HTMLElement>('#tt-cycle') as HTMLElement;
  const toastEl = boardEl.querySelector<HTMLElement>('#tt-toast') as HTMLElement;

  /* ------------------------------------------------------------ typing state */

  let destroyed = false;
  let finished = false;
  let locked = false;
  let attemptToken = 0;
  let wrongTimer: number | null = null;
  let toastTimer: number | null = null;
  let session: WordTypingSession | null = null;
  let sentenceRaw = '';
  let cardStartedAt = performance.now();
  const startedAt = performance.now();
  let mobileInputLast = '';
  let flash: { text: string; wrong: number } | null = null;

  let typedTotal = 0;
  let missesTotal = 0;
  const touches = new Map<number, TouchEntry>();
  const meaningOpen = new Set<number>();

  function touch(cardId: number): TouchEntry {
    let entry = touches.get(cardId);
    if (!entry) {
      entry = { misses: 0, firstKind: null, firstMs: 0 };
      touches.set(cardId, entry);
    }
    return entry;
  }

  /* --------------------------------------------------------------- rendering */

  function computeColumns(settings: AppearanceSettings): number {
    const narrow = window.innerWidth <= NARROW_BREAKPOINT;
    const setting = settings.wordsPerRow;
    if (setting === WORDS_PER_ROW_AUTO) {
      if (hasSentenceCards) return narrow ? 1 : 3;
      return narrow ? 3 : 6;
    }
    const requested = clamp(parseInt(setting, 10) || 6, 1, 10);
    if (hasSentenceCards) return narrow ? 1 : Math.min(requested, 3);
    return narrow ? Math.min(requested, 3) : requested;
  }

  function applyAppearanceToBoard(): void {
    fontClass = appearance.font;
    currentCols = computeColumns(appearance);
    boardEl.classList.toggle('tt-no-input', appearance.inputBoxHidden);
    boardEl.classList.toggle('tt-hide-romaji', !romajiOn);
  }

  function renderGrid(): void {
    const rows = clamp(Math.round(appearance.rowCount), ROW_LIMITS.min, ROW_LIMITS.max);
    const windowSize = Math.min(rows * currentCols, cards.length);
    gridEl.style.setProperty('--tt-cols', String(currentCols));
    let html = '';
    for (let offset = 0; offset < windowSize; offset += 1) {
      const index = queue.indexAtOffset(offset);
      const card = cards[index];
      if (!card) continue;
      const sentence = isSentenceCard(card);
      let wordHTML = '';
      let romajiHTML = '';
      if (sentence && card.sentence) {
        wordHTML = card.sentence.segments.length
          ? sentenceSegmentsHTML(card.sentence.segments)
          : esc(card.sentence.text);
        romajiHTML = esc(card.sentence.reading || '');
      } else {
        const word = wordForCard(card);
        wordHTML = esc(displayTextFor(word));
        romajiHTML = [...typedRomajiFor(word)]
          .map((ch) => `<span class="ch">${esc(ch)}</span>`)
          .join('');
      }
      const classes = ['tt-tile'];
      if (offset === 0) classes.push('tt-active');
      if (queue.isCleared(index)) classes.push('is-cleared');
      if (meaningOpen.has(index)) classes.push('is-meaning');
      if (sentence) classes.push('is-sentence');
      if (offset === 0 && locked) classes.push('tt-wrong');
      html += `<div class="${classes.join(' ')}" data-index="${index}" data-offset="${offset}">
        <span class="tt-tile-mark" aria-hidden="true">✓</span>
        <div class="tt-word ${fontClass}">${wordHTML}</div>
        <div class="tt-romaji">${romajiHTML}</div>
        <div class="tt-meaning">${esc(card.meaning || '')}</div>
      </div>`;
    }
    gridEl.innerHTML = html;
  }

  function updateActiveDisplay(): void {
    if (destroyed) return;
    const tile = gridEl.querySelector<HTMLElement>('.tt-tile.tt-active');
    if (!tile) return;
    const card = queue.current();
    if (!card || isSentenceCard(card) || !session) return;
    const state = session.getState();
    const validCount = Math.max(0, state.typed.length - state.wrong);
    const showCaret = !locked && state.wrong === 0;
    const spans = tile.querySelectorAll<HTMLElement>('.tt-romaji .ch');
    spans.forEach((span, index) => {
      span.classList.toggle('done', index < validCount);
      span.classList.toggle('cur', showCaret && index === validCount);
    });
  }

  function renderInputBox(): void {
    inputTextEl.innerHTML = '';
    let chars: string[] = [];
    let wrong = 0;
    if (locked && flash) {
      chars = [...flash.text];
      wrong = Math.min(flash.wrong, chars.length);
    } else {
      const card = queue.current();
      if (card) {
        if (isSentenceCard(card)) {
          chars = [...normalizeSentenceAnswer(sentenceRaw)];
        } else if (session) {
          const state = session.getState();
          chars = state.typed;
          wrong = state.wrong;
        }
      }
    }
    const validCount = Math.max(0, chars.length - wrong);
    inputBoxEl.classList.toggle('is-filled', chars.length > 0);
    inputBoxEl.classList.toggle('is-wrong', wrong > 0);
    chars.forEach((char, index) => {
      const span = document.createElement('span');
      span.textContent = char;
      span.className = index >= validCount ? 'tt-ch-wrong' : 'tt-ch-ok';
      inputTextEl.appendChild(span);
    });
  }

  function updateFooter(): void {
    wordsTypedEl.textContent = String(typedTotal);
    cycleEl.textContent = String(queue.cycle + 1);
  }

  function showToast(text: string): void {
    toastEl.textContent = text;
    toastEl.classList.add('is-visible');
    if (toastTimer !== null) clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastTimer = null;
      toastEl.classList.remove('is-visible');
    }, TOAST_MS);
  }

  /* ------------------------------------------------------------- card results */

  function startActive(): void {
    if (destroyed || finished) return;
    const card = queue.current();
    if (!card) return;
    attemptToken += 1;
    const token = attemptToken;
    cardStartedAt = performance.now();
    sentenceRaw = '';
    mobileInputLast = '';
    mobileInput.value = '';
    if (isSentenceCard(card)) {
      session = null;
    } else {
      const word = wordForCard(card);
      const canonical = typedRomajiFor(word);
      session = new WordTypingSession(word, {
        keepMistakes: false,
        onKeySound: () => playKeySound(),
        onDisplayChange: () => {
          if (token !== attemptToken || locked || finished || destroyed) return;
          updateActiveDisplay();
          renderInputBox();
        },
        onMistake: (typed) => {
          if (token !== attemptToken || locked || finished || destroyed) return;
          const valid = commonPrefixLength(typed, canonical);
          handleWrong(card, typed, Math.max(1, typed.length - valid));
        },
        onComplete: () => {
          if (token !== attemptToken || locked || finished || destroyed) return;
          handleCorrect(card);
        },
      });
    }
    renderGrid();
    updateActiveDisplay();
    renderInputBox();
    updateFooter();
  }

  function handleWrong(card: StudyCard, typed: string, wrongCount: number): void {
    if (locked || finished || destroyed) return;
    attemptToken += 1;
    locked = true;
    const elapsedMs = Math.max(0, Math.round(performance.now() - cardStartedAt));
    missesTotal += 1;
    const entry = touch(card.cardId);
    entry.misses += 1;
    if (entry.firstKind === null) {
      entry.firstKind = 'miss';
      entry.firstMs = elapsedMs;
    }
    const now = Date.now();
    stats.set(
      card.cardId,
      applyAttempt(stats.get(card.cardId), card, {
        firstTry: 'miss',
        elapsedMs,
        now,
        missWeight: missWeightFor(difficulty, threshold),
      }),
    );
    dirty = true;
    notifyMistakeCount();

    session = null;
    flash = { text: typed, wrong: Math.max(1, wrongCount) };
    mobileInput.value = '';
    mobileInputLast = '';
    gridEl.querySelector<HTMLElement>('.tt-tile.tt-active')?.classList.add('tt-wrong');
    renderInputBox();

    if (wrongTimer !== null) clearTimeout(wrongTimer);
    wrongTimer = window.setTimeout(() => {
      wrongTimer = null;
      if (destroyed || finished) return;
      locked = false;
      flash = null;
      queue.advance();
      startActive();
    }, WRONG_FLASH_MS);
  }

  function handleCorrect(card: StudyCard): void {
    if (locked || finished || destroyed) return;
    attemptToken += 1;
    const elapsedMs = Math.max(0, Math.round(performance.now() - cardStartedAt));
    stats.set(
      card.cardId,
      applyAttempt(stats.get(card.cardId), card, { firstTry: 'correct', elapsedMs, now: Date.now() }),
    );
    dirty = true;
    const entry = touch(card.cardId);
    if (entry.firstKind === null) {
      entry.firstKind = 'correct';
      entry.firstMs = elapsedMs;
    }
    typedTotal += 1;
    const cycleDone = queue.clearAt(queue.currentIndex());
    queue.advance();
    if (cycleDone) showToast(`CYCLE ${queue.cycle} COMPLETE`);
    startActive();
  }

  /* ------------------------------------------------------------- typing paths */

  function handleAnswerKey(key: string): void {
    if (locked || finished || destroyed) return;
    const card = queue.current();
    if (!card) return;
    if (isSentenceCard(card)) {
      if (key === 'Backspace') {
        playKeySound();
        if (!sentenceRaw) return;
        sentenceRaw = [...sentenceRaw].slice(0, -1).join('');
        renderInputBox();
        return;
      }
      if (key.length !== 1) return;
      playKeySound();
      sentenceRaw += key;
      processSentenceRaw(card);
      return;
    }
    if (key !== 'Backspace' && key.length !== 1) return;
    session?.handleKey(key);
  }

  function processSentenceRaw(card: StudyCard): void {
    if (locked || finished || destroyed) return;
    const raw = sentenceRaw;
    const normalized = normalizeSentenceAnswer(raw);
    if (!normalized) {
      renderInputBox();
      return;
    }
    const accepted = card.accepted;
    if (accepted.includes(normalized)) {
      handleCorrect(card);
      return;
    }
    if (sentenceIsPending(raw, normalized, accepted)) {
      renderInputBox();
      return;
    }
    // A wrong key sends the sentence to the back of the cycle straight away.
    sentenceRaw = '';
    handleWrong(card, normalized, 1);
  }

  function readMobileInput(): void {
    if (locked || finished || destroyed) {
      mobileInput.value = '';
      mobileInputLast = '';
      return;
    }
    const now = mobileInput.value;
    const before = mobileInputLast;
    mobileInputLast = now;
    const token = attemptToken;
    let shared = 0;
    while (shared < now.length && shared < before.length && now[shared] === before[shared]) shared += 1;
    for (let i = before.length - shared; i > 0; i -= 1) {
      handleAnswerKey('Backspace');
      if (token !== attemptToken) return;
    }
    for (const ch of now.slice(shared)) {
      handleAnswerKey(ch);
      if (token !== attemptToken) return;
    }
    if (now.length > 64) {
      mobileInput.value = '';
      mobileInputLast = '';
    }
  }

  /* ------------------------------------------------------------ ending a test */

  function finish(): void {
    if (finished || destroyed) return;
    finished = true;
    attemptToken += 1;
    if (wrongTimer !== null) {
      clearTimeout(wrongTimer);
      wrongTimer = null;
    }
    locked = false;
    flash = null;
    const outcomes: SessionOutcome[] = [];
    for (const card of cards) {
      const entry = touches.get(card.cardId);
      if (!entry || entry.firstKind === null) continue;
      outcomes.push({
        card,
        firstTry: entry.firstKind,
        elapsedMs: Math.max(0, Math.round(entry.firstMs)),
        misses: entry.misses,
      });
    }
    const clean = outcomes.filter((outcome) => outcome.firstTry === 'correct').length;
    const summary: SessionSummaryData = {
      wordsTyped: typedTotal,
      misses: missesTotal,
      clean,
      unique: outcomes.length,
      loaded: cards.length,
      cycles: queue.cycle,
      elapsedMs: Math.max(0, Math.round(performance.now() - startedAt)),
      outcomes,
    };
    flushStats();
    props.onFinish(summary);
  }

  /* --------------------------------------------------------------- listeners */

  function toggleRomaji(): void {
    romajiOn = !romajiOn;
    boardEl.classList.toggle('tt-hide-romaji', !romajiOn);
  }

  function overlaysOpen(): boolean {
    const palette = document.getElementById('palette-overlay');
    if (palette && !(palette as HTMLElement).hidden) return true;
    const modal = document.getElementById('profile-modal');
    if (modal && !(modal as HTMLElement).hidden) return true;
    return false;
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (destroyed || finished || event.isComposing) return;
    const target = event.target as HTMLElement | null;
    if (target) {
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target.isContentEditable) return;
    }
    if (overlaysOpen()) return;

    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key === 'Enter') {
      event.preventDefault();
      finish();
      return;
    }
    if (event.key === 'Tab') {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      toggleRomaji();
      return;
    }
    if (mod || event.altKey) return;
    if (locked) {
      if (event.key.length === 1 || event.key === 'Backspace') event.preventDefault();
      return;
    }
    if (event.key === 'Backspace') {
      event.preventDefault();
      handleAnswerKey('Backspace');
      return;
    }
    if (event.key.length === 1) {
      event.preventDefault();
      handleAnswerKey(event.key);
    }
  }

  function onBoardClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const tile = target.closest<HTMLElement>('.tt-tile');
    if (tile && gridEl.contains(tile)) {
      const index = Number(tile.dataset.index);
      if (Number.isFinite(index)) {
        if (meaningOpen.has(index)) {
          meaningOpen.delete(index);
          tile.classList.remove('is-meaning');
        } else {
          meaningOpen.add(index);
          tile.classList.add('is-meaning');
        }
      }
    } else if (target.closest('button, a, input, select, textarea')) {
      return;
    }
    if (isTouchPointer()) {
      mobileInput.focus({ preventScroll: true });
      return;
    }
    if (document.activeElement instanceof HTMLElement && document.activeElement !== mobileInput) {
      document.activeElement.blur();
    }
  }

  function onResize(): void {
    if (destroyed) return;
    const next = computeColumns(appearance);
    if (next === currentCols) return;
    currentCols = next;
    renderGrid();
    if (locked) gridEl.querySelector<HTMLElement>('.tt-tile.tt-active')?.classList.add('tt-wrong');
    updateActiveDisplay();
  }

  const unsubscribeAppearance = onAppearanceChange((settings) => {
    if (destroyed) return;
    appearance = settings;
    applyAppearanceToBoard();
    renderGrid();
    if (locked) gridEl.querySelector<HTMLElement>('.tt-tile.tt-active')?.classList.add('tt-wrong');
    updateActiveDisplay();
  });

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);
  mobileInput.addEventListener('input', readMobileInput);
  boardEl.addEventListener('click', onBoardClick);

  applyAppearanceToBoard();
  void loadKanjiYomi();
  notifyMistakeCount(true);
  startActive();

  return {
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      attemptToken += 1;
      if (wrongTimer !== null) {
        clearTimeout(wrongTimer);
        wrongTimer = null;
      }
      if (toastTimer !== null) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
      flushStats();
      unsubscribeAppearance();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      mobileInput.removeEventListener('input', readMobileInput);
      boardEl.removeEventListener('click', onBoardClick);
      boardEl.remove();
    },
    setDifficulty(next: Difficulty): void {
      difficulty = next;
    },
    setThreshold(next: number): void {
      const value = Math.max(1, Math.round(next));
      if (value === threshold) return;
      threshold = value;
      notifyMistakeCount();
    },
    focus(): void {
      if (destroyed) return;
      if (isTouchPointer()) {
        mobileInput.focus({ preventScroll: true });
        return;
      }
      const active = document.activeElement;
      if (active instanceof HTMLElement && active !== document.body && active !== mobileInput) active.blur();
    },
  };
}
