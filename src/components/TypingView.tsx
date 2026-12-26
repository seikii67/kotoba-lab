import { useCallback, useEffect, useRef, useState } from 'react';
import * as wanakana from 'wanakana';
import { ArrowLeft, Check, CornerDownLeft, X } from 'lucide-react';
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
          <span key={`${entry.ch}-${index}`} className={entry.ok ? 'text-[var(--mint)]' : 'text-[var(--danger)]'}>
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
    <div className="kl-shell pb-20 pt-3 sm:pt-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`kl-chip ${isRetry ? 'kl-chip-warn' : 'kl-chip-info'}`}>
              {isRetry ? 'Round 2 · Retry' : 'Round 1 · First pass'}
            </span>
            <span className="text-xs text-[var(--faint)]">
              {isRetry ? 'Retries do not change your suggested grade.' : mode === 'practice' ? 'Practice · Anki stays untouched' : 'Review · rate at the end'}
            </span>
          </div>
          <button type="button" className="kl-btn kl-btn-ghost !px-3 !py-2 text-xs" onClick={handleExit}>
            <X size={15} />
            Exit
          </button>
        </div>

        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--faint)]">
          <span>
            {isRetry ? 'Missed words' : 'Type the reading'}
          </span>
          <span className="tabular-nums">
            {stepNumber} / {totalSteps}
          </span>
        </div>
        <div className="kl-progress" role="progressbar" aria-valuemin={0} aria-valuemax={totalSteps} aria-valuenow={stepNumber}>
          <div className="kl-progress-bar" style={{ width: `${progress}%` }} />
        </div>

        <div className="kl-panel mt-7 overflow-hidden px-5 py-8 sm:px-10 sm:py-11">
          <div className="mx-auto max-w-xl text-center">
            <p className="kl-eyebrow mb-5">{isRetry ? 'One more try' : 'How do you read this?'}</p>
            {/* Keyed so the entrance animation replays per card without remounting the input. */}
            <div
              key={`${round}-${index}`}
              className="animate-rise mb-8 flex min-h-[8.5rem] items-center justify-center sm:min-h-[11rem]"
            >
              <h1 className="font-jp break-words text-[clamp(4.2rem,15vw,8rem)] font-semibold leading-[1.12] tracking-tight text-[#fff9ef]">
                {current.prompt}
              </h1>
            </div>

            <label htmlFor="reading-input" className="sr-only">
              Reading for {current.prompt}
            </label>
            <input
              ref={inputRef}
              id="reading-input"
              className={`kl-input text-center ${phase === 'wrong' ? 'animate-shake' : ''}`}
              data-state={phase === 'typing' ? undefined : phase}
              type="text"
              inputMode="text"
              lang="ja"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              readOnly={phase !== 'typing'}
              placeholder="reading..."
              aria-describedby="typing-help"
              onInput={(event) => handleInput(event.currentTarget.value)}
              onKeyDown={handleKeyDown}
            />

            {phase === 'typing' && (
              <p id="typing-help" className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-[var(--muted)]">
                Type in romaji or kana
                <span className="text-[var(--faint)]">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="kl-kbd">Enter</span> to check
                </span>
              </p>
            )}

            {phase === 'correct' && (
              <div className="animate-pop mt-5 flex flex-col items-center gap-1.5" role="status" aria-live="polite">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--mint)]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--mint-soft)]">
                    <Check size={15} strokeWidth={2.5} />
                  </span>
                  {isRetry ? 'Got it on the retry' : 'Correct'}
                </div>
                <p className="font-jp-sans text-lg text-[var(--text)]">{reading}</p>
              </div>
            )}
          </div>

          {phase === 'wrong' && pending && (
            <div
              className="animate-rise mx-auto mt-7 max-w-2xl rounded-2xl border border-[rgba(241,142,128,0.24)] bg-[rgba(241,142,128,0.06)] p-5 text-left sm:p-6"
              role="status"
              aria-live="polite"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <span className="kl-chip kl-chip-bad">Not quite</span>
                <span className="text-xs text-[var(--muted)]">
                  {isRetry ? 'This one is finished for today.' : 'This card will come back in Round 2.'}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="kl-label">Correct reading</p>
                  <p className="font-jp-sans mt-1 text-3xl font-semibold tracking-wide text-[#fff9ef]">{reading}</p>
                </div>
                <div>
                  <p className="kl-label">You typed</p>
                  <div className="mt-1">
                    <KanaDiff typed={pending.typed} expected={reading} />
                  </div>
                </div>
              </div>

              {current.meaning && (
                <p className="mt-4 border-t border-[var(--border)] pt-4 text-sm leading-relaxed text-[var(--muted)]">
                  <span className="font-semibold text-[var(--text)]">{current.prompt}</span>
                  <span className="mx-2 text-[var(--faint)]">—</span>
                  {current.meaning}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button type="button" className="kl-btn kl-btn-primary" onClick={() => void resolveWrong(false)}>
                  Continue
                  <span className="kl-kbd !border-black/15 !bg-black/10 !text-[var(--accent-ink)]">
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
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 text-xs text-[var(--faint)]">
          <span className="inline-flex items-center gap-1.5">
            <ArrowLeft size={13} />
            Misses come back once, at the end.
          </span>
          <span className="hidden sm:inline">{current.deckName}</span>
        </div>
      </div>
    </div>
  );
}
