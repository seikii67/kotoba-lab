import type {
  Difficulty,
  FirstTry,
  SessionConfig,
  SessionOutcome,
  SessionSummaryData,
  StatRecord,
  StudyCard,
} from '../types';
import { replaceAllStats } from '../lib/db';
import { applyAttempt, isMistake, missWeightFor } from '../lib/grade';
import { toRomaji } from '../lib/romaji';
import { normalizeSentenceAnswer } from '../lib/sentence';
import {
  clearSessionSnapshot,
  saveSessionSnapshotMeta,
  type SessionMistakeKind,
  type SessionPoolMode,
  type SessionSnapshotMeta,
} from '../lib/sessionStore';
import { CycleQueue } from '../lib/typingQueue';
import {
  ROW_LIMITS,
  getAppearance,
  onAppearanceChange,
  playKeySound,
  type AppearanceSettings,
} from './appearance';
import {
  applyBoardAppearance,
  buildTileRange,
  buildWindowTiles,
  createBoardElement,
  isSentenceCard,
  layoutRows,
  renderInputChars,
  syncActiveTileDom,
  syncMeaningsDom,
  updateRomajiDom,
  type TileState,
} from './boardTiles';
import { clamp } from './helpers';
import { loadKanjiYomi, typedRomajiFor, wordForCard, WordTypingSession } from './smart';

export interface BoardProps {
  cards: StudyCard[];
  config: SessionConfig;
  initialStats: StatRecord[];
  sessionId: string;
  profileId: string;
  poolKey: string;
  poolMode: SessionPoolMode;
  mistakeKind: SessionMistakeKind;
  restore?: SessionSnapshotMeta | null;
  onFinish: (summary: SessionSummaryData) => void;
  onMistakeCount: (count: number) => void;
}

export interface BoardHandle {
  destroy(options?: { keepSnapshot?: boolean }): void;
  setDifficulty(difficulty: Difficulty): void;
  setThreshold(threshold: number): void;
  focus(): void;
}

/** How long the finished top row stays visible before it is removed and the next row rises. */
const ROW_LOCK_MS = 180;
/** How long the active word stays locked and shaking after a wrong key. */
const WRONG_LOCK_MS = 450;
const TOAST_MS = 1600;

type LockState = 'none' | 'wrong' | 'row';

interface TouchEntry {
  misses: number;
  firstKind: FirstTry | null;
  firstMs: number;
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
    typedRomaji = normalizeWhitespaceFree(toRomaji(normalized).toLowerCase());
  } catch {
    typedRomaji = '';
  }
  return accepted.some((reading) => {
    if (reading.startsWith(normalized)) return true;
    let readingRomaji = '';
    try {
      readingRomaji = normalizeWhitespaceFree(toRomaji(reading).toLowerCase());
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
 * Fixed slots form a contiguous cyclic window of the loaded cards. The active word sits
 * in the top row; a correct answer fades its tile in place and moves to the tile on its
 * right. When the row is used up it fades out, the remaining rows shift up and a fresh
 * row enters at the bottom. A wrong key shakes the active tile and keeps the same word
 * active after a short lock. Clearing every card finishes a cycle; the loop continues.
 */
export function mountBoard(stage: HTMLElement, props: BoardProps): BoardHandle {
  const { cards, config } = props;
  const profileId = props.profileId;
  const restore = props.restore ?? null;
  const queue = new CycleQueue<StudyCard>(cards);
  if (restore) queue.restoreState(restore.queue);
  const hasSentenceCards = cards.some(isSentenceCard);

  let difficulty: Difficulty = config.difficulty;
  let threshold = Math.max(1, Math.round(config.mistakeThreshold));
  let appearance: AppearanceSettings = getAppearance();
  let fontClass = appearance.font;
  let currentCols = 6;
  let romajiOn = restore ? restore.romajiOn : true;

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

  const boardEl = createBoardElement(cards.length);
  stage.appendChild(boardEl);

  const gridEl = boardEl.querySelector<HTMLElement>('#tt-grid') as HTMLElement;
  const inputBoxEl = boardEl.querySelector<HTMLElement>('#tt-input-box') as HTMLElement;
  const inputTextEl = boardEl.querySelector<HTMLElement>('#tt-input-text') as HTMLElement;
  const mobileInput = boardEl.querySelector<HTMLInputElement>('#tt-mobile-input') as HTMLInputElement;
  const wordsTypedEl = boardEl.querySelector<HTMLElement>('#tt-words-typed') as HTMLElement;
  const cycleEl = boardEl.querySelector<HTMLElement>('#tt-cycle') as HTMLElement;
  const toastEl = boardEl.querySelector<HTMLElement>('#tt-toast') as HTMLElement;
  const focusExitEl = boardEl.querySelector<HTMLButtonElement>('#tt-focus-exit') as HTMLButtonElement;

  /* ------------------------------------------------------------ typing state */

  let destroyed = false;
  let finished = false;
  let lockState: LockState = 'none';
  let attemptToken = 0;
  let wrongTimer: number | null = null;
  let rowTimer: number | null = null;
  let toastTimer: number | null = null;
  let session: WordTypingSession | null = null;
  let sentenceRaw = '';
  let cardStartedAt = performance.now();
  const startedAt = performance.now();
  let mobileInputLast = '';

  let typedTotal = restore ? restore.typedTotal : 0;
  let missesTotal = restore ? restore.missesTotal : 0;
  const touches = new Map<number, TouchEntry>();
  if (restore) {
    for (const entry of restore.touches) {
      touches.set(entry.cardId, {
        misses: entry.misses,
        firstKind: entry.firstKind,
        firstMs: entry.firstMs,
      });
    }
  }
  /** Meaning toggled by click, keyed by cardId. */
  const meaningOpen = new Set<number>(restore ? restore.meaningOpen : []);
  const meaningClosed = new Set<number>(restore ? restore.meaningClosed : []);
  let allMeanings = restore ? restore.allMeanings : false;
  let focusMode = false;
  let lastPointerX: number | null = null;
  let lastPointerY: number | null = null;
  let elapsedBaseMs = restore ? Math.max(0, restore.elapsedMs) : 0;

  /** Persistent slot tiles, ordered row by row from the top-left slot. */
  const tiles: TileState[] = [];
  let activeSlot = 0;

  function touch(cardId: number): TouchEntry {
    let entry = touches.get(cardId);
    if (!entry) {
      entry = { misses: 0, firstKind: null, firstMs: 0 };
      touches.set(cardId, entry);
    }
    return entry;
  }

  function currentElapsedMs(): number {
    return Math.max(0, Math.round(elapsedBaseMs + Math.max(0, performance.now() - startedAt)));
  }

  function buildSnapshotMeta(): SessionSnapshotMeta {
    const now = performance.now();
    const rowLocked = lockState === 'row';
    const unlocked = lockState === 'none';
    const activeCard = queue.current();
    const wordTyped =
      unlocked && session && activeCard && !isSentenceCard(activeCard)
        ? session.getTypedDisplay()
        : '';
    const sentenceValue = unlocked ? sentenceRaw : '';
    return {
      version: 1,
      sessionId: props.sessionId,
      profileId,
      poolKey: props.poolKey,
      poolMode: props.poolMode,
      mistakeKind: props.mistakeKind,
      config: { ...config, difficulty, mistakeThreshold: threshold },
      queue: queue.exportState(),
      activeSlot: rowLocked ? 0 : activeSlot,
      typedTotal,
      missesTotal,
      touches: [...touches.entries()].map(([cardId, entry]) => ({
        cardId,
        misses: entry.misses,
        firstKind: entry.firstKind,
        firstMs: entry.firstMs,
      })),
      allMeanings,
      meaningOpen: [...meaningOpen],
      meaningClosed: [...meaningClosed],
      elapsedMs: currentElapsedMs(),
      cardElapsedMs: lockState === 'none' ? Math.max(0, Math.round(now - cardStartedAt)) : 0,
      wordTyped,
      sentenceRaw: sentenceValue,
      romajiOn,
      savedAt: Date.now(),
    };
  }

  function saveSnapshot(): void {
    if (finished || destroyed) return;
    saveSessionSnapshotMeta(buildSnapshotMeta());
  }

  /* --------------------------------------------------------------- rendering */

  function applyAppearanceToBoard(): void {
    const applied = applyBoardAppearance(boardEl, appearance, hasSentenceCards, romajiOn);
    fontClass = applied.fontClass;
    currentCols = applied.cols;
  }

  function activeTileRaw(): TileState | null {
    return tiles[activeSlot] ?? null;
  }

  /** The active tile; during a row lock the next word is not highlighted yet. */
  function activeTile(): TileState | null {
    return lockState === 'row' ? null : activeTileRaw();
  }

  function syncActiveTile(): void {
    syncActiveTileDom(tiles, activeTile());
  }

  function syncMeanings(): void {
    syncMeaningsDom(tiles, meaningClosed, meaningOpen, allMeanings);
  }

  function updateActiveDisplay(): void {
    if (destroyed) return;
    const active = activeTile();
    const live = active && session && !finished && lockState === 'none' ? session.getState() : null;
    updateRomajiDom(tiles, active, live);
  }

  function renderInputBox(): void {
    let chars: string[] = [];
    let wrong = 0;
    const card = queue.current();
    if (!finished && card && lockState === 'none') {
      if (isSentenceCard(card)) {
        chars = [...normalizeSentenceAnswer(sentenceRaw)];
      } else if (session) {
        const state = session.getState();
        chars = state.typed;
        wrong = state.wrong;
      }
    }
    renderInputChars(inputBoxEl, inputTextEl, chars, wrong);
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

  /**
   * Build (or rebuild) the visible cyclic window around the current cursor. The window
   * holds W = min(rows * cols, cards.length) contiguous slots starting at the cursor,
   * or around `savedSlot` when restoring.
   */
  function populateTiles(savedSlot?: number): void {
    const rows = clamp(Math.round(appearance.rowCount), ROW_LIMITS.min, ROW_LIMITS.max);
    const built = buildWindowTiles(cards, queue, fontClass, rows, currentCols, savedSlot);
    tiles.length = 0;
    tiles.push(...built.tiles);
    activeSlot = built.activeSlot;
    layoutRows(gridEl, tiles, currentCols);
  }

  function rebuildAroundCursor(): void {
    if (destroyed || finished) return;
    const wasLock = lockState;
    if (wasLock === 'row') {
      if (rowTimer !== null) {
        clearTimeout(rowTimer);
        rowTimer = null;
      }
      lockState = 'none';
    }
    populateTiles();
    if (wasLock === 'wrong') {
      session = null;
      mobileInput.value = '';
      mobileInputLast = '';
      const active = tiles[0];
      if (active) {
        active.el.classList.add('tt-wrong');
        active.el.classList.add('tt-shake');
      }
      lockState = 'wrong';
      syncActiveTile();
      syncMeanings();
      updateActiveDisplay();
      renderInputBox();
      return;
    }
    lockState = 'none';
    if (wasLock === 'row') {
      // The completed row is gone; the cursor already points at the next word.
      startActive();
      return;
    }
    // Unlocked: keep the live session, sentence input and mobile input untouched.
    syncActiveTile();
    syncMeanings();
    updateActiveDisplay();
    renderInputBox();
  }

  /* ------------------------------------------------------------- card results */

  function startActive(restored?: {
    wordTyped?: string;
    sentenceRaw?: string;
    cardElapsedMs?: number;
  }): void {
    if (destroyed || finished) return;
    const card = queue.current();
    if (!card) return;
    attemptToken += 1;
    const token = attemptToken;
    cardStartedAt = performance.now() - Math.max(0, Math.round(restored?.cardElapsedMs ?? 0));
    sentenceRaw = '';
    mobileInputLast = '';
    mobileInput.value = '';
    const tile = activeTile();
    if (tile) tile.el.classList.remove('tt-wrong', 'tt-shake');
    if (isSentenceCard(card)) {
      session = null;
      if (restored?.sentenceRaw) {
        sentenceRaw = restored.sentenceRaw;
        mobileInput.value = sentenceRaw;
        mobileInputLast = sentenceRaw;
      }
    } else {
      const word = wordForCard(card);
      const canonical = typedRomajiFor(word);
      session = new WordTypingSession(word, {
        keepMistakes: false,
        onKeySound: () => playKeySound(),
        onDisplayChange: () => {
          if (token !== attemptToken || lockState !== 'none' || finished || destroyed) return;
          updateActiveDisplay();
          renderInputBox();
          saveSnapshot();
        },
        onMistake: (typed) => {
          if (token !== attemptToken || lockState !== 'none' || finished || destroyed) return;
          const valid = commonPrefixLength(typed, canonical);
          handleWrong(card, typed, Math.max(1, typed.length - valid));
        },
        onComplete: () => {
          if (token !== attemptToken || lockState !== 'none' || finished || destroyed) return;
          handleCorrect(card);
        },
      });
      if (restored?.wordTyped) {
        session.restoreTyped(restored.wordTyped);
        const shown = session.getTypedDisplay();
        mobileInput.value = shown;
        mobileInputLast = shown;
      }
    }
    syncActiveTile();
    syncMeanings();
    updateActiveDisplay();
    renderInputBox();
    updateFooter();
    saveSnapshot();
  }

  function handleWrong(card: StudyCard, _typed: string, _wrongCount: number): void {
    if (lockState !== 'none' || finished || destroyed) return;
    attemptToken += 1;
    lockState = 'wrong';
    const elapsedMs = Math.max(0, Math.round(performance.now() - cardStartedAt));
    missesTotal += 1;
    const entry = touch(card.cardId);
    entry.misses += 1;
    if (entry.firstKind === null) {
      entry.firstKind = 'miss';
      entry.firstMs = elapsedMs;
    }
    stats.set(
      card.cardId,
      applyAttempt(stats.get(card.cardId), card, {
        firstTry: 'miss',
        elapsedMs,
        now: Date.now(),
        missWeight: missWeightFor(difficulty, threshold),
      }),
    );
    dirty = true;
    flushStats();
    notifyMistakeCount();

    // Clear the input and session at once, but keep the same word active.
    session = null;
    sentenceRaw = '';
    mobileInput.value = '';
    mobileInputLast = '';
    const tile = activeTileRaw();
    if (tile) {
      tile.el.classList.remove('tt-shake');
      void tile.el.offsetWidth; // restart the shake animation for repeated mistakes
      tile.el.classList.add('tt-wrong', 'tt-shake');
    }
    updateActiveDisplay();
    renderInputBox();
    saveSnapshot();

    if (wrongTimer !== null) clearTimeout(wrongTimer);
    wrongTimer = window.setTimeout(() => {
      wrongTimer = null;
      if (destroyed || finished) return;
      if (lockState !== 'wrong') return;
      lockState = 'none';
      activeTileRaw()?.el.classList.remove('tt-wrong', 'tt-shake');
      startActive();
    }, WRONG_LOCK_MS);
  }

  function handleCorrect(card: StudyCard): void {
    if (lockState !== 'none' || finished || destroyed) return;
    attemptToken += 1;
    const elapsedMs = Math.max(0, Math.round(performance.now() - cardStartedAt));
    stats.set(
      card.cardId,
      applyAttempt(stats.get(card.cardId), card, { firstTry: 'correct', elapsedMs, now: Date.now() }),
    );
    dirty = true;
    flushStats();
    const entry = touch(card.cardId);
    if (entry.firstKind === null) {
      entry.firstKind = 'correct';
      entry.firstMs = elapsedMs;
    }
    typedTotal += 1;

    const clearedIndex = queue.currentIndex();
    const tile = activeTileRaw();
    const cycleDone = queue.clearAt(clearedIndex);
    queue.advance();
    session = null;
    sentenceRaw = '';
    mobileInput.value = '';
    mobileInputLast = '';

    if (tile) {
      tile.el.classList.remove('tt-active', 'tt-wrong', 'tt-shake');
      tile.el.classList.add('is-correct');
    }
    if (cycleDone) {
      showToast(`CYCLE ${queue.cycle} COMPLETE`);
      // The just-completed tiles stay faded until their row disappears; every other
      // visible tile is back in the new cycle and loses its old cleared mark now.
      for (const visible of tiles) {
        if (!visible.el.classList.contains('is-correct')) visible.el.classList.remove('is-cleared');
      }
    }

    const topRowLength = Math.min(currentCols, tiles.length);
    const rowDone = activeSlot >= topRowLength - 1;
    if (rowDone) lockState = 'row';

    updateFooter();
    syncActiveTile();
    syncMeanings();
    updateActiveDisplay();
    renderInputBox();

    if (rowDone) {
      if (rowTimer !== null) clearTimeout(rowTimer);
      rowTimer = window.setTimeout(() => {
        rowTimer = null;
        if (destroyed || finished) return;
        if (lockState !== 'row') return;
        finishRowLock();
      }, ROW_LOCK_MS);
      saveSnapshot();
      return;
    }

    activeSlot += 1;
    lockState = 'none';
    startActive();
  }

  /** Drop the finished top row, let the remaining rows rise and append a fresh row. */
  function finishRowLock(): void {
    if (destroyed || finished) return;
    lockState = 'none';
    const oldLength = tiles.length;
    if (oldLength === 0) return;
    const rowLength = Math.min(currentCols, oldLength);
    const removed = tiles.splice(0, rowLength);
    for (const tile of removed) tile.el.remove();

    // The cursor already advanced by `rowLength`. The remaining slots sit at offsets
    // 0..W-rowLength-1 relative to it; the appended tiles continue at W-rowLength..W-1.
    tiles.push(...buildTileRange(cards, queue, fontClass, tiles.length, rowLength));
    activeSlot = 0;
    layoutRows(gridEl, tiles, currentCols);
    startActive();
  }

  /* ------------------------------------------------------------- typing paths */

  function handleAnswerKey(key: string): void {
    if (lockState !== 'none' || finished || destroyed) return;
    const card = queue.current();
    if (!card) return;
    if (key !== 'Backspace' && key.length === 1) enterFocusMode();
    if (isSentenceCard(card)) {
      if (key === 'Backspace') {
        playKeySound();
        if (!sentenceRaw) return;
        sentenceRaw = [...sentenceRaw].slice(0, -1).join('');
        renderInputBox();
        saveSnapshot();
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
    if (lockState !== 'none' || finished || destroyed) return;
    const raw = sentenceRaw;
    const normalized = normalizeSentenceAnswer(raw);
    if (!normalized) {
      renderInputBox();
      saveSnapshot();
      return;
    }
    const accepted = card.accepted;
    if (accepted.includes(normalized)) {
      handleCorrect(card);
      return;
    }
    if (sentenceIsPending(raw, normalized, accepted)) {
      renderInputBox();
      saveSnapshot();
      return;
    }
    // Wrong key: stay on the same sentence, shake and lock briefly.
    sentenceRaw = '';
    handleWrong(card, normalized, 1);
  }

  function readMobileInput(): void {
    if (finished || destroyed) return;
    const incoming = mobileInput.value;
    if (lockState === 'row') {
      // Finish the row immediately so a fast mobile typist does not lose the next letter.
      if (rowTimer !== null) {
        clearTimeout(rowTimer);
        rowTimer = null;
      }
      finishRowLock();
    }
    if (lockState !== 'none') {
      mobileInput.value = '';
      mobileInputLast = '';
      return;
    }
    mobileInput.value = incoming;
    const now = incoming;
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

  /* ---------------------------------------------------------- focus & meaning */

  function enterFocusMode(): void {
    if (focusMode || destroyed || finished) return;
    focusMode = true;
    document.body.classList.add('tt-focus-mode');
  }

  function exitFocusMode(): void {
    if (!focusMode) return;
    focusMode = false;
    document.body.classList.remove('tt-focus-mode');
  }

  function toggleAllMeanings(): void {
    if (destroyed || finished) return;
    allMeanings = !allMeanings;
    syncMeanings();
    saveSnapshot();
  }

  function onMouseMove(event: MouseEvent): void {
    if (destroyed) return;
    const x = event.clientX;
    const y = event.clientY;
    const moved = lastPointerX === null || x !== lastPointerX || y !== lastPointerY;
    lastPointerX = x;
    lastPointerY = y;
    if (moved && focusMode) exitFocusMode();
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
    if (rowTimer !== null) {
      clearTimeout(rowTimer);
      rowTimer = null;
    }
    lockState = 'none';
    session = null;
    exitFocusMode();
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
      elapsedMs: currentElapsedMs(),
      outcomes,
    };
    clearSessionSnapshot(profileId, props.sessionId);
    flushStats();
    props.onFinish(summary);
  }

  /* --------------------------------------------------------------- listeners */

  function toggleRomaji(): void {
    romajiOn = !romajiOn;
    boardEl.classList.toggle('tt-hide-romaji', !romajiOn);
    saveSnapshot();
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

    if (event.key === 'Shift') {
      if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) toggleAllMeanings();
      return;
    }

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
    if (event.key === 'Escape') {
      if (focusMode) {
        event.preventDefault();
        exitFocusMode();
      }
      return;
    }
    if (mod || event.altKey) return;
    if (lockState === 'row') {
      // A new key press finishes the row right away so fast typing never loses a letter.
      if (event.key.length === 1) {
        event.preventDefault();
        if (rowTimer !== null) {
          clearTimeout(rowTimer);
          rowTimer = null;
        }
        finishRowLock();
        handleAnswerKey(event.key);
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        return;
      }
      return;
    }
    if (lockState !== 'none') {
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

  function onWindowBlur(): void {
    if (destroyed) return;
    saveSnapshot();
  }

  function onVisibilityChange(): void {
    if (destroyed) return;
    if (document.visibilityState === 'hidden') saveSnapshot();
  }

  function onPageHide(): void {
    if (destroyed) return;
    saveSnapshot();
  }

  function onBoardClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const tileEl = target.closest<HTMLElement>('.tt-tile');
    if (tileEl && gridEl.contains(tileEl)) {
      const tile = tiles.find((entry) => entry.el === tileEl);
      if (tile) {
        const cardId = tile.card.cardId;
        const shown = !meaningClosed.has(cardId) && (allMeanings || meaningOpen.has(cardId));
        if (allMeanings) {
          if (shown) meaningClosed.add(cardId);
          else meaningClosed.delete(cardId);
        } else if (shown) {
          meaningOpen.delete(cardId);
        } else {
          meaningOpen.add(cardId);
          meaningClosed.delete(cardId);
        }
        syncMeanings();
        saveSnapshot();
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
    if (destroyed || finished) return;
    applyAppearanceToBoard();
    rebuildAroundCursor();
  }

  const unsubscribeAppearance = onAppearanceChange((settings) => {
    if (destroyed) return;
    appearance = settings;
    applyAppearanceToBoard();
    rebuildAroundCursor();
  });

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('mousemove', onMouseMove, { passive: true });
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('resize', onResize);
  mobileInput.addEventListener('input', readMobileInput);
  boardEl.addEventListener('click', onBoardClick);
  focusExitEl.addEventListener('click', exitFocusMode);

  applyAppearanceToBoard();
  void loadKanjiYomi();
  notifyMistakeCount(true);
  if (restore) {
    populateTiles(restore.activeSlot);
    startActive({
      wordTyped: restore.wordTyped,
      sentenceRaw: restore.sentenceRaw,
      cardElapsedMs: restore.cardElapsedMs,
    });
  } else {
    populateTiles();
    startActive();
  }

  return {
    destroy(options?: { keepSnapshot?: boolean }): void {
      if (destroyed) return;
      const keepSnapshot = options?.keepSnapshot !== false;
      if (!finished && keepSnapshot) saveSnapshot();
      destroyed = true;
      attemptToken += 1;
      if (wrongTimer !== null) {
        clearTimeout(wrongTimer);
        wrongTimer = null;
      }
      if (rowTimer !== null) {
        clearTimeout(rowTimer);
        rowTimer = null;
      }
      if (toastTimer !== null) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
      exitFocusMode();
      flushStats();
      if (!keepSnapshot) clearSessionSnapshot(profileId, props.sessionId);
      unsubscribeAppearance();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      mobileInput.removeEventListener('input', readMobileInput);
      boardEl.removeEventListener('click', onBoardClick);
      focusExitEl.removeEventListener('click', exitFocusMode);
      boardEl.remove();
    },
    setDifficulty(next: Difficulty): void {
      if (difficulty === next) return;
      difficulty = next;
      saveSnapshot();
    },
    setThreshold(next: number): void {
      const value = Math.max(1, Math.round(next));
      if (value === threshold) return;
      threshold = value;
      notifyMistakeCount();
      saveSnapshot();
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
