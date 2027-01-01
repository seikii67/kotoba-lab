import type { AnkiCardInfo, CardSource, DeckSource, FieldValue } from '../types';
import { clearCardCache } from '../lib/cardCache';

export const MOCK_DECK_NAME = 'Demo Deck · JLPT N3 Starter';

type DueGroup = 'due-today' | 'due-tomorrow' | 'later';

interface MockWord {
  expr: string;
  reading: string;
  meaning: string;
  due: DueGroup;
  audio?: string;
}

const WORDS: MockWord[] = [
  {
    expr: '成績',
    reading: 'せいせき',
    meaning: 'grades; academic record',
    due: 'due-today',
    audio: 'seiseki.mp3',
  },
  {
    expr: '布団干し',
    reading: 'ふとんほし',
    meaning: 'airing out futons',
    due: 'due-today',
    audio: 'futonboshi.mp3',
  },
  {
    expr: '給料',
    reading: 'きゅうりょう',
    meaning: 'salary; wages',
    due: 'due-today',
    audio: 'kyuuryou.mp3',
  },
  {
    expr: '混ざる',
    reading: 'まざる',
    meaning: 'to be mixed; to be blended',
    due: 'due-today',
    audio: 'mazaru.mp3',
  },
  {
    expr: '褒美',
    reading: 'ほうび',
    meaning: 'reward; prize',
    due: 'due-today',
    audio: 'houbi.mp3',
  },
  {
    expr: '坊ちゃん',
    reading: 'ぼっちゃん',
    meaning: 'young master; boy',
    due: 'due-today',
    audio: 'bocchan.mp3',
  },
  {
    expr: '履く',
    reading: 'はく',
    meaning: 'to put on (footwear, lower body)',
    due: 'due-today',
    audio: 'haku.mp3',
  },
  {
    expr: '校則',
    reading: 'こうそく',
    meaning: 'school rules; school regulations',
    due: 'due-today',
    audio: 'kousoku.mp3',
  },
  {
    expr: '挑戦',
    reading: 'ちょうせん',
    meaning: 'challenge; attempt',
    due: 'due-today',
    audio: 'chousen.mp3',
  },
  {
    expr: '約束',
    reading: 'やくそく',
    meaning: 'promise; appointment',
    due: 'due-today',
    audio: 'yakusoku.mp3',
  },
  {
    expr: '遠慮',
    reading: 'えんりょ',
    meaning: 'reserve; restraint; holding back',
    due: 'due-today',
    audio: 'enryo.mp3',
  },
  {
    expr: '晴れて',
    reading: 'はれて',
    meaning: 'it cleared up; the weather cleared',
    due: 'due-tomorrow',
    audio: 'harete.mp3',
  },
  {
    expr: '近寄る',
    reading: 'ちかよる',
    meaning: 'to approach; to draw near',
    due: 'due-tomorrow',
    audio: 'chikayoru.mp3',
  },
  {
    expr: '我慢',
    reading: 'がまん',
    meaning: 'endurance; patience; bearing with',
    due: 'due-tomorrow',
    audio: 'gaman.mp3',
  },
  {
    expr: '丁寧',
    reading: 'ていねい',
    meaning: 'polite; careful; thorough',
    due: 'due-tomorrow',
    audio: 'teinei.mp3',
  },
  {
    expr: '複雑',
    reading: 'ふくざつ',
    meaning: 'complicated; complex',
    due: 'due-tomorrow',
    audio: 'fukuzatsu.mp3',
  },
  {
    expr: '静か',
    reading: 'しずか',
    meaning: 'quiet; calm',
    due: 'due-tomorrow',
    audio: 'shizuka.mp3',
  },
  {
    expr: '経験',
    reading: 'けいけん',
    meaning: 'experience',
    due: 'later',
    audio: 'keiken.mp3',
  },
  {
    expr: '準備',
    reading: 'じゅんび',
    meaning: 'preparation; getting ready',
    due: 'later',
    audio: 'junbi.mp3',
  },
  {
    expr: '相談',
    reading: 'そうだん',
    meaning: 'consultation; discussion',
    due: 'later',
    audio: 'soudan.mp3',
  },
  // Kana-only: nothing to test, so the app should skip this card.
  {
    expr: 'わざと',
    reading: 'わざと',
    meaning: 'on purpose; deliberately',
    due: 'later',
    audio: 'wazato.mp3',
  },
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
      ExpressionAudio: field(word.audio ?? '', 1),
      ExpressionFurigana: field(furigana, 2),
      ExpressionReading: field('', 3),
      MainDefinition: field(
        `<div class="yomitan-glossary"><ol><li>${word.meaning}</li></ol></div>`,
        4,
      ),
      Glossary: field('', 5),
      FreqSort: field(String(1000 + index * 137), 6),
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
  async getMediaUrl(filename) {
    // Demo deck: no real media files. Return null so TypingView falls back to Web Speech.
    return null;
  },
  async clearCache() {
    await clearCardCache();
  },
};

export function mockDeckCards(): AnkiCardInfo[] {
  return CARDS;
}
