import { useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import * as wanakana from 'wanakana';
import { Play, X } from 'lucide-react';
import type { CardOutcome, SessionConfig, StudyCard } from '../types';
import { normalizeAnswer } from '../lib/text';
import { normalizeSentenceAnswer, sentenceHowToType } from '../lib/sentence';
import { stopWordAudio } from '../lib/audio';
import { playSoundCue } from '../lib/sounds';
import { recordFirstAttemptWithPrevious } from '../lib/db';
import { createTypingQueue, pullNextCard, scheduleRetry } from '../lib/typingQueue';
import SentenceText from './SentenceText';

type FeedbackKind = 'wrong' | 'hinted' | 'correct';
type Phase = 'typing' | FeedbackKind;

interface Feedback {
  kind: FeedbackKind;
  typed: string;
  elapsedMs: number;
}

interface ActiveAttempt {
  card: StudyCard;
  fromRetry: boolean;
  early: boolean;
  seq: number;
}

interface Props {
  cards: StudyCard[];
  config: SessionConfig;
  onComplete: (outcomes: CardOutcome[]) => void;
  onExit: () => void;
  /** Play the word's audio. Receives candidate media filenames in preference order, plus fallback text for TTS. */
  playAudio?: (files: string[], fallbackText?: string) => Promise<void>;
}

/** Auto-advance delays after each answer state (ms). Enter/Space skips the wait. */
const FEEDBACK_MS: Record<FeedbackKind, number> = {
  wrong: 1600,
  hinted: 900,
  correct: 320,
};

const DEFAULT_RETRY_DELAY_MS = 5 * 60_000;

function normalizeForCard(card: StudyCard, raw: string): string {
  return card.kind === 'sentence' ? normalizeSentenceAnswer(raw) : normalizeAnswer(raw);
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

export default function TypingView({ cards, config, onComplete, onExit, playAudio }: Props) {
  const retryDelayMs = config.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  const { soundEnabled, soundProfile, difficulty, autoPlayAudio } = config;
  const retryLabel = formatRetryDelay(retryDelayMs);

  const [initial] = useState(() => {
    const pulled = pullNextCard(createTypingQueue(cards), Date.now());
    const first: ActiveAttempt | null = pulled.next
      ? { card: pulled.next.card, fromRetry: pulled.next.fromRetry, early: pulled.next.early, seq: 0 }
      : null;
    return { queue: pulled.queue, attempt: first };
  });

  const queueRef = useRef(initial.queue);
  const seqRef = useRef(1);
  const [attempt, setAttempt] = useState<ActiveAttempt | null>(initial.attempt);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [hints, setHints] = useState({ reading: false, meaning: false });
  const [tileReview, setTileReview] = useState<Set<number>>(() => new Set());
  const [resolvedIds, setResolvedIds] = useState<Set<number>>(() => new Set());

  const outcomesRef = useRef(new Map<number, CardOutcome>());
  const loggedRef = useRef(new Set<number>());
  const phaseRef = useRef<Phase>('typing');
  const hintUsedRef = useRef(false);
  const startRef = useRef(performance.now());
  const lastRawRef = useRef('');
  const advanceTimerRef = useRef<number | null>(null);
  const shiftRef = useRef({ down: false, used: false });
  const finishedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const attemptRef = useRef<ActiveAttempt | null>(attempt);
  attemptRef.current = attempt;

  const beginNextCardRef = useRef<() => void>(() => {});
  const advanceRef = useRef<() => void>(() => {});
  const hintRef = useRef<(kind: 'reading' | 'meaning') => void>(() => {});
  const exitRef = useRef<() => void>(() => {});
  const playRef = useRef<() => void>(() => {});

  /* ---------- helpers ---------- */

  function clearAdvanceTimer() {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }

  function markTileReview(cardId: number) {
    setTileReview((previous) => {
      if (previous.has(cardId)) return previous;
      const next = new Set(previous);
      next.add(cardId);
      return next;
    });
  }

  function markTileResolved(cardId: number) {
    setResolvedIds((previous) => {
      if (previous.has(cardId)) return previous;
      const next = new Set(previous);
      next.add(cardId);
      return next;
    });
  }

  async function playCardAudio(card: StudyCard) {
    if (!playAudio) return;
    stopWordAudio();
    try {
      const fallback =
        card.kind === 'sentence' ? (card.sentence?.text ?? card.prompt) : (card.accepted[0] ?? card.prompt);
      await playAudio(card.audio, fallback);
    } catch (error) {
      console.error('Could not play audio', error);
    }
  }

  function playCurrentAudio() {
    const active = attemptRef.current;
    if (active) void playCardAudio(active.card);
  }

  function finish() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearAdvanceTimer();
    const ordered = cards
      .map((card) => outcomesRef.current.get(card.cardId))
      .filter((outcome): outcome is CardOutcome => Boolean(outcome));
    onComplete(ordered);
  }

  function beginNextCard() {
    clearAdvanceTimer();
    const pulled = pullNextCard(queueRef.current, Date.now());
    queueRef.current = pulled.queue;
    if (!pulled.next) {
      finish();
      return;
    }
    phaseRef.current = 'typing';
    setFeedback(null);
    setAttempt({
      card: pulled.next.card,
      fromRetry: pulled.next.fromRetry,
      early: pulled.next.early,
      seq: seqRef.current,
    });
    seqRef.current += 1;
  }
  beginNextCardRef.current = beginNextCard;

  function advance() {
    if (phaseRef.current === 'typing') return;
    beginNextCardRef.current();
  }
  advanceRef.current = advance;

  function rescheduleCard(card: StudyCard) {
    queueRef.current = scheduleRetry(queueRef.current, card, Date.now() + retryDelayMs);
  }

  function ensureFirstAttemptMiss(active: ActiveAttempt, hinted: boolean, typed: string, elapsedMs: number) {
    if (active.fromRetry) return;
    if (outcomesRef.current.has(active.card.cardId)) return;
    const outcome: CardOutcome = {
      card: active.card,
      firstTry: 'miss',
      typed,
      elapsedMs,
      ...(hinted ? { hinted: true } : {}),
    };
    outcomesRef.current.set(active.card.cardId, outcome);
    if (loggedRef.current.has(active.card.cardId)) return;
    loggedRef.current.add(active.card.cardId);
    recordFirstAttemptWithPrevious(active.card, 'miss', elapsedMs).catch((error) => {
      console.error('Could not save attempt', error);
    });
  }

  function showFeedback(kind: FeedbackKind, data: Feedback) {
    clearAdvanceTimer();
    phaseRef.current = kind;
    setFeedback(data);
    const element = inputRef.current;
    if (element) element.readOnly = true;
    advanceTimerRef.current = window.setTimeout(() => {
      advanceTimerRef.current = null;
      beginNextCardRef.current();
    }, FEEDBACK_MS[kind]);
  }

  function revealHint(kind: 'reading' | 'meaning') {
    const active = attemptRef.current;
    if (!active || phaseRef.current !== 'typing') return;
    setHints((previous) => (previous[kind] ? previous : { ...previous, [kind]: true }));
    markTileReview(active.card.cardId);
    if (hintUsedRef.current) return;
    hintUsedRef.current = true;
    if (!active.fromRetry) {
      const elapsedMs = Math.max(0, Math.round(performance.now() - startRef.current));
      ensureFirstAttemptMiss(active, true, '', elapsedMs);
    }
  }
  hintRef.current = revealHint;

  function handleCorrect(active: ActiveAttempt, normalized: string) {
    const card = active.card;
    const elapsedMs = Math.max(0, Math.round(performance.now() - startRef.current));
    const hinted = hintUsedRef.current;
    playSoundCue(soundProfile, difficulty, 'correct', soundEnabled);

    if (active.fromRetry) {
      if (hinted) {
        rescheduleCard(card);
        showFeedback('hinted', { kind: 'hinted', typed: normalized, elapsedMs });
        return;
      }
      const existing = outcomesRef.current.get(card.cardId);
      if (existing) outcomesRef.current.set(card.cardId, { ...existing, retry: 'correct' });
      markTileResolved(card.cardId);
      showFeedback('correct', { kind: 'correct', typed: normalized, elapsedMs });
      return;
    }

    if (hinted) {
      ensureFirstAttemptMiss(active, true, normalized, elapsedMs);
      rescheduleCard(card);
      showFeedback('hinted', { kind: 'hinted', typed: normalized, elapsedMs });
      return;
    }

    const outcome: CardOutcome = {
      card,
      firstTry: 'correct',
      typed: normalized,
      elapsedMs,
    };
    outcomesRef.current.set(card.cardId, outcome);
    if (!loggedRef.current.has(card.cardId)) {
      loggedRef.current.add(card.cardId);
      recordFirstAttemptWithPrevious(card, 'correct', elapsedMs).catch((error) => {
        console.error('Could not save attempt', error);
      });
    }
    markTileResolved(card.cardId);
    showFeedback('correct', { kind: 'correct', typed: normalized, elapsedMs });
  }

  function handleWrongKey(active: ActiveAttempt, normalized: string) {
    const card = active.card;
    const elapsedMs = Math.max(0, Math.round(performance.now() - startRef.current));
    ensureFirstAttemptMiss(active, hintUsedRef.current, normalized, elapsedMs);
    markTileReview(card.cardId);
    rescheduleCard(card);
    playSoundCue(soundProfile, difficulty, 'wrong', soundEnabled);
    showFeedback('wrong', { kind: 'wrong', typed: normalized, elapsedMs });
  }

  function handleInput(raw: string) {
    const active = attemptRef.current;
    if (!active || phaseRef.current !== 'typing') return;
    const card = active.card;
    const changed = raw !== lastRawRef.current;
    lastRawRef.current = raw;
    const normalized = normalizeForCard(card, raw);
    if (!normalized) return;

    const accepted = card.accepted;
    if (accepted.includes(normalized)) {
      if (changed) playSoundCue(soundProfile, difficulty, 'key', soundEnabled);
      handleCorrect(active, normalized);
      return;
    }

    if (accepted.some((reading) => reading.startsWith(normalized))) {
      if (changed) playSoundCue(soundProfile, difficulty, 'key', soundEnabled);
      return;
    }

    // Let partial romaji through while wanakana converts it; a wrong key is
    // anything that can no longer become the reading.
    const romaji = wanakana.toRomaji(normalized).toLowerCase().replace(/\s+/g, '');
    const rawLower = raw.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    const pendingRomaji = accepted.some((reading) => {
      const readingRomaji = wanakana.toRomaji(reading).toLowerCase();
      return readingRomaji.startsWith(romaji) || readingRomaji.startsWith(rawLower);
    });
    if (pendingRomaji) {
      if (changed) playSoundCue(soundProfile, difficulty, 'key', soundEnabled);
      return;
    }

    handleWrongKey(active, normalized);
  }

  function handleExit() {
    if (window.confirm('Leave this session? Attempts already logged stay in your local history.')) {
      stopWordAudio();
      onExit();
    }
  }
  exitRef.current = handleExit;
  playRef.current = playCurrentAudio;

  function handleRootClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (phaseRef.current !== 'typing') return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;
    inputRef.current?.focus();
  }

  /* ---------- effects ---------- */

  useEffect(() => {
    const element = inputRef.current;
    if (!element) return;
    wanakana.bind(element);
    return () => wanakana.unbind(element);
  }, []);

  // A new attempt (fresh card or retry) resets the input and starts the timer.
  useEffect(() => {
    const active = attemptRef.current;
    if (!active) return;
    stopWordAudio();
    clearAdvanceTimer();
    phaseRef.current = 'typing';
    hintUsedRef.current = false;
    lastRawRef.current = '';
    shiftRef.current = { down: false, used: false };
    startRef.current = performance.now();
    setFeedback(null);
    setHints({ reading: false, meaning: false });
    const element = inputRef.current;
    if (element) {
      element.value = '';
      element.readOnly = false;
      element.focus();
    }
    if (autoPlayAudio) void playCardAudio(active.card);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt?.seq]);

  useEffect(
    () => () => {
      clearAdvanceTimer();
      stopWordAudio();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Global keys: Tab reveals the reading, Shift tapped alone reveals the meaning,
  // Enter/Space skip an answer, Esc exits (asks first), Alt+P replays audio.
  useEffect(() => {
    function resetShift() {
      shiftRef.current = { down: false, used: false };
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        exitRef.current();
        return;
      }
      if (event.key === 'Tab') {
        event.preventDefault();
        // Shift+Tab is a Tab press: count it as a reading hint, never as Shift alone.
        shiftRef.current.used = true;
        if (phaseRef.current === 'typing') hintRef.current('reading');
        return;
      }
      if (event.key === 'Shift') {
        if (!shiftRef.current.down) shiftRef.current = { down: true, used: false };
        return;
      }
      if (shiftRef.current.down) shiftRef.current.used = true;

      if (event.altKey && event.code === 'KeyP') {
        event.preventDefault();
        playRef.current();
        return;
      }

      if (phaseRef.current !== 'typing' && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        advanceRef.current();
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.key !== 'Shift') return;
      const state = shiftRef.current;
      shiftRef.current = { down: false, used: state.used };
      if (state.down && !state.used && phaseRef.current === 'typing') {
        event.preventDefault();
        hintRef.current('meaning');
      }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', resetShift);
    window.addEventListener('mousedown', resetShift);
    window.addEventListener('touchstart', resetShift);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', resetShift);
      window.removeEventListener('mousedown', resetShift);
      window.removeEventListener('touchstart', resetShift);
    };
  }, []);

  /* ---------- render ---------- */

  const card = attempt?.card ?? null;
  if (!card) return null;

  const isSentence = card.kind === 'sentence' && Boolean(card.sentence);
  const readingKey = card.accepted[0] ?? '';
  const readingText = isSentence ? (card.sentence?.reading || 'Reading not available') : (readingKey || '—');
  const howToType = readingKey ? sentenceHowToType(readingKey) : '';
  const feedbackKind = feedback?.kind ?? null;
  const showReading = hints.reading || feedbackKind !== null;
  const showMeaning = hints.meaning || feedbackKind !== null;
  const meaningText = card.meaning || 'No definition saved for this card.';
  const isTyping = feedbackKind === null;

  const total = cards.length;
  const resolvedCount = resolvedIds.size;
  const reviewCount = tileReview.size;
  const progressPct = total > 0 ? Math.round((resolvedCount / total) * 100) : 0;

  function tileState(cardId: number): string {
    const active = attempt?.card.cardId === cardId;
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

  return (
    <div className="kl-shell pb-16 pt-6" onClick={handleRootClick}>
      <div className="mx-auto max-w-4xl">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-baseline gap-x-2 text-sm">
            <span className="truncate font-medium">{config.deckName || 'Typing session'}</span>
            <span className="text-xs text-[var(--faint)]">
              {isTyping ? 'Type the reading in romaji or kana' : 'Answer shown'}
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              className="kl-btn kl-btn-ghost px-2.5! py-1.5! text-xs"
              title="Play audio (Alt+P)"
              aria-label="Play audio for this card"
              onClick={playCurrentAudio}
            >
              <Play size={14} />
            </button>
            <button type="button" className="kl-btn kl-btn-ghost px-2.5! py-1.5! text-xs" onClick={handleExit}>
              <X size={14} />
              Exit
            </button>
          </div>
        </div>

        <div className="mb-1.5 flex items-center justify-between gap-3 text-xs text-[var(--faint)]">
          <span>
            {resolvedCount} of {total} done
            {reviewCount > 0 && (
              <span className="text-[var(--warn)]"> · {reviewCount} need review</span>
            )}
          </span>
          <span className="tabular-nums">{progressPct}%</span>
        </div>
        <div
          className="kl-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={resolvedCount}
        >
          <div className="kl-progress-bar" style={{ width: `${progressPct}%` }} />
        </div>

        <ol className="kl-card-grid kl-card-grid-panel mt-4" aria-label="Cards in this session">
          {cards.map((cardItem) => {
            const state = tileState(cardItem.cardId);
            const text = shortPrompt(cardItem);
            const label =
              state === 'correct'
                ? `${text} — first-try correct`
                : state === 'pending'
                  ? `${text} — waiting`
                  : state === 'active'
                    ? `${text} — typing now`
                    : `${text} — need to review`;
            return (
              <li
                key={cardItem.cardId}
                className="kl-card-tile"
                data-state={state}
                aria-current={state === 'active' || state === 'active-review' ? 'true' : undefined}
                aria-label={label}
                title={label}
              >
                <span className="kl-tile-text font-jp">{text}</span>
                <span className="kl-tile-mark" aria-hidden="true">
                  {tileMark(state)}
                </span>
              </li>
            );
          })}
        </ol>

        <section
          className="kl-panel mt-5 px-5 py-9 text-center sm:px-10 sm:py-11"
          aria-label="Current card"
          data-feedback={feedbackKind ?? 'typing'}
        >
          {(attempt?.fromRetry || attempt?.early) && (
            <p className="mb-3 text-xs font-medium uppercase tracking-wider text-[var(--faint)]">
              {attempt?.early ? 'Review · no new cards left' : 'Review'}
            </p>
          )}

          {isSentence && card.sentence ? (
            <div className="mx-auto max-w-2xl">
              {card.target && (
                <p className="mb-1 text-xs font-medium uppercase tracking-wider text-[var(--faint)]">
                  Target ·{' '}
                  <span className="font-jp text-sm normal-case tracking-normal text-[var(--muted)]">
                    {card.target}
                  </span>
                </p>
              )}
              <h1 className="kl-sentence kl-sentence-prompt font-jp break-words font-semibold tracking-tight">
                <SentenceText segments={card.sentence.segments} />
              </h1>
            </div>
          ) : (
            <h1 className="kl-prompt font-jp break-words font-semibold tracking-tight">{card.prompt}</h1>
          )}

          <div className="mx-auto max-w-2xl" aria-live="polite">
            {showReading && (
              <p
                className={`kl-typing-reading font-jp-sans mt-3 break-words font-semibold tracking-wide ${
                  feedbackKind === 'wrong' ? 'text-[var(--bad)]' : 'text-[var(--good)]'
                }`}
              >
                {readingText}
              </p>
            )}
            {showMeaning && (
              <p className="kl-meaning mx-auto mt-2 max-w-xl break-words leading-relaxed text-[var(--muted)]">
                {meaningText}
              </p>
            )}
            {showReading && howToType && (
              <p className="mt-1.5 text-[11px] text-[var(--faint)]">
                How to type <span className="kl-howto break-all text-[var(--muted)]">{howToType}</span>
              </p>
            )}
          </div>

          <label htmlFor="reading-input" className="sr-only">
            {isSentence ? `Reading for ${card.prompt}` : `Reading for ${card.prompt}`}
          </label>
          <input
            ref={inputRef}
            id="reading-input"
            className={`kl-input mt-7 text-center ${isSentence ? 'kl-input-sentence' : ''}`}
            data-state={feedbackKind === 'wrong' ? 'wrong' : feedbackKind ? 'correct' : undefined}
            type="text"
            inputMode="text"
            lang="ja"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            readOnly={!isTyping}
            placeholder={isSentence ? 'Type the sentence reading' : 'Type the reading'}
            onInput={(event) => handleInput(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Tab') event.preventDefault();
            }}
          />

          {feedback && (
            <div className="animate-in mt-5" role="status" aria-live="polite">
              {feedback.kind === 'wrong' && (
                <div className="mx-auto max-w-xl rounded-[10px] border border-[color-mix(in_srgb,var(--bad)_38%,var(--line))] bg-[var(--bad-soft)] px-4 py-3">
                  <p className="text-sm font-semibold text-[var(--bad)]">Not quite — marked “Need to review”</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                    {feedback.typed && (
                      <>
                        You typed{' '}
                        <span className="font-jp-sans font-semibold text-[var(--bad)]">{feedback.typed}</span>.{' '}
                      </>
                    )}
                    Comes back in {retryLabel} (sooner when no new cards are left). Skipping…
                  </p>
                </div>
              )}
              {feedback.kind === 'hinted' && (
                <div className="mx-auto max-w-xl rounded-[10px] border border-[color-mix(in_srgb,var(--warn)_38%,var(--line))] bg-[color-mix(in_srgb,var(--warn)_9%,var(--surface))] px-4 py-3">
                  <p className="text-sm font-semibold text-[var(--warn)]">
                    Correct with a hint — marked “Need to review”
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                    Back in {retryLabel} (sooner when no new cards are left). Next word in a moment…
                  </p>
                </div>
              )}
              {feedback.kind === 'correct' && (
                <p className="text-sm font-semibold text-[var(--good)]">
                  {attempt?.fromRetry ? 'Correct — review cleared' : 'Correct — first try'}
                </p>
              )}
            </div>
          )}

          {isTyping && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="kl-kbd">Tab</span> reading
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="kl-kbd">Shift</span> meaning
              </span>
              <span className="text-[var(--faint)]">Either hint marks “Need to review”</span>
            </div>
          )}
        </section>

        <p className="mt-4 text-center text-[11px] text-[var(--faint)]">
          <span className="kl-kbd">Tab</span> reading · <span className="kl-kbd">Shift</span> alone meaning ·{' '}
          <span className="kl-kbd">Enter</span> / <span className="kl-kbd">Space</span> continue after an answer ·{' '}
          <span className="kl-kbd">Esc</span> exit
        </p>
      </div>
    </div>
  );
}
