import { describe, expect, it } from 'vitest';
import type { StudyCard } from '../types';
import {
  completeReadingFromSegments,
  enrichSentenceCard,
  expandLongVowels,
  isKanaSentence,
  markTarget,
  normalizeSentenceAnswer,
  parseFurigana,
  sentenceAcceptedKeys,
  sentenceTypingKey,
} from './sentence';

describe('parseFurigana', () => {
  it('parses ruby furigana and keeps plain text', () => {
    const parsed = parseFurigana('<ruby>現在<rt>げんざい</rt></ruby>の<ruby>政党<rt>せいとう</rt></ruby>は乱立している。');
    expect(parsed.text).toBe('現在の政党は乱立している。');
    expect(parsed.hasInlineReading).toBe(true);
    expect(parsed.segments).toEqual([
      { text: '現在', reading: 'げんざい' },
      { text: 'の' },
      { text: '政党', reading: 'せいとう' },
      { text: 'は乱立している。' },
    ]);
  });

  it('parses Yomitan-style bracket furigana', () => {
    const parsed = parseFurigana('成績[せいせき]を取る。');
    expect(parsed.text).toBe('成績を取る。');
    expect(parsed.hasInlineReading).toBe(true);
    expect(parsed.segments).toEqual([
      { text: '成績', reading: 'せいせき' },
      { text: 'を取る。' },
    ]);
  });

  it('marks <b> target words and drops style blocks and sound tags', () => {
    const parsed = parseFurigana(
      '<style>.x{color:red}</style>あなたの<b>成績</b>なら私大くらいは狙える。[sound:a.mp3]',
    );
    expect(parsed.text).toBe('あなたの成績なら私大くらいは狙える。');
    expect(parsed.hasInlineReading).toBe(false);
    expect(parsed.segments).toEqual([
      { text: 'あなたの' },
      { text: '成績', target: true },
      { text: 'なら私大くらいは狙える。' },
    ]);
  });

  it('drops <rp> fallback parentheses around <rt> (Kuroshiro output)', () => {
    const parsed = parseFurigana('<ruby>成績<rp>(</rp><rt>せいせき</rt><rp>)</rp></ruby>を取る。');
    expect(parsed.text).toBe('成績を取る。');
    expect(parsed.segments).toEqual([
      { text: '成績', reading: 'せいせき' },
      { text: 'を取る。' },
    ]);
  });

  it('keeps ruby inside a bold target', () => {
    const parsed = parseFurigana('<b><ruby>成績<rt>せいせき</rt></ruby></b>が上がる。');
    expect(parsed.text).toBe('成績が上がる。');
    expect(parsed.segments).toEqual([
      { text: '成績', reading: 'せいせき', target: true },
      { text: 'が上がる。' },
    ]);
  });

  it('decodes entities and collapses whitespace', () => {
    const parsed = parseFurigana('Tom &amp; Jerry&nbsp;　は楽しい。');
    expect(parsed.text).toBe('Tom & Jerry は楽しい。');
  });
});

describe('sentence normalization', () => {
  it('strips punctuation and whitespace from answers', () => {
    expect(normalizeSentenceAnswer('せいせき、 を 取る！')).toBe('せいせきを取る');
    expect(normalizeSentenceAnswer('seiseki wo toru.')).toBe('せいせきをとる');
    expect(sentenceTypingKey('わたしはがくせいです。')).toBe('わたしはがくせいです');
  });

  it('does not drop the long vowel mark', () => {
    expect(normalizeSentenceAnswer('コーヒーをのむ。')).toBe('こーひーをのむ');
  });

  it('turns a romaji hyphen after a vowel into ー before stripping punctuation', () => {
    expect(normalizeSentenceAnswer('bokunoju-sunondemoiiyo')).toBe('ぼくのじゅーすのんでもいいよ');
    expect(normalizeSentenceAnswer('ju-su')).toBe('じゅーす');
    expect(normalizeSentenceAnswer('コーヒーをのむ。')).toBe('こーひーをのむ');
  });

  it('normalizes the standard IME long-vowel spellings to full vowels', () => {
    expect(normalizeSentenceAnswer('juusu')).toBe('じゅうす');
    expect(normalizeSentenceAnswer('bokunojuusunondemoiiyo')).toBe('ぼくのじゅうすのんでもいいよ');
    expect(normalizeSentenceAnswer('ぼくのじゅうすのんでもいいよ')).toBe('ぼくのじゅうすのんでもいいよ');
  });
});

describe('long vowel sentence acceptance', () => {
  it('accepts - and uu romaji plus kana for ぼくのじゅーすのんでもいいよ', () => {
    const accepted = sentenceAcceptedKeys('ぼくのじゅーすのんでもいいよ');
    expect(accepted[0]).toBe('ぼくのじゅーすのんでもいいよ');
    for (const typed of [
      'bokunoju-sunondemoiiyo',
      'bokunojuusunondemoiiyo',
      'ぼくのじゅうすのんでもいいよ',
    ]) {
      const normalized = normalizeSentenceAnswer(typed);
      expect(accepted, typed).toContain(normalized);
    }
    expect(normalizeSentenceAnswer('juusu')).toBe('じゅうす');
    expect(accepted).toContain('ぼくのじゅうすのんでもいいよ');
    expect(sentenceAcceptedKeys('じゅーす')).toEqual(['じゅーす', 'じゅうす']);
  });

  it('expands ー by the previous kana row', () => {
    expect(expandLongVowels('じゅーす')).toEqual(['じゅうす']);
    expect(expandLongVowels('こーひー')).toEqual(['こうひい', 'こおひい']);
    expect(expandLongVowels('せーふ')).toEqual(['せいふ', 'せえふ']);
    expect(expandLongVowels('おおー')).toEqual(['おおう', 'おおお']);
  });

  it('leaves readings without ー exact so real double vowels are not widened', () => {
    expect(sentenceAcceptedKeys('おもう')).toEqual(['おもう']);
    expect(sentenceAcceptedKeys('おもう')).not.toContain(normalizeSentenceAnswer('おもー'));
    expect(sentenceAcceptedKeys('おもう')).not.toContain(normalizeSentenceAnswer('omoo'));
    expect(sentenceAcceptedKeys('いいえ')).toEqual(['いいえ']);
    expect(sentenceAcceptedKeys('いいえ')).not.toContain(normalizeSentenceAnswer('いーえ'));
  });

  it('caps the variant list for readings with many long-vowel marks', () => {
    const accepted = sentenceAcceptedKeys('ーーーーーー');
    expect(accepted.length).toBeLessThanOrEqual(33);
  });

  it('enriches a sentence card with every accepted long-vowel spelling', async () => {
    const card: StudyCard = {
      kind: 'sentence',
      cardId: 3,
      noteId: 4,
      deckName: 'Test',
      modelName: 'Ruby',
      prompt: 'ぼくのジュースのんでもいいよ',
      accepted: [],
      meaning: 'You can drink my juice.',
      audio: [],
      target: 'ジュース',
      sentence: {
        text: 'ぼくのジュースのんでもいいよ',
        reading: '',
        segments: [
          { text: 'ぼくの' },
          { text: 'ジュース', reading: 'じゅーす' },
          { text: 'のんでもいいよ' },
        ],
      },
    };
    const ready = await enrichSentenceCard(card);
    expect(ready?.accepted[0]).toBe('ぼくのじゅーすのんでもいいよ');
    for (const typed of [
      'bokunoju-sunondemoiiyo',
      'bokunojuusunondemoiiyo',
      'ぼくのじゅうすのんでもいいよ',
    ]) {
      expect(ready?.accepted, typed).toContain(normalizeSentenceAnswer(typed));
    }
  });

  it('recognises kana-only readings', () => {
    expect(isKanaSentence('せいせき。')).toBe(true);
    expect(isKanaSentence('わたしはがくせいです、')).toBe(true);
    expect(isKanaSentence('成績')).toBe(false);
    expect(isKanaSentence('abc')).toBe(false);
  });
});

describe('completeReadingFromSegments', () => {
  it('rebuilds a full reading when every kanji has furigana', () => {
    const parsed = parseFurigana(
      '<ruby>私<rt>わたし</rt></ruby>は<ruby>学生<rt>がくせい</rt></ruby>です。',
    );
    expect(completeReadingFromSegments(parsed.segments)).toBe('わたしはがくせいです。');
  });

  it('returns null when any kanji lacks furigana', () => {
    const parsed = parseFurigana('<ruby>現在<rt>げんざい</rt></ruby>の政党は乱立している。');
    expect(completeReadingFromSegments(parsed.segments)).toBeNull();
  });

  it('reads kana-only sentences as themselves', () => {
    const parsed = parseFurigana('わざと負けたらしい。');
    expect(completeReadingFromSegments(parsed.segments)).toBeNull();
    const kanaOnly = parseFurigana('わざとまけた。');
    expect(completeReadingFromSegments(kanaOnly.segments)).toBe('わざとまけた。');
  });
});

describe('markTarget', () => {
  it('splits a plain segment around the target word', () => {
    const segments = markTarget([{ text: '天気のいい日は布団干しをするといい。' }], '布団干し');
    expect(segments).toEqual([
      { text: '天気のいい日は' },
      { text: '布団干し', target: true },
      { text: 'をするといい。' },
    ]);
  });

  it('marks every occurrence inside ruby segments', () => {
    const parsed = parseFurigana('<ruby>成績<rt>せいせき</rt></ruby>は成績だ。');
    const segments = markTarget(parsed.segments, '成績');
    expect(segments).toEqual([
      { text: '成績', reading: 'せいせき', target: true },
      { text: 'は' },
      { text: '成績', target: true },
      { text: 'だ。' },
    ]);
  });

  it('keeps explicit <b> targets and ignores unknown targets', () => {
    const explicit = parseFurigana('あなたの<b>成績</b>なら').segments;
    expect(markTarget(explicit, 'なら')).toBe(explicit);
    expect(markTarget(parseFurigana('成績を取る。').segments, undefined)).toEqual([
      { text: '成績を取る。' },
    ]);
    expect(markTarget(parseFurigana('成績を取る。').segments, '存在しない')).toEqual([
      { text: '成績を取る。' },
    ]);
  });
});

describe('enrichSentenceCard', () => {
  it('keeps inline furigana cards ready with a stripped typing key', async () => {
    const card: StudyCard = {
      kind: 'sentence',
      cardId: 1,
      noteId: 2,
      deckName: 'Test',
      modelName: 'Ruby',
      prompt: '私は学生です。',
      accepted: [],
      meaning: 'I am a student.',
      audio: [],
      target: '学生',
      sentence: {
        text: '私は学生です。',
        reading: '',
        segments: [
          { text: '私', reading: 'わたし' },
          { text: 'は' },
          { text: '学生', reading: 'がくせい' },
          { text: 'です。' },
        ],
      },
    };
    const ready = await enrichSentenceCard(card);
    expect(ready?.accepted).toEqual(['わたしはがくせいです']);
    expect(ready?.sentence?.reading).toBe('わたしはがくせいです。');
    expect(ready?.sentence?.segments.filter((segment) => segment.target).map((s) => s.text)).toEqual(['学生']);
  });

  it('leaves word cards untouched', async () => {
    const card: StudyCard = {
      cardId: 1,
      noteId: 2,
      deckName: 'Test',
      modelName: 'Word',
      prompt: '成績',
      accepted: ['せいせき'],
      meaning: 'grades',
      audio: [],
    };
    expect(await enrichSentenceCard(card)).toBe(card);
  });
});
