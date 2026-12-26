import type { DeckSource, FieldMapping, OrderMode, SessionConfig, StatRecord, StudyCard } from '../types';
import {
  cardToSentenceStudyCard,
  cardToStudyCard,
  inferMapping,
  inferSentenceMapping,
  mappingKey,
} from './mapping';
import { enrichSentenceCard } from './sentence';
import { fillMissingMeanings } from './dictionary';
import { isSteady, isWeak, lastAttemptVerdict, weaknessScore, type AttemptVerdict } from './grade';

export type Rng = () => number;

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

export type BookSort = 'weak-first' | 'failed-first' | 'passed-first';

function compareWeakFirst(a: StatRecord, b: StatRecord, now: number): number {
  const aWeak = isWeak(a);
  const bWeak = isWeak(b);
  if (aWeak !== bWeak) return aWeak ? -1 : 1;
  if (aWeak && bWeak) return weaknessScore(b, now) - weaknessScore(a, now) || b.misses - a.misses;
  return b.updatedAt - a.updatedAt;
}

/** Stats sorted for the mistake book: weak or a chosen pass/fail verdict first, then most recently seen. */
export function sortStatsForBook(stats: StatRecord[], now: number, sort: BookSort = 'weak-first'): StatRecord[] {
  if (sort === 'weak-first') return [...stats].sort((a, b) => compareWeakFirst(a, b, now));
  const preferred: AttemptVerdict = sort === 'failed-first' ? 'fail' : 'pass';
  const rank = (stat: StatRecord) => {
    const verdict = lastAttemptVerdict(stat);
    if (verdict === preferred) return 0;
    return verdict === null ? 2 : 1;
  };
  return [...stats].sort((a, b) => rank(a) - rank(b) || compareWeakFirst(a, b, now));
}

/**
 * Build one session's cards. Only local stats are read here; callers pass them in,
 * which keeps this unit testable and keeps deck pools honest (no outside cards pulled in).
 */
export async function buildSessionCards(
  source: DeckSource,
  config: SessionConfig,
  stats: StatRecord[],
  now: number = Date.now(),
  rng: Rng = Math.random,
): Promise<StudyCard[]> {
  source.clearCache?.();
  const pool = await source.listCards(config.deckName, config.source);
  if (pool.length === 0) return [];

  const candidates = orderCandidates(pool, config.order, stats, now, rng);
  const maxExamined = Math.min(candidates.length, Math.max(config.count * 8, 80));

  const cards: StudyCard[] = [];
  const seenNotes = new Set<number>();
  const resolvedMappings = new Map<string, FieldMapping>();
  const sentenceMode = config.cardType === 'sentence';
  let cursor = 0;

  while (cards.length < config.count && cursor < maxExamined) {
    const remaining = config.count - cards.length;
    const batchSize = Math.min(60, maxExamined - cursor, Math.max(12, remaining * 3));
    const ids = candidates.slice(cursor, cursor + batchSize);
    cursor += ids.length;

    const infos = await source.cardsInfo(ids);
    const byId = new Map(infos.map((info) => [info.cardId, info]));

    for (const id of ids) {
      if (cards.length >= config.count) break;
      const info = byId.get(id);
      if (!info || seenNotes.has(info.noteId)) continue;
      seenNotes.add(info.noteId);

      const key = mappingKey(config.deckName, info.modelName);
      let mapping = resolvedMappings.get(key) ?? config.mappings[key];
      if (!mapping) {
        const modelSample = infos.filter((entry) => entry.modelName === info.modelName);
        mapping = inferMapping(modelSample);
        resolvedMappings.set(key, mapping);
      } else if (sentenceMode && !mapping.sentence) {
        // Saved word-only mappings predate sentence fields: fill them from a sample.
        const modelSample = infos.filter((entry) => entry.modelName === info.modelName);
        mapping = { ...mapping, ...inferSentenceMapping(modelSample) };
        resolvedMappings.set(key, mapping);
      }

      if (sentenceMode) {
        const built = cardToSentenceStudyCard(info, mapping);
        if (!built) continue;
        const ready = await enrichSentenceCard(built);
        if (ready) cards.push(ready);
      } else {
        const studyCard = cardToStudyCard(info, mapping);
        if (studyCard) cards.push(studyCard);
      }
    }
  }

  return fillMissingMeanings(cards);
}
