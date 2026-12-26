import { describe, expect, it } from 'vitest';
import { MOCK_DECK_NAME, mockDeckSource } from '../data/mockDeck';
import type { SessionConfig, StatRecord } from '../types';
import { applyAttempt } from './grade';
import { buildAnkiQuery } from './anki';
import { buildSessionCards, orderCandidates, pickEvenly, sortStatsForBook } from './session';

const baseConfig: SessionConfig = {
  backend: 'mock',
  deckName: MOCK_DECK_NAME,
  source: 'whole',
  order: 'weak-first',
  count: 5,
  mode: 'review',
  difficulty: 'normal',
  autoPlayAudio: true,
  mappings: {},
};

function weakStat(cardId: number, now: number): StatRecord {
  const card = {
    cardId,
    noteId: cardId,
    deckName: MOCK_DECK_NAME,
    modelName: 'Mock MLapis',
    prompt: 'x',
    accepted: ['x'],
    meaning: '',
    audio: [],
  };
  return applyAttempt(undefined, card, { firstTry: 'miss', elapsedMs: 1000, now });
}

describe('pickEvenly', () => {
  it('returns a deterministic spread without duplicates', () => {
    expect(pickEvenly([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 4)).toEqual([1, 4, 7, 10]);
    expect(pickEvenly([1, 2], 10)).toEqual([1, 2]);
    expect(pickEvenly([], 5)).toEqual([]);
  });
});

describe('orderCandidates', () => {
  it('places weak cards before everything else for weak-first', () => {
    const now = Date.now();
    const stats = [weakStat(-1004, now), weakStat(-1002, now)];
    const ordered = orderCandidates([-1000, -1001, -1002, -1003, -1004], 'weak-first', stats, now, () => 0.5);
    expect(ordered.slice(0, 2).sort()).toEqual([-1004, -1002].sort());
    expect(ordered).toHaveLength(5);
  });

  it('leaves deck order alone', () => {
    expect(orderCandidates([3, 1, 2], 'deck-order', [], Date.now())).toEqual([3, 1, 2]);
  });
});

describe('buildSessionCards with the mock deck', () => {
  it('auto-detects fields, puts weak cards first and skips kana-only cards', async () => {
    const now = Date.now();
    const stats = [weakStat(-1004, now)];
    const cards = await buildSessionCards(mockDeckSource, { ...baseConfig, count: 3 }, stats, now, () => 0.5);
    expect(cards).toHaveLength(3);
    expect(cards[0].cardId).toBe(-1004);
    expect(cards[0].prompt).toBe('褒美');
    expect(cards[0].accepted).toEqual(['ほうび']);
    expect(cards.map((card) => card.prompt)).not.toContain('わざと');
  });

  it('returns every typable mock card and skips the kana-only one when asked for more than exist', async () => {
    const cards = await buildSessionCards(mockDeckSource, { ...baseConfig, count: 50, order: 'deck-order' }, []);
    expect(cards).toHaveLength(20);
    expect(cards.every((card) => card.accepted[0] !== card.prompt)).toBe(true);
  });

  it('keeps the pool honest: due-today never pulls later cards', async () => {
    const cards = await buildSessionCards(
      mockDeckSource,
      { ...baseConfig, source: 'due-today', count: 50, order: 'deck-order' },
      [],
    );
    expect(cards).toHaveLength(11);
    expect(cards.map((card) => card.cardId)).not.toContain(-1015);
  });

  it('deduplicates notes and advances to the next batch when cards are skipped', async () => {
    const cards = await buildSessionCards(mockDeckSource, { ...baseConfig, count: 17, order: 'deck-order' }, []);
    expect(cards).toHaveLength(17);
    expect(new Set(cards.map((card) => card.noteId)).size).toBe(17);
  });
});

describe('buildAnkiQuery', () => {
  it('matches the intended queue and excludes suspended cards', () => {
    expect(buildAnkiQuery('Mining', 'whole')).toBe('deck:"Mining" -is:suspended');
    expect(buildAnkiQuery('Mining', 'due-today')).toBe('deck:"Mining" -is:suspended is:due');
    expect(buildAnkiQuery('Mining', 'due-tomorrow')).toBe('deck:"Mining" -is:suspended prop:due=1');
  });

  it('escapes quotes in deck names', () => {
    expect(buildAnkiQuery('My "Hard" Deck', 'whole')).toBe('deck:"My \\"Hard\\" Deck" -is:suspended');
  });
});

describe('sortStatsForBook', () => {
  it('orders by the chosen pass/fail verdict', () => {
    const now = Date.now();
    const base = {
      cardId: 1,
      noteId: 1,
      deckName: MOCK_DECK_NAME,
      modelName: 'Mock MLapis',
      prompt: 'x',
      accepted: ['x'],
      meaning: '',
      audio: [],
    };
    const passed = applyAttempt(undefined, base, { firstTry: 'correct', elapsedMs: 1000, now });
    const failed = applyAttempt(undefined, { ...base, cardId: 2 }, { firstTry: 'miss', elapsedMs: 1000, now });

    expect(sortStatsForBook([passed, failed], now, 'weak-first').map((s) => s.cardId)).toEqual([2, 1]);
    expect(sortStatsForBook([passed, failed], now, 'failed-first').map((s) => s.cardId)).toEqual([2, 1]);
    expect(sortStatsForBook([passed, failed], now, 'passed-first').map((s) => s.cardId)).toEqual([1, 2]);
  });
});
