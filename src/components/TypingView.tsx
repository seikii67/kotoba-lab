import { useCallback, useEffect, useRef, useState } from 'react';
import * as wanakana from 'wanakana';
import { Check, CornerDownLeft, X } from 'lucide-react';
import type { CardOutcome, FirstTry, SessionConfig, StudyCard } from '../types';
import { compareKana, isHiraganaReading, normalizeAnswer } from '../lib/text';
import { recordFirstAttempt } from '../lib/db';

type Phase = 'typing' | 'correct' | 'wrong';

interface Props {
  cards: StudyCard[];
  mode: SessionConfig['mode'];
  onComplete: (outcomes: CardOutcome[]) => void;
  onExit: () => void;
}

function KanaDiff({ typed, expected }: { typed: string; expected: string }) {
  const diff = compareKana(typed, expected);
  return (
    <div className="font-jp-sans text-2xl font-semibold tracking-wide">
      {diff.typed.length === 0 ? (
        <span className="text-[var(--faint)]">—</span>
      ) : (
        diff.typed.map((entry, index) => (
          <span key={`${entry.ch}-${index}`} className={entry.ok ? 'text-[var(--good)]' : 'text-[var(--bad)]'}>
            {entry.ch}
          </span>
        ))
      )}
    </div>
  );
}

export default function TypingView({ cards: mainCards, mode, onComplete, onExit }: Props) {
  const [round, setRound] = useState<1 | 2>(1);
  const [retryCards, setRetryCards] = useState<StudyCard[]>([]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('typing');
  const [typed, setTyped] = useState('');
  const [pending, setPending] = useState<{ elapsedMs: number; typed: string } | null>(null);

  const roundCards = round === 1 ? mainCards : retryCards;
  const current = roundCards[index];
  const resultsRef = useRef(new Map<number, CardOutcome>());
  const startRef = useRef(performance.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    const element = inputRef.current;
    if (!element) return;
    wanakana.bind(element);
    return () => wanakana.unbind(element);
  }, []);

  useEffect(() => {
    const element = inputRef.current;
    busyRef.current = false;
    setPhase('typing');
    setPending(null);
    setTyped('');
    if (element) {
      element.value = '';
      element.readOnly = false;
      element.focus();
    }
    startRef.current = performance.now();
  }, [round, index]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const finish = useCallback(() => {
    const ordered = mainCards
      .map((card) => resultsRef.current.get(card.cardId))
      .filter((outcome): outcome is CardOutcome => Boolean(outcome));
    onComplete(ordered);
  }, [mainCards, onComplete]);

  const advance = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    busyRef.current = false;
    setPhase('typing');
    setPending(null);
    setTyped('');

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
  }, [finish, index, mainCards, round, roundCards.length]);

  async function submit(correct: boolean, rawInput: string) {
    if (!current || phase !== 'typing' || busyRef.current) return;
    busyRef.current = true;

    const elapsedMs = Math.max(0, Math.round(performance.now() - startRef.current));
    const cleanTyped = normalizeAnswer(rawInput);

    if (correct) {
      if (round === 1) {
        const outcome: CardOutcome = { card: current, firstTry: 'correct', typed: cleanTyped, elapsedMs };
        resultsRef.current.set(current.cardId, outcome);
        try {
          await recordFirstAttempt(current, 'correct', elapsedMs);
        } catch (error) {
          console.error('Could not save attempt', error);
        }
      } else {
        const existing = resultsRef.current.get(current.cardId);
        if (existing) resultsRef.current.set(current.cardId, { ...existing, retry: 'correct' });
      }

      setTyped(cleanTyped);
      setPhase('correct');
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        advance();
      }, 520);
      return;
    }

    if (round === 2) {
      const existing = resultsRef.current.get(current.cardId);
      if (existing) resultsRef.current.set(current.cardId, { ...existing, retry: 'miss' });
    }

    busyRef.current = false;
    setTyped(cleanTyped);
    setPending({ elapsedMs, typed: cleanTyped });
    setPhase('wrong');
    inputRef.current?.focus();
  }

  function handleInput(raw: string) {
    if (!current || phase !== 'typing') return;
    setTyped(raw);
    const normalized = normalizeAnswer(raw);
    if (!normalized) return;

    const accepted = current.accepted;
    if (accepted.includes(normalized)) {
      void submit(true, raw);
      return;
    }

    const minLength = Math.min(...accepted.map((reading) => reading.length));
    const stuck = isHiraganaReading(normalized) && normalized.length >= minLength;
    if (stuck && !accepted.some((reading) => reading.startsWith(normalized))) {
      void submit(false, raw);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (phase === 'typing') {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (!current || busyRef.current) return;
      const raw = inputRef.current?.value ?? typed;
      const normalized = normalizeAnswer(raw);
      if (!normalized) return;
      void submit(current.accepted.includes(normalized), raw);
      return;
    }

    if (phase !== 'wrong') return;
    if (event.key === 'Enter') {
      event.preventDefault();
      void resolveWrong(false);
    } else if (round === 1 && (event.key === 't' || event.key === 'T')) {
      event.preventDefault();
      void resolveWrong(true);
    }
  }

  async function resolveWrong(asTypo: boolean) {
    if (!current || phase !== 'wrong' || busyRef.current) return;
    busyRef.current = true;

    if (round === 1 && pending) {
      const firstTry: FirstTry = asTypo ? 'typo' : 'miss';
      const outcome: CardOutcome = {
        card: current,
        firstTry,
        typed: pending.typed,
        elapsedMs: pending.elapsedMs,
      };
      resultsRef.current.set(current.cardId, outcome);
      try {
        await recordFirstAttempt(current, firstTry, pending.elapsedMs);
      } catch (error) {
        console.error('Could not save attempt', error);
      }
    }

    advance();
  }

  if (!current) return null;

  const totalSteps = mainCards.length + retryCards.length;
  const stepNumber = Math.min(totalSteps, (round === 1 ? 0 : mainCards.length) + index + 1);
  const progress = totalSteps > 0 ? Math.round(((stepNumber - 1) / totalSteps) * 100) : 0;
  const reading = current.accepted[0] ?? '';
  const isRetry = round === 2;

  function handleExit() {
    if (window.confirm('Leave this session? Attempts already logged stay in your local history.')) {
      onExit();
    }
  }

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
          <div
            key={`${round}-${index}`}
            className="flex min-h-[7.5rem] items-center justify-center sm:min-h-[10rem]"
          >
            <h1 className="font-jp break-words text-[clamp(3.75rem,14vw,7rem)] font-semibold leading-[1.1] tracking-tight">
              {current.prompt}
            </h1>
          </div>

          <label htmlFor="reading-input" className="sr-only">
            Reading for {current.prompt}
          </label>
          <input
            ref={inputRef}
            id="reading-input"
            className="kl-input mt-8 text-center"
            data-state={phase === 'typing' ? undefined : phase}
            type="text"
            inputMode="text"
            lang="ja"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            readOnly={phase !== 'typing'}
            placeholder="Type the reading"
            aria-describedby="typing-help"
            onInput={(event) => handleInput(event.currentTarget.value)}
            onKeyDown={handleKeyDown}
          />

          {phase === 'typing' && (
            <p id="typing-help" className="mt-3 text-sm text-[var(--muted)]">
              Romaji or kana <span className="mx-1 text-[var(--faint)]">·</span>
              <span className="kl-kbd">Enter</span> to check
            </p>
          )}

          {phase === 'correct' && (
            <p
              className="animate-in mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--good)]"
              role="status"
              aria-live="polite"
            >
              <Check size={16} strokeWidth={2.5} />
              {isRetry ? 'Got it on the retry' : 'Correct'}
            </p>
          )}

          {phase === 'wrong' && pending && (
            <div
              className="animate-in mt-8 border-t border-[var(--line)] pt-6 text-left"
              role="status"
              aria-live="polite"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="kl-label">Correct reading</p>
                  <p className="font-jp-sans text-2xl font-semibold tracking-wide text-[var(--good)]">{reading}</p>
                </div>
                <div>
                  <p className="kl-label">You typed</p>
                  <KanaDiff typed={pending.typed} expected={reading} />
                </div>
              </div>

              {current.meaning && (
                <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">
                  <span className="font-jp font-semibold text-[var(--text)]">{current.prompt}</span>
                  <span className="mx-1.5 text-[var(--faint)]">—</span>
                  {current.meaning}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button type="button" className="kl-btn kl-btn-primary" onClick={() => void resolveWrong(false)}>
                  Continue
                  <span className="kl-kbd">
                    <CornerDownLeft size={12} />
                  </span>
                </button>
                {!isRetry && (
                  <button
                    type="button"
                    className="kl-btn"
                    onClick={() => void resolveWrong(true)}
                    title="Do not count this as a miss or retry it"
                  >
                    I knew it — typo
                    <span className="kl-kbd">T</span>
                  </button>
                )}
                <span className="ml-auto text-xs text-[var(--faint)]">
                  {isRetry ? 'Finished for this card.' : 'Comes back in the retry round.'}
                </span>
              </div>
            </div>
          )}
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
