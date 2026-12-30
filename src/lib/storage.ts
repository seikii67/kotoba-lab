import type {
  Backend,
  CardKind,
  CardSource,
  Difficulty,
  Ease,
  FieldMapping,
  MappingsMap,
  OrderMode,
  PendingRating,
  SessionLogEntry,
  SessionSnapshot,
  SoundProfileId,
  StudyMode,
} from '../types';
import {
  DEFAULT_JP_FONT,
  DEFAULT_TEXT_SIZES,
  isJpFontId,
  isTextSize,
  type JpFontId,
} from './fonts';
import { isSoundProfileId } from './sounds';

const MAPPINGS_KEY = 'kotoba-lab.mappings.v1';
const PREFS_KEY = 'kotoba-lab.prefs.v1';
const PRESETS_KEY = 'kotoba-lab.presets.v1';
const SNAPSHOT_KEY = 'kotoba-lab.session.v1';
const PENDING_KEY = 'kotoba-lab.pending.v1';
const DAILY_KEY = 'kotoba-lab.daily.v1';
const MISTAKES_KEY = 'kotoba-lab.mistakes.v1';

/** Selectable auto-reveal thresholds; 0 means reveal only on Enter/Tab/Space or a failed card. */
export const AUTO_REVEAL_THRESHOLDS = [0, 1, 2, 3, 5, 10] as const;
/** Selectable auto-next delays in milliseconds; 0 keeps the result until Continue/Enter. */
export const AUTO_NEXT_DELAYS = [0, 1000, 2000, 3000, 5000] as const;
export const DEFAULT_AUTO_NEXT_DELAY_MS = 2000;
/** Selectable daily card goals; 0 turns the goal off. */
export const DAILY_GOAL_OPTIONS = [0, 10, 25, 50, 100] as const;
/** How long missed or hint-used words wait before coming back, in minutes. */
export const RETRY_DELAY_LIMITS = { min: 1, max: 15, step: 1, default: 5 } as const;
export const MAX_PRESETS = 9;

export interface DeckPoolPref {
  source: CardSource;
  count: number;
}

export interface SavedPrefs {
  backend: Backend;
  deckName: string;
  source: CardSource;
  order: OrderMode;
  count: number;
  mode: StudyMode;
  difficulty: Difficulty;
  cardType: CardKind;
  soundEnabled: boolean;
  soundProfile: SoundProfileId;
  autoRevealAfter: number;
  autoNextDelayMs: number;
  autoPlayAudio: boolean;
  ratingPrefill: boolean;
  listenFirst: boolean;
  dailyGoalCards: number;
  autoLaunchPreset: boolean;
  lastPresetId: string | null;
  deckPrefs: Record<string, DeckPoolPref>;
  jpFont: JpFontId;
  /** Typing-card text sizes in rem (main expression, reading/input, definition). */
  promptSize: number;
  readingSize: number;
  meaningSize: number;
  /** Minutes a missed or hint-used word waits before returning. */
  retryDelayMin: number;
}

/** The session settings captured by a preset (mappings and font stay global). */
export type PresetSettings = Pick<
  SavedPrefs,
  | 'backend'
  | 'deckName'
  | 'source'
  | 'order'
  | 'count'
  | 'mode'
  | 'difficulty'
  | 'cardType'
  | 'soundEnabled'
  | 'soundProfile'
  | 'autoRevealAfter'
  | 'autoNextDelayMs'
  | 'autoPlayAudio'
  | 'ratingPrefill'
  | 'listenFirst'
>;

export interface SessionPreset {
  id: string;
  name: string;
  createdAt: number;
  settings: PresetSettings;
}

export interface MistakeBookPrefs {
  query: string;
  sort: string;
  filter: string;
  deck: string;
}

const SOURCES: CardSource[] = ['whole', 'due-today', 'due-tomorrow'];
const ORDERS: OrderMode[] = ['weak-first', 'shuffle', 'deck-order'];
const MODES: StudyMode[] = ['practice', 'review'];
const DIFFICULTIES: Difficulty[] = ['normal', 'expert', 'master'];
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

function parseDeckPrefs(value: unknown): Record<string, DeckPoolPref> {
  if (!value || typeof value !== 'object') return {};
  const result: Record<string, DeckPoolPref> = {};
  for (const [deck, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    if (SOURCES.includes(row.source as CardSource) && typeof row.count === 'number' && Number.isFinite(row.count)) {
      result[deck] = { source: row.source as CardSource, count: row.count };
    }
  }
  return result;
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
  if (DIFFICULTIES.includes(parsed.difficulty as Difficulty)) {
    prefs.difficulty = parsed.difficulty as Difficulty;
  }
  if (CARD_TYPES.includes(parsed.cardType as CardKind)) prefs.cardType = parsed.cardType as CardKind;
  if (typeof parsed.soundEnabled === 'boolean') prefs.soundEnabled = parsed.soundEnabled;
  // Profile defaults to Auto (difficulty-linked) for prefs saved before the picker existed.
  prefs.soundProfile = isSoundProfileId(parsed.soundProfile) ? parsed.soundProfile : 'auto';
  // Auto-reveal defaults to off; only the listed thresholds are accepted.
  prefs.autoRevealAfter = AUTO_REVEAL_THRESHOLDS.includes(
    parsed.autoRevealAfter as (typeof AUTO_REVEAL_THRESHOLDS)[number],
  )
    ? (parsed.autoRevealAfter as number)
    : 0;
  // Auto-next defaults to 2s for prefs saved before the setting existed.
  prefs.autoNextDelayMs = AUTO_NEXT_DELAYS.includes(parsed.autoNextDelayMs as (typeof AUTO_NEXT_DELAYS)[number])
    ? (parsed.autoNextDelayMs as number)
    : DEFAULT_AUTO_NEXT_DELAY_MS;
  // Autoplay defaults to on, including for prefs saved before the setting existed.
  prefs.autoPlayAudio = typeof parsed.autoPlayAudio === 'boolean' ? parsed.autoPlayAudio : true;
  prefs.ratingPrefill = typeof parsed.ratingPrefill === 'boolean' ? parsed.ratingPrefill : false;
  prefs.listenFirst = typeof parsed.listenFirst === 'boolean' ? parsed.listenFirst : false;
  prefs.dailyGoalCards = DAILY_GOAL_OPTIONS.includes(
    parsed.dailyGoalCards as (typeof DAILY_GOAL_OPTIONS)[number],
  )
    ? (parsed.dailyGoalCards as number)
    : 25;
  prefs.autoLaunchPreset = typeof parsed.autoLaunchPreset === 'boolean' ? parsed.autoLaunchPreset : false;
  prefs.lastPresetId = typeof parsed.lastPresetId === 'string' ? parsed.lastPresetId : null;
  prefs.deckPrefs = parseDeckPrefs(parsed.deckPrefs);
  prefs.jpFont = isJpFontId(parsed.jpFont) ? parsed.jpFont : DEFAULT_JP_FONT;
  prefs.promptSize = isTextSize('prompt', parsed.promptSize) ? parsed.promptSize : DEFAULT_TEXT_SIZES.prompt;
  prefs.readingSize = isTextSize('reading', parsed.readingSize) ? parsed.readingSize : DEFAULT_TEXT_SIZES.reading;
  prefs.meaningSize = isTextSize('meaning', parsed.meaningSize) ? parsed.meaningSize : DEFAULT_TEXT_SIZES.meaning;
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
  difficulty: 'normal',
  cardType: 'word',
  soundEnabled: true,
  soundProfile: 'auto',
  autoRevealAfter: 0,
  autoNextDelayMs: DEFAULT_AUTO_NEXT_DELAY_MS,
  autoPlayAudio: true,
  ratingPrefill: false,
  listenFirst: false,
  dailyGoalCards: 25,
  autoLaunchPreset: false,
  lastPresetId: null,
  deckPrefs: {},
  jpFont: DEFAULT_JP_FONT,
  promptSize: DEFAULT_TEXT_SIZES.prompt,
  readingSize: DEFAULT_TEXT_SIZES.reading,
  meaningSize: DEFAULT_TEXT_SIZES.meaning,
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
    difficulty: saved.difficulty ?? DEFAULT_PREFS.difficulty,
    cardType: saved.cardType ?? DEFAULT_PREFS.cardType,
    soundEnabled: saved.soundEnabled ?? DEFAULT_PREFS.soundEnabled,
    soundProfile: saved.soundProfile ?? DEFAULT_PREFS.soundProfile,
    autoRevealAfter: saved.autoRevealAfter ?? DEFAULT_PREFS.autoRevealAfter,
    autoNextDelayMs: saved.autoNextDelayMs ?? DEFAULT_PREFS.autoNextDelayMs,
    autoPlayAudio: saved.autoPlayAudio ?? DEFAULT_PREFS.autoPlayAudio,
    ratingPrefill: saved.ratingPrefill ?? DEFAULT_PREFS.ratingPrefill,
    listenFirst: saved.listenFirst ?? DEFAULT_PREFS.listenFirst,
    dailyGoalCards: saved.dailyGoalCards ?? DEFAULT_PREFS.dailyGoalCards,
    autoLaunchPreset: saved.autoLaunchPreset ?? DEFAULT_PREFS.autoLaunchPreset,
    lastPresetId: saved.lastPresetId ?? DEFAULT_PREFS.lastPresetId,
    deckPrefs: saved.deckPrefs ?? DEFAULT_PREFS.deckPrefs,
    jpFont: saved.jpFont ?? DEFAULT_PREFS.jpFont,
    promptSize: saved.promptSize ?? DEFAULT_PREFS.promptSize,
    readingSize: saved.readingSize ?? DEFAULT_PREFS.readingSize,
    meaningSize: saved.meaningSize ?? DEFAULT_PREFS.meaningSize,
    retryDelayMin: saved.retryDelayMin ?? DEFAULT_PREFS.retryDelayMin,
  };
}

/** Merge a partial change into stored preferences and return the full result. */
export function updatePrefs(patch: Partial<SavedPrefs>): SavedPrefs {
  const next = { ...loadFullPrefs(), ...patch };
  savePrefs(next);
  return next;
}

/* ---------- Session presets ---------- */

function isPresetSettings(value: unknown): value is PresetSettings {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  if (entry.backend !== 'anki' && entry.backend !== 'mock') return false;
  if (typeof entry.deckName !== 'string') return false;
  if (!SOURCES.includes(entry.source as CardSource)) return false;
  if (!ORDERS.includes(entry.order as OrderMode)) return false;
  if (typeof entry.count !== 'number' || !Number.isFinite(entry.count)) return false;
  if (!MODES.includes(entry.mode as StudyMode)) return false;
  if (!DIFFICULTIES.includes(entry.difficulty as Difficulty)) return false;
  if (!CARD_TYPES.includes(entry.cardType as CardKind)) return false;
  if (typeof entry.soundEnabled !== 'boolean') return false;
  if (!isSoundProfileId(entry.soundProfile)) return false;
  if (!AUTO_REVEAL_THRESHOLDS.includes(entry.autoRevealAfter as (typeof AUTO_REVEAL_THRESHOLDS)[number])) return false;
  if (!AUTO_NEXT_DELAYS.includes(entry.autoNextDelayMs as (typeof AUTO_NEXT_DELAYS)[number])) return false;
  if (typeof entry.autoPlayAudio !== 'boolean') return false;
  return true;
}

export function loadPresets(): SessionPreset[] {
  const parsed = readJson<unknown>(PRESETS_KEY, []);
  if (!Array.isArray(parsed)) return [];
  const presets: SessionPreset[] = [];
  for (const row of parsed) {
    if (!row || typeof row !== 'object') continue;
    const entry = row as Record<string, unknown>;
    if (typeof entry.id !== 'string' || typeof entry.name !== 'string') continue;
    if (!isPresetSettings(entry.settings)) continue;
    presets.push({
      id: entry.id,
      name: entry.name,
      createdAt: typeof entry.createdAt === 'number' ? entry.createdAt : 0,
      settings: {
        ...entry.settings,
        ratingPrefill: Boolean((entry.settings as PresetSettings).ratingPrefill),
        listenFirst: Boolean((entry.settings as PresetSettings).listenFirst),
      },
    });
    if (presets.length >= MAX_PRESETS) break;
  }
  return presets;
}

export function savePresets(presets: SessionPreset[]): void {
  writeJson(PRESETS_KEY, presets.slice(0, MAX_PRESETS));
}

export function newPresetId(): string {
  return `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/* ---------- Crash-proof session snapshot ---------- */

export function loadSessionSnapshot(): SessionSnapshot | null {
  const parsed = readJson<unknown>(SNAPSHOT_KEY, null);
  if (!parsed || typeof parsed !== 'object') return null;
  const snap = parsed as Partial<SessionSnapshot>;
  if (snap.version !== 1) return null;
  if (snap.view !== 'typing' && snap.view !== 'rating') return null;
  if (!snap.config || typeof snap.config !== 'object') return null;
  if (!Array.isArray(snap.cards) || snap.cards.length === 0) return null;
  if (!Array.isArray(snap.outcomes)) return null;
  return {
    version: 1,
    savedAt: typeof snap.savedAt === 'number' ? snap.savedAt : 0,
    view: snap.view,
    config: snap.config as SessionSnapshot['config'],
    cards: snap.cards as SessionSnapshot['cards'],
    outcomes: snap.outcomes as SessionSnapshot['outcomes'],
    typing: snap.typing,
    rating: snap.rating,
  };
}

export function saveSessionSnapshot(snapshot: SessionSnapshot): void {
  writeJson(SNAPSHOT_KEY, snapshot);
}

export function clearSessionSnapshot(): void {
  if (!storageAvailable()) return;
  try {
    localStorage.removeItem(SNAPSHOT_KEY);
  } catch {
    // Non-fatal.
  }
}

/* ---------- Unsent ratings queue ---------- */

export function loadPendingRatings(): PendingRating[] {
  const parsed = readJson<unknown>(PENDING_KEY, []);
  if (!Array.isArray(parsed)) return [];
  const rows: PendingRating[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (typeof row.card !== 'number' || typeof row.ease !== 'number') continue;
    if (row.ease < 1 || row.ease > 4) continue;
    rows.push({
      id: typeof row.id === 'string' ? row.id : `${row.card}-${row.createdAt ?? 0}`,
      card: row.card,
      ease: row.ease as Ease,
      deckName: typeof row.deckName === 'string' ? row.deckName : '',
      prompt: typeof row.prompt === 'string' ? row.prompt : String(row.card),
      reading: typeof row.reading === 'string' ? row.reading : '',
      createdAt: typeof row.createdAt === 'number' ? row.createdAt : Date.now(),
    });
  }
  return rows;
}

function savePendingRatings(rows: PendingRating[]): void {
  writeJson(PENDING_KEY, rows);
}

export function enqueuePendingRatings(entries: PendingRating[]): PendingRating[] {
  if (entries.length === 0) return loadPendingRatings();
  const existing = loadPendingRatings();
  const byCard = new Map(existing.map((row) => [row.card, row]));
  for (const entry of entries) byCard.set(entry.card, entry);
  const next = [...byCard.values()];
  savePendingRatings(next);
  return next;
}

export function removePendingRatings(ids: string[]): PendingRating[] {
  if (ids.length === 0) return loadPendingRatings();
  const remove = new Set(ids);
  const next = loadPendingRatings().filter((row) => !remove.has(row.id));
  savePendingRatings(next);
  return next;
}

export function clearPendingRatings(): void {
  if (!storageAvailable()) return;
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    // Non-fatal.
  }
}

/* ---------- Daily session log ---------- */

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

export function saveDailyLog(rows: SessionLogEntry[]): void {
  writeJson(DAILY_KEY, rows);
}

/* ---------- Mistake-book UI prefs ---------- */

export function loadMistakeBookPrefs(): Partial<MistakeBookPrefs> {
  const parsed = readJson<Record<string, unknown>>(MISTAKES_KEY, {});
  if (!parsed || typeof parsed !== 'object') return {};
  const prefs: Partial<MistakeBookPrefs> = {};
  if (typeof parsed.query === 'string') prefs.query = parsed.query;
  if (typeof parsed.sort === 'string') prefs.sort = parsed.sort;
  if (typeof parsed.filter === 'string') prefs.filter = parsed.filter;
  if (typeof parsed.deck === 'string') prefs.deck = parsed.deck;
  return prefs;
}

export function saveMistakeBookPrefs(prefs: MistakeBookPrefs): void {
  writeJson(MISTAKES_KEY, prefs);
}
