import * as wanakana from 'wanakana';

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  middot: '·',
  bull: '•',
  times: '×',
};

function decodeEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === '#') {
      const code = body[1]?.toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      }
      return match;
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? match;
  });
}

/**
 * Turn an Anki field's HTML into readable plain text.
 * Style/script blocks are dropped, block elements become line breaks.
 */
export function stripHtml(raw: string | null | undefined): string {
  if (!raw) return '';
  let text = String(raw);
  text = text.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/(div|p|li|tr|h[1-6]|ul|ol|section|article|blockquote|dd|dt)>/gi, '\n');
  text = text.replace(/<li\b[^>]*>/gi, '• ');
  text = text.replace(/<[^>]+>/g, '');
  text = decodeEntities(text);
  text = text.replace(/\r\n?/g, '\n').replace(/[ \t\f\v\u00a0]+/g, ' ');
  text = text
    .split('\n')
    .map((line) => line.trim())
    .join('\n');
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

/** Clean, compact meaning text for cards and the mistake book. */
export function meaningPreview(raw: string | null | undefined, max = 180): string {
  const text = stripHtml(raw);
  if (!text) return '';
  const lines = text
    .split('\n')
    .map((line) => line.replace(/^[•\-*]\s*/, '').trim())
    .filter(Boolean);
  const joined = lines.slice(0, 4).join(' · ');
  const chars = Array.from(joined);
  if (chars.length <= max) return joined;
  const cut = chars.slice(0, max - 1).join('');
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

const KANJI = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005]/;
const KANA_READING = /^[\u3041-\u3096\u309D\u309E\u30FC]+$/;

export function hasKanji(text: string): boolean {
  return KANJI.test(text);
}

export function isHiraganaReading(text: string): boolean {
  return text.length > 0 && KANA_READING.test(text);
}

/** Convert typed romaji or katakana into the hiragana form used for comparison. */
export function normalizeAnswer(input: string): string {
  const base = String(input ?? '')
    .normalize('NFKC')
    .replace(/[\s\u200b-\u200d]/g, '');
  if (!base) return '';
  try {
    return wanakana.toHiragana(base);
  } catch {
    return base;
  }
}

function normalizeReadingPart(part: string): string | null {
  const normalized = normalizeAnswer(part);
  return isHiraganaReading(normalized) ? normalized : null;
}

/**
 * Pull accepted readings out of a reading or furigana field.
 *
 * Handles plain readings ("せいせき"), Yomitan-style furigana ("成績[せいせき]"),
 * romaji fields ("seiseki"), and alternatives separated by commas/slashes.
 * Returns an empty array for fields that are not readings at all.
 */
export function extractReadings(raw: string | null | undefined): string[] {
  const text = stripHtml(raw);
  if (!text) return [];

  const bracketed = [...text.matchAll(/\[([^\]]+)\]/g)].map((match) => match[1]).join('|');
  const source = bracketed || text;
  const parts = source.split(/[|｜/／、,，;；]+/);

  const seen = new Set<string>();
  const readings: string[] = [];
  for (const part of parts) {
    const normalized = normalizeReadingPart(part);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      readings.push(normalized);
    }
  }
  return readings;
}

export interface KanaComparison {
  expected: { ch: string; ok: boolean }[];
  typed: { ch: string; ok: boolean }[];
}

/** Character-by-character comparison for the "what you typed" feedback line. */
export function compareKana(typed: string, expected: string): KanaComparison {
  const a = Array.from(normalizeAnswer(typed));
  const b = Array.from(normalizeAnswer(expected));
  return {
    expected: b.map((ch, i) => ({ ch, ok: i < a.length && a[i] === ch })),
    typed: a.map((ch, i) => ({ ch, ok: i < b.length && b[i] === ch })),
  };
}
