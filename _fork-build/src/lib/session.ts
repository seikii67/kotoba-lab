import type { AnkiCardInfo, Backend, DeckSource, FieldMapping, OrderMode, SessionConfig, StatRecord, StudyCard } from '../types';
import {
  cardToSentenceStudyCard,
  cardToStudyCard,
  inferMapping,
  inferSentenceMapping,
  mappingKey,
} from './mapping';
import { enrichSentenceCard } from './sentence';
import { isSteady, isWeak, weaknessScore } from './grade';
import { readCachedSelection, writeCachedSelection } from './cardCache';
import { cacheEpoch, mappingsEpoch, selectionCacheKey, statsEpoch } from './poolIdentity';

/** The fork has no Jisho proxy; cards without a meaning stay with an empty meaning. */
function fillMissingMeanings(cards: StudyCard[]): StudyCard[] {
  return cards;
}

export type Rng = () => number;

export interface BuildSessionOptions {
  /** Called after each loaded batch: cards loaded, candidate IDs examined so far, total candidates. */
  onProgress?: (loaded: number, examined: number, total: number) => void;
  signal?: AbortSignal;
  /** Profile whose cached selection is being read/written. */
  profileId?: string;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  const error = new Error('Session build cancelled');
  error.name = 'AbortError';
  throw error;
}

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Deterministic, evenly spread sample used for field-mapping previews. */
export function pickEvenly<T>(items: readonly T[], max: number): T[] {
  if (items.length === 0 || max <= 0) return [];
  if (items.length <= max) return [...items];
  if (max === 1) return [items[0]];
  const indices = new Set<number>();
  for (let i = 0; i < max; i += 1) {
    indices.add(Math.round((i * (items.length - 1)) / (max - 1)));
  }
  return [...indices].sort((a, b) => a - b).map((index) => items[index]);
}

/**
 * Reorder the chosen pool for a session.
 * weak-first puts local mistakes at the front; everything else is shuffled behind them.
 */
export function orderCandidates(
  cardIds: readonly number[],
  order: OrderMode,
  stats: StatRecord[],
  now: number,
  rng: Rng = Math.random,
): number[] {
  if (order === 'deck-order') return [...cardIds];
  if (order === 'shuffle') return shuffle(cardIds, rng);

  const byId = new Map(stats.map((stat) => [stat.cardId, stat]));
  const weak: { id: number; score: number; lastMissAt: number }[] = [];
  const rest: number[] = [];

  for (const id of cardIds) {
    const stat = byId.get(id);
    if (stat && stat.misses > 0 && isWeak(stat) && !isSteady(stat)) {
      weak.push({ id, score: weaknessScore(stat, now), lastMissAt: stat.lastMissAt ?? 0 });
    } else {
      rest.push(id);
    }
  }

  weak.sort((a, b) => b.score - a.score || b.lastMissAt - a.lastMissAt || a.id - b.id);
  return [...weak.map((entry) => entry.id), ...shuffle(rest, rng)];
}

/**
 * Keep only card IDs the chosen backend can look up. AnkiConnect rejects non-positive IDs,
 * which show up when demo-deck rows are still sitting in the mistake book after switching back to Anki.
 */
export function filterDrillCardsForBackend<T extends { cardId: number }>(backend: Backend, cards: readonly T[]): T[] {
  if (backend !== 'anki') return [...cards];
  return cards.filter((card) => Number.isSafeInteger(card.cardId) && card.cardId > 0);
}

async function buildCardFromInfo(
  info: AnkiCardInfo,
  sample: AnkiCardInfo[],
  config: SessionConfig,
  resolvedMappings: Map<string, FieldMapping>,
  seenNotes: Set<number>,
): Promise<StudyCard | null> {
  if (seenNotes.has(info.noteId)) return null;
  seenNotes.add(info.noteId);

  const sentenceMode = config.cardType === 'sentence';
  const deckName = info.deckName || config.deckName;
  const key = mappingKey(deckName, info.modelName);
  let mapping = resolvedMappings.get(key) ?? config.mappings[key];
  if (!mapping) {
    const modelSample = sample.filter((entry) => entry.modelName === info.modelName);
    mapping = inferMapping(modelSample.length > 0 ? modelSample : sample);
    resolvedMappings.set(key, mapping);
  } else if (sentenceMode && !mapping.sentence) {
    // Saved word-only mappings predate sentence fields: fill them from a sample.
    const modelSample = sample.filter((entry) => entry.modelName === info.modelName);
    mapping = { ...mapping, ...inferSentenceMapping(modelSample.length > 0 ? modelSample : sample) };
    resolvedMappings.set(key, mapping);
  }

  if (sentenceMode) {
    const built = cardToSentenceStudyCard(info, mapping);
    if (!built) return null;
    return enrichSentenceCard(built);
  }
  return cardToStudyCard(info, mapping);
}

/**
 * Build one test's cards. Only local stats are read here; callers pass them in,
 * which keeps this unit testable and keeps deck pools honest (no outside cards pulled in).
 * `config.count <= 0` loads the whole selected pool (Max).
 * When `config.drillCardIds` is set, those exact cards are built for the Mistake Book.
 */
export async function buildSessionCards(
  source: DeckSource,
  config: SessionConfig,
  stats: StatRecord[],
  now: number = Date.now(),
  rng: Rng = Math.random,
  options: BuildSessionOptions = {},
): Promise<StudyCard[]> {
  const { onProgress, signal } = options;
  const profileId = options.profileId ?? 'guest';
  const startCacheEpoch = cacheEpoch();
  const startStatsEpoch = statsEpoch();
  const startMappingsEpoch = mappingsEpoch();
  const resolvedMappings = new Map<string, FieldMapping>();
  throwIfAborted(signal);

  if (config.drillCardIds) {
    const ids = [...new Set(config.drillCardIds)];
    const total = ids.length;
    onProgress?.(0, 0, total);
    if (total === 0) return [];
    const byId = new Map<number, AnkiCardInfo>();
    const allInfos: AnkiCardInfo[] = [];
    const seenNotes = new Set<number>();
    const drilled: StudyCard[] = [];
    for (let start = 0; start < total; start += 100) {
      throwIfAborted(signal);
      const chunk = ids.slice(start, start + 100);
      const infos = await source.cardsInfo(chunk);
      throwIfAborted(signal);
      allInfos.push(...infos);
      for (const info of allInfos) byId.set(info.cardId, info);
      for (const id of chunk) {
        const info = byId.get(id);
        if (!info) continue;
        const drillKind = config.drillCardKinds?.[id] ?? config.cardType;
        const cardConfig = drillKind === config.cardType ? config : { ...config, cardType: drillKind };
        const card = await buildCardFromInfo(info, allInfos, cardConfig, resolvedMappings, seenNotes);
        if (card) drilled.push(card);
      }
      onProgress?.(drilled.length, Math.min(start + chunk.length, total), total);
    }
    return fillMissingMeanings(drilled);
  }

  const pool = await source.listCards(config.deckName, config.source);
  throwIfAborted(signal);
  if (pool.length === 0) {
    onProgress?.(0, 0, 0);
    return [];
  }

  const selectKey = selectionCacheKey({
    profileId,
    backend: config.backend,
    deckName: config.deckName,
    source: config.source,
    cardType: config.cardType,
    count: config.count,
    order: config.order,
    statsEpoch: startStatsEpoch,
    mappingsEpoch: startMappingsEpoch,
  });
  // Shuffle always reshuffles the full pool; cached selection order is only reused for
  // deterministic orders (weak-first / deck-order / Most misses).
  const cachedSelection = config.order === 'shuffle' ? null : await readCachedSelection(selectKey);
  throwIfAborted(signal);
  const poolIds = new Set(pool);
  const firstIds: number[] = [];
  const firstSeen = new Set<number>();
  if (cachedSelection) {
    for (const value of cachedSelection) {
      const id = Number(value);
      if (!poolIds.has(id) || firstSeen.has(id)) continue;
      firstSeen.add(id);
      firstIds.push(id);
    }
  }
  const remainingPool = pool.filter((id) => !firstSeen.has(id));
  const candidates = [...firstIds, ...orderCandidates(remainingPool, config.order, stats, now, rng)];
  const total = candidates.length;
  const isMax = config.count <= 0;
  const maxExamined = isMax ? total : Math.min(total, Math.max(config.count * 8, 80));
  onProgress?.(0, 0, total);

  const cards: StudyCard[] = [];
  const seenNotes = new Set<number>();
  let cursor = 0;

  while (isMax ? cursor < maxExamined : cards.length < config.count && cursor < maxExamined) {
    throwIfAborted(signal);
    const remaining = isMax ? maxExamined - cursor : config.count - cards.length;
    // The cached selection already sits at the front of `candidates`. Ask for just the
    // cards still needed first, so a reload reuses cached cards without prefetching
    // uncached candidates from Anki.
    const reuseFirst = !isMax && cursor === 0 && firstIds.length > 0;
    const batchSize = isMax
      ? Math.min(240, maxExamined - cursor)
      : reuseFirst
        ? Math.min(60, maxExamined - cursor, remaining)
        : Math.min(60, maxExamined - cursor, Math.max(12, remaining * 3));
    const ids = candidates.slice(cursor, cursor + batchSize);
    cursor += ids.length;

    const infos = await source.cardsInfo(ids);
    throwIfAborted(signal);
    const byId = new Map(infos.map((info) => [info.cardId, info]));

    for (const id of ids) {
      if (!isMax && cards.length >= config.count) break;
      const info = byId.get(id);
      if (!info) continue;
      const card = await buildCardFromInfo(info, infos, config, resolvedMappings, seenNotes);
      if (card) cards.push(card);
    }
    onProgress?.(cards.length, cursor, total);
  }

  throwIfAborted(signal);
  if (
    cacheEpoch() === startCacheEpoch &&
    statsEpoch() === startStatsEpoch &&
    mappingsEpoch() === startMappingsEpoch
  ) {
    await writeCachedSelection(selectKey, cards.map((card) => card.cardId), startCacheEpoch);
  }
  return fillMissingMeanings(cards);
}
