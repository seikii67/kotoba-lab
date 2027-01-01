import type { CardKind, FirstTry, OrderMode, StatRecord, StudyCard } from '../types';
import { activeProfileId, profileStorageKey } from './storage';
import { applyAttempt, isMistake, isSteady, isWeak, statKind, weaknessScore } from './grade';
import { bumpStatsEpoch } from './poolIdentity';

/**
 * Local typing history (per profile, stored as one localStorage array).
 *
 * Reads surface storage errors instead of pretending history is empty, so the views that
 * show an error state can actually do so. The board keeps its own in-memory map and treats
 * a write failure as non-fatal.
 */

function ensureStorage(): Storage {
  if (typeof localStorage === 'undefined') throw new Error('Local storage is unavailable in this browser.');
  return localStorage;
}

export function readStats(profileId: string = activeProfileId()): StatRecord[] {
  const storage = ensureStorage();
  let raw: string | null;
  try {
    raw = storage.getItem(profileStorageKey('stats', profileId));
  } catch {
    throw new Error('Could not read local typing history.');
  }
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Local typing history is not valid data.');
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (row): row is StatRecord =>
      Boolean(row) && typeof row === 'object' && Number.isFinite((row as StatRecord).cardId),
  );
}

export function writeStats(rows: StatRecord[], profileId: string = activeProfileId()): void {
  const storage = ensureStorage();
  try {
    storage.setItem(profileStorageKey('stats', profileId), JSON.stringify(rows));
  } catch {
    throw new Error('Could not save local typing history.');
  }
  bumpStatsEpoch();
}

/** Insert or replace one card's history row. */
export function saveStat(stat: StatRecord, profileId: string = activeProfileId()): void {
  const rows = readStats(profileId);
  const index = rows.findIndex((row) => row.cardId === stat.cardId);
  if (index >= 0) rows[index] = stat;
  else rows.push(stat);
  writeStats(rows, profileId);
}

export interface RecordAttemptInput {
  firstTry: FirstTry;
  elapsedMs: number;
  now: number;
}

export interface RecordAttemptResult {
  stat: StatRecord;
  /** Set when the row was computed but could not be written to local storage. */
  error?: unknown;
}

/** Fold one attempt into its card row and persist only that changed row. */
export function recordAttempt(
  card: StudyCard,
  existing: StatRecord | undefined,
  input: RecordAttemptInput,
  profileId: string = activeProfileId(),
): RecordAttemptResult {
  const stat = applyAttempt(existing, card, input);
  try {
    saveStat(stat, profileId);
    return { stat };
  } catch (error) {
    return { stat, error };
  }
}

export function mistakeRows(rows: readonly StatRecord[], threshold: number | null): StatRecord[] {
  if (threshold === null) return [];
  return rows.filter((stat) => isMistake(stat, threshold));
}

export function countMistakes(rows: readonly StatRecord[], threshold: number | null): number {
  if (threshold === null) return 0;
  let count = 0;
  for (const stat of rows) {
    if (isMistake(stat, threshold)) count += 1;
  }
  return count;
}

export function kindCounts(rows: readonly StatRecord[]): { all: number; word: number; sentence: number } {
  let word = 0;
  let sentence = 0;
  for (const stat of rows) {
    if (statKind(stat) === 'sentence') sentence += 1;
    else word += 1;
  }
  return { all: rows.length, word, sentence };
}

export type HistoryKindFilter = 'all' | CardKind;

export function filterRowsByKind(rows: readonly StatRecord[], kind: HistoryKindFilter): StatRecord[] {
  if (kind === 'all') return [...rows];
  return rows.filter((stat) => statKind(stat) === kind);
}

export function filterBookRows(
  rows: readonly StatRecord[],
  kind: HistoryKindFilter,
  query: string,
): StatRecord[] {
  const byKind = filterRowsByKind(rows, kind);
  const needle = query.trim().toLowerCase();
  if (!needle) return byKind;
  return byKind.filter((stat) =>
    [stat.prompt, stat.reading, stat.meaning, stat.deckName].some((value) =>
      String(value ?? '').toLowerCase().includes(needle),
    ),
  );
}

function shuffleRows<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Order the Mistake Book pool for a typing session (weak-first / shuffle / Most misses). */
export function sortMistakeRows(
  rows: readonly StatRecord[],
  order: OrderMode,
  now: number,
  rng: () => number = Math.random,
): StatRecord[] {
  if (order === 'shuffle') return shuffleRows(rows, rng);
  const sorted = [...rows];
  if (order === 'weak-first') {
    sorted.sort(
      (a, b) =>
        weaknessScore(b, now) - weaknessScore(a, now) ||
        b.misses - a.misses ||
        (b.lastMissAt ?? 0) - (a.lastMissAt ?? 0) ||
        a.prompt.localeCompare(b.prompt),
    );
  } else {
    sorted.sort(
      (a, b) =>
        b.misses - a.misses ||
        (b.lastMissAt ?? 0) - (a.lastMissAt ?? 0) ||
        a.prompt.localeCompare(b.prompt),
    );
  }
  return sorted;
}

/** Order rows for the Mistake Book view: most misses first, then weakness. */
export function sortMistakeBook(rows: readonly StatRecord[], now: number): StatRecord[] {
  return [...rows].sort(
    (a, b) =>
      b.misses - a.misses ||
      weaknessScore(b, now) - weaknessScore(a, now) ||
      (b.lastMissAt ?? 0) - (a.lastMissAt ?? 0) ||
      a.prompt.localeCompare(b.prompt),
  );
}

export function summarizeDesk(rows: readonly StatRecord[]): { total: number; weak: number; steady: number } {
  let weak = 0;
  let steady = 0;
  for (const row of rows) {
    if (isWeak(row)) weak += 1;
    if (isSteady(row)) steady += 1;
  }
  return { total: rows.length, weak, steady };
}
