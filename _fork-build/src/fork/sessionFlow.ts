import type { CardKind, SessionConfig, StatRecord, StudyCard } from '../types';
import { getAllStats } from '../lib/db';
import { statKind } from '../lib/grade';
import { loadSavedMappings, type SavedPrefs } from '../lib/storage';
import {
  ankiSessionPoolKey,
  clearSessionSnapshot,
  deleteSessionCards,
  loadSessionCards,
  loadSessionSnapshotMeta,
  loadSessionSnapshotMetaAsync,
  mistakesSessionPoolKey,
  newSessionId,
  saveSessionCards,
  type SessionMistakeKind,
  type SessionPoolMode,
  type SessionSnapshotMeta,
} from '../lib/sessionStore';
import { MOCK_DECK_NAME } from '../data/mockDeck';

export interface SessionScope {
  profileId: string;
  poolMode: SessionPoolMode;
  mistakeKind: SessionMistakeKind;
  prefs: SavedPrefs;
}

export function effectiveDeck(prefs: SavedPrefs): string {
  return prefs.backend === 'mock' ? MOCK_DECK_NAME : prefs.deckName;
}

export function currentPoolKey(scope: SessionScope): string {
  const { profileId, poolMode, mistakeKind, prefs } = scope;
  const deck = effectiveDeck(prefs);
  if (poolMode === 'mistakes') {
    return mistakesSessionPoolKey(
      profileId,
      { backend: prefs.backend, deckName: deck, order: prefs.order },
      mistakeKind,
    );
  }
  return ankiSessionPoolKey(profileId, {
    backend: prefs.backend,
    deckName: deck,
    source: prefs.source,
    order: prefs.order,
    count: prefs.count,
    cardType: prefs.cardType,
  });
}

/** Current difficulty, mistake threshold and field mappings always win over saved ones. */
export function latestSessionConfig(base: SessionConfig, prefs: SavedPrefs): SessionConfig {
  return {
    ...base,
    difficulty: prefs.difficulty,
    mistakeThreshold: prefs.mistakeThreshold,
    mappings: loadSavedMappings(),
  };
}

export function buildAnkiConfig(prefs: SavedPrefs): SessionConfig {
  return {
    backend: prefs.backend,
    deckName: effectiveDeck(prefs),
    source: prefs.source,
    order: prefs.order,
    count: prefs.count,
    difficulty: prefs.difficulty,
    cardType: prefs.cardType,
    mistakeThreshold: prefs.mistakeThreshold,
    mappings: loadSavedMappings(),
  };
}

export function buildMistakeConfig(prefs: SavedPrefs, usable: StatRecord[]): SessionConfig {
  const drillCardKinds: Record<number, CardKind> = {};
  for (const row of usable) drillCardKinds[row.cardId] = statKind(row);
  return {
    backend: prefs.backend,
    deckName: effectiveDeck(prefs),
    source: prefs.source,
    order: prefs.order,
    count: usable.length,
    difficulty: prefs.difficulty,
    cardType: statKind(usable[0]),
    mistakeThreshold: prefs.mistakeThreshold,
    mistakeBook: true,
    drillCardIds: usable.map((row) => row.cardId),
    drillCardKinds,
    mappings: loadSavedMappings(),
  };
}

/** Remove any saved session snapshot for this profile. */
export function discardSnapshot(profileId: string): void {
  const snapshot = loadSessionSnapshotMeta(profileId);
  if (snapshot) clearSessionSnapshot(profileId, snapshot.sessionId);
}

function snapshotMatchesScope(snapshot: SessionSnapshotMeta, scope: SessionScope): boolean {
  return (
    snapshot.profileId === scope.profileId &&
    snapshot.poolMode === scope.poolMode &&
    snapshot.poolKey === currentPoolKey(scope)
  );
}

/**
 * Load the saved snapshot once (localStorage with IndexedDB fallback) and keep it only
 * when it belongs to the current pool. Mismatched snapshots are cleared.
 */
export async function prepareSnapshot(
  scope: SessionScope,
  fresh: boolean,
): Promise<SessionSnapshotMeta | null> {
  if (fresh) return null;
  let candidate: SessionSnapshotMeta | null = null;
  try {
    candidate = await loadSessionSnapshotMetaAsync(scope.profileId);
  } catch {
    candidate = null;
  }
  if (!candidate) return null;
  if (snapshotMatchesScope(candidate, scope)) return candidate;
  clearSessionSnapshot(scope.profileId, candidate.sessionId);
  return null;
}

export interface RestoredSession {
  cards: StudyCard[];
  config: SessionConfig;
  allStats: StatRecord[];
  sessionId: string;
  snapshot: SessionSnapshotMeta;
}

export type RestoreResult =
  | { status: 'restored'; session: RestoredSession }
  | { status: 'fresh' }
  | { status: 'stop' };

/** Resume a validated snapshot, or report that its cards are gone or the load was superseded. */
export async function restoreSession(
  snapshot: SessionSnapshotMeta | null,
  prefs: SavedPrefs,
  isStale: () => boolean,
): Promise<RestoreResult> {
  if (!snapshot) return { status: 'fresh' };
  if (isStale()) return { status: 'stop' };
  const cards = await loadSessionCards(snapshot.profileId, snapshot.sessionId);
  if (isStale()) return { status: 'stop' };
  if (!cards || cards.length === 0) {
    clearSessionSnapshot(snapshot.profileId, snapshot.sessionId);
    return { status: 'fresh' };
  }
  let allStats: StatRecord[] = [];
  try {
    allStats = await getAllStats();
  } catch {
    allStats = [];
  }
  if (isStale()) return { status: 'stop' };
  return {
    status: 'restored',
    session: {
      cards,
      config: latestSessionConfig(snapshot.config, prefs),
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
