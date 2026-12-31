import type { StatRecord } from '../types';
import { activeProfileId, profileStorageKey } from './storage';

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
    // Storage can be full or disabled; the in-memory board still works.
  }
}

/** Every locally tracked card for the active profile (all decks). */
export async function getAllStats(): Promise<StatRecord[]> {
  return readRows<StatRecord>(profileStorageKey('stats')).filter((row) => row && Number.isFinite(row.cardId));
}

/**
 * Replace the whole stats table. The board captures its profile ID at mount and passes
 * it here so a late write can never land in a profile the user switched to afterwards.
 */
export async function replaceAllStats(rows: StatRecord[], profileId: string = activeProfileId()): Promise<void> {
  writeRows(profileStorageKey('stats', profileId), rows);
}
