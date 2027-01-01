import * as wanakana from 'wanakana';

/** Kana → romaji with Hepburn-style っち (cchi) instead of wanakana's tchi. */
export function toRomaji(text: string): string {
  return wanakana.toRomaji(String(text ?? '')).replace(/tchi/g, 'cchi');
}
