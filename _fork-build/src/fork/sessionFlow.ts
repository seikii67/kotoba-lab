import type { SessionConfig, StatRecord } from '../types';
import { loadSavedMappings, type SavedPrefs } from '../lib/storage';
import {
  ankiSessionPoolKey,
  mistakesSessionPoolKey,
  type SessionPoolMode,
} from '../lib/poolIdentity';
import { MOCK_DECK_NAME } from '../data/mockDeck';

export interface SessionScope {
  profileId: string;
  poolMode: SessionPoolMode;
  prefs: SavedPrefs;
}

export function effectiveDeck(prefs: SavedPrefs): string {
  return prefs.backend === 'mock' ? MOCK_DECK_NAME : prefs.deckName;
}

export function currentPoolKey(scope: SessionScope): string {
  const { profileId, poolMode, prefs } = scope;
  const deck = effectiveDeck(prefs);
  if (poolMode === 'mistakes') {
    return mistakesSessionPoolKey(profileId, {
      backend: prefs.backend,
      deckName: deck,
      order: prefs.order,
    });
  }
  return ankiSessionPoolKey(profileId, {
    backend: prefs.backend,
    deckName: deck,
    source: prefs.source,
    order: prefs.order,
    count: prefs.count,
  });
}

/** Current mistake threshold and field mappings always win over saved ones. */
export function latestSessionConfig(base: SessionConfig, prefs: SavedPrefs): SessionConfig {
  return {
    ...base,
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
    mistakeThreshold: prefs.mistakeThreshold,
    mappings: loadSavedMappings(),
  };
}

export function buildMistakeConfig(prefs: SavedPrefs, usable: StatRecord[]): SessionConfig {
  return {
    backend: prefs.backend,
    deckName: effectiveDeck(prefs),
    source: prefs.source,
    order: prefs.order,
    count: usable.length,
    mistakeThreshold: prefs.mistakeThreshold,
    mistakeBook: true,
    drillCardIds: usable.map((row) => row.cardId),
    mappings: loadSavedMappings(),
  };
}
