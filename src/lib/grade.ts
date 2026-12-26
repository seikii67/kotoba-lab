import type { CardOutcome, Ease, FirstTry, StatRecord, StudyCard } from '../types';

export interface EaseMeta {
  label: string;
  arrow: string;
  key: string;
  direction: 'left' | 'down' | 'right' | 'up';
  tone: 'again' | 'hard' | 'good' | 'easy';
  hint: string;
}

export const EASE_META: Record<Ease, EaseMeta> = {
  1: { label: 'Again', arrow: '←', key: '1', direction: 'left', tone: 'again', hint: 'Forgot it' },
  2: { label: 'Hard', arrow: '↓', key: '2', direction: 'down', tone: 'hard', hint: 'Shaky' },
  3: { label: 'Good', arrow: '→', key: '3', direction: 'right', tone: 'good', hint: 'Got it' },
  4: { label: 'Easy', arrow: '↑', key: '4', direction: 'up', tone: 'easy', hint: 'Effortless' },
};

export const GRADE_ORDER: Ease[] = [1, 2, 3, 4];

export function localDateKey(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export type AttemptVerdict = 'pass' | 'fail';

function blankStat(card: StudyCard, now: number): StatRecord {
  return {
    cardId: card.cardId,
    deckName: card.deckName,
    prompt: card.prompt,
    reading: card.accepted[0] ?? '',
    meaning: card.meaning,
    attempts: 0,
    misses: 0,
    typoCount: 0,
    totalMs: 0,
    currentCleanStreak: 0,
    lastCleanDates: [],
    audio: [...(card.audio ?? [])],
    lastResult: null,
    lastAttemptAt: null,
    lastMissAt: null,
    updatedAt: now,
  };
}

export interface AttemptInput {
  firstTry: FirstTry;
  elapsedMs: number;
  now: number;
}

/**
 * Fold one first-attempt result into a card's local history.
 * Typos are recorded separately and do not break or build the clean streak.
 */
export function applyAttempt(existing: StatRecord | undefined, card: StudyCard, input: AttemptInput): StatRecord {
  const base: StatRecord = existing ? { ...existing } : blankStat(card, input.now);
  const next: StatRecord = {
    ...base,
    cardId: card.cardId,
    deckName: card.deckName,
    prompt: card.prompt,
    reading: card.accepted[0] ?? '',
    meaning: card.meaning,
    audio: card.audio?.length ? [...card.audio] : [...(base.audio ?? [])],
    kind: card.kind ?? 'word',
    updatedAt: input.now,
  };

  if (input.firstTry === 'typo') {
    next.typoCount = base.typoCount + 1;
    return next;
  }

  next.attempts = base.attempts + 1;
  next.totalMs = base.totalMs + Math.max(0, Math.round(input.elapsedMs));
  next.lastAttemptAt = input.now;

  if (input.firstTry === 'correct') {
    next.currentCleanStreak = base.currentCleanStreak + 1;
    const date = localDateKey(input.now);
    const dates = [...base.lastCleanDates.filter((entry) => entry !== date), date].slice(-6);
    next.lastCleanDates = dates;
    next.lastResult = 'pass';
  } else {
    next.misses = base.misses + 1;
    next.currentCleanStreak = 0;
    next.lastCleanDates = [];
    next.lastMissAt = input.now;
    next.lastResult = 'fail';
  }

  return next;
}

/** Result of the latest graded first attempt; typos don't change it. */
export function lastAttemptVerdict(stat: StatRecord): AttemptVerdict | null {
  if (stat.lastResult === 'pass' || stat.lastResult === 'fail') return stat.lastResult;
  // Records saved before lastResult existed: infer from the timestamps.
  if (stat.attempts === 0 || stat.lastAttemptAt === null) return null;
  if (stat.lastMissAt !== null && stat.lastMissAt >= stat.lastAttemptAt) return 'fail';
  return 'pass';
}

/** Mistake-book shortcut: passed words become Good, failed words Again. */
export function verdictEase(verdict: AttemptVerdict): Ease {
  return verdict === 'pass' ? 3 : 1;
}

/** Word vs sentence, falling back to punctuation/length for rows saved before `kind` existed. */
export function statKind(stat: Pick<StatRecord, 'kind' | 'prompt' | 'reading'>): 'word' | 'sentence' {
  if (stat.kind === 'sentence' || stat.kind === 'word') return stat.kind;
  return /[。！？!?]/.test(stat.prompt) || stat.reading.length > 10 ? 'sentence' : 'word';
}

/** Steady = three clean first tries in a row, spread across at least two days. */
export function isSteady(stat: StatRecord): boolean {
  return stat.currentCleanStreak >= 3 && new Set(stat.lastCleanDates).size >= 2;
}

export function isWeak(stat: StatRecord): boolean {
  return stat.misses > 0 && stat.attempts > 0 && !isSteady(stat);
}

/** Higher means more deserving of attention. Only meaningful for cards with misses. */
export function weaknessScore(stat: StatRecord, now: number): number {
  const missRate = stat.attempts > 0 ? stat.misses / stat.attempts : 0;
  const daysSinceMiss = stat.lastMissAt === null ? 999 : Math.max(0, (now - stat.lastMissAt) / 86_400_000);
  const recentBoost = daysSinceMiss <= 14 ? 20 * (1 - daysSinceMiss / 14) : 0;
  return Math.max(0.01, missRate * 80 + Math.min(stat.misses, 5) * 4 + recentBoost - stat.currentCleanStreak * 9);
}

export function recallThresholdMs(readingLength: number): number {
  return Math.max(3000, readingLength * 750);
}

/**
 * Suggested Anki grade, based only on the untouched first attempt.
 * Easy is never suggested automatically.
 */
export function suggestEase(outcome: Pick<CardOutcome, 'firstTry' | 'elapsedMs' | 'card'>): Ease {
  if (outcome.firstTry === 'typo') return 3;
  if (outcome.firstTry === 'miss') return 1;
  const limit = recallThresholdMs(outcome.card.accepted[0]?.length ?? 4);
  return outcome.elapsedMs > limit ? 2 : 3;
}

export function suggestEaseReason(outcome: Pick<CardOutcome, 'firstTry' | 'elapsedMs' | 'card'>): string {
  if (outcome.firstTry === 'typo') return 'You marked it as a typo';
  if (outcome.firstTry === 'miss') return 'Missed on the first try';
  const limit = recallThresholdMs(outcome.card.accepted[0]?.length ?? 4);
  if (outcome.elapsedMs > limit) return 'Correct, but slow';
  return 'Clean first try';
}
