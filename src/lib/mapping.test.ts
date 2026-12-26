import { describe, expect, it } from 'vitest';
import type { AnkiCardInfo } from '../types';
import {
  cardToSentenceStudyCard,
  cardToStudyCard,
  countTypable,
  countTypableSentences,
  inferMapping,
  inferSentenceMapping,
} from './mapping';

let nextId = 1;

function card(modelName: string, fields: Record<string, string>, order?: string[]): AnkiCardInfo {
  const names = order ?? Object.keys(fields);
  return {
    cardId: nextId++,
    noteId: nextId++,
    deckName: 'Test',
    modelName,
    fields: Object.fromEntries(names.map((name, index) => [name, { value: fields[name] ?? '', order: index }])),
  };
}

describe('inferMapping', () => {
  it('maps the MLapis mining note type via ExpressionFurigana, not the empty ExpressionReading', () => {
    const cards = [
      card('MLapis', {
        Expression: '成績',
        ExpressionFurigana: '成績[せいせき]',
        ExpressionReading: '',
        MainDefinition: '<div class="glossary"><ol><li>grades; academic record</li></ol></div>',
        Glossary: '',
        SentenceFurigana: '',
        FreqSort: '3042',
      }),
      card('MLapis', {
        Expression: '布団干し',
        ExpressionFurigana: '布団干し[ふとんほし]',
        ExpressionReading: '',
        MainDefinition: '<div class="glossary"><ol><li>airing out futons</li></ol></div>',
        Glossary: '',
        SentenceFurigana: '',
        FreqSort: '81770',
      }),
    ];

    const mapping = inferMapping(cards);
    expect(mapping).toEqual({
      expression: 'Expression',
      reading: 'ExpressionFurigana',
      meaning: 'MainDefinition',
    });
    expect(countTypable(cards, mapping)).toBe(2);
    const studyCard = cardToStudyCard(cards[0], mapping);
    expect(studyCard?.prompt).toBe('成績');
    expect(studyCard?.accepted).toEqual(['せいせき']);
    expect(studyCard?.meaning).toContain('grades; academic record');
  });

  it('prefers a dedicated Reading field and a Back meaning on a generic note type', () => {
    const cards = [
      card('Basic', { Front: '食べる', Reading: 'たべる', Back: 'to eat' }, ['Front', 'Back', 'Reading']),
      card('Basic', { Front: '飲む', Reading: 'のむ', Back: 'to drink' }, ['Front', 'Back', 'Reading']),
    ];
    const mapping = inferMapping(cards);
    expect(mapping).toEqual({ expression: 'Front', reading: 'Reading', meaning: 'Back' });
  });

  it('leaves reading empty when the note type has no reading or furigana', () => {
    const cards = [
      card('NoReading', { Front: '食べる', Back: 'to eat' }),
      card('NoReading', { Front: '飲む', Back: 'to drink' }),
    ];
    const mapping = inferMapping(cards);
    expect(mapping.expression).toBe('Front');
    expect(mapping.reading).toBe('');
    expect(countTypable(cards, mapping)).toBe(0);
  });

  it('does not treat a grammar deck as typable just because a field holds short kana', () => {
    const cards = [
      card('A Dictionary of Japanese Grammar', {
        Japanese: '<ruby>現在<rt>げんざい</rt></ruby>日本の政党は乱立しているが、将来あるいはアメリカのように二大政党になるかもしれない。',
        Reading: '現在日本の政党は乱立しているが、将来あるいはアメリカのように二大政党になるかもしれない。',
        'Grammar Point': 'あるいは',
        English: 'Right now there are too many political parties in Japan.',
        Level: 'Advanced',
      }),
      card('A Dictionary of Japanese Grammar', {
        Japanese: '<ruby>私<rt>わたし</rt></ruby>が一億円の家を買うなど、望むべくもない。',
        Reading: '私が一億円の家を買うなど、望むべくもない。',
        'Grammar Point': 'べくもない',
        English: 'It is impossible for me to hope to buy a hundred million yen house.',
        Level: 'Advanced',
      }),
    ];
    const mapping = inferMapping(cards);
    expect(mapping.expression).toBe('Japanese');
    expect(mapping.reading).toBe('');
    expect(countTypable(cards, mapping)).toBe(0);

    // Even if someone forces the wrong reading field, a tiny reading next to a
    // long sentence prompt is rejected instead of becoming a trick question.
    const forced = cardToStudyCard(cards[0], { ...mapping, reading: 'Grammar Point', meaning: 'English' });
    expect(forced).toBeNull();
  });

  it('skips kana-only prompts because there is no reading to test', () => {
    const cards = [
      card('MLapis', { Expression: 'わざと', ExpressionFurigana: 'わざと', ExpressionReading: '', MainDefinition: 'on purpose' }),
      card('MLapis', { Expression: '成績', ExpressionFurigana: '成績[せいせき]', ExpressionReading: '', MainDefinition: 'grades' }),
    ];
    const mapping = inferMapping(cards);
    expect(cardToStudyCard(cards[0], mapping)).toBeNull();
    expect(cardToStudyCard(cards[1], mapping)?.prompt).toBe('成績');
  });
});

describe('sentence mapping', () => {
  it('infers sentence, meaning and target fields for the gram deck', () => {
    const cards = [
      card('A Dictionary of Japanese Grammar', {
        Japanese: '<ruby>現在<rt>げんざい</rt></ruby>の政党は乱立している。',
        Reading: '現在の政党は乱立している。',
        'Grammar Point': 'あるいは',
        English: 'Right now there are too many political parties.',
        Level: 'Advanced',
      }),
      card('A Dictionary of Japanese Grammar', {
        Japanese: '<ruby>私<rt>わたし</rt></ruby>が一億円の家を買うなど、望むべくもない。',
        Reading: '私が一億円の家を買うなど、望むべくもない。',
        'Grammar Point': 'べくもない',
        English: 'It is impossible for me to hope to buy a hundred million yen house.',
        Level: 'Advanced',
      }),
    ];
    const mapping = inferMapping(cards);
    expect(mapping.sentence).toBe('Japanese');
    expect(mapping.sentenceMeaning).toBe('English');
    expect(mapping.sentenceTarget).toBe('Grammar Point');
    expect(mapping.sentenceReading).toBeUndefined();
    expect(countTypableSentences(cards, mapping)).toBe(2);

    const studyCard = cardToSentenceStudyCard(cards[0], mapping);
    expect(studyCard?.kind).toBe('sentence');
    expect(studyCard?.prompt).toBe('現在の政党は乱立している。');
    expect(studyCard?.target).toBe('あるいは');
    expect(studyCard?.sentence?.segments).toContainEqual({ text: '現在', reading: 'げんざい' });
    expect(studyCard?.meaning).toContain('political parties');
  });

  it('infers the MLapis sentence field with bold target and empty furigana', () => {
    const cards = [
      card('MLapis', {
        Expression: '成績',
        ExpressionFurigana: '成績[せいせき]',
        Sentence: '<style>.x{color:red}</style>あなたの<b>成績</b>なら私大くらいは狙える。',
        SentenceFurigana: '',
        SentenceAudio: '',
        MainDefinition: '<ol><li>grades; academic record</li></ol>',
      }),
      card('MLapis', {
        Expression: '布団干し',
        ExpressionFurigana: '布団干し[ふとんほし]',
        Sentence: '<style>.x{color:red}</style>天気のいい日は<b>布団干し</b>をする。',
        SentenceFurigana: '',
        SentenceAudio: '',
        MainDefinition: '<ol><li>airing out futons</li></ol>',
      }),
    ];
    const mapping = inferMapping(cards);
    expect(mapping.sentence).toBe('Sentence');
    expect(mapping.sentenceReading).toBeUndefined();
    expect(mapping.sentenceMeaning).toBeUndefined();

    const studyCard = cardToSentenceStudyCard(cards[0], mapping);
    expect(studyCard?.prompt).toBe('あなたの成績なら私大くらいは狙える。');
    expect(studyCard?.target).toBe('成績');
    expect(studyCard?.meaning).toContain('grades; academic record');
    expect(studyCard?.sentence?.segments.find((segment) => segment.target)?.text).toBe('成績');
    // No furigana in the card: reading stays empty until Kuroshiro enriches it.
    expect(studyCard?.accepted).toEqual([]);
    expect(studyCard?.sentence?.reading).toBe('');
  });

  it('handles a mapped kana reading field and full ruby sentences', () => {
    const cards = [
      card('RubyDeck', {
        Sentence: '<ruby>私<rt>わたし</rt></ruby>は<ruby>学生<rt>がくせい</rt></ruby>です。',
        SentenceReading: 'わたしはがくせいです。',
        Translation: 'I am a student.',
      }),
    ];
    const sentenceMapping = inferSentenceMapping(cards);
    expect(sentenceMapping).toEqual({
      sentence: 'Sentence',
      sentenceReading: 'SentenceReading',
      sentenceMeaning: 'Translation',
      sentenceTarget: '',
    });

    const studyCard = cardToSentenceStudyCard(cards[0], {
      expression: '',
      reading: '',
      meaning: '',
      ...sentenceMapping,
    });
    expect(studyCard?.prompt).toBe('私は学生です。');
    expect(studyCard?.accepted).toEqual(['わたしはがくせいです']);
    expect(studyCard?.meaning).toBe('I am a student.');
  });

  it('accepts a plain kana-only reading field when the sentence has no inline furigana', () => {
    const cardInfo = card('PlainKanaReading', {
      Sentence: '私は学生です。',
      SentenceReading: 'わたしはがくせいです。',
    });
    const studyCard = cardToSentenceStudyCard(cardInfo, {
      expression: '',
      reading: '',
      meaning: '',
      sentence: 'Sentence',
      sentenceReading: 'SentenceReading',
    });
    expect(studyCard?.accepted).toEqual(['わたしはがくせいです']);
  });

  it('returns null for a sentence card when no sentence field is mapped', () => {
    const cardInfo = card('Basic', { Front: '食べる', Reading: 'たべる', Back: 'to eat' });
    expect(
      cardToSentenceStudyCard(cardInfo, { expression: 'Front', reading: 'Reading', meaning: 'Back' }),
    ).toBeNull();
  });
});
