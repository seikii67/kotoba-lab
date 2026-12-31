import * as wanakana from 'wanakana';
import type { CardOutcome, Difficulty, FuriganaSegment, SessionConfig, StudyCard } from '../types';
import { stopWordAudio } from '../lib/audio';
import { recordFirstAttemptWithPrevious } from '../lib/db';
import { normalizeSentenceAnswer, sentenceHowToType } from '../lib/sentence';
import {
  createTypingQueue,
  pullNextCard,
  scheduleRetry,
  type NextCard,
  type TypingQueue,
} from '../lib/typingQueue';
import { getAppearance, playKeySound, WORDS_PER_ROW_AUTO } from './appearance';
import { esc, icon, type ViewHandle } from './helpers';
import {
  displayTextFor,
  loadKanjiYomi,
  normalizeRomaji,
  typedRomajiFor,
  wordForCard,
  WordTypingSession,
} from './smart';

type FeedbackKind = 'wrong' | 'hinted' | 'correct';
type Phase = 'typing' | FeedbackKind;

interface Feedback {
  kind: FeedbackKind;
  typed: string;
  elapsedMs: number;
  /** Why a hinted-style result was marked for review: a hint or a miss. */
  reason?: 'hint' | 'miss';
}

const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  normal: 'Normal',
  expert: 'Expert',
  master: 'Master',
};

interface ActiveAttempt {
  card: StudyCard;
  fromRetry: boolean;
  early: boolean;
  seq: number;
}

export interface TypingMountContext {
  cards: StudyCard[];
  config: SessionConfig;
  playAudio?: (files: string[], fallbackText?: string) => Promise<void>;
  onComplete: (outcomes: CardOutcome[]) => void;
  onExit: () => void;
}

/** Auto-advance delays after each answer state (ms). Enter/Space skips the wait. */
const FEEDBACK_MS: Record<FeedbackKind, number> = {
  wrong: 1600,
  hinted: 900,
  correct: 320,
};

const DEFAULT_RETRY_DELAY_MS = 5 * 60_000;
const WORDS_ROW_GAP = 8;

function isSentenceCard(card: StudyCard): boolean {
  return card.kind === 'sentence' && Boolean(card.sentence);
}

function formatRetryDelay(ms: number): string {
  const minutes = ms / 60_000;
  if (minutes >= 1) return `${Number(minutes.toFixed(1))} min`;
  return `${Math.max(1, Math.round(ms / 1000))} sec`;
}

function shortPrompt(card: StudyCard): string {
  if (card.kind === 'sentence' && card.sentence) {
    const target = card.target?.trim();
    if (target) return target;
    return card.sentence.text.length > 8 ? `${card.sentence.text.slice(0, 8)}…` : card.sentence.text;
  }
  return card.prompt;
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

export function mountTyping(root: HTMLElement, ctx: TypingMountContext): ViewHandle {
  const { cards, config } = ctx;
  const retryDelayMs = config.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  const retryLabel = formatRetryDelay(retryDelayMs);
  const difficulty: Difficulty = config.difficulty ?? 'normal';

  root.innerHTML = `
    <div class="kl-shell kl-typing-shell">
      <div class="kl-typing-inner" id="typing-inner" data-feedback="typing">
        <div class="kl-session-bar">
          <div class="kl-session-meta">
            <span class="kl-session-deck">${esc(config.deckName || 'Typing session')}</span>
            <span class="kl-session-dot" aria-hidden="true">·</span>
            <span class="kl-session-mode">${config.mode === 'review' ? 'Review' : 'Practice'} · ${DIFFICULTY_LABEL[difficulty]}</span>
            <span class="kl-session-status" id="typing-status" role="status">Type the reading in romaji or kana</span>
          </div>
          <div class="kl-session-actions">
            <button type="button" class="kl-btn kl-btn-ghost kl-session-btn" id="typing-play-btn" title="Play audio (Alt+P)" aria-label="Play audio for this card">${icon('volume', 14)}</button>
            <button type="button" class="kl-btn kl-btn-ghost kl-session-btn" id="typing-exit-btn" title="Exit (Esc)">${icon('x', 14)}<span>Exit</span></button>
          </div>
        </div>

        <div class="kl-progress-row">
          <span class="kl-progress-label">
            <span id="typing-done-label">0 of ${cards.length} done</span>
            <span id="typing-review-label" class="kl-progress-review" hidden></span>
          </span>
          <span class="kl-progress-pct" id="typing-progress-pct">0%</span>
        </div>
        <div class="kl-progress" id="typing-progress" role="progressbar" aria-label="Session progress" aria-valuemin="0" aria-valuemax="${cards.length}" aria-valuenow="0">
          <div class="kl-progress-bar" id="typing-progress-bar" style="width: 0%"></div>
        </div>

        <p class="kl-typing-eyebrow" id="typing-eyebrow" hidden></p>

        <div class="words-wrapper" id="words-wrapper">
          <div class="words-container" id="words-container" aria-label="Cards in this session"></div>
        </div>

        <div class="typing-controls-hint" id="typing-controls-hint">
          <span class="kl-kbd">Tab</span> reading · <span class="kl-kbd">Shift</span> alone meaning ·
          <span class="kl-kbd">Enter</span> / <span class="kl-kbd">Space</span> continue after an answer ·
          <span class="kl-kbd">Esc</span> exit
        </div>

        <div class="live-input-container">
          <div class="live-input-box-wrapper">
            <div class="live-input-box" id="live-input-box">
              <span class="placeholder-text" id="input-placeholder">Type the reading</span>
              <span id="live-input-text"></span>
            </div>
            <input class="mobile-typing-input" id="mobile-typing-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" tabindex="-1" aria-label="Type the answer" />
          </div>
        </div>

        <div id="typing-answer" class="kl-typing-answer" aria-live="polite"></div>
        <div id="typing-feedback" class="kl-typing-feedback" role="status" aria-live="polite"></div>
        <div id="typing-hints" class="kl-typing-hints"></div>
      </div>
    </div>`;

  const typingInner = root.querySelector<HTMLElement>('#typing-inner') as HTMLElement;
  const statusEl = root.querySelector<HTMLElement>('#typing-status') as HTMLElement;
  const playBtn = root.querySelector<HTMLButtonElement>('#typing-play-btn') as HTMLButtonElement;
  const exitBtn = root.querySelector<HTMLButtonElement>('#typing-exit-btn') as HTMLButtonElement;
  const doneLabel = root.querySelector<HTMLElement>('#typing-done-label') as HTMLElement;
  const reviewLabel = root.querySelector<HTMLElement>('#typing-review-label') as HTMLElement;
  const progressPct = root.querySelector<HTMLElement>('#typing-progress-pct') as HTMLElement;
  const progressEl = root.querySelector<HTMLElement>('#typing-progress') as HTMLElement;
  const progressBar = root.querySelector<HTMLElement>('#typing-progress-bar') as HTMLElement;
  const eyebrowEl = root.querySelector<HTMLElement>('#typing-eyebrow') as HTMLElement;
  const wordsWrapper = root.querySelector<HTMLElement>('#words-wrapper') as HTMLElement;
  const wordsContainer = root.querySelector<HTMLElement>('#words-container') as HTMLElement;
  const liveInputBox = root.querySelector<HTMLElement>('#live-input-box') as HTMLElement;
  const liveInputText = root.querySelector<HTMLElement>('#live-input-text') as HTMLElement;
  const inputPlaceholder = root.querySelector<HTMLElement>('#input-placeholder') as HTMLElement;
  const mobileInput = root.querySelector<HTMLInputElement>('#mobile-typing-input') as HTMLInputElement;
  const answerEl = root.querySelector<HTMLElement>('#typing-answer') as HTMLElement;
  const feedbackEl = root.querySelector<HTMLElement>('#typing-feedback') as HTMLElement;
  const hintsEl = root.querySelector<HTMLElement>('#typing-hints') as HTMLElement;

  const appearance = getAppearance();
  liveInputBox.classList.toggle('hidden', appearance.inputBoxHidden);

  /* ------------------------------------------------------------------ tiles */

  const tileEls = new Map<number, HTMLElement>();
  const fontClass = appearance.font;

  function buildTileHTML(card: StudyCard): string {
    const sentence = isSentenceCard(card) ? card.sentence : null;
    const isSentence = Boolean(sentence);
    let kanjiHTML = '';
    let romajiHTML = '';
    if (isSentence && sentence) {
      const inner = sentence.segments.length
        ? sentenceSegmentsHTML(sentence.segments)
        : esc(sentence.text);
      kanjiHTML = `<div class="kanji-text ${fontClass}">${inner}</div>`;
      romajiHTML = esc(sentence.reading || '');
    } else {
      const word = wordForCard(card);
      kanjiHTML = `<div class="kanji-text ${fontClass}">${esc(displayTextFor(word))}</div>`;
      const romaji = typedRomajiFor(word);
      romajiHTML = [...romaji].map((ch) => `<span class="char">${esc(ch)}</span>`).join('');
    }
    return `<div class="word-item${isSentence ? ' kl-sentence-tile' : ''}" data-card-id="${card.cardId}">
      <div class="kanji-wrapper">${kanjiHTML}</div>
      <div class="romaji-text hidden">${romajiHTML}</div>
      <div class="meaning-text hidden">${esc(card.meaning || '')}</div>
      <span class="kl-tile-mark" aria-hidden="true"></span>
    </div>`;
  }

  wordsContainer.innerHTML = cards.map(buildTileHTML).join('');
  Array.from(wordsContainer.children).forEach((node) => {
    const el = node as HTMLElement;
    const id = Number(el.dataset.cardId);
    if (Number.isFinite(id)) tileEls.set(id, el);
  });

  /* ----------------------------------------------------------- layout helpers */

  function measureRowMetrics(): { tops: number[]; heightAt: (top: number) => number } | null {
    const items = wordsContainer.querySelectorAll<HTMLElement>('.word-item');
    if (!items.length) return null;
    const heightByTop = new Map<number, number>();
    items.forEach((el) => {
      const top = el.offsetTop;
      heightByTop.set(top, Math.max(heightByTop.get(top) || 0, el.offsetHeight));
    });
    const tops = [...heightByTop.keys()].sort((a, b) => a - b);
    if (!heightByTop.get(tops[0])) return null;
    return { tops, heightAt: (top: number) => heightByTop.get(top) || 0 };
  }

  function applyRowCount(): void {
    const rows = getAppearance().rowCount;
    const metrics = measureRowMetrics();
    let height: number;
    if (metrics && metrics.tops.length >= rows) {
      const top = metrics.tops[rows - 1];
      height = top + metrics.heightAt(top);
    } else if (metrics) {
      const lastTop = metrics.tops[metrics.tops.length - 1];
      const pitch =
        metrics.tops.length > 1 ? lastTop / (metrics.tops.length - 1) : metrics.heightAt(lastTop) + WORDS_ROW_GAP;
      height = lastTop + metrics.heightAt(lastTop) + (rows - metrics.tops.length) * pitch;
    } else {
      height = 90 * (parseFloat(String(getAppearance().mainFontSize)) / 2.8) * rows;
    }
    wordsWrapper.style.height = `${Math.ceil(height)}px`;
  }

  function naturalWordsPerRow(): number {
    const items = wordsContainer.querySelectorAll<HTMLElement>('.word-item');
    if (!items.length) return 1;
    const hadFixed = wordsContainer.classList.contains('fixed-columns');
    if (hadFixed) wordsContainer.classList.remove('fixed-columns');
    const perRow = new Map<number, number>();
    items.forEach((el) => perRow.set(el.offsetTop, (perRow.get(el.offsetTop) || 0) + 1));
    if (hadFixed) wordsContainer.classList.add('fixed-columns');
    return Math.max(1, ...perRow.values());
  }

  function applyWordsPerRow(): void {
    const natural = naturalWordsPerRow();
    const setting = getAppearance().wordsPerRow || WORDS_PER_ROW_AUTO;
    const isAuto = setting === WORDS_PER_ROW_AUTO;
    const count = isAuto ? natural : Math.min(Math.max(parseInt(setting, 10) || 1, 1), natural);
    const atTop = count >= natural;
    const hasSentence = Boolean(wordsContainer.querySelector('.kl-sentence-tile'));
    wordsContainer.classList.toggle('fixed-columns', !atTop && !hasSentence);
    wordsContainer.style.setProperty('--words-per-row', String(count));
    applyRowCount();
  }

  function relayout(): void {
    applyWordsPerRow();
    updateDisplay();
  }

  /* ------------------------------------------------------------- session state */

  let queue: TypingQueue = createTypingQueue(cards);
  let seqRef = 1;
  let attempt: ActiveAttempt | null = null;
  let feedback: Feedback | null = null;
  let phase: Phase = 'typing';
  let hints = { reading: false, meaning: false };
  let tileReview = new Set<number>();
  let resolvedIds = new Set<number>();
  const outcomes = new Map<number, CardOutcome>();
  const logged = new Set<number>();
  let hintUsed = false;
  let startTime = performance.now();
  let advanceTimer: number | null = null;
  let shift = { down: false, used: false };
  let finished = false;
  let destroyed = false;
  let sentenceRaw = '';
  let sentenceWrong = '';
  let attemptMissed = false;
  let mobileInputLast = '';
  let session: WordTypingSession | null = null;

  function clearAdvanceTimer(): void {
    if (advanceTimer !== null) {
      window.clearTimeout(advanceTimer);
      advanceTimer = null;
    }
  }

  function markTileReview(cardId: number): void {
    if (tileReview.has(cardId)) return;
    const next = new Set(tileReview);
    next.add(cardId);
    tileReview = next;
  }

  function markTileResolved(cardId: number): void {
    if (resolvedIds.has(cardId)) return;
    const next = new Set(resolvedIds);
    next.add(cardId);
    resolvedIds = next;
  }

  async function playCardAudio(card: StudyCard): Promise<void> {
    if (!ctx.playAudio) return;
    stopWordAudio();
    try {
      const fallback = isSentenceCard(card)
        ? (card.sentence?.text ?? card.prompt)
        : (card.accepted[0] ?? card.prompt);
      await ctx.playAudio(card.audio, fallback);
    } catch (error) {
      console.error('Could not play audio', error);
    }
  }

  function playCurrentAudio(): void {
    if (attempt) void playCardAudio(attempt.card);
  }

  function finish(): void {
    if (finished) return;
    finished = true;
    clearAdvanceTimer();
    const ordered = cards
      .map((card) => outcomes.get(card.cardId))
      .filter((outcome): outcome is CardOutcome => Boolean(outcome));
    ctx.onComplete(ordered);
  }

  function rescheduleCard(card: StudyCard): void {
    queue = scheduleRetry(queue, card, Date.now() + retryDelayMs);
  }

  function ensureFirstAttemptMiss(
    active: ActiveAttempt,
    hinted: boolean,
    typed: string,
    elapsedMs: number,
  ): void {
    if (active.fromRetry) return;
    if (outcomes.has(active.card.cardId)) return;
    const outcome: CardOutcome = {
      card: active.card,
      firstTry: 'miss',
      typed,
      elapsedMs,
      ...(hinted ? { hinted: true } : {}),
    };
    outcomes.set(active.card.cardId, outcome);
    if (logged.has(active.card.cardId)) return;
    logged.add(active.card.cardId);
    recordFirstAttemptWithPrevious(active.card, 'miss', elapsedMs).catch((error) => {
      console.error('Could not save attempt', error);
    });
  }

  /* --------------------------------------------------------------- rendering */

  function tileState(cardId: number, activeId: number | null): string {
    const active = activeId === cardId;
    const inReview = tileReview.has(cardId);
    const resolved = resolvedIds.has(cardId);
    if (active) return inReview ? 'active-review' : 'active';
    if (inReview) return resolved ? 'review-cleared' : 'review';
    if (resolved) return 'correct';
    return 'pending';
  }

  function tileMark(state: string): string {
    if (state === 'correct' || state === 'review-cleared') return '✓';
    if (state === 'review' || state === 'active-review') return '↻';
    return '';
  }

  function syncChrome(): void {
    const feedbackKind = feedback?.kind ?? null;
    statusEl.textContent = phase === 'typing' ? 'Type the reading in romaji or kana' : 'Answer shown';
    typingInner.dataset.feedback = feedbackKind ?? 'typing';

    const total = cards.length;
    const resolvedCount = resolvedIds.size;
    const reviewCount = tileReview.size;
    const pct = total > 0 ? Math.round((resolvedCount / total) * 100) : 0;
    doneLabel.textContent = `${resolvedCount} of ${total} done`;
    if (reviewCount > 0) {
      reviewLabel.textContent = ` · ${reviewCount} need review`;
      reviewLabel.hidden = false;
      reviewLabel.classList.remove('hidden');
    } else {
      reviewLabel.textContent = '';
      reviewLabel.hidden = true;
      reviewLabel.classList.add('hidden');
    }
    progressPct.textContent = `${pct}%`;
    progressEl.setAttribute('aria-valuemax', String(total));
    progressEl.setAttribute('aria-valuenow', String(resolvedCount));
    progressBar.style.width = `${pct}%`;

    if (attempt && (attempt.fromRetry || attempt.early)) {
      eyebrowEl.textContent = attempt.early ? 'Review · no new cards left' : 'Review';
      eyebrowEl.hidden = false;
      eyebrowEl.classList.remove('hidden');
    } else {
      eyebrowEl.textContent = '';
      eyebrowEl.hidden = true;
      eyebrowEl.classList.add('hidden');
    }
  }

  function syncTiles(): void {
    const activeId = attempt?.card.cardId ?? null;
    const feedbackKind = feedback?.kind ?? null;
    const revealReading = hints.reading || feedbackKind !== null;
    const revealMeaning = hints.meaning || feedbackKind !== null;

    for (const card of cards) {
      const tile = tileEls.get(card.cardId);
      if (!tile) continue;
      const active = activeId === card.cardId;
      const inReview = tileReview.has(card.cardId);
      const resolved = resolvedIds.has(card.cardId);
      const state = tileState(card.cardId, activeId);

      tile.classList.toggle('active', active);
      tile.classList.toggle('completed', resolved);
      tile.classList.toggle('kl-review', inReview);
      tile.dataset.state = state;

      const text = shortPrompt(card);
      const label =
        state === 'correct'
          ? `${text} — first-try correct`
          : state === 'pending'
            ? `${text} — waiting`
            : state === 'active'
              ? `${text} — typing now`
              : `${text} — need to review`;
      tile.setAttribute('aria-label', label);
      tile.title = label;
      if (active) tile.setAttribute('aria-current', 'true');
      else tile.removeAttribute('aria-current');

      const mark = tile.querySelector<HTMLElement>('.kl-tile-mark');
      if (mark) mark.textContent = tileMark(state);

      const romajiNode = tile.querySelector<HTMLElement>('.romaji-text');
      const meaningNode = tile.querySelector<HTMLElement>('.meaning-text');
      romajiNode?.classList.toggle('hidden', !(active && revealReading));
      meaningNode?.classList.toggle('hidden', !(active && revealMeaning));
    }
  }

  function renderAnswer(): void {
    const active = attempt;
    if (!active) {
      answerEl.innerHTML = '';
      return;
    }
    const feedbackKind = feedback?.kind ?? null;
    const showReading = hints.reading || feedbackKind !== null;
    const showMeaning = hints.meaning || feedbackKind !== null;
    if (!showReading && !showMeaning) {
      answerEl.innerHTML = '';
      return;
    }
    const card = active.card;
    const isSentence = isSentenceCard(card);
    const readingKey = card.accepted[0] ?? '';
    const readingText = isSentence
      ? card.sentence?.reading || 'Reading not available'
      : readingKey || '—';
    const meaningText = card.meaning || 'No definition saved for this card.';
    const howToType = readingKey ? sentenceHowToType(readingKey) : '';

    let html = '';
    if (showReading) {
      const tone = feedbackKind === 'wrong' ? 'is-bad' : 'is-good';
      html += `<p class="kl-typing-reading font-jp-sans ${tone}">${esc(readingText)}</p>`;
    }
    if (showMeaning) {
      html += `<p class="kl-meaning">${esc(meaningText)}</p>`;
    }
    if (showReading && howToType) {
      html += `<p class="kl-howto-line">How to type <span class="kl-howto">${esc(howToType)}</span></p>`;
    }
    answerEl.innerHTML = html;
  }

  function renderFeedback(): void {
    if (!feedback) {
      feedbackEl.innerHTML = '';
      return;
    }
    if (feedback.kind === 'wrong') {
      const typedHTML = feedback.typed
        ? `You typed <span class="kl-feedback-typed font-jp-sans">${esc(feedback.typed)}</span>. `
        : '';
      feedbackEl.innerHTML = `
        <div class="kl-feedback-box kl-feedback-wrong animate-in">
          <p class="kl-feedback-title">Not quite — marked “Need to review”</p>
          <p class="kl-feedback-body">${typedHTML}Comes back in ${esc(retryLabel)} (sooner when no new cards are left). Skipping…</p>
        </div>`;
      return;
    }
    if (feedback.kind === 'hinted') {
      const title =
        feedback.reason === 'miss'
          ? 'Correct after a mistake — marked “Need to review”'
          : 'Correct with a hint — marked “Need to review”';
      feedbackEl.innerHTML = `
        <div class="kl-feedback-box kl-feedback-hinted animate-in">
          <p class="kl-feedback-title">${title}</p>
          <p class="kl-feedback-body">Back in ${esc(retryLabel)} (sooner when no new cards are left). Next word in a moment…</p>
        </div>`;
      return;
    }
    const text = attempt?.fromRetry ? 'Correct — review cleared' : 'Correct — first try';
    feedbackEl.innerHTML = `<p class="kl-feedback-correct animate-in">${esc(text)}</p>`;
  }

  function renderHints(): void {
    if (phase !== 'typing') {
      hintsEl.innerHTML = '';
      return;
    }
    hintsEl.innerHTML = `
      <div class="kl-typing-hint-row">
        <span class="kl-typing-hint"><span class="kl-kbd">Tab</span> reading</span>
        <span class="kl-typing-hint"><span class="kl-kbd">Shift</span> meaning</span>
        <span class="kl-typing-hint kl-typing-hint-note">Either hint marks “Need to review”</span>
      </div>`;
  }

  function renderLiveInput(): void {
    liveInputText.innerHTML = '';
    let chunks: string[] = [];
    let wrong = 0;

    if (phase === 'typing' && attempt) {
      if (isSentenceCard(attempt.card)) {
        chunks = [...normalizeSentenceAnswer(sentenceRaw), ...sentenceWrong.split('')];
        wrong = sentenceWrong.length;
      } else if (session) {
        const state = session.getState();
        chunks = state.typed;
        wrong = state.wrong;
      }
    } else if (feedback && feedback.typed) {
      chunks = [...feedback.typed];
    }

    if (chunks.length === 0) {
      inputPlaceholder.style.display = 'inline';
      return;
    }
    inputPlaceholder.style.display = 'none';
    const validCount = Math.max(0, chunks.length - wrong);
    chunks.forEach((char, index) => {
      const span = document.createElement('span');
      span.textContent = char;
      span.className = index >= validCount ? 'typed-char-wrong' : 'typed-char-neutral';
      liveInputText.appendChild(span);
    });
  }

  function clearAllCharStates(): void {
    wordsContainer.querySelectorAll<HTMLElement>('.char').forEach((span) => {
      span.classList.remove('current', 'neutral-typed');
    });
  }

  function updateDisplay(): void {
    const active = attempt;
    if (!active) return;
    const activeTile = tileEls.get(active.card.cardId);
    if (!activeTile) return;

    if (phase === 'typing') {
      let typed: string[] = [];
      let wrong = 0;
      if (isSentenceCard(active.card)) {
        typed = [...normalizeSentenceAnswer(sentenceRaw), ...sentenceWrong.split('')];
        wrong = sentenceWrong.length;
      } else if (session) {
        const state = session.getState();
        typed = state.typed;
        wrong = state.wrong;
      }
      const validCount = Math.max(0, typed.length - wrong);
      const spans = activeTile.querySelectorAll<HTMLElement>('.romaji-text .char');
      const started = typed.length > 0;
      spans.forEach((span, idx) => {
        span.classList.remove('current', 'neutral-typed');
        if (idx < validCount) span.classList.add('neutral-typed');
        else if (started && wrong === 0 && idx === validCount) span.classList.add('current');
      });
    } else {
      wordsContainer.querySelectorAll<HTMLElement>('.char.current, .char.neutral-typed').forEach((span) => {
        span.classList.remove('current', 'neutral-typed');
      });
    }

    renderLiveInput();

    const firstTile = wordsContainer.children[0] as HTMLElement | undefined;
    const firstTop = firstTile ? firstTile.offsetTop : 0;
    const currentTop = activeTile.offsetTop;
    const offset = currentTop - firstTop;
    wordsContainer.style.transform = offset > 0 ? `translateY(-${offset}px)` : 'translateY(0px)';
  }

  function renderAll(): void {
    syncChrome();
    syncTiles();
    renderAnswer();
    renderFeedback();
    renderHints();
    relayout();
  }

  /* ------------------------------------------------------------ transitions */

  function startAttempt(next: ActiveAttempt): void {
    clearAdvanceTimer();
    attempt = next;
    phase = 'typing';
    feedback = null;
    hintUsed = false;
    hints = { reading: false, meaning: false };
    sentenceRaw = '';
    sentenceWrong = '';
    attemptMissed = false;
    shift = { down: false, used: false };
    startTime = performance.now();
    mobileInputLast = '';
    mobileInput.value = '';
    stopWordAudio();

    const card = next.card;
    if (isSentenceCard(card)) {
      session = null;
      inputPlaceholder.textContent = 'Type the sentence reading';
    } else {
      const word = wordForCard(card);
      session = new WordTypingSession(word, {
        keepMistakes: difficulty === 'normal',
        onKeySound: () => playKeySound(),
        onUserActive: () => undefined,
        onDisplayChange: () => {
          if (phase === 'typing' && attempt === next) updateDisplay();
        },
        onMistake: (typed) => {
          if (phase !== 'typing' || attempt !== next) return;
          handleWrongKey(next, typed);
        },
        onComplete: (canonical) => {
          if (phase !== 'typing' || attempt !== next) return;
          handleCorrect(next, canonical);
        },
      });
      inputPlaceholder.textContent = 'Type the reading';
    }

    clearAllCharStates();
    renderAll();
  }

  function beginNextCard(): void {
    if (destroyed || finished) return;
    clearAdvanceTimer();
    const pulled = pullNextCard(queue, Date.now());
    queue = pulled.queue;
    if (!pulled.next) {
      finish();
      return;
    }
    const nextInfo: NextCard = pulled.next;
    const next: ActiveAttempt = {
      card: nextInfo.card,
      fromRetry: nextInfo.fromRetry,
      early: nextInfo.early,
      seq: seqRef,
    };
    seqRef += 1;
    startAttempt(next);
  }

  function advance(): void {
    if (phase === 'typing') return;
    beginNextCard();
  }

  function showFeedback(kind: FeedbackKind, data: Feedback): void {
    clearAdvanceTimer();
    phase = kind;
    feedback = data;
    mobileInputLast = '';
    mobileInput.value = '';
    renderAll();
    advanceTimer = window.setTimeout(() => {
      advanceTimer = null;
      beginNextCard();
    }, FEEDBACK_MS[kind]);
  }

  function revealHint(kind: 'reading' | 'meaning'): void {
    const active = attempt;
    if (!active || phase !== 'typing') return;
    const alreadyShown = hints[kind];
    markTileReview(active.card.cardId);
    if (hintUsed) {
      if (!alreadyShown) {
        hints = { ...hints, [kind]: true };
        renderAll();
      }
      return;
    }
    hintUsed = true;
    if (!alreadyShown) hints = { ...hints, [kind]: true };
    if (!active.fromRetry) {
      const elapsedMs = Math.max(0, Math.round(performance.now() - startTime));
      ensureFirstAttemptMiss(active, true, '', elapsedMs);
    }
    renderAll();
  }

  function handleCorrect(active: ActiveAttempt, normalized: string): void {
    const card = active.card;
    const elapsedMs = Math.max(0, Math.round(performance.now() - startTime));
    const usedHint = hintUsed;
    const missed = attemptMissed;
    const reason: 'hint' | 'miss' = missed ? 'miss' : 'hint';

    if (active.fromRetry) {
      if (usedHint || missed) {
        rescheduleCard(card);
        showFeedback('hinted', { kind: 'hinted', typed: normalized, elapsedMs, reason });
        return;
      }
      const existing = outcomes.get(card.cardId);
      if (existing) outcomes.set(card.cardId, { ...existing, retry: 'correct' });
      markTileResolved(card.cardId);
      showFeedback('correct', { kind: 'correct', typed: normalized, elapsedMs });
      return;
    }

    if (usedHint || missed) {
      ensureFirstAttemptMiss(active, usedHint, normalized, elapsedMs);
      rescheduleCard(card);
      showFeedback('hinted', { kind: 'hinted', typed: normalized, elapsedMs, reason });
      return;
    }

    const outcome: CardOutcome = {
      card,
      firstTry: 'correct',
      typed: normalized,
      elapsedMs,
    };
    outcomes.set(card.cardId, outcome);
    if (!logged.has(card.cardId)) {
      logged.add(card.cardId);
      recordFirstAttemptWithPrevious(card, 'correct', elapsedMs).catch((error) => {
        console.error('Could not save attempt', error);
      });
    }
    markTileResolved(card.cardId);
    showFeedback('correct', { kind: 'correct', typed: normalized, elapsedMs });
  }

  function handleWrongKey(active: ActiveAttempt, normalized: string): void {
    const card = active.card;
    const elapsedMs = Math.max(0, Math.round(performance.now() - startTime));
    ensureFirstAttemptMiss(active, hintUsed, normalized, elapsedMs);
    markTileReview(card.cardId);
    rescheduleCard(card);
    if (difficulty === 'master') {
      showFeedback('wrong', { kind: 'wrong', typed: normalized, elapsedMs });
      return;
    }
    // Normal / Expert: stay on the card. The miss is logged and the tile needs review;
    // finishing it after a mistake reschedules it instead of clearing it.
    attemptMissed = true;
    syncChrome();
    syncTiles();
    updateDisplay();
  }

  /* ------------------------------------------------------------- typing paths */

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

  function processSentenceRaw(): void {
    const active = attempt;
    if (!active || phase !== 'typing') return;
    const raw = sentenceRaw;
    const normalized = normalizeSentenceAnswer(raw);
    if (!normalized) {
      updateDisplay();
      return;
    }
    const accepted = active.card.accepted;
    if (accepted.includes(normalized)) {
      handleCorrect(active, normalized);
      return;
    }
    if (sentenceIsPending(raw, normalized, accepted)) {
      updateDisplay();
      return;
    }

    if (difficulty === 'master') {
      sentenceRaw = '';
      sentenceWrong = '';
      handleWrongKey(active, normalized);
      return;
    }
    // Normal keeps the valid prefix and parks the offending key in the red buffer.
    // Expert clears everything typed so far.
    const chars = [...raw];
    const offending = chars.pop() ?? '';
    if (difficulty === 'normal') {
      sentenceRaw = chars.join('');
      sentenceWrong += offending.normalize('NFKC').toLowerCase();
    } else {
      sentenceRaw = '';
      sentenceWrong = '';
    }
    handleWrongKey(active, normalized);
  }

  function handleAnswerKey(key: string): void {
    const active = attempt;
    if (!active || phase !== 'typing') return;

    if (isSentenceCard(active.card)) {
      if (key === 'Backspace') {
        playKeySound();
        if (sentenceWrong) {
          sentenceWrong = [...sentenceWrong].slice(0, -1).join('');
          updateDisplay();
          return;
        }
        if (!sentenceRaw) return;
        sentenceRaw = [...sentenceRaw].slice(0, -1).join('');
        updateDisplay();
        return;
      }
      if (key.length !== 1) return;
      playKeySound();
      if (sentenceWrong) {
        // Wrong keys stay at the end of the input until Backspace removes them.
        sentenceWrong += key.normalize('NFKC').toLowerCase();
        handleWrongKey(active, normalizeSentenceAnswer(sentenceRaw + sentenceWrong));
        return;
      }
      sentenceRaw += key;
      processSentenceRaw();
      return;
    }

    if (key !== 'Backspace' && key.length !== 1) return;
    session?.handleKey(key);
  }

  function readMobileInput(): void {
    const now = mobileInput.value;
    const before = mobileInputLast;
    mobileInputLast = now;
    if (phase !== 'typing') return;

    let shared = 0;
    while (shared < now.length && shared < before.length && now[shared] === before[shared]) shared += 1;
    for (let i = before.length - shared; i > 0; i -= 1) handleAnswerKey('Backspace');
    for (const ch of now.slice(shared)) handleAnswerKey(ch);

    if (now.length > 64) {
      mobileInput.value = '';
      mobileInputLast = '';
    }
  }

  /* ----------------------------------------------------------- window handlers */

  function handleExit(): void {
    if (window.confirm('Leave this session? Attempts already logged stay in your local history.')) {
      stopWordAudio();
      ctx.onExit();
    }
  }

  function resetShift(): void {
    shift = { down: false, used: false };
  }

  function onKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) return;
    if (finished || destroyed) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      handleExit();
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      shift.used = true;
      if (phase === 'typing') revealHint('reading');
      return;
    }
    if (event.key === 'Shift') {
      if (!shift.down) shift = { down: true, used: false };
      return;
    }
    if (shift.down) shift.used = true;

    if (event.altKey && event.code === 'KeyP') {
      event.preventDefault();
      playCurrentAudio();
      return;
    }

    if (phase !== 'typing' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      advance();
      return;
    }
    if (phase !== 'typing') return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === 'Backspace') {
      event.preventDefault();
      handleAnswerKey('Backspace');
      return;
    }
    if (event.key.length !== 1) return;
    event.preventDefault();
    handleAnswerKey(event.key);
  }

  function onKeyUp(event: KeyboardEvent): void {
    if (event.key !== 'Shift') return;
    const state = shift;
    shift = { down: false, used: state.used };
    if (state.down && !state.used && phase === 'typing') {
      event.preventDefault();
      revealHint('meaning');
    }
  }

  function onRootClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;
    if (isTouchPointer()) {
      if (phase === 'typing') mobileInput.focus({ preventScroll: true });
      return;
    }
    if (document.activeElement instanceof HTMLElement && document.activeElement !== mobileInput) {
      document.activeElement.blur();
    }
  }

  function onResize(): void {
    if (!destroyed) relayout();
  }

  function onPlayClick(): void {
    playCurrentAudio();
    playBtn.blur();
  }
  function onExitClick(): void {
    handleExit();
    exitBtn.blur();
  }
  playBtn.addEventListener('click', onPlayClick);
  exitBtn.addEventListener('click', onExitClick);
  mobileInput.addEventListener('input', readMobileInput);
  root.addEventListener('click', onRootClick);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', resetShift);
  window.addEventListener('mousedown', resetShift);
  window.addEventListener('touchstart', resetShift);
  window.addEventListener('resize', onResize);

  void loadKanjiYomi();

  /* ----------------------------------------------------------------- startup */

  const pulled = pullNextCard(queue, Date.now());
  queue = pulled.queue;
  if (pulled.next) {
    startAttempt({
      card: pulled.next.card,
      fromRetry: pulled.next.fromRetry,
      early: pulled.next.early,
      seq: 0,
    });
  } else {
    queueMicrotask(() => {
      if (!destroyed) finish();
    });
  }

  if (document.fonts && typeof document.fonts.ready?.then === 'function') {
    document.fonts.ready
      .then(() => {
        if (!destroyed) relayout();
      })
      .catch(() => undefined);
  }

  return {
    destroy(): void {
      destroyed = true;
      clearAdvanceTimer();
      stopWordAudio();
      playBtn.removeEventListener('click', onPlayClick);
      exitBtn.removeEventListener('click', onExitClick);
      root.removeEventListener('click', onRootClick);
      mobileInput.removeEventListener('input', readMobileInput);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', resetShift);
      window.removeEventListener('mousedown', resetShift);
      window.removeEventListener('touchstart', resetShift);
      window.removeEventListener('resize', onResize);
    },
  };
}
