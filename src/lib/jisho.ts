/** Jisho search URL for a word or sentence, opened in a new tab. */
export function jishoUrl(text: string): string {
  return `https://jisho.org/search/${encodeURIComponent(text)}`;
}
