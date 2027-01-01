import type { AnkiCardInfo, FieldMapping, StudyCard } from '../types';
import { extractReadings, hasKanji, meaningPreview, stripHtml } from './text';

const WORD_CANDIDATES = [
  'Expression',
  'Word',
  'Kanji',
  'Vocabulary-Kanji',
  'Japanese',
  'Front',
  'Prompt',
  'Term',
  '文型',
];

const EXPLICIT_READING_NAMES = new Set([
  'expressionreading',
  'reading',
  'kana',
  'furigana',
  'expressionfurigana',
  'pronunciation',
  'vocabularykana',
  'yomi',
  'よみ',
  '読み',
]);

const MEANING_CANDIDATES = [
  'MainDefinition',
  'Meaning',
  'Definition',
  'English',
  'Glossary',
  'Vocabulary-English',
  'Back',
  'Explanation',
  '意味',
];

const READING_HINT = /reading|furigana|kana|pronunciation|romaji|yomi|hiragana|katakana|読み|よみ/;
const SENTENCE_HINT = /sentence|example|例文/;
const NON_TEXT_HINT = /audio|sound|picture|image|frequency|freq|pitch|id$|sort|tag|css/;

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[\s_\-()]/g, '');
}

export function fieldNamesFromCards(cards: AnkiCardInfo[]): string[] {
  const ordered: { name: string; order: number }[] = [];
  const seen = new Set<string>();
  for (const card of cards) {
    for (const [name, field] of Object.entries(card.fields)) {
      if (seen.has(name)) continue;
      seen.add(name);
      ordered.push({ name, order: field.order ?? ordered.length });
    }
  }
  return ordered.sort((a, b) => a.order - b.order).map((entry) => entry.name);
}

function rawValue(card: AnkiCardInfo, fieldName: string): string {
  return fieldName ? (card.fields[fieldName]?.value ?? '') : '';
}

function chooseByHint(cards: AnkiCardInfo[], fieldNames: string[], candidates: string[]): string {
  // First: a candidate name that actually has content in this note type.
  for (const candidate of candidates) {
    const match = fieldNames.find((name) => normalizeName(name) === normalizeName(candidate));
    if (!match) continue;
    const filled = cards.filter((card) => stripHtml(rawValue(card, match)).length > 0).length;
    if (cards.length === 0 || filled / cards.length >= 0.5) return match;
  }
  return '';
}

/** Guess field roles for one note type from a sample of its cards. */
export function inferMapping(cards: AnkiCardInfo[], givenFields?: string[]): FieldMapping {
  const sample = cards.slice(0, 40);
  const fields = givenFields?.length ? givenFields : fieldNamesFromCards(sample);

  let expression = chooseByHint(sample, fields, WORD_CANDIDATES);
  if (!expression) {
    expression =
      fields.find(
        (name) =>
          sample.some((card) => stripHtml(rawValue(card, name)).length > 0) && !NON_TEXT_HINT.test(normalizeName(name)),
      ) ??
      fields[0] ??
      '';
  }

  const expressionNorm = expression ? normalizeName(expression) : '';
  const exprValues = new Map(
    sample.map((card) => [card.cardId, stripHtml(rawValue(card, expression)).replace(/\s+/g, ' ').trim()]),
  );

  let reading = '';
  let bestReadingScore = -Infinity;

  for (const name of fields) {
    if (name === expression) continue;
    const normalized = normalizeName(name);
    if (NON_TEXT_HINT.test(normalized)) continue;

    let parsed = 0;
    let informative = 0;
    let bracketed = 0;
    let nonEmpty = 0;

    for (const card of sample) {
      const raw = rawValue(card, name);
      if (!raw.trim()) continue;
      nonEmpty += 1;
      if (/\[[^\]]+\]/.test(raw)) bracketed += 1;
      const readings = extractReadings(raw);
      if (readings.length === 0) continue;
      parsed += 1;
      const prompt = exprValues.get(card.cardId) ?? '';
      if (prompt && readings.some((readingValue) => readingValue !== prompt)) informative += 1;
    }

    if (sample.length === 0) continue;
    const parseRate = parsed / sample.length;
    if (parseRate < 0.5) continue;

    // Pure-kana content alone is not enough: a grammar deck's "Grammar Point"
    // field can hold short kana words. Only trust fields whose name says
    // reading/furigana/kana, or fields that actually carry furigana brackets.
    const readingLikeName = EXPLICIT_READING_NAMES.has(normalized) || READING_HINT.test(normalized);
    const furiganaLike = bracketed >= Math.max(1, Math.ceil(sample.length * 0.5));
    if (!readingLikeName && !furiganaLike) continue;

    let score = parseRate * 50;
    score += (informative / sample.length) * 15;
    if (EXPLICIT_READING_NAMES.has(normalized)) score += 60;
    else if (READING_HINT.test(normalized)) score += 35;
    if (SENTENCE_HINT.test(normalized)) score -= 80;
    if (normalized === expressionNorm) score -= 200;
    if (bracketed > 0) score += 8;
    if (nonEmpty > 0 && parsed / nonEmpty >= 0.8) score += 10;
    if (informative === 0) score -= 15;

    if (score > bestReadingScore) {
      bestReadingScore = score;
      reading = name;
    }
  }

  let meaning = chooseByHint(sample, fields, MEANING_CANDIDATES);
  if (!meaning) {
    meaning =
      fields.find(
        (name) =>
          name !== expression &&
          name !== reading &&
          !READING_HINT.test(normalizeName(name)) &&
          sample.some((card) => stripHtml(rawValue(card, name)).length > 2),
      ) ?? '';
  }

  return { expression, reading, meaning };
}

export function mappingKey(deckName: string, modelName: string): string {
  return `${deckName}\u241F${modelName}`;
}

/** A saved mapping is only usable if every chosen field still exists on that note type. */
export function validateSavedMapping(
  mapping: FieldMapping | undefined,
  fields: string[],
): FieldMapping | undefined {
  if (!mapping) return undefined;
  const has = (name: string) => fields.includes(name);
  if (!has(mapping.expression) || !has(mapping.reading)) return undefined;
  if (mapping.meaning && !has(mapping.meaning)) return undefined;
  return {
    expression: mapping.expression,
    reading: mapping.reading,
    meaning: mapping.meaning,
  };
}

const WORD_AUDIO_HINT = /audio|sound|voice|expression|word|term|vocab|pronunciation|reading/i;
const NOT_WORD_AUDIO_HINT = /sentence|example|例文/i;

/** Word audio from `[sound:…]` tags, preferring dedicated word/expression audio fields. */
export function extractAudioFiles(card: AnkiCardInfo): string[] {
  const preferred: string[] = [];
  const other: string[] = [];
  for (const [name, field] of Object.entries(card.fields)) {
    const raw = field?.value ?? '';
    if (!raw || NOT_WORD_AUDIO_HINT.test(name)) continue;
    const files = [...raw.matchAll(/\[sound:([^\]]+)\]/gi)].map((match) => match[1].trim()).filter(Boolean);
    if (files.length === 0) continue;
    (WORD_AUDIO_HINT.test(name) ? preferred : other).push(...files);
  }
  return [...new Set([...preferred, ...other])];
}

export function cardToStudyCard(card: AnkiCardInfo, mapping: FieldMapping): StudyCard | null {
  if (!mapping.expression || !mapping.reading) return null;
  const prompt = stripHtml(rawValue(card, mapping.expression)).replace(/\s+/g, ' ').trim();
  if (!prompt || !hasKanji(prompt)) return null;

  const accepted = extractReadings(rawValue(card, mapping.reading));
  if (accepted.length === 0) return null;

  // A reading should be about as long as its prompt. This rejects mis-picked
  // fields (e.g. a short "Grammar Point" next to a full sentence prompt).
  const promptLength = Array.from(prompt.replace(/\s+/g, '')).length;
  const plausible = accepted.filter((reading) => reading.length >= promptLength * 0.6);
  if (plausible.length === 0) return null;

  const meaning = mapping.meaning ? meaningPreview(rawValue(card, mapping.meaning)) : '';

  return {
    cardId: card.cardId,
    noteId: card.noteId,
    deckName: card.deckName,
    modelName: card.modelName,
    prompt,
    accepted: plausible,
    meaning,
    audio: extractAudioFiles(card),
  };
}

export function countTypable(cards: AnkiCardInfo[], mapping: FieldMapping): number {
  return cards.reduce((total, card) => total + (cardToStudyCard(card, mapping) ? 1 : 0), 0);
}
