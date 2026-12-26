import Dexie, { type Table } from 'dexie';
import type { ArchivedRecord, Ease, FirstTry, StatRecord, StudyCard } from '../types';
import { applyAttempt } from './grade';

class KotobaDb extends Dexie {
  stats!: Table<StatRecord, number>;
  archived!: Table<ArchivedRecord, number>;

  constructor() {
    super('kotoba-lab');
    this.version(1).stores({
      stats: 'cardId, updatedAt, lastMissAt',
    });
    this.version(2).stores({
      stats: 'cardId, updatedAt, lastMissAt',
      archived: 'cardId, archivedAt, deckName',
    });
  }
}

export const db = new KotobaDb();

export async function getAllStats(): Promise<StatRecord[]> {
  return db.stats.toArray();
}

export async function getAllArchived(): Promise<ArchivedRecord[]> {
  return db.archived.orderBy('archivedAt').reverse().toArray();
}

export interface ArchiveEntry {
  cardId: number;
  verdict: 'pass' | 'fail';
  ease: Ease;
  archivedAt?: number;
}

/**
 * Move sent stats out of the active mistake book into the archive in one transaction.
 * Rows not present in stats are ignored, so a retry can't duplicate a successful archive.
 */
export async function archiveAndDeleteStats(entries: ArchiveEntry[]): Promise<number> {
  if (entries.length === 0) return 0;
  let archivedCount = 0;
  await db.transaction('rw', db.stats, db.archived, async () => {
    const fallbackTime = Date.now();
    for (const entry of entries) {
      const stat = await db.stats.get(entry.cardId);
      if (!stat) continue;
      const record: ArchivedRecord = {
        ...stat,
        verdict: entry.verdict,
        ease: entry.ease,
        archivedAt: entry.archivedAt ?? fallbackTime,
      };
      await db.archived.put(record);
      await db.stats.delete(entry.cardId);
      archivedCount += 1;
    }
  });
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

/** Same as recordFirstAttempt, also returning the previous row so Ctrl+Z can restore it exactly. */
export async function recordFirstAttemptWithPrevious(
  card: StudyCard,
  firstTry: FirstTry,
  elapsedMs: number,
  now: number = Date.now(),
): Promise<{ next: StatRecord; previous: StatRecord | undefined }> {
  return db.transaction('rw', db.stats, async () => {
    const previous = await db.stats.get(card.cardId);
    const next = applyAttempt(previous, card, { firstTry, elapsedMs, now });
    await db.stats.put(next);
    return { next, previous };
  });
}

/** Restore a stat row captured before a first attempt, or delete the row if there was none. */
export async function restoreStat(cardId: number, previous: StatRecord | undefined): Promise<void> {
  if (previous) await db.stats.put(previous);
  else await db.stats.delete(cardId);
}

/** Replace all local stats in one transaction (backup import). */
export async function replaceAllStats(rows: StatRecord[]): Promise<void> {
  await db.transaction('rw', db.stats, async () => {
    await db.stats.clear();
    if (rows.length > 0) await db.stats.bulkPut(rows);
  });
}

/** Replace the whole archive (backup import). */
export async function replaceAllArchived(rows: ArchivedRecord[]): Promise<void> {
  await db.transaction('rw', db.archived, async () => {
    await db.archived.clear();
    if (rows.length > 0) await db.archived.bulkPut(rows);
  });
}
