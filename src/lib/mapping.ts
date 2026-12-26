import type { AnkiCardInfo, FieldMapping, StudyCard } from '../types';
import { extractReadings, hasKanji, meaningPreview, normalizeAnswer, stripHtml } from './text';
import {
  buildSentenceData,
  completeReadingFromSegments,
  isKanaSentence,
  markTarget,
  parseFurigana,
  sentenceTypingKey,
} from './sentence';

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

  const mapping: FieldMapping = { expression, reading, meaning };
  const sentence = inferSentenceMapping(sample, fields);
  if (sentence.sentence) mapping.sentence = sentence.sentence;
  if (sentence.sentenceReading) mapping.sentenceReading = sentence.sentenceReading;
  if (sentence.sentenceMeaning) mapping.sentenceMeaning = sentence.sentenceMeaning;
  if (sentence.sentenceTarget) mapping.sentenceTarget = sentence.sentenceTarget;
  return mapping;
}

const SENTENCE_CANDIDATES = [
  'Sentence',
  'SentenceJapanese',
  'Japanese',
  'SentenceText',
  'ExampleSentence',
  'Example',
  '例文',
];
const SENTENCE_READING_CANDIDATES = [
  'SentenceFurigana',
  'SentenceReading',
  'SentenceKana',
  'ExampleFurigana',
  'ExampleReading',
  '例文ふりがな',
];
const SENTENCE_MEANING_CANDIDATES = [
  'SentenceMeaning',
  'SentenceTranslation',
  'SentenceEnglish',
  'Translation',
  'English',
  'ExampleMeaning',
  '例文訳',
  '和訳',
];
const SENTENCE_TARGET_CANDIDATES = [
  'Grammar Point',
  'TargetWord',
  'Target',
  'Word',
  'KeyWord',
  'Expression',
  'Vocabulary',
  'Term',
  '文型',
];
const JAPANESE_CHAR = /[\u3041-\u3096\u30A1-\u30FA\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;

function fieldFilledRatio(cards: AnkiCardInfo[], fieldName: string): number {
  if (cards.length === 0) return 0;
  const filled = cards.filter((card) => stripHtml(rawValue(card, fieldName)).trim().length > 0).length;
  return filled / cards.length;
}

/**
 * Guess sentence-mode fields: the sentence itself, an optional furigana/reading
 * field, a translation, and the target word to highlight inside the sentence.
 */
export function inferSentenceMapping(
  cards: AnkiCardInfo[],
  givenFields?: string[],
): Pick<FieldMapping, 'sentence' | 'sentenceReading' | 'sentenceMeaning' | 'sentenceTarget'> {
  const sample = cards.slice(0, 40);
  const fields = givenFields?.length ? givenFields : fieldNamesFromCards(sample);
  const pick = (candidates: string[], requireJapanese = false): string => {
    for (const candidate of candidates) {
      const match = fields.find((name) => normalizeName(name) === normalizeName(candidate));
      if (!match || fieldFilledRatio(sample, match) < 0.5) continue;
      if (requireJapanese) {
        const japanese = sample.some((card) => JAPANESE_CHAR.test(stripHtml(rawValue(card, match))));
        if (!japanese) continue;
      }
      return match;
    }
    return '';
  };

  const sentence = pick(SENTENCE_CANDIDATES, true);
  const sentenceReading = pick(SENTENCE_READING_CANDIDATES, true);
  const sentenceMeaning = pick(SENTENCE_MEANING_CANDIDATES);

  let sentenceTarget = '';
  if (sentence) {
    const sentenceValues = sample
      .map((card) => stripHtml(rawValue(card, sentence)).trim())
      .filter(Boolean);
    const avgSentence =
      sentenceValues.length > 0
        ? sentenceValues.reduce((total, value) => total + Array.from(value).length, 0) / sentenceValues.length
        : 0;
    for (const candidate of SENTENCE_TARGET_CANDIDATES) {
      const match = fields.find((name) => normalizeName(name) === normalizeName(candidate));
      if (!match || match === sentence || fieldFilledRatio(sample, match) < 0.5) continue;
      const values = sample.map((card) => stripHtml(rawValue(card, match)).trim()).filter(Boolean);
      if (values.length === 0) continue;
      const avgTarget = values.reduce((total, value) => total + Array.from(value).length, 0) / values.length;
      if (avgSentence > 0 && avgTarget > avgSentence * 0.6) continue;
      if (!JAPANESE_CHAR.test(values.join(''))) continue;
      sentenceTarget = match;
      break;
    }
  }

  return { sentence, sentenceReading, sentenceMeaning, sentenceTarget };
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
  for (const optional of [mapping.sentence, mapping.sentenceReading, mapping.sentenceMeaning, mapping.sentenceTarget]) {
    if (optional && !has(optional)) return undefined;
  }
  return mapping;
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

const SENTENCE_AUDIO_HINT = /sentence|example|tts|awesome/i;

/** Sentence audio from `[sound:…]` tags, preferring sentence/example audio fields. */
export function extractSentenceAudioFiles(card: AnkiCardInfo): string[] {
  const preferred: string[] = [];
  const other: string[] = [];
  for (const [name, field] of Object.entries(card.fields)) {
    const raw = field?.value ?? '';
    if (!raw) continue;
    const files = [...raw.matchAll(/\[sound:([^\]]+)\]/gi)].map((match) => match[1].trim()).filter(Boolean);
    if (files.length === 0) continue;
    (SENTENCE_AUDIO_HINT.test(name) ? preferred : other).push(...files);
  }
  return [...new Set([...preferred, ...other])];
}

/**
 * Build a sentence study card from a note. Inline ruby/bracket furigana or a
 * mapped kana reading is used immediately; cards without one carry an empty
 * reading and are completed later by enrichSentenceCard (Kuroshiro).
 */
export function cardToSentenceStudyCard(card: AnkiCardInfo, mapping: FieldMapping): StudyCard | null {
  if (!mapping.sentence) return null;
  const rawSentence = rawValue(card, mapping.sentence);
  if (!rawSentence.trim()) return null;

  const parsed = parseFurigana(rawSentence);
  if (!parsed.text.trim() || !JAPANESE_CHAR.test(parsed.text)) return null;

  let segments = parsed.segments;
  let reading = completeReadingFromSegments(segments) ?? '';

  if (!reading && mapping.sentenceReading) {
    const rawReadingField = rawValue(card, mapping.sentenceReading);
    const parsedReading = parseFurigana(rawReadingField);
    if (parsedReading.hasInlineReading) {
      const full = completeReadingFromSegments(parsedReading.segments);
      if (full) {
        reading = full;
        if (parsedReading.text === parsed.text) segments = parsedReading.segments;
      }
    } else {
      const plain = stripHtml(rawReadingField).trim();
      if (plain && isKanaSentence(plain)) reading = normalizeAnswer(plain);
    }
  }

  let target = '';
  if (mapping.sentenceTarget) {
    target = stripHtml(rawValue(card, mapping.sentenceTarget)).replace(/\s+/g, ' ').trim();
  } else if (mapping.expression && mapping.expression !== mapping.sentence) {
    target = stripHtml(rawValue(card, mapping.expression)).replace(/\s+/g, ' ').trim();
  }
  if (target) segments = markTarget(segments, target);

  const sentenceMeaning = mapping.sentenceMeaning ? meaningPreview(rawValue(card, mapping.sentenceMeaning)) : '';
  const wordMeaning = mapping.meaning ? meaningPreview(rawValue(card, mapping.meaning)) : '';
  const meaning = sentenceMeaning || wordMeaning;
  const key = reading ? sentenceTypingKey(reading) : '';

  return {
    kind: 'sentence',
    cardId: card.cardId,
    noteId: card.noteId,
    deckName: card.deckName,
    modelName: card.modelName,
    prompt: parsed.text.replace(/\s+/g, ' ').trim(),
    accepted: key ? [key] : [],
    meaning,
    audio: extractSentenceAudioFiles(card),
    sentence: buildSentenceData(segments, reading),
    target: target || undefined,
  };
}

export function countTypableSentences(cards: AnkiCardInfo[], mapping: FieldMapping): number {
  return cards.reduce((total, card) => {
    if (!mapping.sentence) return total;
    const raw = rawValue(card, mapping.sentence);
    return total + (raw.trim() && JAPANESE_CHAR.test(stripHtml(raw)) ? 1 : 0);
  }, 0);
}
