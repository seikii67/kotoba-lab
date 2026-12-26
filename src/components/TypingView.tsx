import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import * as wanakana from 'wanakana';
import { CornerDownLeft, Play, X } from 'lucide-react';
import type { CardOutcome, Difficulty, SessionConfig, SoundProfileId, StudyCard } from '../types';
import { normalizeAnswer } from '../lib/text';
import { normalizeSentenceAnswer, sentenceHowToType } from '../lib/sentence';
import { stopWordAudio } from '../lib/audio';
import { playSoundCue } from '../lib/sounds';
import { recordFirstAttempt } from '../lib/db';
import SentenceText from './SentenceText';

type Phase = 'typing' | 'result';

interface ResultInfo {
  status: 'correct' | 'miss';
  elapsedMs: number;
  typed?: string;
}

interface Props {
  cards: StudyCard[];
  mode: SessionConfig['mode'];
  difficulty: Difficulty;
  soundEnabled: boolean;
  soundProfile: SoundProfileId;
  /** Show the answer after this many consecutive wrong tries; 0 disables. */
  autoRevealAfter: number;
  /** Milliseconds on a result before advancing automatically; 0 disables. */
  autoNextDelayMs: number;
  autoPlayAudio: boolean;
  onComplete: (outcomes: CardOutcome[]) => void;
  onExit: () => void;
  /** Play the word's audio. Receives candidate media filenames in preference order, plus fallback text for TTS. */
  playAudio?: (files: string[], fallbackText?: string) => Promise<void>;
}

const SHAKE_KEYFRAMES: Keyframe[] = [
  { transform: 'translateX(0)' },
  { transform: 'translateX(-8px)' },
  { transform: 'translateX(8px)' },
  { transform: 'translateX(-6px)' },
  { transform: 'translateX(6px)' },
  { transform: 'translateX(-3px)' },
  { transform: 'translateX(0)' },
];

function formatTime(ms: number): string {
  const seconds = ms / 1000;
  return `${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)}s`;
}

function normalizeForCard(card: StudyCard, raw: string): string {
  return card.kind === 'sentence' ? normalizeSentenceAnswer(raw) : normalizeAnswer(raw);
}

export default function TypingView({
  cards: mainCards,
  mode,
  difficulty,
  soundEnabled,
  soundProfile,
  autoRevealAfter,
  autoNextDelayMs,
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
  const [inputWrong, setInputWrong] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [result, setResult] = useState<ResultInfo | null>(null);

  const roundCards = round === 1 ? mainCards : retryCards;
  const current = roundCards[index];
  const resultsRef = useRef(new Map<number, CardOutcome>());
  const startRef = useRef(performance.now());
  const firstMissRef = useRef<{ elapsedMs: number; typed: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const autoAdvanceRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const phaseRef = useRef<Phase>('typing');
  const advanceRef = useRef<() => void>(() => {});
  const lastRawInputRef = useRef('');
  const wrongTryCountRef = useRef(0);

  function setPhaseValue(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function clearShakeTimer() {
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
  }

  function clearAutoAdvance() {
    if (autoAdvanceRef.current !== null) {
      window.clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }
  }

  useEffect(() => {
    const element = inputRef.current;
    if (!element) return;
    wanakana.bind(element);
    return () => wanakana.unbind(element);
  }, []);

  useEffect(() => {
    // A new card silences whatever the previous card was playing.
    stopWordAudio();
    const element = inputRef.current;
    clearAutoAdvance();
    clearShakeTimer();
    busyRef.current = false;
    phaseRef.current = 'typing';
    setPhase('typing');
    setResult(null);
    setShake(false);
    setInputWrong(false);
    setRevealed(false);
    firstMissRef.current = null;
    lastRawInputRef.current = '';
    wrongTryCountRef.current = 0;
    if (element) {
      element.value = '';
      element.readOnly = false;
      element.focus();
    }
    startRef.current = performance.now();
  }, [round, index]);

  useEffect(
    () => () => {
      clearShakeTimer();
      clearAutoAdvance();
      stopWordAudio();
    },
    [],
  );

  useEffect(() => {
    if (phase !== 'result') return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Enter') return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA')
      ) {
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
    stopWordAudio();
    try {
      const fallback =
        card.kind === 'sentence' ? (card.sentence?.text ?? card.prompt) : (card.accepted[0] ?? card.prompt);
      await playAudio(card.audio, fallback);
    } catch (error) {
      console.error('Could not play audio', error);
    }
  }

  function triggerShake() {
    clearShakeTimer();
    setShake(true);
    const options: KeyframeAnimationOptions = { duration: 280, easing: 'ease' };
    promptRef.current?.animate(SHAKE_KEYFRAMES, options);
    inputRef.current?.animate(SHAKE_KEYFRAMES, options);
    shakeTimerRef.current = window.setTimeout(() => {
      shakeTimerRef.current = null;
      setShake(false);
    }, 320);
  }

  function advance() {
    if (phaseRef.current !== 'result') return;
    stopWordAudio();
    clearAutoAdvance();
    clearShakeTimer();
    busyRef.current = false;
    phaseRef.current = 'typing';
    setPhase('typing');
    setResult(null);
    setShake(false);
    setInputWrong(false);
    setRevealed(false);
    lastRawInputRef.current = '';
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

  function recordWrong(card: StudyCard, rawInput: string) {
    const elapsedMs = Math.max(0, Math.round(performance.now() - startRef.current));
    const typed = normalizeForCard(card, rawInput);
    if (!firstMissRef.current) firstMissRef.current = { elapsedMs, typed };
    wrongTryCountRef.current += 1;
    if (autoRevealAfter > 0 && wrongTryCountRef.current >= autoRevealAfter) {
      setRevealed(true);
    }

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
  }

  function complete(card: StudyCard, rawInput: string) {
    if (busyRef.current || phaseRef.current !== 'typing') return;
    busyRef.current = true;
    phaseRef.current = 'result';

    const elapsedMs = Math.max(0, Math.round(performance.now() - startRef.current));
    const typed = normalizeForCard(card, rawInput);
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

    clearShakeTimer();
    clearAutoAdvance();
    if (inputRef.current) inputRef.current.readOnly = true;
    setShake(false);
    setInputWrong(false);
    setResult({ status, elapsedMs: displayMs, typed: displayTyped });
    setPhaseValue('result');
    busyRef.current = false;

    playSoundCue(soundProfile, difficulty, status === 'correct' ? 'correct' : 'wrong', soundEnabled);

    // Autoplay belongs to the result card flip — never to a wrong typing attempt.
    if (autoPlayAudio) void playCurrent(card);

    if (autoNextDelayMs > 0) {
      autoAdvanceRef.current = window.setTimeout(() => {
        autoAdvanceRef.current = null;
        advanceRef.current();
      }, autoNextDelayMs);
    }
  }

  function flip(card: StudyCard, rawInput: string) {
    const normalized = normalizeForCard(card, rawInput);
    if (normalized && card.accepted.includes(normalized)) {
      complete(card, rawInput);
      return;
    }
    recordWrong(card, rawInput);
    complete(card, rawInput);
  }

  function handleInput(raw: string) {
    if (!current || phaseRef.current !== 'typing' || busyRef.current) return;
    const changed = raw !== lastRawInputRef.current;
    lastRawInputRef.current = raw;
    const normalized = normalizeForCard(current, raw);
    if (!normalized) {
      setInputWrong(false);
      wrongTryCountRef.current = 0;
      return;
    }

    const accepted = current.accepted;
    if (accepted.includes(normalized)) {
      if (changed) playSoundCue(soundProfile, difficulty, 'key', soundEnabled);
      wrongTryCountRef.current = 0;
      complete(current, raw);
      return;
    }

    const isPrefix = accepted.some((reading) => reading.startsWith(normalized));
    if (isPrefix) {
      if (changed) playSoundCue(soundProfile, difficulty, 'key', soundEnabled);
      wrongTryCountRef.current = 0;
      setInputWrong(false);
      return;
    }

    // Let partial romaji through while wanakana converts it; reject once it cannot
    // become the reading.
    const romaji = wanakana.toRomaji(normalized).toLowerCase().replace(/\s+/g, '');
    const rawLower = raw.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    const pendingRomaji = accepted.some((reading) => {
      const readingRomaji = wanakana.toRomaji(reading).toLowerCase();
      return readingRomaji.startsWith(romaji) || readingRomaji.startsWith(rawLower);
    });
    if (pendingRomaji) {
      if (changed) playSoundCue(soundProfile, difficulty, 'key', soundEnabled);
      wrongTryCountRef.current = 0;
      setInputWrong(false);
      return;
    }

    recordWrong(current, raw);

    if (difficulty === 'master') {
      // Master: one wrong key fails the card immediately; complete plays the miss cue.
      complete(current, raw);
      return;
    }

    playSoundCue(soundProfile, difficulty, 'wrong', soundEnabled);

    if (difficulty === 'expert') {
      // Expert: clear the field so the word is retyped from the start.
      const element = inputRef.current;
      if (element) {
        element.value = '';
        element.focus();
      }
      setInputWrong(false);
    } else {
      // Normal: keep the wrong text visible in red so it can be edited.
      setInputWrong(true);
    }
    triggerShake();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (phaseRef.current !== 'typing') return;
    if (event.key !== 'Enter' && event.key !== 'Tab') return;
    if (event.key === 'Tab' && event.shiftKey) return;
    event.preventDefault();
    if (!current || busyRef.current) return;
    const raw = inputRef.current?.value ?? '';
    flip(current, raw);
  }

  function handleExit() {
    if (window.confirm('Leave this session? Attempts already logged stay in your local history.')) {
      stopWordAudio();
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
  const isSentence = current.kind === 'sentence' && Boolean(current.sentence);
  const displayReading = isSentence ? (current.sentence?.reading ?? '') : reading;
  const typingKey = current.accepted[0] ?? '';
  const howToType = typingKey ? sentenceHowToType(typingKey) : '';
  const isRetry = round === 2;
  const isResult = phase === 'result' && result !== null;
  const autoNextSeconds = autoNextDelayMs > 0 ? autoNextDelayMs / 1000 : 0;
  const showWrong = shake || inputWrong;
  const revealReading = isSentence ? (current.sentence?.reading || 'Reading not available') : (reading || '—');

  return (
    <div className="kl-shell pb-16 pt-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-medium">{isRetry ? 'Retry round' : 'Round 1'}</span>
            <span className="text-xs text-[var(--faint)]">
              {isRetry
                ? 'Retries do not change your suggested grade.'
                : isSentence
                  ? 'Type the sentence reading in romaji or kana.'
                  : 'Type the reading in romaji or kana.'}
            </span>
          </p>
          <button type="button" className="kl-btn kl-btn-ghost px-2.5! py-1.5! text-xs" onClick={handleExit}>
            <X size={14} />
            Exit
          </button>
        </div>

        <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--faint)]">
          <span>
            {isRetry ? (isSentence ? 'Missed sentences' : 'Missed words') : isSentence ? 'Type the sentence' : 'Type the reading'}
          </span>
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
              {isSentence ? (
                <div className="mx-auto max-w-xl">
                  {current.target && (
                    <p className="mb-1 text-xs font-medium uppercase tracking-wider text-[var(--faint)]">
                      Target ·{' '}
                      <span className="font-jp text-sm normal-case tracking-normal text-[var(--muted)]">
                        {current.target}
                      </span>
                    </p>
                  )}
                  <h1 className="kl-sentence font-jp break-words text-[clamp(1.35rem,3.6vw,2rem)] font-semibold tracking-tight">
                    <SentenceText segments={current.sentence!.segments} />
                  </h1>
                </div>
              ) : (
                <h1 className="font-jp break-words text-[clamp(3.75rem,14vw,7rem)] font-semibold leading-[1.1] tracking-tight">
                  {current.prompt}
                </h1>
              )}
              <p
                className={
                  isSentence
                    ? 'font-jp-sans mx-auto mt-4 max-w-xl break-words text-base font-medium leading-relaxed text-[var(--good)] sm:text-lg'
                    : 'font-jp-sans mt-3 text-2xl font-semibold tracking-wide text-[var(--good)]'
                }
              >
                {displayReading}
              </p>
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
              {howToType && (
                <p className="mt-2 text-xs text-[var(--faint)]">
                  How to type <span className="kl-howto break-all text-[var(--muted)]">{howToType}</span>
                </p>
              )}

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
                {autoNextDelayMs > 0 ? (
                  <>
                    Next card in {autoNextSeconds}s — press Enter or Continue to move now.
                    {result.status === 'miss' && !isRetry && ' Comes back in the retry round.'}
                  </>
                ) : result.status === 'correct' ? (
                  'Press Enter or Continue for the next card.'
                ) : isRetry ? (
                  'Finished for this card.'
                ) : (
                  'Comes back in the retry round.'
                )}
              </p>
            </div>
          ) : (
            <>
              <div
                key={`${round}-${index}-prompt`}
                ref={promptRef}
                className="flex min-h-[7.5rem] flex-col items-center justify-center gap-2 sm:min-h-[10rem]"
              >
                {isSentence ? (
                  <>
                    {current.target && (
                      <p className="text-xs font-medium uppercase tracking-wider text-[var(--faint)]">
                        Target ·{' '}
                        <span className="font-jp text-sm normal-case tracking-normal text-[var(--muted)]">
                          {current.target}
                        </span>
                      </p>
                    )}
                    <h1
                      className={`kl-sentence font-jp max-w-xl break-words text-[clamp(1.45rem,4.2vw,2.35rem)] font-semibold tracking-tight ${
                        showWrong ? 'text-[var(--bad)]' : ''
                      }`}
                    >
                      <SentenceText segments={current.sentence!.segments} />
                    </h1>
                  </>
                ) : (
                  <h1
                    className={`font-jp break-words text-[clamp(3.75rem,14vw,7rem)] font-semibold leading-[1.1] tracking-tight ${
                      showWrong ? 'text-[var(--bad)]' : ''
                    }`}
                  >
                    {current.prompt}
                  </h1>
                )}
              </div>

              <p id="typing-help" className="mt-3 text-sm text-[var(--muted)]">
                Romaji or kana <span className="mx-1 text-[var(--faint)]">·</span>
                <span className="kl-kbd">Enter</span> or <span className="kl-kbd">Tab</span> to flip the card
              </p>
            </>
          )}

          <label htmlFor="reading-input" className="sr-only">
            {isSentence ? `Reading for sentence ${current.prompt}` : `Reading for ${current.prompt}`}
          </label>
          <input
            ref={inputRef}
            id="reading-input"
            className={`kl-input mt-8 text-center ${isSentence ? 'kl-input-sentence' : ''} ${isResult ? 'hidden' : ''}`}
            data-state={showWrong ? 'wrong' : undefined}
            type="text"
            inputMode="text"
            lang="ja"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            readOnly={isResult}
            placeholder={isSentence ? 'Type the sentence reading' : 'Type the reading'}
            aria-describedby={revealed ? 'typing-help reveal-panel' : 'typing-help'}
            onInput={(event) => handleInput(event.currentTarget.value)}
            onKeyDown={handleKeyDown}
          />

          {revealed && !isResult && (
            <div
              id="reveal-panel"
              className="kl-reveal animate-in mt-5 text-left"
              role="status"
              aria-live="polite"
            >
              <p className="kl-reveal-title">Answer revealed</p>
              <dl className="mt-2 grid gap-x-5 gap-y-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <div>
                  <dt>Reading</dt>
                  <dd className="font-jp-sans break-words">{revealReading}</dd>
                </div>
                <div>
                  <dt>How to type</dt>
                  <dd className="kl-howto break-all">{howToType || '—'}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt>Definition</dt>
                  <dd>{current.meaning || 'No definition saved for this card.'}</dd>
                </div>
              </dl>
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
