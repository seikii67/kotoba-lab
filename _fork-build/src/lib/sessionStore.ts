import type { CardKind, FirstTry, MappingsMap, SessionConfig, StudyCard } from '../types';
import type { CycleQueueState } from './typingQueue';

export type SessionPoolMode = 'anki' | 'mistakes';
export type SessionMistakeKind = 'all' | 'word' | 'sentence';

export interface SessionTouchSnapshot {
  cardId: number;
  misses: number;
  firstKind: FirstTry | null;
  firstMs: number;
}

/** Everything needed to resume an in-progress typing session. */
export interface SessionSnapshotMeta {
  version: 1;
  sessionId: string;
  profileId: string;
  poolKey: string;
  poolMode: SessionPoolMode;
  mistakeKind: SessionMistakeKind;
  config: SessionConfig;
  queue: CycleQueueState;
  activeSlot: number;
  typedTotal: number;
  missesTotal: number;
  touches: SessionTouchSnapshot[];
  allMeanings: boolean;
  meaningOpen: number[];
  meaningClosed: number[];
  elapsedMs: number;
  cardElapsedMs: number;
  wordTyped: string;
  sentenceRaw: string;
  romajiOn: boolean;
  savedAt: number;
}

const DB_NAME = 'kotoba-lab-session';
const DB_VERSION = 1;
const STORE_CARDS = 'cards';
const STORE_META = 'meta';
const STORES = [STORE_CARDS, STORE_META];
const LOCAL_META_PREFIX = 'kotoba-lab.session.v1.';

let dbPromise: Promise<IDBDatabase | null> | null = null;
let writeQueue: Promise<void> = Promise.resolve();
const pendingMeta = new Map<string, SessionSnapshotMeta>();
let metaFlushRunning = false;

function metaStorageKey(profileId: string): string {
  return `${LOCAL_META_PREFIX}${profileId}`;
}

function cardStoreKey(profileId: string, sessionId: string): string {
  return `${profileId}\u241F${sessionId}`;
}

export function newSessionId(): string {
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function ankiSessionPoolKey(
  profileId: string,
  input: {
    backend: string;
    deckName: string;
    source: string;
    order: string;
    count: number;
    cardType: string;
  },
): string {
  return [
    'anki',
    profileId,
    input.backend,
    input.deckName,
    input.source,
    input.order,
    String(input.count),
    input.cardType,
  ].join('\u241F');
}

export function mistakesSessionPoolKey(
  profileId: string,
  input: { backend: string; deckName: string; order: string },
  mistakeKind: SessionMistakeKind,
): string {
  return ['mistakes', profileId, input.backend, input.deckName, input.order, mistakeKind].join('\u241F');
}

/* ------------------------------------------------------------------ IndexedDB */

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

async function idbWrite(store: string, action: (objectStore: IDBObjectStore) => void): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      resolve();
    };
    try {
      const tx = db.transaction(store, 'readwrite');
      action(tx.objectStore(store));
      tx.oncomplete = finish;
      tx.onerror = finish;
      tx.onabort = finish;
    } catch {
      // IndexedDB can be blocked or disabled; localStorage still holds the snapshot.
      finish();
    }
  });
}

async function idbPutMany(store: string, entries: [string, unknown][]): Promise<void> {
  if (entries.length === 0) return;
  await idbWrite(store, (objectStore) => {
    for (const [key, value] of entries) objectStore.put(value, key);
  });
}

async function idbDeleteMany(store: string, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  await idbWrite(store, (objectStore) => {
    for (const key of keys) objectStore.delete(key);
  });
}

function enqueue(task: () => Promise<void>): Promise<void> {
  const run = writeQueue.then(task, task).catch(() => {});
  writeQueue = run;
  return run;
}

/* ------------------------------------------------------------ synchronising */

function readLocalMeta(profileId: string): { status: 'ok'; value: unknown | null } | { status: 'unavailable' } {
  if (typeof localStorage === 'undefined') return { status: 'unavailable' };
  let text: string | null;
  try {
    text = localStorage.getItem(metaStorageKey(profileId));
  } catch {
    return { status: 'unavailable' };
  }
  if (text === null) return { status: 'ok', value: null };
  try {
    return { status: 'ok', value: JSON.parse(text) as unknown };
  } catch {
    return { status: 'ok', value: null };
  }
}

function writeLocalMeta(profileId: string, meta: SessionSnapshotMeta): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(metaStorageKey(profileId), JSON.stringify(meta));
  } catch {
    // Fall back to the IndexedDB meta store.
  }
}

function removeLocalMeta(profileId: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(metaStorageKey(profileId));
  } catch {
    // Nothing else can be done.
  }
}

function flushMetaFallback(): void {
  if (metaFlushRunning) return;
  metaFlushRunning = true;
  void enqueue(async () => {
    while (pendingMeta.size > 0) {
      const batch = [...pendingMeta.entries()];
      pendingMeta.clear();
      await idbPutMany(
        STORE_META,
        batch.map(([profileId, meta]) => [profileId, meta]),
      );
    }
  }).then(
    () => {
      metaFlushRunning = false;
      if (pendingMeta.size > 0) flushMetaFallback();
    },
    () => {
      metaFlushRunning = false;
    },
  );
}

/* ------------------------------------------------------------- validation */

function wholeNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.trunc(n));
}

function numberList(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const out: number[] = [];
  for (const item of value) {
    const n = Number(item);
    if (Number.isSafeInteger(n) && n >= 0) out.push(n);
  }
  return out;
}

function sanitizeConfig(raw: unknown): SessionConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  if (c.backend !== 'anki' && c.backend !== 'mock') return null;
  if (typeof c.deckName !== 'string') return null;
  if (c.source !== 'whole' && c.source !== 'due-today' && c.source !== 'due-tomorrow') return null;
  if (c.order !== 'weak-first' && c.order !== 'shuffle' && c.order !== 'deck-order') return null;
  if (!Number.isFinite(Number(c.count))) return null;
  if (c.cardType !== 'word' && c.cardType !== 'sentence') return null;
  if (c.difficulty !== 'normal' && c.difficulty !== 'expert') return null;
  if (!Number.isFinite(Number(c.mistakeThreshold))) return null;
  if (!c.mappings || typeof c.mappings !== 'object') return null;
  const config: SessionConfig = {
    backend: c.backend,
    deckName: c.deckName,
    source: c.source,
    order: c.order,
    count: wholeNumber(c.count),
    difficulty: c.difficulty,
    cardType: c.cardType,
    mistakeThreshold: Math.max(1, wholeNumber(c.mistakeThreshold, 3)),
    mappings: c.mappings as MappingsMap,
  };
  if (c.mistakeBook === true) config.mistakeBook = true;
  if (Array.isArray(c.drillCardIds)) {
    config.drillCardIds = c.drillCardIds.map(Number).filter((id) => Number.isFinite(id));
  }
  if (c.drillCardKinds && typeof c.drillCardKinds === 'object') {
    const kinds: Record<number, CardKind> = {};
    for (const [key, value] of Object.entries(c.drillCardKinds as Record<string, unknown>)) {
      const id = Number(key);
      if (Number.isFinite(id) && (value === 'word' || value === 'sentence')) kinds[id] = value;
    }
    config.drillCardKinds = kinds;
  }
  return config;
}

function sanitizeMeta(raw: unknown, profileId: string): SessionSnapshotMeta | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.version !== 1) return null;
  if (typeof r.sessionId !== 'string' || !r.sessionId) return null;
  if (r.profileId !== profileId) return null;
  if (typeof r.poolKey !== 'string' || !r.poolKey) return null;
  if (r.poolMode !== 'anki' && r.poolMode !== 'mistakes') return null;
  if (r.mistakeKind !== 'all' && r.mistakeKind !== 'word' && r.mistakeKind !== 'sentence') return null;
  const config = sanitizeConfig(r.config);
  if (!config) return null;

  const q = r.queue;
  if (!q || typeof q !== 'object') return null;
  const queueRaw = q as Record<string, unknown>;
  const queue: CycleQueueState = {
    cursor: wholeNumber(queueRaw.cursor),
    cleared: numberList(queueRaw.cleared),
    cycleCount: wholeNumber(queueRaw.cycleCount),
  };

  const touches: SessionTouchSnapshot[] = [];
  if (Array.isArray(r.touches)) {
    for (const item of r.touches) {
      if (!item || typeof item !== 'object') continue;
      const t = item as Record<string, unknown>;
      const cardId = Number(t.cardId);
      if (!Number.isFinite(cardId)) continue;
      const kind = t.firstKind;
      touches.push({
        cardId,
        misses: wholeNumber(t.misses),
        firstKind: kind === 'correct' || kind === 'miss' ? kind : null,
        firstMs: wholeNumber(t.firstMs),
      });
    }
  }

  return {
    version: 1,
    sessionId: r.sessionId,
    profileId,
    poolKey: r.poolKey,
    poolMode: r.poolMode,
    mistakeKind: r.mistakeKind,
    config,
    queue,
    activeSlot: wholeNumber(r.activeSlot),
    typedTotal: wholeNumber(r.typedTotal),
    missesTotal: wholeNumber(r.missesTotal),
    touches,
    allMeanings: Boolean(r.allMeanings),
    meaningOpen: numberList(r.meaningOpen),
    meaningClosed: numberList(r.meaningClosed),
    elapsedMs: wholeNumber(r.elapsedMs),
    cardElapsedMs: wholeNumber(r.cardElapsedMs),
    wordTyped: typeof r.wordTyped === 'string' ? r.wordTyped : '',
    sentenceRaw: typeof r.sentenceRaw === 'string' ? r.sentenceRaw : '',
    romajiOn: r.romajiOn !== false,
    savedAt: Number.isFinite(Number(r.savedAt)) ? Number(r.savedAt) : Date.now(),
  };
}

function isStudyCardList(raw: unknown): raw is StudyCard[] {
  if (!Array.isArray(raw) || raw.length === 0) return false;
  for (const item of raw) {
    if (!item || typeof item !== 'object') return false;
    const card = item as Record<string, unknown>;
    if (!Number.isFinite(Number(card.cardId))) return false;
    if (typeof card.prompt !== 'string') return false;
    if (!Array.isArray(card.accepted)) return false;
    if (typeof card.meaning !== 'string') return false;
  }
  return true;
}

/* ------------------------------------------------------------------ public */

/** Load the last saved snapshot metadata (synchronous localStorage read). */
export function loadSessionSnapshotMeta(profileId: string): SessionSnapshotMeta | null {
  const local = readLocalMeta(profileId);
  if (local.status !== 'ok') return null;
  return sanitizeMeta(local.value, profileId);
}

/** Same as above, with IndexedDB fallback when localStorage is unavailable. */
export async function loadSessionSnapshotMetaAsync(profileId: string): Promise<SessionSnapshotMeta | null> {
  const local = readLocalMeta(profileId);
  if (local.status === 'ok') return sanitizeMeta(local.value, profileId);
  const raw = await idbGet(STORE_META, profileId);
  return sanitizeMeta(raw, profileId);
}

export function saveSessionSnapshotMeta(meta: SessionSnapshotMeta): void {
  writeLocalMeta(meta.profileId, meta);
  pendingMeta.set(meta.profileId, meta);
  flushMetaFallback();
}

export function saveSessionCards(profileId: string, sessionId: string, cards: StudyCard[]): Promise<void> {
  const key = cardStoreKey(profileId, sessionId);
  const copy = [...cards];
  return enqueue(async () => {
    await idbPutMany(STORE_CARDS, [[key, copy]]);
  });
}

export async function loadSessionCards(profileId: string, sessionId: string): Promise<StudyCard[] | null> {
  const raw = await idbGet(STORE_CARDS, cardStoreKey(profileId, sessionId));
  return isStudyCardList(raw) ? raw : null;
}

/** Delete only the stored cards for one session; never touches the active snapshot meta. */
export function deleteSessionCards(profileId: string, sessionId: string): void {
  void enqueue(async () => {
    await idbDeleteMany(STORE_CARDS, [cardStoreKey(profileId, sessionId)]);
  });
}

/** Delete the saved snapshot (meta + session cards). Safe to call repeatedly. */
export function clearSessionSnapshot(profileId: string, sessionId?: string): void {
  const knownSessionId = sessionId ?? loadSessionSnapshotMeta(profileId)?.sessionId;
  pendingMeta.delete(profileId);
  removeLocalMeta(profileId);
  void enqueue(async () => {
    await idbDeleteMany(STORE_META, [profileId]);
    if (knownSessionId) await idbDeleteMany(STORE_CARDS, [cardStoreKey(profileId, knownSessionId)]);
  });
}
