import type { Backend, CardKind, CardSource, OrderMode } from '../types';

/**
 * One source of truth for keys that identify a study pool, its cached selection and
 * the epochs that invalidate them when local stats or mappings change.
 */

export type SessionPoolMode = 'anki' | 'mistakes';
export type SessionMistakeKind = 'all' | 'word' | 'sentence';

const SEP = '\u241F';
const EPOCH_KEY = 'kotoba-lab.epochs.v1';

let clearEpoch = 0;
let loadedEpochs = false;
let statsEpochValue = 0;
let mappingsEpochValue = 0;

/** Bumped by an explicit card-cache clear so in-flight reads/writes cannot land stale data. */
export function cacheEpoch(): number {
  return clearEpoch;
}

export function bumpCacheEpoch(): number {
  clearEpoch += 1;
  return clearEpoch;
}

function readStoredEpochs(): { stats: number; mappings: number } {
  const result = { stats: 0, mappings: 0 };
  if (typeof localStorage === 'undefined') return result;
  let raw: string | null;
  try {
    raw = localStorage.getItem(EPOCH_KEY);
  } catch {
    return result;
  }
  if (!raw) return result;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (parsed && typeof parsed === 'object') {
      const stats = Number(parsed.stats);
      const mappings = Number(parsed.mappings);
      if (Number.isFinite(stats) && stats >= 0) result.stats = Math.trunc(stats);
      if (Number.isFinite(mappings) && mappings >= 0) result.mappings = Math.trunc(mappings);
    }
  } catch {
    // Ignore corrupt counters and start from zero.
  }
  return result;
}

function ensureEpochs(): void {
  if (loadedEpochs) return;
  loadedEpochs = true;
  const stored = readStoredEpochs();
  statsEpochValue = stored.stats;
  mappingsEpochValue = stored.mappings;
}

function persistEpochs(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      EPOCH_KEY,
      JSON.stringify({ stats: statsEpochValue, mappings: mappingsEpochValue }),
    );
  } catch {
    // Storage can be full or disabled; the in-memory counters still hold for this page.
  }
}

/** Bumped whenever local typing stats are written; selections built from old stats go stale. */
export function statsEpoch(): number {
  ensureEpochs();
  return statsEpochValue;
}

export function bumpStatsEpoch(): number {
  ensureEpochs();
  statsEpochValue += 1;
  persistEpochs();
  return statsEpochValue;
}

/** Bumped whenever field mappings are saved; selections built with old mappings go stale. */
export function mappingsEpoch(): number {
  ensureEpochs();
  return mappingsEpochValue;
}

export function bumpMappingsEpoch(): number {
  ensureEpochs();
  mappingsEpochValue += 1;
  persistEpochs();
  return mappingsEpochValue;
}

export function poolCacheKey(backend: Backend, deckName: string, source: CardSource): string {
  return [backend, deckName, source].join(SEP);
}

export interface SelectionCacheKeyInput {
  profileId: string;
  backend: Backend;
  deckName: string;
  source: CardSource;
  cardType: CardKind;
  count: number;
  order: OrderMode;
  statsEpoch?: number;
  mappingsEpoch?: number;
}

export function selectionCacheKey(input: SelectionCacheKeyInput): string {
  const sEpoch = input.statsEpoch ?? statsEpoch();
  const mEpoch = input.mappingsEpoch ?? mappingsEpoch();
  return [
    input.profileId,
    input.backend,
    input.deckName,
    input.source,
    input.cardType,
    String(input.count),
    input.order,
    String(sEpoch),
    String(mEpoch),
  ].join(SEP);
}

function withMappingsEpoch(parts: (string | number)[]): string {
  const epoch = mappingsEpoch();
  // Epoch 0 keeps the legacy key shape so an in-progress session saved before the
  // upgrade still restores; once mappings change, the epoch keeps old sessions out.
  if (epoch > 0) parts.push(epoch);
  return parts.join(SEP);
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
  return withMappingsEpoch([
    'anki',
    profileId,
    input.backend,
    input.deckName,
    input.source,
    input.order,
    String(input.count),
    input.cardType,
  ]);
}

export function mistakesSessionPoolKey(
  profileId: string,
  input: { backend: string; deckName: string; order: string },
  mistakeKind: SessionMistakeKind,
): string {
  return withMappingsEpoch([
    'mistakes',
    profileId,
    input.backend,
    input.deckName,
    input.order,
    mistakeKind,
  ]);
}
