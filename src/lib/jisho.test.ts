import { describe, expect, it } from 'vitest';
import { jishoUrl } from './jisho';

describe('jishoUrl', () => {
  it('builds an encoded Jisho search URL for words and sentences', () => {
    expect(jishoUrl('褒美')).toBe('https://jisho.org/search/%E8%A4%92%E7%BE%8E');
    expect(jishoUrl('now here')).toBe('https://jisho.org/search/now%20here');
  });
});
