import Dexie, { type Table } from 'dexie';
import type { FirstTry, StatRecord, StudyCard } from '../types';
import { applyAttempt } from './grade';

class KotobaDb extends Dexie {
  stats!: Table<StatRecord, number>;

  constructor() {
    super('kotoba-lab');
    this.version(1).stores({
      stats: 'cardId, updatedAt, lastMissAt',
    });
  }
}

export const db = new KotobaDb();

export async function getAllStats(): Promise<StatRecord[]> {
  return db.stats.toArray();
}

/** Persist one first-attempt result. Retry attempts deliberately never reach this. */
export async function recordFirstAttempt(
  card: StudyCard,
  firstTry: FirstTry,
  elapsedMs: number,
  now: number = Date.now(),
): Promise<StatRecord> {
  return db.transaction('rw', db.stats, async () => {
    const existing = await db.stats.get(card.cardId);
    const next = applyAttempt(existing, card, { firstTry, elapsedMs, now });
    await db.stats.put(next);
    return next;
  });
}
