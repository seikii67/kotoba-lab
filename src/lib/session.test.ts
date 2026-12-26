import { describe, expect, it } from 'vitest';
import { MOCK_DECK_NAME, mockDeckCards, mockDeckSource } from '../data/mockDeck';
import type { AnkiCardInfo, DeckSource, SessionConfig, StatRecord } from '../types';
import { applyAttempt } from './grade';
import { buildAnkiQuery } from './anki';
import { buildSessionCards, filterDrillCardsForBackend, orderCandidates, pickEvenly, sortStatsForBook } from './session';

const baseConfig: SessionConfig = {
  backend: 'mock',
  deckName: MOCK_DECK_NAME,
  source: 'whole',
  order: 'weak-first',
  count: 5,
  mode: 'review',
  difficulty: 'normal',
  cardType: 'word',
  soundEnabled: true,
  soundProfile: 'auto',
  autoRevealAfter: 0,
  autoNextDelayMs: 2000,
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

describe('buildSessionCards in sentence mode', () => {
  function sentenceCard(
    id: number,
    japanese: string,
    english: string,
    grammarPoint: string,
  ): AnkiCardInfo {
    const field = (value: string, order: number) => ({ value, order });
    return {
      cardId: id,
      noteId: id + 1000,
      deckName: 'Grammar',
      modelName: 'A Dictionary of Japanese Grammar',
      fields: {
        Japanese: field(japanese, 0),
        Reading: field('', 1),
        'Grammar Point': field(grammarPoint, 2),
        English: field(english, 3),
      },
    };
  }

  const grammarSource: DeckSource = {
    backend: 'mock',
    async listDecks() {
      return ['Grammar'];
    },
    async listCards() {
      return [1, 2, 3];
    },
    async cardsInfo(ids) {
      const all = [
        sentenceCard(
          1,
          '<ruby>現在<rt>げんざい</rt></ruby>の<ruby>政党<rt>せいとう</rt></ruby>は<ruby>乱立<rt>らんりつ</rt></ruby>している。',
          'Right now there are too many political parties.',
          'あるいは',
        ),
        // Kana-only: no kanji to read, so sentence mode skips it.
        sentenceCard(2, 'わざと負けたらしい。', 'Apparently he lost on purpose.', 'わざと'),
        sentenceCard(
          3,
          '<ruby>私<rt>わたし</rt></ruby>が<ruby>一億円<rt>いちおくえん</rt></ruby>の<ruby>家<rt>いえ</rt></ruby>を<ruby>買<rt>か</rt></ruby>うなど、<ruby>望<rt>のぞ</rt></ruby>むべくもない。',
          'It is impossible for me to hope to buy a hundred million yen house.',
          'べくもない',
        ),
      ];
      return all.filter((card) => ids.includes(card.cardId));
    },
    async answerCards() {
      return [];
    },
  };

  it('builds sentence cards with ruby readings, target highlight and stripped punctuation', async () => {
    const cards = await buildSessionCards(
      grammarSource,
      {
        ...baseConfig,
        deckName: 'Grammar',
        cardType: 'sentence',
        count: 5,
        order: 'deck-order',
      },
      [],
    );
    expect(cards).toHaveLength(2);
    expect(cards[0].kind).toBe('sentence');
    expect(cards[0].prompt).toBe('現在の政党は乱立している。');
    expect(cards[0].accepted).toEqual(['げんざいのせいとうはらんりつしている']);
    expect(cards[0].meaning).toContain('political parties');
    expect(cards[0].sentence?.segments.some((segment) => segment.reading === 'げんざい')).toBe(true);
    expect(cards[1].target).toBe('べくもない');
    expect(cards[1].sentence?.segments.some((segment) => segment.target)).toBe(true);
    expect(cards[1].accepted[0]).not.toMatch(/[。、]/);
  });
});

describe('filterDrillCardsForBackend', () => {
  it('drops demo and invalid IDs before an Anki drill or rating send', () => {
    const cards = [
      { cardId: -1000, kind: 'word' as const },
      { cardId: 0, kind: 'word' as const },
      { cardId: 1.5, kind: 'word' as const },
      { cardId: 1700000000001, kind: 'sentence' as const },
    ];
    expect(filterDrillCardsForBackend('anki', cards)).toEqual([
      { cardId: 1700000000001, kind: 'sentence' },
    ]);
  });

  it('keeps the demo deck rows untouched for the mock backend', () => {
    const cards = [
      { cardId: -1000, kind: 'word' as const },
      { cardId: 1700000000001, kind: 'word' as const },
    ];
    expect(filterDrillCardsForBackend('mock', cards)).toEqual(cards);
  });
});

describe('buildSessionCards mistake-book drills', () => {
  it('builds the exact requested card IDs in request order without pulling in the pool', async () => {
    const cards = await buildSessionCards(
      mockDeckSource,
      {
        ...baseConfig,
        count: 2,
        cardType: 'word',
        drillCardIds: [-1003, -1001],
      },
      [],
    );
    expect(cards.map((card) => card.cardId)).toEqual([-1003, -1001]);
    expect(cards.every((card) => (card.kind ?? 'word') === 'word')).toBe(true);
  });

  it('uses per-card kinds for a mixed word and sentence drill', async () => {
    const wordCard = mockDeckCards().find((card) => card.cardId === -1000);
    expect(wordCard).toBeTruthy();
    const field = (value: string, order: number) => ({ value, order });
    const sentenceInfo: AnkiCardInfo = {
      cardId: 1,
      noteId: 1001,
      deckName: 'Grammar',
      modelName: 'A Dictionary of Japanese Grammar',
      fields: {
        Japanese: field('<ruby>現在<rt>げんざい</rt></ruby>の<ruby>政党<rt>せいとう</rt></ruby>は<ruby>乱立<rt>らんりつ</rt></ruby>している。', 0),
        Reading: field('', 1),
        'Grammar Point': field('あるいは', 2),
        English: field('Right now there are too many political parties.', 3),
      },
    };
    const mixedSource: DeckSource = {
      backend: 'mock',
      async listDecks() {
        return ['Grammar', MOCK_DECK_NAME];
      },
      async listCards() {
        return [-1000, 1];
      },
      async cardsInfo(ids) {
        return [wordCard!, sentenceInfo].filter((card) => ids.includes(card.cardId));
      },
      async answerCards() {
        return [];
      },
    };

    const cards = await buildSessionCards(
      mixedSource,
      {
        ...baseConfig,
        deckName: 'Grammar',
        count: 2,
        drillCardIds: [-1000, 1],
        drillCardKinds: { [-1000]: 'word', 1: 'sentence' },
      },
      [],
    );
    expect(cards.map((card) => card.cardId)).toEqual([-1000, 1]);
    expect(cards[0].kind ?? 'word').toBe('word');
    expect(cards[1].kind).toBe('sentence');
    expect(cards[1].sentence?.segments.length).toBeGreaterThan(0);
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
