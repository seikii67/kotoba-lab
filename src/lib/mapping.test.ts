import { describe, expect, it } from 'vitest';
import type { AnkiCardInfo } from '../types';
import { cardToStudyCard, countTypable, inferMapping } from './mapping';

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
