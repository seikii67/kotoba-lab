import type { AnkiCardInfo, FieldValue } from '../types';
import { openIdbDatabase } from './idb';
import { bumpCacheEpoch, cacheEpoch } from './poolIdentity';

/**
 * Persistent browser cache for loaded Anki pools, raw card data and the last
 * selection picked for each session config. It is kept in IndexedDB with a
 * small in-memory mirror, and only an explicit Reload clears it.
 */

const DB_NAME = 'kotoba-lab-cache';
const DB_VERSION = 1;
const STORE_POOLS = 'pools';
const STORE_CARDS = 'cards';
const STORE_SELECTIONS = 'selections';
const STORES = [STORE_POOLS, STORE_CARDS, STORE_SELECTIONS];

const pools = new Map<string, number[]>();
const cards = new Map<number, AnkiCardInfo>();
const selections = new Map<string, number[]>();

const idb = openIdbDatabase(DB_NAME, DB_VERSION, STORES);

function normalizeIdList(raw: unknown): number[] | null {
  let source: unknown = raw;
  if (source && typeof source === 'object' && !Array.isArray(source)) {
    source = (source as { ids?: unknown }).ids;
  }
  if (!Array.isArray(source)) return null;
  const ids: number[] = [];
  for (const value of source) {
    const id = Number(value);
    if (Number.isFinite(id)) ids.push(id);
  }
  return ids;
}

/* ------------------------------------------------------------------ pools */

export async function readCachedPool(key: string): Promise<number[] | null> {
  const startEpoch = cacheEpoch();
  const memory = pools.get(key);
  if (memory) return [...memory];
  const raw = await idb.get(STORE_POOLS, key);
  if (startEpoch !== cacheEpoch() || raw === null) return null;
  const ids = normalizeIdList(raw);
  if (!ids) return null;
  pools.set(key, ids);
  return [...ids];
}

export function writeCachedPool(key: string, ids: number[], expectedEpoch = cacheEpoch()): Promise<void> {
  if (expectedEpoch !== cacheEpoch()) return Promise.resolve();
  const copy = [...ids];
  pools.set(key, copy);
  return idb.enqueue(async () => {
    if (expectedEpoch !== cacheEpoch()) return;
    await idb.putMany(STORE_POOLS, [[key, { ids: copy, at: Date.now() }]]);
  });
}

/* ------------------------------------------------------------------ cards */

function normalizeCardInfo(raw: unknown, expectedId: number): AnkiCardInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  if (Number(record.cardId) !== expectedId) return null;
  const noteId = Number(record.noteId);
  if (!Number.isFinite(noteId)) return null;
  const rawFields = record.fields;
  if (!rawFields || typeof rawFields !== 'object') return null;
  const fields: Record<string, FieldValue> = {};
  for (const [name, value] of Object.entries(rawFields as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const cell = value as Record<string, unknown>;
    fields[name] = {
      value: cell.value == null ? '' : String(cell.value),
      order: Number.isFinite(Number(cell.order)) ? Number(cell.order) : 0,
    };
  }
  return {
    cardId: expectedId,
    noteId,
    deckName: typeof record.deckName === 'string' ? record.deckName : '',
    modelName: typeof record.modelName === 'string' ? record.modelName : '',
    fields,
  };
}

export async function readCachedCardInfos(cardIds: readonly number[]): Promise<Map<number, AnkiCardInfo>> {
  const startEpoch = cacheEpoch();
  const result = new Map<number, AnkiCardInfo>();
  const missing: number[] = [];
  const seen = new Set<number>();
  for (const value of cardIds) {
    const id = Number(value);
    if (!Number.isFinite(id) || seen.has(id)) continue;
    seen.add(id);
    const memory = cards.get(id);
    if (memory) result.set(id, memory);
    else missing.push(id);
  }
  if (missing.length === 0) return result;

  const raws = await idb.getMany(
    STORE_CARDS,
    missing.map((id) => String(id)),
  );
  if (startEpoch !== cacheEpoch()) return new Map();
  missing.forEach((id, index) => {
    const info = normalizeCardInfo(raws[index], id);
    if (!info) return;
    cards.set(id, info);
    result.set(id, info);
  });
  return result;
}

export function writeCachedCardInfos(infos: readonly AnkiCardInfo[], expectedEpoch = cacheEpoch()): Promise<void> {
  if (expectedEpoch !== cacheEpoch() || infos.length === 0) return Promise.resolve();
  const entries: [string, AnkiCardInfo][] = [];
  for (const info of infos) {
    const id = Number(info?.cardId);
    if (!Number.isFinite(id)) continue;
    cards.set(id, info);
    entries.push([String(id), info]);
  }
  return idb.enqueue(async () => {
    if (expectedEpoch !== cacheEpoch()) return;
    await idb.putMany(STORE_CARDS, entries);
  });
}

/* ------------------------------------------------------------- selections */

export async function readCachedSelection(key: string): Promise<number[] | null> {
  const startEpoch = cacheEpoch();
  const memory = selections.get(key);
  if (memory) return [...memory];
  const raw = await idb.get(STORE_SELECTIONS, key);
  if (startEpoch !== cacheEpoch() || raw === null) return null;
  const ids = normalizeIdList(raw);
  if (!ids) return null;
  selections.set(key, ids);
  return [...ids];
}

export function writeCachedSelection(key: string, ids: number[], expectedEpoch = cacheEpoch()): Promise<void> {
  if (expectedEpoch !== cacheEpoch()) return Promise.resolve();
  const copy = [...ids];
  selections.set(key, copy);
  return idb.enqueue(async () => {
    if (expectedEpoch !== cacheEpoch()) return;
    await idb.putMany(STORE_SELECTIONS, [[key, { ids: copy, at: Date.now() }]]);
  });
}

/* ------------------------------------------------------------------ clear */

/** Drop every cached pool, card and selection. Bumps the epoch synchronously. */
export function clearCardCache(): Promise<void> {
  bumpCacheEpoch();
  pools.clear();
  cards.clear();
  selections.clear();
  return idb.enqueue(() => idb.clear(STORES));
}
