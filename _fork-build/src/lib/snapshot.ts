import type { CardKind, Difficulty, FirstTry, MappingsMap, SessionConfig, StudyCard } from '../types';
import type { CycleQueueState } from './typingQueue';
import type { SessionMistakeKind, SessionPoolMode } from './poolIdentity';
import { openIdbDatabase } from './idb';
import { readStats } from './history';

/**
 * Single owner of an in-progress typing session:
 * - compact metadata in localStorage (IndexedDB fallback when localStorage is unavailable),
 * - the loaded cards in IndexedDB,
 * - prepare / save / clear / restore lifecycle.
 */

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
const LOCAL_META_PREFIX = 'kotoba-lab.session.v1.';
const SAVE_DEBOUNCE_MS = 150;

const idb = openIdbDatabase(DB_NAME, DB_VERSION, [STORE_CARDS, STORE_META]);
const pendingMeta = new Map<string, SessionSnapshotMeta>();
let metaTimer: ReturnType<typeof setTimeout> | null = null;

function metaStorageKey(profileId: string): string {
  return `${LOCAL_META_PREFIX}${profileId}`;
}

function cardStoreKey(profileId: string, sessionId: string): string {
  return `${profileId}\u241F${sessionId}`;
}

export function newSessionId(): string {
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Snapshot configs only carry what the board itself needs; mappings are overlaid on restore. */
export function configForSnapshot(
  config: SessionConfig,
  threshold: number | null,
  difficulty: Difficulty,
): SessionConfig {
  return { ...config, mistakeThreshold: threshold, difficulty, mappings: {} };
}

/* ------------------------------------------------------------ local storage */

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

function writeLocalMeta(profileId: string, meta: SessionSnapshotMeta): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(metaStorageKey(profileId), JSON.stringify(meta));
    return true;
  } catch {
    return false;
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

/* ------------------------------------------------------------- meta writes */

function flushPendingMeta(profileId?: string): void {
  if (profileId !== undefined) {
    const meta = pendingMeta.get(profileId);
    if (!meta) return;
    pendingMeta.delete(profileId);
    writePendingEntry(profileId, meta);
    return;
  }
  if (metaTimer !== null) {
    clearTimeout(metaTimer);
    metaTimer = null;
  }
  if (pendingMeta.size === 0) return;
  const batch = [...pendingMeta.entries()];
  pendingMeta.clear();
  const failed: [string, SessionSnapshotMeta][] = [];
  for (const [id, meta] of batch) {
    if (!writeLocalMeta(id, meta)) failed.push([id, meta]);
  }
  persistFailedMeta(failed);
}

function writePendingEntry(profileId: string, meta: SessionSnapshotMeta): void {
  if (writeLocalMeta(profileId, meta)) return;
  persistFailedMeta([[profileId, meta]]);
}

function persistFailedMeta(entries: [string, SessionSnapshotMeta][]): void {
  if (entries.length === 0) return;
  for (const [profileId] of entries) removeLocalMeta(profileId);
  const wrapped: [string, unknown][] = entries.map(([profileId, meta]) => [
    profileId,
    { fallback: true, meta },
  ]);
  void idb.enqueue(async () => {
    await idb.putMany(STORE_META, wrapped);
  });
}

/** New fallback entries are wrapped; older raw IDB metadata is not trusted as a fallback. */
function unwrapFallbackMeta(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  if (record.fallback !== true) return null;
  return record.meta;
}

function storedMetaPayload(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  if (record.fallback === true) return record.meta;
  return raw;
}

/**
 * Queue an in-progress snapshot. Rapid typing events are coalesced into one write;
 * callers flush immediately on blur/pagehide/destroy/finish.
 */
export function saveSnapshotMeta(meta: SessionSnapshotMeta, immediate = false): void {
  pendingMeta.set(meta.profileId, meta);
  if (immediate) {
    flushPendingMeta(meta.profileId);
    return;
  }
  if (metaTimer === null) {
    metaTimer = setTimeout(() => {
      metaTimer = null;
      flushPendingMeta();
    }, SAVE_DEBOUNCE_MS);
  }
}

export function flushSnapshotMeta(profileId?: string): void {
  flushPendingMeta(profileId);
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
  if (c.mistakeThreshold !== null && !Number.isFinite(Number(c.mistakeThreshold))) return null;
  if (!c.mappings || typeof c.mappings !== 'object') return null;
  const config: SessionConfig = {
    backend: c.backend,
    deckName: c.deckName,
    source: c.source,
    order: c.order,
    count: wholeNumber(c.count),
    cardType: c.cardType,
    mistakeThreshold:
      c.mistakeThreshold === null ? null : Math.max(1, wholeNumber(c.mistakeThreshold, 3)),
    difficulty:
      c.difficulty === 'expert' || c.difficulty === 'master' ? c.difficulty : 'normal',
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

/* ------------------------------------------------------------- meta reads */

/** Read the saved snapshot metadata (localStorage first, IndexedDB fallback). */
export async function readSnapshotMeta(profileId: string): Promise<SessionSnapshotMeta | null> {
  const local = readLocalMeta(profileId);
  if (local.status === 'unavailable') {
    // Older builds kept raw metadata in IndexedDB when localStorage was blocked.
    const raw = await idb.get(STORE_META, profileId);
    return sanitizeMeta(storedMetaPayload(raw), profileId);
  }
  if (local.value !== null) {
    const meta = sanitizeMeta(local.value, profileId);
    if (meta) return meta;
    return null;
  }
  const raw = await idb.get(STORE_META, profileId);
  return sanitizeMeta(unwrapFallbackMeta(raw), profileId);
}

/* ------------------------------------------------------------- snapshot cards */

export function saveSessionCards(profileId: string, sessionId: string, cards: StudyCard[]): Promise<void> {
  const key = cardStoreKey(profileId, sessionId);
  const copy = [...cards];
  return idb.enqueue(async () => {
    await idb.putMany(STORE_CARDS, [[key, copy]]);
  });
}

export async function loadSessionCards(profileId: string, sessionId: string): Promise<StudyCard[] | null> {
  const raw = await idb.get(STORE_CARDS, cardStoreKey(profileId, sessionId));
  return isStudyCardList(raw) ? raw : null;
}

export function deleteSessionCards(profileId: string, sessionId: string): void {
  void idb.enqueue(async () => {
    await idb.deleteMany(STORE_CARDS, [cardStoreKey(profileId, sessionId)]);
  });
}

/** Delete the saved snapshot (meta + session cards). Safe to call repeatedly. */
export function clearSessionSnapshot(profileId: string, sessionId?: string): void {
  const pending = pendingMeta.get(profileId);
  pendingMeta.delete(profileId);
  if (pendingMeta.size === 0 && metaTimer !== null) {
    clearTimeout(metaTimer);
    metaTimer = null;
  }
  let knownSessionId = sessionId ?? pending?.sessionId;
  const local = readLocalMeta(profileId);
  if (!knownSessionId && local.status === 'ok' && local.value && typeof local.value === 'object') {
    const id = (local.value as { sessionId?: unknown }).sessionId;
    if (typeof id === 'string' && id) knownSessionId = id;
  }
  removeLocalMeta(profileId);
  void idb.enqueue(async () => {
    if (!knownSessionId) {
      const raw = await idb.get(STORE_META, profileId);
      const payload = storedMetaPayload(raw);
      if (payload && typeof payload === 'object') {
        const id = (payload as { sessionId?: unknown }).sessionId;
        if (typeof id === 'string' && id) knownSessionId = id;
      }
    }
    await idb.deleteMany(STORE_META, [profileId]);
    if (knownSessionId) await idb.deleteMany(STORE_CARDS, [cardStoreKey(profileId, knownSessionId)]);
  });
}

/* ------------------------------------------------------------- lifecycle */

export interface SnapshotScope {
  profileId: string;
  poolKey: string;
  poolMode: SessionPoolMode;
}

export async function discardSnapshot(profileId: string): Promise<void> {
  let existing: SessionSnapshotMeta | null = null;
  try {
    existing = await readSnapshotMeta(profileId);
  } catch {
    existing = null;
  }
  clearSessionSnapshot(profileId, existing?.sessionId);
}

/**
 * Read the saved snapshot once and keep it only when it belongs to the current pool.
 * A fresh request discards any saved snapshot; mismatched snapshots are cleared.
 */
export async function prepareSnapshot(scope: SnapshotScope, fresh: boolean): Promise<SessionSnapshotMeta | null> {
  if (fresh) {
    await discardSnapshot(scope.profileId);
    return null;
  }
  let candidate: SessionSnapshotMeta | null = null;
  try {
    candidate = await readSnapshotMeta(scope.profileId);
  } catch {
    candidate = null;
  }
  if (!candidate) return null;
  if (
    candidate.profileId === scope.profileId &&
    candidate.poolMode === scope.poolMode &&
    candidate.poolKey === scope.poolKey
  ) {
    return candidate;
  }
  clearSessionSnapshot(scope.profileId, candidate.sessionId);
  return null;
}

export interface RestoredSession {
  cards: StudyCard[];
  config: SessionConfig;
  allStats: ReturnType<typeof readStats>;
  sessionId: string;
  snapshot: SessionSnapshotMeta;
}

export type RestoreResult =
  | { status: 'restored'; session: RestoredSession }
  | { status: 'fresh' }
  | { status: 'stop' };

export interface RestoreOptions {
  isStale: () => boolean;
  latestConfig: (base: SessionConfig) => SessionConfig;
}

/** Resume a validated snapshot, or report that its cards are gone or the load was superseded. */
export async function restoreSession(
  snapshot: SessionSnapshotMeta | null,
  options: RestoreOptions,
): Promise<RestoreResult> {
  if (!snapshot) return { status: 'fresh' };
  if (options.isStale()) return { status: 'stop' };
  const cards = await loadSessionCards(snapshot.profileId, snapshot.sessionId);
  if (options.isStale()) return { status: 'stop' };
  if (!cards || cards.length === 0) {
    clearSessionSnapshot(snapshot.profileId, snapshot.sessionId);
    return { status: 'fresh' };
  }
  let allStats: ReturnType<typeof readStats> = [];
  try {
    allStats = readStats(snapshot.profileId);
  } catch {
    allStats = [];
  }
  if (options.isStale()) return { status: 'stop' };
  return {
    status: 'restored',
    session: {
      cards,
      config: options.latestConfig(snapshot.config),
      allStats,
      sessionId: snapshot.sessionId,
      snapshot,
    },
  };
}

export type FreshSessionResult = { status: 'ready'; sessionId: string } | { status: 'stop' };

/** Start a new session id and persist its cards; deletes the cards if the load went stale. */
export async function createFreshSession(
  profileId: string,
  cards: StudyCard[],
  isStale: () => boolean,
): Promise<FreshSessionResult> {
  const sessionId = newSessionId();
  clearSessionSnapshot(profileId);
  try {
    await saveSessionCards(profileId, sessionId, cards);
  } catch (cause) {
    console.warn('Could not persist session cards', cause);
  }
  if (isStale()) {
    deleteSessionCards(profileId, sessionId);
    return { status: 'stop' };
  }
  return { status: 'ready', sessionId };
}
