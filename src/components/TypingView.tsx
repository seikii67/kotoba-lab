import { useCallback, useEffect, useRef, useState } from 'react';
import * as wanakana from 'wanakana';
import { CornerDownLeft, Play, X } from 'lucide-react';
import type { CardOutcome, SessionConfig, StudyCard } from '../types';
import { normalizeAnswer } from '../lib/text';
import { recordFirstAttempt } from '../lib/db';

type Phase = 'typing' | 'result';

interface ResultInfo {
  status: 'correct' | 'miss';
  elapsedMs: number;
  typed?: string;
}

interface Props {
  cards: StudyCard[];
  mode: SessionConfig['mode'];
  autoPlayAudio: boolean;
  onComplete: (outcomes: CardOutcome[]) => void;
  onExit: () => void;
  /** Play the word's audio. Receives candidate media filenames in preference order, plus fallback text for TTS. */
  playAudio?: (files: string[], fallbackText?: string) => Promise<void>;
}

function formatTime(ms: number): string {
  const seconds = ms / 1000;
  return `${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)}s`;
}

export default function TypingView({
  cards: mainCards,
  mode,
  autoPlayAudio,
  onComplete,
  onExit,
  playAudio,
}: Props) {
  const [round, setRound] = useState<1 | 2>(1);
  const [retryCards, setRetryCards] = useState<StudyCard[]>([]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('typing');
  const [shake, setShake] = useState(false);
  const [result, setResult] = useState<ResultInfo | null>(null);

  const roundCards = round === 1 ? mainCards : retryCards;
  const current = roundCards[index];
  const resultsRef = useRef(new Map<number, CardOutcome>());
  const startRef = useRef(performance.now());
  const firstMissRef = useRef<{ elapsedMs: number; typed: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const phaseRef = useRef<Phase>('typing');
  const advanceRef = useRef<() => void>(() => {});

  function setPhaseValue(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  useEffect(() => {
    const element = inputRef.current;
    if (!element) return;
    wanakana.bind(element);
    return () => wanakana.unbind(element);
  }, []);

  useEffect(() => {
    const element = inputRef.current;
    busyRef.current = false;
    phaseRef.current = 'typing';
    setPhase('typing');
    setResult(null);
    setShake(false);
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
    firstMissRef.current = null;
    if (element) {
      element.value = '';
      element.readOnly = false;
      element.focus();
    }
    startRef.current = performance.now();
  }, [round, index]);

  useEffect(
    () => () => {
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (phase !== 'result') return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Enter') return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'A' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      event.preventDefault();
      advanceRef.current();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase]);

  const finish = useCallback(() => {
    const ordered = mainCards
      .map((card) => resultsRef.current.get(card.cardId))
      .filter((outcome): outcome is CardOutcome => Boolean(outcome));
    onComplete(ordered);
  }, [mainCards, onComplete]);

  async function playCurrent(card: StudyCard) {
    if (!playAudio) return;
    try {
      await playAudio(card.audio, card.accepted[0] ?? card.prompt);
    } catch (error) {
      console.error('Could not play audio', error);
    }
  }

  function triggerShake() {
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    setShake(true);
    shakeTimerRef.current = window.setTimeout(() => {
      shakeTimerRef.current = null;
      setShake(false);
    }, 250);
  }

  function advance() {
    if (phaseRef.current !== 'result') return;
    busyRef.current = false;
    phaseRef.current = 'typing';
    setPhase('typing');
    setResult(null);
    setShake(false);
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
    const element = inputRef.current;
    if (element) {
      element.value = '';
      element.readOnly = false;
    }

    const next = index + 1;
    if (next < roundCards.length) {
      setIndex(next);
      return;
    }

    if (round === 1) {
      const missed = mainCards.filter((card) => resultsRef.current.get(card.cardId)?.firstTry === 'miss');
      if (missed.length > 0) {
        setRetryCards(missed);
        setRound(2);
        setIndex(0);
        return;
      }
    }

    finish();
  }

  advanceRef.current = advance;

  function registerWrong(card: StudyCard, rawInput: string) {
    const elapsedMs = Math.max(0, Math.round(performance.now() - startRef.current));
    const typed = normalizeAnswer(rawInput);
    if (!firstMissRef.current) firstMissRef.current = { elapsedMs, typed };

    if (round === 1) {
      const existing = resultsRef.current.get(card.cardId);
      if (!existing) {
        const outcome: CardOutcome = {
          card,
          firstTry: 'miss',
          typed,
          elapsedMs,
        };
        resultsRef.current.set(card.cardId, outcome);
        void recordFirstAttempt(card, 'miss', elapsedMs).catch((error) => {
          console.error('Could not save attempt', error);
        });
      }
    } else {
      const existing = resultsRef.current.get(card.cardId);
      if (existing && existing.retry !== 'miss') {
        resultsRef.current.set(card.cardId, { ...existing, retry: 'miss' });
      }
    }

    const element = inputRef.current;
    if (element) {
      element.value = '';
      element.focus();
    }
    triggerShake();
    if (autoPlayAudio) void playCurrent(card);
  }

  function complete(card: StudyCard, rawInput: string) {
    if (busyRef.current || phaseRef.current !== 'typing') return;
    busyRef.current = true;
    phaseRef.current = 'result';

    const elapsedMs = Math.max(0, Math.round(performance.now() - startRef.current));
    const typed = normalizeAnswer(rawInput);
    const existing = resultsRef.current.get(card.cardId);
    let status: 'correct' | 'miss' = 'correct';
    let displayMs = elapsedMs;
    let displayTyped: string | undefined;

    if (round === 1) {
      if (existing && existing.firstTry === 'miss') {
        status = 'miss';
        displayMs = existing.elapsedMs;
        displayTyped = existing.typed;
      } else if (!existing) {
        const outcome: CardOutcome = {
          card,
          firstTry: 'correct',
          typed,
          elapsedMs,
        };
        resultsRef.current.set(card.cardId, outcome);
        void recordFirstAttempt(card, 'correct', elapsedMs).catch((error) => {
          console.error('Could not save attempt', error);
        });
      }
    } else if (existing) {
      const retry = existing.retry === 'miss' ? 'miss' : 'correct';
      resultsRef.current.set(card.cardId, { ...existing, retry });
      if (retry === 'miss') {
        status = 'miss';
        displayMs = firstMissRef.current?.elapsedMs ?? elapsedMs;
        displayTyped = firstMissRef.current?.typed;
      }
    }

    if (inputRef.current) inputRef.current.readOnly = true;
    setResult({ status, elapsedMs: displayMs, typed: displayTyped });
    setPhaseValue('result');
    busyRef.current = false;
    if (autoPlayAudio) void playCurrent(card);
  }

  function handleInput(raw: string) {
    if (!current || phaseRef.current !== 'typing') return;
    const normalized = normalizeAnswer(raw);
    if (!normalized) return;

    const accepted = current.accepted;
    if (accepted.includes(normalized)) {
      complete(current, raw);
      return;
    }

    const isPrefix = accepted.some((reading) => reading.startsWith(normalized));
    if (isPrefix) return;

    // Let partial romaji through while wanakana converts it; reject once it cannot
    // become the reading.
    const romaji = wanakana.toRomaji(normalized).toLowerCase().replace(/\s+/g, '');
    const rawLower = raw.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    const pendingRomaji = accepted.some((reading) => {
      const readingRomaji = wanakana.toRomaji(reading).toLowerCase();
      return readingRomaji.startsWith(romaji) || readingRomaji.startsWith(rawLower);
    });
    if (pendingRomaji) return;

    registerWrong(current, raw);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (phaseRef.current !== 'typing') return;
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (!current || busyRef.current) return;
    const raw = inputRef.current?.value ?? '';
    const normalized = normalizeAnswer(raw);
    if (!normalized) return;
    if (current.accepted.includes(normalized)) {
      complete(current, raw);
      return;
    }
    registerWrong(current, raw);
  }

  function handleExit() {
    if (window.confirm('Leave this session? Attempts already logged stay in your local history.')) {
      onExit();
    }
  }

  function handlePlayAudio() {
    if (!current) return;
    void playCurrent(current);
  }

  if (!current) return null;

  const totalSteps = mainCards.length + retryCards.length;
  const stepNumber = Math.min(totalSteps, (round === 1 ? 0 : mainCards.length) + index + 1);
  const progress = totalSteps > 0 ? Math.round(((stepNumber - 1) / totalSteps) * 100) : 0;
  const reading = current.accepted[0] ?? '';
  const isRetry = round === 2;
  const isResult = phase === 'result' && result !== null;

  return (
    <div className="kl-shell pb-16 pt-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-medium">{isRetry ? 'Retry round' : 'Round 1'}</span>
            <span className="text-xs text-[var(--faint)]">
              {isRetry ? 'Retries do not change your suggested grade.' : 'Type the reading in romaji or kana.'}
            </span>
          </p>
          <button type="button" className="kl-btn kl-btn-ghost px-2.5! py-1.5! text-xs" onClick={handleExit}>
            <X size={14} />
            Exit
          </button>
        </div>

        <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--faint)]">
          <span>{isRetry ? 'Missed words' : 'Type the reading'}</span>
          <span className="tabular-nums">
            {stepNumber} / {totalSteps}
          </span>
        </div>
        <div
          className="kl-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={totalSteps}
          aria-valuenow={stepNumber}
        >
          <div className="kl-progress-bar" style={{ width: `${progress}%` }} />
        </div>

        <div className="kl-panel mt-6 px-5 py-9 text-center sm:px-10 sm:py-12">
          {isResult && result ? (
            <div key={`${round}-${index}-result`} className="animate-in" role="status" aria-live="polite">
              <h1 className="font-jp break-words text-[clamp(3.75rem,14vw,7rem)] font-semibold leading-[1.1] tracking-tight">
                {current.prompt}
              </h1>
              <p className="font-jp-sans mt-3 text-2xl font-semibold tracking-wide text-[var(--good)]">{reading}</p>
              {current.meaning && (
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--muted)]">{current.meaning}</p>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm">
                <span
                  className={`font-semibold ${
                    result.status === 'correct' ? 'text-[var(--good)]' : 'text-[var(--bad)]'
                  }`}
                >
                  {result.status === 'correct' ? 'Correct' : 'Missed'}
                </span>
                <span aria-hidden="true" className="text-[var(--faint)]">
                  ·
                </span>
                <span className="tabular-nums text-[var(--muted)]">{formatTime(result.elapsedMs)}</span>
                {result.status === 'miss' && result.typed && (
                  <span className="text-xs text-[var(--faint)]">
                    you typed <span className="font-jp-sans text-[var(--bad)]">{result.typed}</span>
                  </span>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  className="kl-btn kl-btn-ghost px-3! py-2! text-sm"
                  onClick={handlePlayAudio}
                  title="Play word audio"
                >
                  <Play size={15} />
                  Play audio
                </button>
                <button type="button" className="kl-btn kl-btn-primary kl-btn-lg" onClick={advance}>
                  Continue
                  <span className="kl-kbd">
                    <CornerDownLeft size={12} />
                  </span>
                </button>
              </div>

              <p className="mt-3 text-xs text-[var(--faint)]">
                {isRetry
                  ? 'Finished for this card.'
                  : result.status === 'miss'
                    ? 'Comes back in the retry round.'
                    : 'Press Enter to continue.'}
              </p>
            </div>
          ) : (
            <>
              <div
                key={`${round}-${index}-prompt`}
                className={`flex min-h-[7.5rem] items-center justify-center sm:min-h-[10rem] ${shake ? 'kl-shake' : ''}`}
              >
                <h1
                  className={`font-jp break-words text-[clamp(3.75rem,14vw,7rem)] font-semibold leading-[1.1] tracking-tight ${
                    shake ? 'text-[var(--bad)]' : ''
                  }`}
                >
                  {current.prompt}
                </h1>
              </div>

              <p id="typing-help" className="mt-3 text-sm text-[var(--muted)]">
                Romaji or kana <span className="mx-1 text-[var(--faint)]">·</span>
                <span className="kl-kbd">Enter</span> to check
              </p>
            </>
          )}

          <label htmlFor="reading-input" className="sr-only">
            Reading for {current.prompt}
          </label>
          <input
            ref={inputRef}
            id="reading-input"
            className={`kl-input mt-8 text-center ${isResult ? 'hidden' : ''} ${shake ? 'kl-shake' : ''}`}
            data-state={shake ? 'wrong' : undefined}
            type="text"
            inputMode="text"
            lang="ja"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            readOnly={isResult}
            placeholder="Type the reading"
            aria-describedby="typing-help"
            onInput={(event) => handleInput(event.currentTarget.value)}
            onKeyDown={handleKeyDown}
          />
        </div>

        <p className="mt-4 text-center text-xs text-[var(--faint)]">
          {mode === 'review'
            ? 'After typing, you rate each card and confirm before anything reaches Anki.'
            : 'Practice mode skips ratings; nothing is sent to Anki.'}
        </p>
      </div>
    </div>
  );
}
