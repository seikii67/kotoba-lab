import * as wanakana from 'wanakana';

/** Kana → romaji with Hepburn-style っち/っちゃ (ccha/cchi/cchu/cche/ccho) instead of wanakana's tch. */
export function toRomaji(text: string): string {
  return wanakana.toRomaji(String(text ?? '')).replace(/tch/g, 'cch');
}
