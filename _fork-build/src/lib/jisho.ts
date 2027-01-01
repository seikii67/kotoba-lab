/** Jisho search URL for a word, opened in a new tab. */
export function jishoUrl(text: string): string {
  return `https://jisho.org/search/${encodeURIComponent(text)}`;
}
