import type {
  Backend,
  CardKind,
  CardSource,
  Difficulty,
  FieldMapping,
  MappingsMap,
  OrderMode,
  SoundProfileId,
  StudyMode,
} from '../types';
import { DEFAULT_JP_FONT, isJpFontId, type JpFontId } from './fonts';
import { isSoundProfileId } from './sounds';

const MAPPINGS_KEY = 'kotoba-lab.mappings.v1';
const PREFS_KEY = 'kotoba-lab.prefs.v1';

/** Selectable auto-reveal thresholds; 0 means reveal only on Enter/Tab or a failed card. */
export const AUTO_REVEAL_THRESHOLDS = [0, 1, 2, 3, 5, 10] as const;
/** Selectable auto-next delays in milliseconds; 0 keeps the result until Continue/Enter. */
export const AUTO_NEXT_DELAYS = [0, 1000, 2000, 3000, 5000] as const;
export const DEFAULT_AUTO_NEXT_DELAY_MS = 2000;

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
  jpFont: JpFontId;
}

const SOURCES: CardSource[] = ['whole', 'due-today', 'due-tomorrow'];
const ORDERS: OrderMode[] = ['weak-first', 'shuffle', 'deck-order'];
const MODES: StudyMode[] = ['practice', 'review'];
const DIFFICULTIES: Difficulty[] = ['normal', 'expert', 'master'];
const CARD_TYPES: CardKind[] = ['word', 'sentence'];

function storageAvailable(): boolean {
  return typeof localStorage !== 'undefined';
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
  if (!storageAvailable()) return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(MAPPINGS_KEY) ?? '{}') as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: MappingsMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (isMapping(value)) result[key] = value;
    }
    return result;
  } catch {
    return {};
  }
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
  if (!storageAvailable()) return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Record<string, unknown>;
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
    prefs.jpFont = isJpFontId(parsed.jpFont) ? parsed.jpFont : DEFAULT_JP_FONT;
    return prefs;
  } catch {
    return {};
  }
}

export function savePrefs(prefs: SavedPrefs): void {
  if (!storageAvailable()) return;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Non-fatal: preferences just won't persist.
  }
}
