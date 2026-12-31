import type { ArchivedRecord, Ease, FirstTry, StatRecord, StudyCard } from '../types';
import { applyAttempt } from './grade';
import { profileStorageKey } from './storage';

function statsKey(): string {
  return profileStorageKey('stats');
}

function archivedKey(): string {
  return profileStorageKey('archived');
}

function readRows<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeRows(key: string, rows: unknown[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(rows));
  } catch {
    // Storage can be full or disabled; the in-memory session still works.
  }
}

export async function getAllStats(): Promise<StatRecord[]> {
  return readRows<StatRecord>(statsKey()).filter((row) => row && Number.isFinite(row.cardId));
}

export async function getAllArchived(): Promise<ArchivedRecord[]> {
  return readRows<ArchivedRecord>(archivedKey())
    .filter((row) => row && Number.isFinite(row.cardId))
    .sort((a, b) => b.archivedAt - a.archivedAt);
}

export interface ArchiveEntry {
  cardId: number;
  verdict: 'pass' | 'fail';
  ease: Ease;
  archivedAt?: number;
}

/**
 * Move sent stats out of the active mistake book into the archive.
 * Rows not present in stats are ignored, so a retry can't duplicate a successful archive.
 */
export async function archiveAndDeleteStats(entries: ArchiveEntry[]): Promise<number> {
  if (entries.length === 0) return 0;
  const stats = readRows<StatRecord>(statsKey());
  const archived = readRows<ArchivedRecord>(archivedKey());
  const byId = new Map(stats.map((row) => [row.cardId, row]));
  const archivedById = new Map(archived.map((row) => [row.cardId, row]));
  const fallbackTime = Date.now();
  let archivedCount = 0;
  for (const entry of entries) {
    const stat = byId.get(entry.cardId);
    if (!stat) continue;
    const record: ArchivedRecord = {
      ...stat,
      verdict: entry.verdict,
      ease: entry.ease,
      archivedAt: entry.archivedAt ?? fallbackTime,
    };
    archivedById.set(entry.cardId, record);
    byId.delete(entry.cardId);
    archivedCount += 1;
  }
  if (archivedCount > 0) {
    writeRows(statsKey(), [...byId.values()]);
    writeRows(archivedKey(), [...archivedById.values()]);
  }
  return archivedCount;
}

/** Persist one first-attempt result. Retry attempts deliberately never reach this. */
export async function recordFirstAttempt(
  card: StudyCard,
  firstTry: FirstTry,
  elapsedMs: number,
  now: number = Date.now(),
): Promise<StatRecord> {
  const result = await recordFirstAttemptWithPrevious(card, firstTry, elapsedMs, now);
  return result.next;
}

/** Same as recordFirstAttempt, also returning the previous row. */
export async function recordFirstAttemptWithPrevious(
  card: StudyCard,
  firstTry: FirstTry,
  elapsedMs: number,
  now: number = Date.now(),
): Promise<{ next: StatRecord; previous: StatRecord | undefined }> {
  const stats = readRows<StatRecord>(statsKey());
  const index = stats.findIndex((row) => row.cardId === card.cardId);
  const previous = index >= 0 ? stats[index] : undefined;
  const next = applyAttempt(previous, card, { firstTry, elapsedMs, now });
  if (index >= 0) stats[index] = next;
  else stats.push(next);
  writeRows(statsKey(), stats);
  return { next, previous };
}

/** Restore a stat row captured before a first attempt, or delete the row if there was none. */
export async function restoreStat(cardId: number, previous: StatRecord | undefined): Promise<void> {
  const stats = readRows<StatRecord>(statsKey()).filter((row) => row.cardId !== cardId);
  if (previous) stats.push(previous);
  writeRows(statsKey(), stats);
}

/** Replace all local stats (backup import). */
export async function replaceAllStats(rows: StatRecord[]): Promise<void> {
  writeRows(statsKey(), rows);
}

/** Replace the whole archive (backup import). */
export async function replaceAllArchived(rows: ArchivedRecord[]): Promise<void> {
  writeRows(archivedKey(), rows);
}
