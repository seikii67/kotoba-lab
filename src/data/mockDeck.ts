import type { AnkiCardInfo, CardSource, DeckSource, FieldValue } from '../types';

export const MOCK_DECK_NAME = 'Demo Deck · JLPT N3 Starter';

type DueGroup = 'due-today' | 'due-tomorrow' | 'later';

interface MockWord {
  expr: string;
  reading: string;
  meaning: string;
  due: DueGroup;
}

const WORDS: MockWord[] = [
  { expr: '成績', reading: 'せいせき', meaning: 'grades; academic record', due: 'due-today' },
  { expr: '布団干し', reading: 'ふとんほし', meaning: 'airing out futons', due: 'due-today' },
  { expr: '給料', reading: 'きゅうりょう', meaning: 'salary; wages', due: 'due-today' },
  { expr: '混ざる', reading: 'まざる', meaning: 'to be mixed; to be blended', due: 'due-today' },
  { expr: '褒美', reading: 'ほうび', meaning: 'reward; prize', due: 'due-today' },
  { expr: '坊ちゃん', reading: 'ぼっちゃん', meaning: 'young master; boy', due: 'due-today' },
  { expr: '履く', reading: 'はく', meaning: 'to put on (footwear, lower body)', due: 'due-today' },
  { expr: '校則', reading: 'こうそく', meaning: 'school rules; school regulations', due: 'due-today' },
  { expr: '挑戦', reading: 'ちょうせん', meaning: 'challenge; attempt', due: 'due-today' },
  { expr: '約束', reading: 'やくそく', meaning: 'promise; appointment', due: 'due-today' },
  { expr: '遠慮', reading: 'えんりょ', meaning: 'reserve; restraint; holding back', due: 'due-today' },
  { expr: '我慢', reading: 'がまん', meaning: 'endurance; patience; bearing with', due: 'due-tomorrow' },
  { expr: '丁寧', reading: 'ていねい', meaning: 'polite; careful; thorough', due: 'due-tomorrow' },
  { expr: '複雑', reading: 'ふくざつ', meaning: 'complicated; complex', due: 'due-tomorrow' },
  { expr: '静か', reading: 'しずか', meaning: 'quiet; calm', due: 'due-tomorrow' },
  { expr: '経験', reading: 'けいけん', meaning: 'experience', due: 'later' },
  { expr: '準備', reading: 'じゅんび', meaning: 'preparation; getting ready', due: 'later' },
  { expr: '相談', reading: 'そうだん', meaning: 'consultation; discussion', due: 'later' },
  // Kana-only: nothing to test, so the app should skip this card.
  { expr: 'わざと', reading: 'わざと', meaning: 'on purpose; deliberately', due: 'later' },
];

function field(value: string, order: number): FieldValue {
  return { value, order };
}

const CARDS: AnkiCardInfo[] = WORDS.map((word, index) => {
  const cardId = -(1000 + index);
  const isKanaOnly = word.expr === word.reading;
  const furigana = isKanaOnly ? word.expr : `${word.expr}[${word.reading}]`;
  return {
    cardId,
    noteId: cardId - 5000,
    deckName: MOCK_DECK_NAME,
    modelName: 'Mock MLapis',
    due: word.due === 'due-today' ? 1 : word.due === 'due-tomorrow' ? 2 : 900 + index,
    queue: word.due === 'later' ? 2 : word.due === 'due-today' ? 2 : 2,
    fields: {
      Expression: field(word.expr, 0),
      ExpressionFurigana: field(furigana, 1),
      ExpressionReading: field('', 2),
      MainDefinition: field(
        `<div class="yomitan-glossary"><ol><li>${word.meaning}</li></ol></div>`,
        3,
      ),
      Glossary: field('', 4),
      FreqSort: field(String(1000 + index * 137), 5),
    },
  };
});

const DUE_GROUP = new Map<number, DueGroup>(WORDS.map((word, index) => [-(1000 + index), word.due]));

export const mockDeckSource: DeckSource = {
  backend: 'mock',
  async listDecks() {
    return [MOCK_DECK_NAME];
  },
  async listCards(deck, source: CardSource) {
    if (deck !== MOCK_DECK_NAME) return [];
    return CARDS.filter((card) => {
      const group = DUE_GROUP.get(card.cardId);
      if (source === 'whole') return true;
      if (source === 'due-today') return group === 'due-today';
      return group === 'due-tomorrow';
    }).map((card) => card.cardId);
  },
  async cardsInfo(cardIds) {
    const byId = new Map(CARDS.map((card) => [card.cardId, card]));
    return cardIds.map((id) => byId.get(id)).filter((card): card is AnkiCardInfo => Boolean(card));
  },
  async answerCards(ratings) {
    return ratings.map(() => true);
  },
};

export function mockDeckCards(): AnkiCardInfo[] {
  return CARDS;
}
