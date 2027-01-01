import type { AnkiCardInfo, Backend, CardKind, CardSource, FieldValue, OrderMode } from '../types';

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

let epoch = 0;
const pools = new Map<string, number[]>();
const cards = new Map<number, AnkiCardInfo>();
const selections = new Map<string, number[]>();

let dbPromise: Promise<IDBDatabase | null> | null = null;
let queue: Promise<void> = Promise.resolve();

export function poolCacheKey(backend: Backend, deckName: string, source: CardSource): string {
  return `${backend}\u241F${deckName}\u241F${source}`;
}

export function selectionCacheKey(input: {
  backend: Backend;
  deckName: string;
  source: CardSource;
  cardType: CardKind;
  count: number;
  order: OrderMode;
}): string {
  return [
    input.backend,
    input.deckName,
    input.source,
    input.cardType,
    String(input.count),
    input.order,
  ].join('\u241F');
}

/** Changes on every clear so older in-flight work cannot write stale data. */
export function cardCacheEpoch(): number {
  return epoch;
}

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    dbPromise = Promise.resolve(null);
    return dbPromise;
  }
  const opening = new Promise<IDBDatabase | null>((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    let settled = false;
    const finish = (db: IDBDatabase | null): void => {
      if (settled) return;
      settled = true;
      resolve(db);
    };
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      finish(db);
    };
    request.onerror = () => finish(null);
    request.onblocked = () => finish(null);
  }).then((db) => {
    if (!db) dbPromise = null;
    return db;
  });
  dbPromise = opening;
  return opening;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => resolve(null);
  });
}

async function idbGet(store: string, key: string): Promise<unknown> {
  const db = await openDb();
  if (!db) return null;
  try {
    const tx = db.transaction(store, 'readonly');
    return await requestResult(tx.objectStore(store).get(key));
  } catch {
    return null;
  }
}

async function idbPutMany(store: string, entries: [string, unknown][]): Promise<void> {
  if (entries.length === 0) return;
  const db = await openDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = (): void => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const tx = db.transaction(store, 'readwrite');
      const objectStore = tx.objectStore(store);
      for (const [key, value] of entries) objectStore.put(value, key);
      tx.oncomplete = finish;
      tx.onerror = finish;
      tx.onabort = finish;
    });
  } catch {
    // IndexedDB can be blocked or disabled; the memory mirror still works.
  }
}

function enqueue(task: () => Promise<void>): Promise<void> {
  const run = queue.then(task, task).catch(() => {});
  queue = run;
  return run;
}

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
  const startEpoch = epoch;
  const memory = pools.get(key);
  if (memory) return [...memory];
  const raw = await idbGet(STORE_POOLS, key);
  if (startEpoch !== epoch || raw === null) return null;
  const ids = normalizeIdList(raw);
  if (!ids) return null;
  pools.set(key, ids);
  return [...ids];
}

export function writeCachedPool(key: string, ids: number[], expectedEpoch = epoch): Promise<void> {
  if (expectedEpoch !== epoch) return Promise.resolve();
  const copy = [...ids];
  pools.set(key, copy);
  return enqueue(async () => {
    if (expectedEpoch !== epoch) return;
    await idbPutMany(STORE_POOLS, [[key, { ids: copy, at: Date.now() }]]);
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
  const startEpoch = epoch;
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

  const found = await Promise.all(
    missing.map(async (id) => [id, await idbGet(STORE_CARDS, String(id))] as const),
  );
  if (startEpoch !== epoch) return new Map();
  for (const [id, raw] of found) {
    const info = normalizeCardInfo(raw, id);
    if (!info) continue;
    cards.set(id, info);
    result.set(id, info);
  }
  return result;
}

export function writeCachedCardInfos(infos: readonly AnkiCardInfo[], expectedEpoch = epoch): Promise<void> {
  if (expectedEpoch !== epoch || infos.length === 0) return Promise.resolve();
  const entries: [string, AnkiCardInfo][] = [];
  for (const info of infos) {
    const id = Number(info?.cardId);
    if (!Number.isFinite(id)) continue;
    cards.set(id, info);
    entries.push([String(id), info]);
  }
  return enqueue(async () => {
    if (expectedEpoch !== epoch) return;
    await idbPutMany(STORE_CARDS, entries);
  });
}

/* ------------------------------------------------------------- selections */

export async function readCachedSelection(key: string): Promise<number[] | null> {
  const startEpoch = epoch;
  const memory = selections.get(key);
  if (memory) return [...memory];
  const raw = await idbGet(STORE_SELECTIONS, key);
  if (startEpoch !== epoch || raw === null) return null;
  const ids = normalizeIdList(raw);
  if (!ids) return null;
  selections.set(key, ids);
  return [...ids];
}

export function writeCachedSelection(key: string, ids: number[], expectedEpoch = epoch): Promise<void> {
  if (expectedEpoch !== epoch) return Promise.resolve();
  const copy = [...ids];
  selections.set(key, copy);
  return enqueue(async () => {
    if (expectedEpoch !== epoch) return;
    await idbPutMany(STORE_SELECTIONS, [[key, { ids: copy, at: Date.now() }]]);
  });
}

/* ------------------------------------------------------------------ clear */

/** Drop every cached pool, card and selection. Bumps the epoch synchronously. */
export function clearCardCache(): Promise<void> {
  epoch += 1;
  pools.clear();
  cards.clear();
  selections.clear();
  return enqueue(async () => {
    const db = await openDb();
    if (!db) return;
    try {
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = (): void => {
          if (settled) return;
          settled = true;
          resolve();
        };
        const tx = db.transaction(STORES, 'readwrite');
        for (const name of STORES) tx.objectStore(name).clear();
        tx.oncomplete = finish;
        tx.onerror = finish;
        tx.onabort = finish;
      });
    } catch {
      // Memory is already empty; a failed IndexedDB clear must not break Reload.
    }
  });
}
