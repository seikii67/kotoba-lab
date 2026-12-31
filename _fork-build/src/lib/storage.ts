import type {
  Backend,
  CardKind,
  CardSource,
  FieldMapping,
  MappingsMap,
  OrderMode,
  SessionLogEntry,
  StudyMode,
} from '../types';

const MAPPINGS_KEY = 'kotoba-lab.mappings.v1';
const PREFS_KEY = 'kotoba-lab.prefs.v1';
const DAILY_KEY = 'kotoba-lab.daily.v1';

/** How long missed or hint-used words wait before coming back, in minutes. */
export const RETRY_DELAY_LIMITS = { min: 1, max: 15, step: 1, default: 5 } as const;

export interface SavedPrefs {
  backend: Backend;
  deckName: string;
  source: CardSource;
  order: OrderMode;
  count: number;
  mode: StudyMode;
  cardType: CardKind;
  autoPlayAudio: boolean;
  /** Minutes a missed or hint-used word waits before returning. */
  retryDelayMin: number;
}

const SOURCES: CardSource[] = ['whole', 'due-today', 'due-tomorrow'];
const ORDERS: OrderMode[] = ['weak-first', 'shuffle', 'deck-order'];
const MODES: StudyMode[] = ['practice', 'review'];
const CARD_TYPES: CardKind[] = ['word', 'sentence'];

function storageAvailable(): boolean {
  return typeof localStorage !== 'undefined';
}

function readJson<T>(key: string, fallback: T): T {
  if (!storageAvailable()) return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (!storageAvailable()) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or disabled; the in-memory state still works.
  }
}

function isMapping(value: unknown): value is FieldMapping {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  if (typeof entry.expression !== 'string' || typeof entry.reading !== 'string' || typeof entry.meaning !== 'string') {
    return false;
  }
  for (const optional of ['sentence', 'sentenceReading', 'sentenceMeaning', 'sentenceTarget']) {
    if (entry[optional] !== undefined && typeof entry[optional] !== 'string') return false;
  }
  return true;
}

export function loadSavedMappings(): MappingsMap {
  const parsed = readJson<unknown>(MAPPINGS_KEY, {});
  if (!parsed || typeof parsed !== 'object') return {};
  const result: MappingsMap = {};
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (isMapping(value)) result[key] = value;
  }
  return result;
}

export function saveMappings(all: MappingsMap): void {
  writeJson(MAPPINGS_KEY, all);
}

export function saveMapping(key: string, mapping: FieldMapping): void {
  if (!storageAvailable()) return;
  try {
    const all = loadSavedMappings();
    all[key] = mapping;
    localStorage.setItem(MAPPINGS_KEY, JSON.stringify(all));
  } catch {
    // Storage can be full or disabled; mapping still works for this session.
  }
}

export function loadPrefs(): Partial<SavedPrefs> {
  const parsed = readJson<Record<string, unknown>>(PREFS_KEY, {});
  if (!parsed || typeof parsed !== 'object') return {};
  const prefs: Partial<SavedPrefs> = {};
  if (parsed.backend === 'anki' || parsed.backend === 'mock') prefs.backend = parsed.backend;
  if (typeof parsed.deckName === 'string') prefs.deckName = parsed.deckName;
  if (SOURCES.includes(parsed.source as CardSource)) prefs.source = parsed.source as CardSource;
  if (ORDERS.includes(parsed.order as OrderMode)) prefs.order = parsed.order as OrderMode;
  if (typeof parsed.count === 'number' && Number.isFinite(parsed.count)) prefs.count = parsed.count;
  if (MODES.includes(parsed.mode as StudyMode)) prefs.mode = parsed.mode as StudyMode;
  if (CARD_TYPES.includes(parsed.cardType as CardKind)) prefs.cardType = parsed.cardType as CardKind;
  // Autoplay defaults to on, including for prefs saved before the setting existed.
  prefs.autoPlayAudio = typeof parsed.autoPlayAudio === 'boolean' ? parsed.autoPlayAudio : true;
  const delay = Number(parsed.retryDelayMin);
  prefs.retryDelayMin =
    Number.isInteger(delay) && delay >= RETRY_DELAY_LIMITS.min && delay <= RETRY_DELAY_LIMITS.max
      ? delay
      : RETRY_DELAY_LIMITS.default;
  return prefs;
}

export function savePrefs(prefs: SavedPrefs): void {
  writeJson(PREFS_KEY, prefs);
}

const DEFAULT_PREFS: SavedPrefs = {
  backend: 'anki',
  deckName: '',
  source: 'due-today',
  order: 'weak-first',
  count: 10,
  mode: 'review',
  cardType: 'word',
  autoPlayAudio: true,
  retryDelayMin: RETRY_DELAY_LIMITS.default,
};

/** All preferences with defaults filled in for first-time users. */
export function loadFullPrefs(): SavedPrefs {
  const saved = loadPrefs();
  return {
    backend: saved.backend ?? DEFAULT_PREFS.backend,
    deckName: saved.deckName ?? DEFAULT_PREFS.deckName,
    source: saved.source ?? DEFAULT_PREFS.source,
    order: saved.order ?? DEFAULT_PREFS.order,
    count: saved.count ?? DEFAULT_PREFS.count,
    mode: saved.mode ?? DEFAULT_PREFS.mode,
    cardType: saved.cardType ?? DEFAULT_PREFS.cardType,
    autoPlayAudio: saved.autoPlayAudio ?? DEFAULT_PREFS.autoPlayAudio,
    retryDelayMin: saved.retryDelayMin ?? DEFAULT_PREFS.retryDelayMin,
  };
}

/** Merge a partial change into stored preferences and return the full result. */
export function updatePrefs(patch: Partial<SavedPrefs>): SavedPrefs {
  const next = { ...loadFullPrefs(), ...patch };
  savePrefs(next);
  return next;
}

export function loadDailyLog(): SessionLogEntry[] {
  const parsed = readJson<unknown>(DAILY_KEY, []);
  if (!Array.isArray(parsed)) return [];
  const rows: SessionLogEntry[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (typeof row.at !== 'number') continue;
    rows.push({
      at: row.at,
      deckName: typeof row.deckName === 'string' ? row.deckName : '',
      total: Number(row.total) || 0,
      clean: Number(row.clean) || 0,
      misses: Number(row.misses) || 0,
      typos: Number(row.typos) || 0,
      avgCleanMs: Number(row.avgCleanMs) || 0,
    });
  }
  return rows.sort((a, b) => a.at - b.at);
}

export function appendDailyLog(entry: SessionLogEntry): SessionLogEntry[] {
  // Keep a rolling year of history; enough for trends without growing without bound.
  const cutoff = entry.at - 370 * 86_400_000;
  const next = [...loadDailyLog().filter((row) => row.at >= cutoff), entry];
  writeJson(DAILY_KEY, next);
  return next;
}
