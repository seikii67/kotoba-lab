import * as wanakana from 'wanakana';
import type { FuriganaSegment, SentenceData, StudyCard } from '../types';
import { decodeEntities, hasKanji, stripHtml } from './text';

export interface ParsedSentence {
  text: string;
  segments: FuriganaSegment[];
  /** True when the source itself carried furigana (ruby tags or bracket notation). */
  hasInlineReading: boolean;
}

const KANJI_RUN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF々〆ヵヶ]/;
const BRACKET_BASE_END = /([\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF々〆ヵヶ][\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF々〆ヵヶ\u3041-\u3096\u30FC]*)$/;
const KANA_SENTENCE = /^[\u3041-\u3096\u30FC。、，．,.!?！？「」『』（）()【】\[\]…‥・〜～ー"'“”‘’\s]+$/;
const SENTENCE_PUNCTUATION = /[。、，．,.!?！？「」『』（）()【】\[\]…‥・：:；;—–\-〜～"'“”‘’〈〉《》]/g;

/**
 * Kana fold that keeps ー as ー: wanakana's default expands it to vowels
 * (コーヒー → こうひい), which would make a typed こーひー mismatch.
 */
function foldKana(input: string): string {
  const base = String(input ?? '')
    .normalize('NFKC')
    .replace(/[\s\u200b-\u200d]/g, '');
  if (!base) return '';
  try {
    return wanakana.toHiragana(base, { convertLongVowelMark: false });
  } catch {
    return base;
  }
}

/**
 * Strip punctuation and whitespace so sentence punctuation never has to be typed.
 * Kana conversion runs first: a typed romaji hyphen after a vowel (ju-su) becomes ー
 * rather than being discarded as punctuation.
 */
export function normalizeSentenceAnswer(input: string): string {
  return foldKana(String(input ?? '')).replace(SENTENCE_PUNCTUATION, '');
}

export function sentenceTypingKey(reading: string): string {
  return normalizeSentenceAnswer(reading);
}

const LONG_VOWEL_ROWS: { vowel: 'a' | 'i' | 'u' | 'e' | 'o'; chars: string }[] = [
  { vowel: 'a', chars: 'あかさたなはまやらわがざだばぱぁゃゎ' },
  { vowel: 'i', chars: 'いきしちにひみりぎじぢびぴぃ' },
  { vowel: 'u', chars: 'うくすつぬふむゆるぐずづぶぷぅゅゔ' },
  { vowel: 'e', chars: 'えけせてねへめれげぜでべぺぇ' },
  { vowel: 'o', chars: 'おこそとのほもよろをごぞどぼぽぉょ' },
];

/** Standard IME long-vowel spellings by the row of the kana before ー. */
const LONG_VOWEL_SPELLINGS: Record<'a' | 'i' | 'u' | 'e' | 'o', string[]> = {
  a: ['あ'],
  i: ['い'],
  u: ['う'],
  e: ['い', 'え'],
  o: ['う', 'お'],
};

const MAX_LONG_VOWEL_VARIANTS = 32;

function vowelRowOf(kana: string): 'a' | 'i' | 'u' | 'e' | 'o' | null {
  for (const row of LONG_VOWEL_ROWS) {
    if (row.chars.includes(kana)) return row.vowel;
  }
  return null;
}

/**
 * Accept standard long-vowel kana spellings for readings that use ー:
 * じゅーす → じゅうす, こーひー → こうひい / こおひい / こうひー ...
 * Readings without ー produce no variants, so おもう still rejects おもー.
 */
export function expandLongVowels(key: string): string[] {
  if (!key.includes('ー')) return [];
  const chars = Array.from(key);
  let results: string[] = [''];
  for (let index = 0; index < chars.length; index += 1) {
    const ch = chars[index];
    if (ch !== 'ー') {
      results = results.map((prefix) => prefix + ch);
      continue;
    }
    const vowel = index > 0 ? vowelRowOf(chars[index - 1]) : null;
    const spellings = vowel ? LONG_VOWEL_SPELLINGS[vowel] : [];
    if (spellings.length === 0) {
      results = results.map((prefix) => prefix + ch);
      continue;
    }
    const next: string[] = [];
    for (const prefix of results) {
      for (const spelling of spellings) {
        if (next.length >= MAX_LONG_VOWEL_VARIANTS) break;
        next.push(prefix + spelling);
      }
      if (next.length >= MAX_LONG_VOWEL_VARIANTS) break;
    }
    results = next;
  }
  return Array.from(new Set(results)).filter((candidate) => candidate !== key);
}

/** Accepted normalized spellings for a sentence reading; index 0 keeps the ー form. */
export function sentenceAcceptedKeys(reading: string): string[] {
  const key = sentenceTypingKey(reading);
  if (!key) return [];
  return [key, ...expandLongVowels(key)];
}

/** Japanese kana (with punctuation) — a plain reading field that looks like this is usable as a reading. */
export function isKanaSentence(text: string): boolean {
  const normalized = normalizeSentenceAnswer(text);
  return /[\u3041-\u3096]/.test(normalized) && KANA_SENTENCE.test(normalized);
}

/** Romaji spelling for the "how to type" hint. */
export function sentenceHowToType(reading: string): string {
  try {
    return wanakana.toRomaji(reading);
  } catch {
    return reading;
  }
}

/** Merge adjacent reading-free segments with the same target flag. */
function mergeSegments(segments: FuriganaSegment[]): FuriganaSegment[] {
  const merged: FuriganaSegment[] = [];
  for (const segment of segments) {
    if (!segment.text) continue;
    const last = merged[merged.length - 1];
    if (last && !last.reading && !segment.reading && Boolean(last.target) === Boolean(segment.target)) {
      last.text += segment.text;
      continue;
    }
    merged.push({ ...segment });
  }
  return merged;
}

/** Parse Yomitan-style bracket furigana inside a plain text run: 成績[せいせき], 布団干し[ふとんほし]. */
function parseBracketRuns(text: string, target: boolean): { segments: FuriganaSegment[]; found: boolean } {
  const segments: FuriganaSegment[] = [];
  let cursor = 0;
  let found = false;
  const regex = /\[([^\]]+)\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text))) {
    const before = text.slice(cursor, match.index);
    const bracketBase = before.match(BRACKET_BASE_END);
    const readingRaw = foldKana(match[1]);
    if (!bracketBase || !readingRaw || !isKanaSentence(readingRaw) || !KANJI_RUN.test(bracketBase[1])) {
      continue;
    }
    const base = bracketBase[1];
    const plainBefore = before.slice(0, before.length - base.length);
    if (plainBefore) segments.push({ text: plainBefore, ...(target ? { target: true } : {}) });
    segments.push({
      text: base,
      reading: readingRaw !== base ? readingRaw : undefined,
      ...(target ? { target: true } : {}),
    });
    found = true;
    cursor = regex.lastIndex;
  }
  if (cursor === 0) return { segments: [], found: false };
  const tail = text.slice(cursor);
  if (tail) segments.push({ text: tail, ...(target ? { target: true } : {}) });
  return { segments, found };
}

/**
 * Parse an Anki sentence field into display segments, keeping ruby readings,
 * Yomitan bracket furigana, and bold target words.
 */
export function parseFurigana(raw: string | null | undefined): ParsedSentence {
  const source = String(raw ?? '')
    .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/\[sound:[^\]]*\]/gi, '');
  const segments: FuriganaSegment[] = [];
  let hasInlineReading = false;

  const inRuby = { active: false, base: '', reading: '', inRt: false, inRp: false, target: false };
  let targetDepth = 0;
  const tokenPattern = /<[^>]+>|[^<]+/g;
  let match: RegExpExecArray | null;

  const pushPlain = (rawText: string, target: boolean) => {
    const text = decodeEntities(rawText).replace(/\s+/g, ' ');
    if (!text) return;
    const bracket = parseBracketRuns(text, target);
    if (bracket.found) {
      hasInlineReading = true;
      segments.push(...bracket.segments);
    } else {
      segments.push({ text, ...(target ? { target: true } : {}) });
    }
  };

  while ((match = tokenPattern.exec(source))) {
    const token = match[0];
    if (token.startsWith('<')) {
      const tagMatch = token.match(/^<\s*(\/?)\s*([a-zA-Z][\w:-]*)/);
      if (!tagMatch) continue;
      const closing = tagMatch[1] === '/';
      const name = tagMatch[2].toLowerCase();
      if (name === 'ruby') {
        if (!closing) {
          inRuby.active = true;
          inRuby.base = '';
          inRuby.reading = '';
          inRuby.inRt = false;
          inRuby.inRp = false;
          inRuby.target = targetDepth > 0;
        } else if (inRuby.active) {
          const base = inRuby.base.trim();
          const reading = foldKana(inRuby.reading);
          if (base) {
            if (reading && reading !== base) {
              hasInlineReading = true;
              segments.push({ text: base, reading, ...(inRuby.target ? { target: true } : {}) });
            } else {
              segments.push({ text: base, ...(inRuby.target ? { target: true } : {}) });
            }
          }
          inRuby.active = false;
        }
        continue;
      }
      if (inRuby.active) {
        // Kuroshiro emits <rp>(</rp> fallback parentheses around <rt>; drop both the tags and their text.
        if (name === 'rt') inRuby.inRt = !closing;
        if (name === 'rp') inRuby.inRp = !closing;
        continue;
      }
      if (name === 'b' || name === 'strong') {
        targetDepth = Math.max(0, targetDepth + (closing ? -1 : 1));
      } else if (name === 'br') {
        segments.push({ text: ' ', ...(targetDepth > 0 ? { target: true } : {}) });
      }
      continue;
    }

    if (inRuby.active) {
      if (inRuby.inRp) continue;
      if (inRuby.inRt) inRuby.reading += decodeEntities(token);
      else inRuby.base += decodeEntities(token);
      continue;
    }
    pushPlain(token, targetDepth > 0);
  }

  let cleaned = mergeSegments(segments)
    .map((segment) =>
      segment.reading
        ? segment
        : { ...segment, text: segment.text.replace(/\s+/g, ' ') },
    )
    .filter((segment) => segment.text.length > 0);
  // Trim outer whitespace without dropping meaningful segment boundaries.
  if (cleaned.length > 0) {
    cleaned[0] = { ...cleaned[0], text: cleaned[0].text.trimStart() };
    const last = cleaned[cleaned.length - 1];
    cleaned[cleaned.length - 1] = { ...last, text: last.text.trimEnd() };
    cleaned = cleaned.filter((segment) => segment.text.length > 0);
  }
  // If whitespace-only segments survived between words, merge them into neighbours.
  const text = cleaned.map((segment) => segment.text).join('');
  return { text, segments: cleaned, hasInlineReading };
}

/**
 * Full sentence reading from inline furigana, or null when any kanji lacks a reading.
 * A kana-only sentence reads as itself.
 */
export function completeReadingFromSegments(segments: FuriganaSegment[]): string | null {
  if (segments.length === 0) return null;
  let reading = '';
  for (const segment of segments) {
    if (segment.reading) {
      reading += segment.reading;
    } else if (hasKanji(segment.text)) {
      return null;
    } else {
      reading += segment.text;
    }
  }
  const normalized = foldKana(reading);
  if (!normalized) return null;
  if (hasKanji(normalized)) return null;
  return normalized;
}

/** Flag occurrences of the target word in a segment list, splitting plain segments at boundaries. */
export function markTarget(segments: FuriganaSegment[], target: string | undefined): FuriganaSegment[] {
  const needle = target?.trim();
  if (!needle) return segments;
  if (segments.some((segment) => segment.target)) return segments;

  const chars: string[] = [];
  const spanOf: { start: number; end: number }[] = [];
  for (const segment of segments) {
    const segmentChars = Array.from(segment.text);
    const start = chars.length;
    chars.push(...segmentChars);
    spanOf.push({ start, end: chars.length });
  }
  const needleChars = Array.from(needle);
  const ranges: { start: number; end: number }[] = [];
  for (let from = 0; from <= chars.length - needleChars.length; from += 1) {
    let matched = true;
    for (let offset = 0; offset < needleChars.length; offset += 1) {
      if (chars[from + offset] !== needleChars[offset]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      ranges.push({ start: from, end: from + needleChars.length });
      from += needleChars.length - 1;
    }
  }
  if (ranges.length === 0) return segments;

  const overlaps = (start: number, end: number) =>
    ranges.some((range) => start < range.end && end > range.start);
  const inside = (start: number, end: number) =>
    ranges.some((range) => start >= range.start && end <= range.end);

  const result: FuriganaSegment[] = [];
  segments.forEach((segment, index) => {
    const { start, end } = spanOf[index];
    if (!overlaps(start, end)) {
      result.push(segment);
      return;
    }
    if (inside(start, end) || segment.reading) {
      result.push({ ...segment, target: inside(start, end) });
      return;
    }
    // Plain segment partly covered: split on code-point boundaries.
    const segmentChars = Array.from(segment.text);
    let pieceStart = 0;
    let pieceTarget = overlaps(start, start + 1);
    for (let offset = 1; offset <= segmentChars.length; offset += 1) {
      const nextTarget = offset < segmentChars.length ? overlaps(start + offset, start + offset + 1) : !pieceTarget;
      if (offset === segmentChars.length || nextTarget !== pieceTarget) {
        const piece = segmentChars.slice(pieceStart, offset).join('');
        if (piece) result.push({ text: piece, ...(pieceTarget ? { target: true } : {}) });
        pieceStart = offset;
        pieceTarget = nextTarget;
      }
    }
  });
  return mergeSegments(result);
}

export function buildSentenceData(segments: FuriganaSegment[], reading: string): SentenceData {
  return { text: segments.map((segment) => segment.text).join(''), reading, segments };
}

/* ---------- Automatic furigana (Kuroshiro + kuromoji) ---------- */

interface KuroshiroLike {
  convert(text: string, options: { mode: string; to: string }): Promise<string>;
}

let kuroshiroPromise: Promise<KuroshiroLike | null> | null = null;

async function getKuroshiro(): Promise<KuroshiroLike | null> {
  if (kuroshiroPromise) return kuroshiroPromise;
  kuroshiroPromise = (async () => {
    try {
      const kuroshiroModule = (await import('kuroshiro')) as unknown as {
        default?: new () => KuroshiroLike;
      } & (new () => KuroshiroLike);
      const analyzerModule = (await import('kuroshiro-analyzer-kuromoji')) as unknown as {
        default?: new (options: { dictPath: string }) => unknown;
      };
      const KuroshiroCtor = kuroshiroModule.default ?? kuroshiroModule;
      const AnalyzerCtor = analyzerModule.default;
      if (typeof KuroshiroCtor !== 'function' || typeof AnalyzerCtor !== 'function') return null;
      const instance = new KuroshiroCtor() as KuroshiroLike & { init(analyzer: unknown): Promise<void> };
      // /kuromoji-dict/raw/ is mapped by the Vite middleware to the gzip .bin
      // copies in public/kuromoji-dict/ (see vite.config.ts).
      await instance.init(new AnalyzerCtor({ dictPath: '/kuromoji-dict/raw/' }));
      return instance;
    } catch (error) {
      console.error('Could not initialize automatic furigana', error);
      return null;
    }
  })();
  return kuroshiroPromise;
}

/** Derive furigana segments for a sentence with Kuroshiro. Returns null when the analyzer is unavailable. */
export async function deriveSentenceFurigana(text: string): Promise<FuriganaSegment[] | null> {
  const kuroshiro = await getKuroshiro();
  if (!kuroshiro) return null;
  try {
    const html = await kuroshiro.convert(text, { mode: 'furigana', to: 'hiragana' });
    const parsed = parseFurigana(html);
    if (parsed.segments.length === 0) return null;
    const reading = completeReadingFromSegments(parsed.segments);
    return reading ? parsed.segments : null;
  } catch (error) {
    console.error('Could not derive automatic furigana', error);
    return null;
  }
}

/**
 * Ensure a sentence card has a usable reading (and matching target highlight).
 * Inline/mapped furigana is kept; otherwise Kuroshiro derives it. Returns null when
 * no reading can be produced, so the card is skipped.
 */
export async function enrichSentenceCard(card: StudyCard): Promise<StudyCard | null> {
  if (card.kind !== 'sentence' || !card.sentence) return card;
  const { text } = card.sentence;
  let segments = card.sentence.segments;
  let reading = completeReadingFromSegments(segments);

  if (!reading) {
    const derived = await deriveSentenceFurigana(text);
    if (!derived) return null;
    segments = markTarget(derived, card.target ?? card.prompt);
    reading = completeReadingFromSegments(segments);
  }
  if (!reading) return null;
  const accepted = sentenceAcceptedKeys(reading);
  if (accepted.length === 0) return null;
  segments = markTarget(segments, card.target);
  return {
    ...card,
    accepted,
    sentence: buildSentenceData(segments, reading),
  };
}

/** Plain-text reading hint for a sentence field that holds no furigana. */
export function plainTextOf(raw: string): string {
  return stripHtml(raw).replace(/\s+/g, ' ').trim();
}
