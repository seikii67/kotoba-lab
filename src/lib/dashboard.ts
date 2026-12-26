import type { SessionLogEntry, StatRecord } from '../types';
import { isWeak, localDateKey, weaknessScore } from './grade';

export interface DayBucket {
  date: string;
  label: string;
  total: number;
  clean: number;
  misses: number;
  accuracy: number;
}

export interface DashboardSummary {
  doneToday: number;
  streak: number;
  sevenDayAccuracy: number;
  sevenDayCleanMs: number;
  sevenDayCards: number;
  days: DayBucket[];
}

export interface LeechRow {
  cardId: number;
  prompt: string;
  reading: string;
  deckName: string;
  misses: number;
  score: number;
}

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Local calendar day buckets for the last seven days, oldest first. */
export function buildDayBuckets(log: SessionLogEntry[], now: number): DayBucket[] {
  const buckets: DayBucket[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - offset);
    const key = localDateKey(date.getTime());
    buckets.push({
      date: key,
      label: WEEKDAYS[date.getDay()],
      total: 0,
      clean: 0,
      misses: 0,
      accuracy: 0,
    });
  }
  const byDate = new Map(buckets.map((bucket) => [bucket.date, bucket]));
  for (const entry of log) {
    const bucket = byDate.get(localDateKey(entry.at));
    if (!bucket) continue;
    bucket.total += entry.total;
    bucket.clean += entry.clean;
    bucket.misses += entry.misses;
  }
  for (const bucket of buckets) {
    const graded = bucket.clean + bucket.misses;
    bucket.accuracy = graded > 0 ? Math.round((bucket.clean / graded) * 100) : 0;
  }
  return buckets;
}

/** Consecutive days with at least one completed session, counting today or yesterday as live. */
export function computeStreak(log: SessionLogEntry[], now: number): number {
  const dates = new Set(log.map((entry) => localDateKey(entry.at)));
  if (dates.size === 0) return 0;
  const cursor = new Date(now);
  cursor.setHours(0, 0, 0, 0);
  if (!dates.has(localDateKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!dates.has(localDateKey(cursor.getTime()))) return 0;
  }
  let streak = 0;
  while (dates.has(localDateKey(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function computeDashboard(log: SessionLogEntry[], now: number): DashboardSummary {
  const todayKey = localDateKey(now);
  let doneToday = 0;
  for (const entry of log) {
    if (localDateKey(entry.at) === todayKey) doneToday += entry.total;
  }
  const days = buildDayBuckets(log, now);
  let clean = 0;
  let misses = 0;
  let cleanCards = 0;
  let cleanMs = 0;
  let cards = 0;
  for (const entry of log) {
    if (now - entry.at > 7 * DAY_MS) continue;
    clean += entry.clean;
    misses += entry.misses;
    cards += entry.total;
    if (entry.clean > 0) {
      cleanCards += entry.clean;
      cleanMs += entry.avgCleanMs * entry.clean;
    }
  }
  const graded = clean + misses;
  return {
    doneToday,
    streak: computeStreak(log, now),
    sevenDayAccuracy: graded > 0 ? Math.round((clean / graded) * 100) : 0,
    sevenDayCleanMs: cleanCards > 0 ? Math.round(cleanMs / cleanCards) : 0,
    sevenDayCards: cards,
    days,
  };
}

/** Highest weakness-weight cards first; only cards that have missed at least once. */
export function topLeeches(stats: StatRecord[], now: number, limit = 5): LeechRow[] {
  return stats
    .filter((stat) => isWeak(stat))
    .map((stat) => ({
      cardId: stat.cardId,
      prompt: stat.prompt,
      reading: stat.reading,
      deckName: stat.deckName,
      misses: stat.misses,
      score: Math.round(weaknessScore(stat, now)),
    }))
    .sort((a, b) => b.score - a.score || b.misses - a.misses || a.cardId - b.cardId)
    .slice(0, limit);
}

export function dailyLogToCsv(log: SessionLogEntry[]): string {
  const header = 'timestamp,date,deck,total,clean,misses,typos,avg_clean_ms';
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const rows = log.map((entry) =>
    [
      new Date(entry.at).toISOString(),
      localDateKey(entry.at),
      escape(entry.deckName),
      entry.total,
      entry.clean,
      entry.misses,
      entry.typos,
      Math.round(entry.avgCleanMs),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}
