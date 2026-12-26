import { describe, expect, it } from 'vitest';
import {
  compareKana,
  extractReadings,
  hasKanji,
  meaningPreview,
  normalizeAnswer,
  stripHtml,
} from './text';

describe('stripHtml / meaningPreview', () => {
  it('removes style blocks and turns list items into readable lines', () => {
    const raw =
      '<style>.glossary { color: red; }</style><div class="glossary"><ol><li>grades &amp; records</li><li>second sense</li></ol></div>';
    expect(stripHtml(raw)).toBe('• grades & records\n• second sense');
    expect(meaningPreview(raw)).toBe('grades & records · second sense');
  });

  it('handles plain text, numeric entities and line breaks', () => {
    expect(stripHtml('to eat<br>to consume &#x2014; common')).toBe('to eat\nto consume — common');
  });
});

describe('extractReadings', () => {
  it('parses Yomitan-style furigana', () => {
    expect(extractReadings('成績[せいせき]')).toEqual(['せいせき']);
    expect(extractReadings('<span>布団干し[ふとんほし]</span>')).toEqual(['ふとんほし']);
  });

  it('accepts plain kana, katakana and romaji fields', () => {
    expect(extractReadings('せいせき')).toEqual(['せいせき']);
    expect(extractReadings('セイセキ')).toEqual(['せいせき']);
    expect(extractReadings('seiseki')).toEqual(['せいせき']);
  });

  it('splits alternative readings and removes duplicates', () => {
    expect(extractReadings('きょう、こんにち')).toEqual(['きょう', 'こんにち']);
    expect(extractReadings('成績[せいせき|セイセキ]')).toEqual(['せいせき']);
  });

  it('keeps trailing okurigana for whole-word readings', () => {
    expect(extractReadings('近寄[ちかよ]る')).toEqual(['ちかよる']);
    expect(extractReadings('晴[は]れて')).toEqual(['はれて']);
    expect(extractReadings('履く[はく]')).toEqual(['はく']);
    expect(extractReadings('縋[すが]る')).toEqual(['すがる']);
    // A bracket closing the group covers the whole segment when the reading already carries the okurigana.
    expect(extractReadings('成績[せいせき]')).toEqual(['せいせき']);
  });

  it('rejects fields that are not readings', () => {
    expect(extractReadings('')).toEqual([]);
    expect(extractReadings('3042')).toEqual([]);
    expect(extractReadings('<div>grades; academic record</div>')).toEqual([]);
    expect(extractReadings('成績')).toEqual([]);
  });
});

describe('normalization and comparison', () => {
  it('normalizes input to hiragana', () => {
    expect(normalizeAnswer('seiseki')).toBe('せいせき');
    expect(normalizeAnswer('セイセキ')).toBe('せいせき');
    expect(normalizeAnswer(' せい せき ')).toBe('せいせき');
  });

  it('detects kanji and compares characters', () => {
    expect(hasKanji('成績')).toBe(true);
    expect(hasKanji('わざと')).toBe(false);
    expect(hasKanji('サボる')).toBe(false);
    const diff = compareKana('せいそき', 'せいせき');
    expect(diff.typed.map((entry) => entry.ok)).toEqual([true, true, false, true]);
    expect(diff.expected.map((entry) => entry.ok)).toEqual([true, true, false, true]);
  });
});
