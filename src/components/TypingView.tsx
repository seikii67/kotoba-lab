import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import * as wanakana from 'wanakana';
import { CornerDownLeft, Play, X } from 'lucide-react';
import type {
  CardOutcome,
  Difficulty,
  SessionConfig,
  SoundProfileId,
  StatRecord,
  StudyCard,
  TypingProgress,
} from '../types';
import { normalizeAnswer } from '../lib/text';
import { normalizeSentenceAnswer, sentenceHowToType } from '../lib/sentence';
import { stopWordAudio } from '../lib/audio';
import { playSoundCue } from '../lib/sounds';
import { recordFirstAttemptWithPrevious, restoreStat } from '../lib/db';
import { jishoUrl } from '../lib/jisho';
import SentenceText from './SentenceText';

type Phase = 'typing' | 'result';
type ResultStatus = 'correct' | 'miss' | 'typo';

interface ResultInfo {
  status: ResultStatus;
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
  /** Play the card audio as soon as the card appears. */
  listenFirst?: boolean;
  /** Resume point for a snapshotted session. */
  initial?: TypingProgress;
  /** Called whenever position or recorded outcomes change, for crash recovery. */
  onProgress?: (progress: TypingProgress) => void;
  /** Toggle the persisted sound setting (Alt+M). */
  onToggleSound?: () => void;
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

function resultLabel(status: ResultStatus): string {
  if (status === 'correct') return 'Correct';
  if (status === 'miss') return 'Missed';
  return 'Typo';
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
  listenFirst = false,
  initial,
  onProgress,
  onToggleSound,
  onComplete,
  onExit,
  playAudio,
}: Props) {
  const [round, setRound] = useState<1 | 2>(initial?.round ?? 1);
  const [retryCards, setRetryCards] = useState<StudyCard[]>(initial?.retryCards ?? []);
  const [index, setIndex] = useState(initial?.index ?? 0);
  const [phase, setPhase] = useState<Phase>('typing');
  const [shake, setShake] = useState(false);
  const [inputWrong, setInputWrong] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [result, setResult] = useState<ResultInfo | null>(null);
  const [resultStreak, setResultStreak] = useState(0);
  const [barProgress, setBarProgress] = useState(0);
  const barProgressRef = useRef(0);
  const cleanTimesRef = useRef<number[]>([]);

  const roundCards = round === 1 ? mainCards : retryCards;
  const current = roundCards[Math.min(index, Math.max(0, roundCards.length - 1))];
  const totalSteps = mainCards.length + retryCards.length;
  const stepNumber = Math.min(totalSteps, (round === 1 ? 0 : mainCards.length) + index + 1);
  const targetProgress = totalSteps > 0 ? Math.round(((stepNumber - 1) / totalSteps) * 100) : 0;
  const retryMilestone = totalSteps > 0 && retryCards.length > 0 ? (mainCards.length / totalSteps) * 100 : null;
  const resultsRef = useRef(new Map<number, CardOutcome>());
  if (initial) {
    for (const outcome of initial.outcomes ?? []) resultsRef.current.set(outcome.card.cardId, outcome);
  }
  const startRef = useRef(performance.now());
  const firstMissRef = useRef<{ elapsedMs: number; typed: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const autoAdvanceRef = useRef<number | null>(null);
  const autoNextRemainingRef = useRef(0);
  const autoNextStartedRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const phaseRef = useRef<Phase>('typing');
  const advanceRef = useRef<() => void>(() => {});
  const lastRawInputRef = useRef('');
  const wrongTryCountRef = useRef(0);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const listRef = useRef({ round, index, retryCards, mainCards });
  listRef.current = { round, index, retryCards, mainCards };
  const lastFinalizedRef = useRef<{
    cardId: number;
    promise: Promise<{ previous: StatRecord | undefined }>;
  } | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const listenFirstRef = useRef(listenFirst);
  listenFirstRef.current = listenFirst;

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

  function cancelAutoAdvance() {
    if (autoAdvanceRef.current !== null) {
      window.clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }
    autoNextRemainingRef.current = 0;
    autoNextStartedRef.current = null;
  }

  function emitProgress(roundVal: number, indexVal: number, retryVal: StudyCard[]) {
    const list = listRef.current.mainCards;
    const outcomes = list
      .map((card) => resultsRef.current.get(card.cardId))
      .filter((outcome): outcome is CardOutcome => Boolean(outcome));
    onProgressRef.current?.({
      round: roundVal === 2 ? 2 : 1,
      index: indexVal,
      retryCards: retryVal,
      outcomes,
    });
  }

  function scheduleAutoAdvance(ms: number) {
    if (ms <= 0) return;
    autoNextRemainingRef.current = ms;
    autoNextStartedRef.current = Date.now();
    autoAdvanceRef.current = window.setTimeout(() => {
      autoAdvanceRef.current = null;
      autoNextStartedRef.current = null;
      autoNextRemainingRef.current = 0;
      advanceRef.current();
    }, ms);
  }

  function pauseAutoAdvance() {
    if (autoAdvanceRef.current === null) return;
    window.clearTimeout(autoAdvanceRef.current);
    autoAdvanceRef.current = null;
    const started = autoNextStartedRef.current;
    if (started !== null) {
      autoNextRemainingRef.current = Math.max(0, autoNextRemainingRef.current - (Date.now() - started));
    }
    autoNextStartedRef.current = null;
  }

  function resumeAutoAdvance() {
    if (phaseRef.current !== 'result' || autoAdvanceRef.current !== null) return;
    if (document.visibilityState === 'hidden') return;
    const remaining = autoNextRemainingRef.current;
    if (remaining <= 0) return;
    autoNextStartedRef.current = Date.now();
    autoAdvanceRef.current = window.setTimeout(() => {
      autoAdvanceRef.current = null;
      autoNextStartedRef.current = null;
      autoNextRemainingRef.current = 0;
      advanceRef.current();
    }, remaining);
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
    cancelAutoAdvance();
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
    if (listenFirstRef.current && current) {
      void playCurrent(current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, index]);

  useEffect(
    () => () => {
      clearShakeTimer();
      cancelAutoAdvance();
      stopWordAudio();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Let the progress fill pause a beat at the halfway mark before carrying on.
  useEffect(() => {
    if (targetProgress >= 50 && barProgressRef.current < 50) {
      barProgressRef.current = 50;
      setBarProgress(50);
      const timer = window.setTimeout(() => {
        barProgressRef.current = targetProgress;
        setBarProgress(targetProgress);
      }, 120);
      return () => window.clearTimeout(timer);
    }
    barProgressRef.current = targetProgress;
    setBarProgress(targetProgress);
    return undefined;
  }, [targetProgress]);

  // Auto-next waits while the tab is hidden or the window loses focus.
  useEffect(() => {
    function onVisibility() {
      if (document.visibilityState === 'hidden') pauseAutoAdvance();
      else resumeAutoAdvance();
    }
    window.addEventListener('blur', pauseAutoAdvance);
    window.addEventListener('focus', resumeAutoAdvance);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', pauseAutoAdvance);
      window.removeEventListener('focus', resumeAutoAdvance);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase !== 'result') return;
    function onKeyDown(event: KeyboardEvent) {
      // The Enter that flipped the card into this result already did its job;
      // don't let the same keypress advance straight past the revealed answer.
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      const typingInField =
        target &&
        (target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA');
      if (event.key === 'Enter') {
        if (typingInField) return;
        event.preventDefault();
        advanceRef.current();
        return;
      }
      if (
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === 'p' &&
        !typingInField
      ) {
        event.preventDefault();
        if (current) void playCurrent(current);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, current]);

  // Typing shortcuts: Alt combos leave letter input untouched.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleExit();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        void undoLast();
        return;
      }
      if (event.altKey && event.code === 'KeyP') {
        event.preventDefault();
        if (event.shiftKey) stopWordAudio();
        else if (current) void playCurrent(current);
        return;
      }
      if (event.altKey && !event.shiftKey && event.code === 'KeyM') {
        event.preventDefault();
        onToggleSound?.();
        return;
      }
      if (event.altKey && !event.shiftKey && event.code === 'KeyT') {
        event.preventDefault();
        if (current && phaseRef.current === 'typing') completeAsTypo(current);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, onToggleSound]);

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

  function finalizeCurrent(card: StudyCard, roundNow: 1 | 2) {
    if (roundNow !== 1) return;
    const outcome = resultsRef.current.get(card.cardId);
    if (!outcome) return;
    const promise = recordFirstAttemptWithPrevious(card, outcome.firstTry, outcome.elapsedMs)
      .then(({ previous }) => ({ previous }))
      .catch((error) => {
        console.error('Could not save attempt', error);
        return { previous: undefined };
      });
    lastFinalizedRef.current = { cardId: card.cardId, promise };
  }

  function advance() {
    if (phaseRef.current !== 'result') return;
    const roundNow = round;
    const card = current;
    const nextIndex = index + 1;
    stopWordAudio();
    cancelAutoAdvance();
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
    if (card) finalizeCurrent(card, roundNow);

    if (nextIndex < roundCards.length) {
      setIndex(nextIndex);
      emitProgress(roundNow, nextIndex, retryCards);
      return;
    }

    if (roundNow === 1) {
      const missed = mainCards.filter((cardItem) => resultsRef.current.get(cardItem.cardId)?.firstTry === 'miss');
      if (missed.length > 0) {
        setRetryCards(missed);
        setRound(2);
        setIndex(0);
        emitProgress(2, 0, missed);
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
      if (!existing || existing.firstTry !== 'typo') {
        if (!existing) {
          const outcome: CardOutcome = {
            card,
            firstTry: 'miss',
            typed,
            elapsedMs,
          };
          resultsRef.current.set(card.cardId, outcome);
        }
      }
    } else {
      const existing = resultsRef.current.get(card.cardId);
      if (existing && existing.retry !== 'miss') {
        resultsRef.current.set(card.cardId, { ...existing, retry: 'miss' });
      }
    }
    emitProgress(round, index, retryCards);
  }

  function showResult(card: StudyCard, status: ResultStatus, elapsedMs: number, typed?: string, velocity = 0) {
    clearShakeTimer();
    cancelAutoAdvance();
    if (inputRef.current) inputRef.current.readOnly = true;
    setShake(false);
    setInputWrong(false);
    setResult({ status, elapsedMs, typed });
    setResultStreak((previous) => {
      if (status === 'miss') return 0;
      if (status === 'correct') return previous + 1;
      return previous;
    });
    setPhaseValue('result');
    busyRef.current = false;

    playSoundCue(
      soundProfile,
      difficulty,
      status === 'miss' ? 'wrong' : 'correct',
      soundEnabled,
      status === 'correct' ? velocity : 0,
    );

    // The result card flip owns autoplay; wrong typing attempts never play it.
    if (autoPlayAudio) void playCurrent(card);

    if (autoNextDelayMs > 0) scheduleAutoAdvance(autoNextDelayMs);
    emitProgress(round, index, retryCards);
  }

  function complete(card: StudyCard, rawInput: string) {
    if (busyRef.current || phaseRef.current !== 'typing') return;
    busyRef.current = true;
    phaseRef.current = 'result';

    const elapsedMs = Math.max(0, Math.round(performance.now() - startRef.current));
    const typed = normalizeForCard(card, rawInput);
    const existing = resultsRef.current.get(card.cardId);
    let status: ResultStatus = 'correct';
    let displayMs = elapsedMs;
    let displayTyped: string | undefined;
    let velocity = 0;

    if (round === 1) {
      if (existing && existing.firstTry === 'miss') {
        status = 'miss';
        displayMs = existing.elapsedMs;
        displayTyped = existing.typed;
      } else if (existing && existing.firstTry === 'typo') {
        status = 'typo';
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
        const history = cleanTimesRef.current;
        if (history.length > 0) {
          const average = history.reduce((sum, value) => sum + value, 0) / history.length;
          if (average > 0) velocity = Math.max(-1, Math.min(1, (average - elapsedMs) / average));
        }
        history.push(elapsedMs);
        if (history.length > 8) history.shift();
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

    showResult(card, status, displayMs, displayTyped, velocity);
  }

  /** Alt+T: the miss was a keyboard slip. Record it as a typo, never a miss, and show the answer. */
  function completeAsTypo(card: StudyCard) {
    if (busyRef.current || phaseRef.current !== 'typing') return;
    busyRef.current = true;
    phaseRef.current = 'result';
    const elapsedMs = Math.max(0, Math.round(performance.now() - startRef.current));
    const raw = inputRef.current?.value ?? '';
    const typed = normalizeForCard(card, raw);
    const existing = resultsRef.current.get(card.cardId);
    const displayMs = existing?.elapsedMs ?? elapsedMs;
    resultsRef.current.set(card.cardId, { card, firstTry: 'typo', typed, elapsedMs: displayMs });
    showResult(card, 'typo', displayMs, typed);
  }

  /** Ctrl+Z: on a result, reopen that card; on the next blank card, bring the last card back. */
  async function undoLast() {
    if (busyRef.current && phaseRef.current === 'typing') return;
    if (phaseRef.current === 'result') {
      const card = current;
      if (!card) return;
      stopWordAudio();
      cancelAutoAdvance();
      clearShakeTimer();
      const existing = resultsRef.current.get(card.cardId);
      if (round === 2 && existing) {
        const { retry: _retry, ...restored } = existing;
        resultsRef.current.set(card.cardId, restored);
      } else {
        resultsRef.current.delete(card.cardId);
      }
      if (result?.status === 'correct') setResultStreak((previous) => Math.max(0, previous - 1));
      busyRef.current = false;
      phaseRef.current = 'typing';
      setPhase('typing');
      setResult(null);
      setShake(false);
      setInputWrong(false);
      setRevealed(false);
      wrongTryCountRef.current = 0;
      lastRawInputRef.current = '';
      firstMissRef.current = null;
      const element = inputRef.current;
      if (element) {
        element.value = '';
        element.readOnly = false;
        element.focus();
      }
      startRef.current = performance.now();
      emitProgress(round, index, retryCards);
      return;
    }

    // Only step back from a card where nothing has been typed yet.
    const typedNow = inputRef.current?.value ?? '';
    if (typedNow.length > 0) return;
    if (round === 1 && index === 0) return;

    let prevRound: 1 | 2 = round;
    let prevIndex = index - 1;
    let prevRetry = retryCards;
    if (round === 2 && index === 0) {
      if (mainCards.length === 0) return;
      prevRound = 1;
      prevIndex = mainCards.length - 1;
      prevRetry = [];
    }
    const prevCard = (prevRound === 1 ? mainCards : prevRetry)[prevIndex];
    if (!prevCard) return;

    const finalized = lastFinalizedRef.current;
    if (prevRound === 1 && finalized && finalized.cardId === prevCard.cardId) {
      const { previous } = await finalized.promise;
      try {
        await restoreStat(prevCard.cardId, previous);
      } catch (error) {
        console.error('Could not restore attempt', error);
      }
      lastFinalizedRef.current = null;
    }

    const existing = resultsRef.current.get(prevCard.cardId);
    if (prevRound === 2 && existing) {
      const { retry: _retry, ...restored } = existing;
      resultsRef.current.set(prevCard.cardId, restored);
    } else {
      resultsRef.current.delete(prevCard.cardId);
    }
    stopWordAudio();
    busyRef.current = false;
    if (prevRound === 1 && prevRetry.length === 0 && round === 2) {
      setRetryCards([]);
      setRound(1);
    }
    setIndex(prevIndex);
    emitProgress(prevRound, prevIndex, prevRetry);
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
    const revealKey = event.key === 'Enter' || event.key === 'Tab' || event.key === ' ';
    if (!revealKey) return;
    if (event.key === 'Tab' && event.shiftKey) return;
    // IME conversion uses Space/Enter; let the composition finish before revealing.
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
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
  const recovered = isRetry
    ? retryCards.filter((card) => resultsRef.current.get(card.cardId)?.retry === 'correct').length
    : 0;
  const glowActive = isResult && result?.status === 'correct';

  return (
    <div className="kl-shell pb-16 pt-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-medium">
              {isRetry ? `${recovered} of ${retryCards.length} recovered` : 'Round 1'}
            </span>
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
          <div className="kl-progress-bar" style={{ width: `${barProgress}%` }} />
          {retryMilestone !== null && (
            <span
              className="kl-progress-tick"
              style={{ left: `${retryMilestone}%` }}
              aria-hidden="true"
            />
          )}
        </div>

        <div
          className={`kl-panel mt-6 px-5 py-9 text-center sm:px-10 sm:py-12 ${glowActive ? 'kl-panel-glow' : ''}`}
          data-streak={glowActive ? Math.min(resultStreak, 5) : undefined}
        >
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
                    result.status === 'correct'
                      ? 'text-[var(--good)]'
                      : result.status === 'typo'
                        ? 'text-[var(--warn)]'
                        : 'text-[var(--bad)]'
                  }`}
                >
                  {resultLabel(result.status)}
                </span>
                <span aria-hidden="true" className="text-[var(--faint)]">
                  ·
                </span>
                <span className="tabular-nums text-[var(--muted)]">{formatTime(result.elapsedMs)}</span>
                {result.status !== 'correct' && result.typed && (
                  <span className="text-xs text-[var(--faint)]">
                    you typed <span className="font-jp-sans text-[var(--bad)]">{result.typed}</span>
                  </span>
                )}
              </div>
              {result.status === 'typo' && (
                <p className="mt-1 text-xs text-[var(--warn)]">
                  Marked as a typo — not counted as a miss; suggestion will be Good.
                </p>
              )}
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
                  title="Play word audio (P)"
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
                ) : result.status === 'correct' || result.status === 'typo' ? (
                  'Press Enter or Continue for the next card.'
                ) : isRetry ? (
                  'Finished for this card.'
                ) : (
                  'Comes back in the retry round.'
                )}
              </p>
              <p className="mt-1.5 text-[11px] text-[var(--faint)]">
                <span className="kl-kbd">Ctrl</span> + <span className="kl-kbd">Z</span> brings this card back to fix a
                misclick · <span className="kl-kbd">P</span> replays audio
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
                        <a
                          href={jishoUrl(current.target)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="kl-jisho-link font-jp text-sm normal-case tracking-normal text-[var(--muted)]"
                          title={`Open ${current.target} on Jisho in a new tab`}
                        >
                          {current.target}
                        </a>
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
                    <a
                      href={jishoUrl(current.prompt)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="kl-jisho-link"
                      title={`Open ${current.prompt} on Jisho in a new tab`}
                    >
                      {current.prompt}
                    </a>
                  </h1>
                )}
              </div>

              <p id="typing-help" className="mt-3 text-sm text-[var(--muted)]">
                {listenFirst && (
                  <>
                    <span className="text-[var(--accent)]">Listen first</span>
                    <span className="mx-1 text-[var(--faint)]">·</span>
                  </>
                )}
                Romaji or kana <span className="mx-1 text-[var(--faint)]">·</span>
                <span className="kl-kbd">Enter</span>, <span className="kl-kbd">Tab</span>, or{' '}
                <span className="kl-kbd">Space</span> to flip the card
                {!soundEnabled && (
                  <>
                    <span className="mx-1 text-[var(--faint)]">·</span>
                    <span>Sound muted</span> <span className="kl-kbd">Alt+M</span>
                  </>
                )}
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
        <p className="mt-1 text-center text-[11px] text-[var(--faint)]">
          <span className="kl-kbd">Alt</span>+<span className="kl-kbd">T</span> typo ·{' '}
          <span className="kl-kbd">Alt</span>+<span className="kl-kbd">P</span> audio ·{' '}
          <span className="kl-kbd">Alt</span>+<span className="kl-kbd">M</span> mute ·{' '}
          <span className="kl-kbd">Ctrl</span>+<span className="kl-kbd">Z</span> undo ·{' '}
          <span className="kl-kbd">F1</span> shortcuts
        </p>
      </div>
    </div>
  );
}
