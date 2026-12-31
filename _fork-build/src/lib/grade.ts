import type { Difficulty, FirstTry, StatRecord, StudyCard } from '../types';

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
    kind: card.kind ?? 'word',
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
  /** How many misses a wrong attempt adds. Defaults to 1. */
  missWeight?: number;
}

/**
 * Fold one attempt result into a card's local history.
 * A miss adds its weight to the cumulative miss count and resets the clean streak;
 * a correct clear builds the streak. Cumulative misses never go down.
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
    const weight = Math.max(1, Math.round(input.missWeight ?? 1));
    next.misses = base.misses + weight;
    next.currentCleanStreak = 0;
    next.lastCleanDates = [];
    next.lastMissAt = input.now;
    next.lastResult = 'fail';
  }

  return next;
}

/** Result of the latest graded attempt. */
export function lastAttemptVerdict(stat: StatRecord): AttemptVerdict | null {
  if (stat.lastResult === 'pass' || stat.lastResult === 'fail') return stat.lastResult;
  // Records saved before lastResult existed: infer from the timestamps.
  if (stat.attempts === 0 || stat.lastAttemptAt === null) return null;
  if (stat.lastMissAt !== null && stat.lastMissAt >= stat.lastAttemptAt) return 'fail';
  return 'pass';
}

/** Word vs sentence, falling back to punctuation/length for rows saved before `kind` existed. */
export function statKind(stat: Pick<StatRecord, 'kind' | 'prompt' | 'reading'>): 'word' | 'sentence' {
  if (stat.kind === 'sentence' || stat.kind === 'word') return stat.kind;
  return /[。！？!?]/.test(stat.prompt) || stat.reading.length > 10 ? 'sentence' : 'word';
}

/** Steady = three clean clears in a row, spread across at least two days. */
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

/** Cumulative misses at or above the threshold put a card in the Mistake Book. */
export function isMistake(stat: Pick<StatRecord, 'misses'>, threshold: number): boolean {
  return stat.misses >= Math.max(1, Math.round(threshold));
}

/**
 * How many misses one wrong key adds:
 * Normal 1, Expert 2, Master the whole threshold (one wrong key = instant Mistake Book).
 */
export function missWeightFor(difficulty: Difficulty, threshold: number): number {
  if (difficulty === 'expert') return 2;
  if (difficulty === 'master') return Math.max(1, Math.round(threshold));
  return 1;
}
