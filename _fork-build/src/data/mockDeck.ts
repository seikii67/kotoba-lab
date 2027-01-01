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
  sentence: string;
  sentenceMeaning: string;
}

const WORDS: MockWord[] = [
  {
    expr: '成績',
    reading: 'せいせき',
    meaning: 'grades; academic record',
    due: 'due-today',
    audio: 'seiseki.mp3',
    sentence: 'あなたの<b>成績</b>なら私大くらいは狙えると思うけど…',
    sentenceMeaning: 'With grades like yours, I think you could aim for a private university, though...',
  },
  {
    expr: '布団干し',
    reading: 'ふとんほし',
    meaning: 'airing out futons',
    due: 'due-today',
    audio: 'futonboshi.mp3',
    sentence: '天気のいい日は<b>布団干し</b>をするといい。',
    sentenceMeaning: 'On a sunny day it is good to air out the futons.',
  },
  {
    expr: '給料',
    reading: 'きゅうりょう',
    meaning: 'salary; wages',
    due: 'due-today',
    audio: 'kyuuryou.mp3',
    sentence: '来月から<b>給料</b>が少し上がる。',
    sentenceMeaning: 'My salary goes up a little starting next month.',
  },
  {
    expr: '混ざる',
    reading: 'まざる',
    meaning: 'to be mixed; to be blended',
    due: 'due-today',
    audio: 'mazaru.mp3',
    sentence: '雨の水が川に<b>混ざる</b>。',
    sentenceMeaning: 'Rainwater mixes into the river.',
  },
  {
    expr: '褒美',
    reading: 'ほうび',
    meaning: 'reward; prize',
    due: 'due-today',
    audio: 'houbi.mp3',
    sentence: '頑張った子どもには<b>褒美</b>をあげよう。',
    sentenceMeaning: 'Let us give a reward to the child who did their best.',
  },
  {
    expr: '坊ちゃん',
    reading: 'ぼっちゃん',
    meaning: 'young master; boy',
    due: 'due-today',
    audio: 'bocchan.mp3',
    sentence: 'お屋敷の<b>坊ちゃん</b>は今日も元気だ。',
    sentenceMeaning: 'The young master of the mansion is energetic today too.',
  },
  {
    expr: '履く',
    reading: 'はく',
    meaning: 'to put on (footwear, lower body)',
    due: 'due-today',
    audio: 'haku.mp3',
    sentence: '出かける前に靴を<b>履く</b>。',
    sentenceMeaning: 'Put on your shoes before going out.',
  },
  {
    expr: '校則',
    reading: 'こうそく',
    meaning: 'school rules; school regulations',
    due: 'due-today',
    audio: 'kousoku.mp3',
    sentence: 'この学校の<b>校則</b>はとても厳しい。',
    sentenceMeaning: 'This school rules are very strict.',
  },
  {
    expr: '挑戦',
    reading: 'ちょうせん',
    meaning: 'challenge; attempt',
    due: 'due-today',
    audio: 'chousen.mp3',
    sentence: '新しいことに<b>挑戦</b>してみよう。',
    sentenceMeaning: 'Let us try taking on something new.',
  },
  {
    expr: '約束',
    reading: 'やくそく',
    meaning: 'promise; appointment',
    due: 'due-today',
    audio: 'yakusoku.mp3',
    sentence: '友達との<b>約束</b>を忘れてしまった。',
    sentenceMeaning: 'I forgot my promise with a friend.',
  },
  {
    expr: '遠慮',
    reading: 'えんりょ',
    meaning: 'reserve; restraint; holding back',
    due: 'due-today',
    audio: 'enryo.mp3',
    sentence: 'どうぞ<b>遠慮</b>せずに食べてください。',
    sentenceMeaning: 'Please do not hold back, eat up.',
  },
  {
    expr: '晴れて',
    reading: 'はれて',
    meaning: 'it cleared up; the weather cleared',
    due: 'due-tomorrow',
    audio: 'harete.mp3',
    sentence: '明日は<b>晴れて</b>暖かくなるそうだ。',
    sentenceMeaning: 'I hear tomorrow will clear up and get warm.',
  },
  {
    expr: '近寄る',
    reading: 'ちかよる',
    meaning: 'to approach; to draw near',
    due: 'due-tomorrow',
    audio: 'chikayoru.mp3',
    sentence: '危ないから川に<b>近寄る</b>な。',
    sentenceMeaning: 'Do not go near the river, it is dangerous.',
  },
  {
    expr: '我慢',
    reading: 'がまん',
    meaning: 'endurance; patience; bearing with',
    due: 'due-tomorrow',
    audio: 'gaman.mp3',
    sentence: '痛くても少し<b>我慢</b>してください。',
    sentenceMeaning: 'Please bear with it a little even if it hurts.',
  },
  {
    expr: '丁寧',
    reading: 'ていねい',
    meaning: 'polite; careful; thorough',
    due: 'due-tomorrow',
    audio: 'teinei.mp3',
    sentence: '彼女はいつも<b>丁寧</b>な言葉を使う。',
    sentenceMeaning: 'She always uses polite language.',
  },
  {
    expr: '複雑',
    reading: 'ふくざつ',
    meaning: 'complicated; complex',
    due: 'due-tomorrow',
    audio: 'fukuzatsu.mp3',
    sentence: 'この問題は思ったより<b>複雑</b>だ。',
    sentenceMeaning: 'This problem is more complicated than I thought.',
  },
  {
    expr: '静か',
    reading: 'しずか',
    meaning: 'quiet; calm',
    due: 'due-tomorrow',
    audio: 'shizuka.mp3',
    sentence: '夜の図書館はとても<b>静か</b>だ。',
    sentenceMeaning: 'The library at night is very quiet.',
  },
  {
    expr: '経験',
    reading: 'けいけん',
    meaning: 'experience',
    due: 'later',
    audio: 'keiken.mp3',
    sentence: '海外で働いた<b>経験</b>がある。',
    sentenceMeaning: 'I have experience working overseas.',
  },
  {
    expr: '準備',
    reading: 'じゅんび',
    meaning: 'preparation; getting ready',
    due: 'later',
    audio: 'junbi.mp3',
    sentence: '旅行の<b>準備</b>はもう終わった。',
    sentenceMeaning: 'The preparations for the trip are already done.',
  },
  {
    expr: '相談',
    reading: 'そうだん',
    meaning: 'consultation; discussion',
    due: 'later',
    audio: 'soudan.mp3',
    sentence: '悩んだら先生に<b>相談</b>しよう。',
    sentenceMeaning: 'If you are worried, let us talk it over with the teacher.',
  },
  // Kana-only: nothing to test, so the app should skip this card.
  {
    expr: 'わざと',
    reading: 'わざと',
    meaning: 'on purpose; deliberately',
    due: 'later',
    audio: 'wazato.mp3',
    sentence: '彼は<b>わざと</b>負けたらしい。',
    sentenceMeaning: 'Apparently he lost on purpose.',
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
      Sentence: field(word.sentence, 1),
      ExpressionAudio: field(word.audio ?? '', 2),
      ExpressionFurigana: field(furigana, 3),
      ExpressionReading: field('', 4),
      MainDefinition: field(
        `<div class="yomitan-glossary"><ol><li>${word.meaning}</li></ol></div>`,
        5,
      ),
      Glossary: field('', 6),
      // Empty on purpose: sentence mode derives furigana automatically.
      SentenceFurigana: field('', 7),
      SentenceAudio: field('', 8),
      SentenceMeaning: field(word.sentenceMeaning, 9),
      FreqSort: field(String(1000 + index * 137), 10),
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
