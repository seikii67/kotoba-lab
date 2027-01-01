import type { CardKind, SessionConfig, StatRecord } from '../types';
import { statKind } from '../lib/grade';
import { loadSavedMappings, type SavedPrefs } from '../lib/storage';
import {
  ankiSessionPoolKey,
  mistakesSessionPoolKey,
  type SessionMistakeKind,
  type SessionPoolMode,
} from '../lib/poolIdentity';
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
