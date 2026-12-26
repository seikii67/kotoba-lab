import type { StudyCard } from '../types';

const CACHE_KEY = 'kotoba-lab.definitions.v1';
const MAX_CACHE_ENTRIES = 1500;
const MAX_DEFINITION_CHARS = 180;

interface JishoJapanese {
  word?: string;
  reading?: string;
}

interface JishoSense {
  english_definitions?: string[];
}

interface JishoEntry {
  japanese?: JishoJapanese[];
  senses?: JishoSense[];
}

interface JishoResponse {
  data?: JishoEntry[];
}

let memoryCache: Record<string, string> | null = null;

function loadCache(): Record<string, string> {
  if (memoryCache) return memoryCache;
  const empty: Record<string, string> = {};
  if (typeof localStorage === 'undefined') {
    memoryCache = empty;
    return memoryCache;
  }
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      memoryCache = empty;
      return memoryCache;
    }
    const cache: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'string' && value.trim()) cache[key] = value;
    }
    memoryCache = cache;
    return cache;
  } catch {
    memoryCache = empty;
    return memoryCache;
  }
}

function saveCache(cache: Record<string, string>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Storage can be full or disabled; the in-memory cache still helps this session.
  }
}

function trimDefinition(text: string): string {
  const chars = Array.from(text);
  if (chars.length <= MAX_DEFINITION_CHARS) return text;
  const cut = chars.slice(0, MAX_DEFINITION_CHARS - 1).join('');
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > MAX_DEFINITION_CHARS * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function pickEntry(entries: JishoEntry[], word: string, reading: string): JishoEntry | undefined {
  const exactWord = entries.find((entry) => entry.japanese?.some((item) => item.word === word));
  if (exactWord) return exactWord;
  if (reading) {
    const exactReading = entries.find((entry) => entry.japanese?.some((item) => item.reading === reading));
    if (exactReading) return exactReading;
  }
  return undefined;
}

function cleanEntry(entry: JishoEntry): string {
  const senses: string[] = [];
  for (const sense of (entry.senses ?? []).slice(0, 5)) {
    const definitions = (sense.english_definitions ?? []).map((line) => line.trim()).filter(Boolean);
    if (definitions.length > 0) senses.push(definitions.join('; '));
  }
  if (senses.length === 0) return '';
  return trimDefinition(senses.join(' · '));
}

/** Fetch a plain English definition from Jisho (through the local /jisho proxy), cached by word + reading. */
export async function lookupJishoDefinition(word: string, reading: string): Promise<string> {
  const cleanWord = word.trim();
  if (!cleanWord) return '';
  const key = `${cleanWord}\u241F${reading.trim()}`;
  const cache = loadCache();
  const cached = cache[key];
  if (cached) return cached;

  try {
    const response = await fetch(`/jisho/api/v1/search/words?keyword=${encodeURIComponent(cleanWord)}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return '';
    const payload = (await response.json()) as JishoResponse;
    const entry = pickEntry(payload.data ?? [], cleanWord, reading.trim());
    if (!entry) return '';
    const definition = cleanEntry(entry);
    if (!definition) return '';
    cache[key] = definition;
    const keys = Object.keys(cache);
    if (keys.length > MAX_CACHE_ENTRIES) delete cache[keys[0]];
    saveCache(cache);
    return definition;
  } catch {
    return '';
  }
}

/** Fill only the cards with no usable definition; cards that already have one are untouched. */
export async function fillMissingMeanings(cards: StudyCard[]): Promise<StudyCard[]> {
  const missing = cards.filter((card) => !card.meaning.trim());
  if (missing.length === 0) return cards;

  const definitions = new Map<number, string>();
  let cursor = 0;
  const workerCount = Math.min(5, missing.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < missing.length) {
      const card = missing[cursor];
      cursor += 1;
      // Sentence cards lookup the highlighted target word, not the whole sentence.
      const word = card.kind === 'sentence' ? (card.target ?? '') : card.prompt;
      if (!word.trim()) continue;
      const reading = card.kind === 'sentence' ? '' : (card.accepted[0] ?? '');
      const definition = await lookupJishoDefinition(word, reading);
      if (definition) definitions.set(card.cardId, definition);
    }
  });
  await Promise.all(workers);

  if (definitions.size === 0) return cards;
  return cards.map((card) => {
    const definition = definitions.get(card.cardId);
    return definition ? { ...card, meaning: definition } : card;
  });
}
