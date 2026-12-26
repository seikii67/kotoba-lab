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

export function decodeEntities(input: string): string {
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

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

function isDroppedTag(attrs: string): boolean {
  return (
    /data-sc-class\s*=\s*["'][^"']*\btag\b[^"']*["']/i.test(attrs) ||
    /data-sc-content\s*=\s*["'](?:part-of-speech-info|attribution)["']/i.test(attrs) ||
    /\bclass\s*=\s*["'][^"']*\b(?:tag|part-of-speech(?:-info)?|yomitan-glossary-attribution)\b[^"']*["']/i.test(attrs)
  );
}

/** Drop elements that carry POS/grammar tags or dictionary attribution, keeping their siblings. */
function removeTaggedElements(html: string): string {
  const tagPattern = /<(\/?)([a-zA-Z][\w:-]*)([^>]*)>/g;
  const stack: { name: string; drop: boolean }[] = [];
  let output = '';
  let last = 0;
  let dropDepth = 0;
  let match: RegExpExecArray | null;

  while ((match = tagPattern.exec(html))) {
    const closing = match[1] === '/';
    const name = match[2].toLowerCase();
    const attrs = match[3] ?? '';
    const selfClosing = /\/\s*>$/.test(match[0]) || VOID_TAGS.has(name);

    if (closing) {
      const wasOpen = dropDepth === 0;
      const index = stack.map((entry) => entry.name).lastIndexOf(name);
      if (index >= 0) {
        const removed = stack.splice(index);
        for (const entry of removed) if (entry.drop) dropDepth -= 1;
        if (dropDepth < 0) dropDepth = 0;
      }
      if (wasOpen) {
        output += html.slice(last, match.index);
        if (dropDepth === 0) output += match[0];
      }
      last = tagPattern.lastIndex;
      continue;
    }

    const drop = isDroppedTag(attrs);
    if (dropDepth === 0) output += html.slice(last, match.index);
    if (!selfClosing) stack.push({ name, drop });
    if (drop && !selfClosing) dropDepth += 1;
    else if (dropDepth === 0) output += match[0];
    last = tagPattern.lastIndex;
  }

  if (dropDepth === 0) output += html.slice(last);
  return output;
}

function cleanLines(html: string): string[] {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(div|p|li|tr|h[1-6]|ul|ol|section|article|blockquote|dd|dt)>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f\v\u00a0]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Pull plain glosses out of a Yomitan/Anki meaning field. List-based glossary
 * HTML yields one gloss per <li>; POS tags and attribution blocks are stripped.
 */
export function extractGlossary(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const html = String(raw).replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  const cleaned = removeTaggedElements(html);

  const items: string[] = [];
  const liPattern = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
  let match: RegExpExecArray | null;
  while ((match = liPattern.exec(cleaned))) {
    const item = cleanLines(match[1]).join(' ').replace(/\s+/g, ' ').trim();
    if (item) items.push(item);
  }
  if (items.length > 0) return items;

  return cleanLines(cleaned).map((line) => line.replace(/^[•\-*]\s*/, '').trim()).filter(Boolean);
}

/** Clean, compact plain-definition text for cards and the mistake book. */
export function meaningPreview(raw: string | null | undefined, max = 180): string {
  const lines = extractGlossary(raw);
  if (lines.length === 0) return '';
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

const KANA_RUN_END = /[ぁ-ゖー]+$/;
const KANA_RUN_START = /^[ぁ-ゖー]+/;
const ALTERNATIVE_SPLIT = /[|｜/／、,，;；]+/;

/**
 * Rebuild a full reading from ruby-style furigana such as 縋[すが]る or
 * 布団干し[ふとんほし]. The bracket annotates the kanji run just before it;
 * surrounding kana (okurigana) is kept and put back around the reading.
 * A bracket that closes the group (no trailing text) covers the whole
 * segment, so its reading may already include the surrounding kana.
 */
function applyRuby(segment: string, reading: string, coversEnd: boolean): string {
  if (!segment) return reading;
  const trail = segment.match(KANA_RUN_END)?.[0] ?? '';
  const head = segment.slice(0, segment.length - trail.length);
  const lead = head.match(KANA_RUN_START)?.[0] ?? '';
  const base = head.slice(lead.length);
  if (!base) return reading;
  let result = reading;
  if (lead && !(coversEnd && reading.startsWith(lead))) result = lead + result;
  if (trail && !(coversEnd && reading.endsWith(trail))) result += trail;
  return result;
}

function splitOutsideBrackets(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if (ch === '[') depth += 1;
    if (ch === ']') depth = Math.max(0, depth - 1);
    if (depth === 0 && ALTERNATIVE_SPLIT.test(ch)) {
      parts.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

function reconstructRuby(group: string): string[] {
  const brackets: { before: string; alternatives: string[] }[] = [];
  const regex = /\[([^\]]+)\]/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(group))) {
    const alternatives = match[1]
      .split(ALTERNATIVE_SPLIT)
      .map((part) => normalizeReadingPart(part))
      .filter((part): part is string => Boolean(part));
    if (alternatives.length === 0) return [];
    brackets.push({ before: group.slice(last, match.index), alternatives });
    last = regex.lastIndex;
  }
  if (brackets.length === 0) return [];

  const tail = group.slice(last);
  let candidates = [''];
  brackets.forEach((bracket, index) => {
    const coversEnd = index === brackets.length - 1 && tail === '';
    candidates = candidates.flatMap((prefix) =>
      bracket.alternatives.map((reading) => prefix + applyRuby(bracket.before, reading, coversEnd)),
    );
  });
  return candidates.map((candidate) => candidate + tail);
}

/**
 * Pull accepted readings out of a reading or furigana field.
 *
 * Handles plain readings ("せいせき"), Yomitan-style furigana ("成績[せいせき]"
 * and ruby per kanji like "縋[すが]る" → "すがる"), romaji fields ("seiseki"),
 * and alternatives separated by commas/slashes. Returns an empty array for
 * fields that are not readings at all.
 */
export function extractReadings(raw: string | null | undefined): string[] {
  const text = stripHtml(raw)
    .replace(/\[sound:[^\]]*\]/gi, '')
    .trim();
  if (!text) return [];

  const seen = new Set<string>();
  const readings: string[] = [];
  const push = (value: string | null) => {
    if (value && !seen.has(value)) {
      seen.add(value);
      readings.push(value);
    }
  };

  for (const group of splitOutsideBrackets(text)) {
    if (group.includes('[')) {
      for (const candidate of reconstructRuby(group)) push(normalizeReadingPart(candidate));
    } else {
      push(normalizeReadingPart(group));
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
