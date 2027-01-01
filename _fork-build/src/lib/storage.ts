import type {
  Backend,
  CardKind,
  CardSource,
  Difficulty,
  FieldMapping,
  MappingsMap,
  OrderMode,
  SessionLogEntry,
} from '../types';
import { bumpMappingsEpoch } from './poolIdentity';

const MAPPINGS_KEY = 'kotoba-lab.mappings.v1';
const PREFS_KEY = 'kotoba-lab.prefs.v1';
const PROFILES_KEY = 'kotoba-lab.profiles.v1';
const GOOGLE_SUB_RE = /^[A-Za-z0-9_-]{1,128}$/;
const GOOGLE_CLIENT_ID_RE = /^[A-Za-z0-9._-]{8,256}$/;

/** Cumulative misses before a word enters the Mistake Book; custom values have no upper cap. */
export const MISTAKE_THRESHOLD_LIMITS = { min: 1, step: 1, default: 3, chipMax: 10 } as const;

export const DIFFICULTY_CHOICES: { value: Difficulty; label: string; hint: string }[] = [
  { value: 'normal', label: 'Normal', hint: 'Wrong keys stay red and cost a miss, but typing keeps its progress; Backspace removes the wrong key.' },
  { value: 'expert', label: 'Expert', hint: 'A wrong key adds a miss and clears the whole word, so you retype it — the test continues.' },
  { value: 'master', label: 'Master', hint: 'A single wrong key fails the test immediately — 100% accuracy or fail.' },
];

export function isDifficulty(value: unknown): value is Difficulty {
  return value === 'normal' || value === 'expert' || value === 'master';
}

/** Chips offered for "How many"; 0 is Max (every card in the pool). */
export const COUNT_CHOICES = [10, 25, 50, 100] as const;

export const GUEST_ID = 'guest';
export const GUEST_NAME = 'Guest';

export interface SavedPrefs {
  backend: Backend;
  deckName: string;
  source: CardSource;
  order: OrderMode;
  /** 0 = Max (every card in the selected pool). */
  count: number;
  cardType: CardKind;
  /** Cumulative misses needed for a word to join the Mistake Book; null = off. */
  mistakeThreshold: number | null;
  difficulty: Difficulty;
}

const SOURCES: CardSource[] = ['whole', 'due-today', 'due-tomorrow'];
const ORDERS: OrderMode[] = ['weak-first', 'shuffle', 'deck-order'];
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

function writeJson(key: string, value: unknown): boolean {
  if (!storageAvailable()) return false;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // Storage can be full or disabled; the in-memory state still works.
    return false;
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
  if (writeJson(MAPPINGS_KEY, all)) bumpMappingsEpoch();
}

export function saveMapping(key: string, mapping: FieldMapping): void {
  if (!storageAvailable()) return;
  try {
    const all = loadSavedMappings();
    all[key] = mapping;
    localStorage.setItem(MAPPINGS_KEY, JSON.stringify(all));
    bumpMappingsEpoch();
  } catch {
    // Storage can be full or disabled; mapping still works for this session.
  }
}

/** A non-negative whole number; 0 means Max. Invalid values fall back. */
export function normalizeCount(value: unknown, fallback = 10): number {
  const count = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(count) || !Number.isInteger(count) || count < 0) return fallback;
  return count;
}

function normalizeThreshold(value: unknown): number | null {
  if (value === null) return null;
  if (typeof value !== 'number' && typeof value !== 'string') return MISTAKE_THRESHOLD_LIMITS.default;
  if (typeof value === 'string' && value.trim() === '') return MISTAKE_THRESHOLD_LIMITS.default;
  const threshold = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(threshold)) return MISTAKE_THRESHOLD_LIMITS.default;
  return Math.max(MISTAKE_THRESHOLD_LIMITS.min, Math.round(threshold));
}

function normalizeDifficulty(value: unknown): Difficulty {
  return isDifficulty(value) ? value : 'normal';
}

export function loadPrefs(): Partial<SavedPrefs> {
  const parsed = readJson<Record<string, unknown>>(PREFS_KEY, {});
  if (!parsed || typeof parsed !== 'object') return {};
  const prefs: Partial<SavedPrefs> = {};
  if (parsed.backend === 'anki' || parsed.backend === 'mock') prefs.backend = parsed.backend;
  if (typeof parsed.deckName === 'string') prefs.deckName = parsed.deckName;
  if (SOURCES.includes(parsed.source as CardSource)) prefs.source = parsed.source as CardSource;
  if (ORDERS.includes(parsed.order as OrderMode)) prefs.order = parsed.order as OrderMode;
  if (typeof parsed.count === 'number' && Number.isFinite(parsed.count) && Number.isInteger(parsed.count) && parsed.count >= 0) {
    prefs.count = parsed.count;
  }
  if (CARD_TYPES.includes(parsed.cardType as CardKind)) prefs.cardType = parsed.cardType as CardKind;
  // Legacy keys (mode, retryDelayMin) are ignored on purpose. Difficulty is honored
  // only from version 2 prefs so untouched old prefs can't switch it on.
  prefs.mistakeThreshold = normalizeThreshold(parsed.mistakeThreshold);
  if (parsed.version === 2 && isDifficulty(parsed.difficulty)) prefs.difficulty = parsed.difficulty;
  return prefs;
}

export function savePrefs(prefs: SavedPrefs): void {
  const clean: SavedPrefs & { version: 2 } = {
    version: 2,
    backend: prefs.backend,
    deckName: prefs.deckName,
    source: prefs.source,
    order: prefs.order,
    count: normalizeCount(prefs.count),
    cardType: prefs.cardType,
    mistakeThreshold: normalizeThreshold(prefs.mistakeThreshold),
    difficulty: normalizeDifficulty(prefs.difficulty),
  };
  writeJson(PREFS_KEY, clean);
}

const DEFAULT_PREFS: SavedPrefs = {
  backend: 'anki',
  deckName: '',
  source: 'due-today',
  order: 'weak-first',
  count: 10,
  cardType: 'word',
  mistakeThreshold: MISTAKE_THRESHOLD_LIMITS.default,
  difficulty: 'normal',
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
    cardType: saved.cardType ?? DEFAULT_PREFS.cardType,
    mistakeThreshold: saved.mistakeThreshold === undefined ? DEFAULT_PREFS.mistakeThreshold : saved.mistakeThreshold,
    difficulty: saved.difficulty ?? DEFAULT_PREFS.difficulty,
  };
}

const prefsListeners = new Set<(prefs: SavedPrefs) => void>();

/** Fired after updatePrefs saves, so live views can react without a re-render. */
export function onPrefsChange(listener: (prefs: SavedPrefs) => void): () => void {
  prefsListeners.add(listener);
  return () => prefsListeners.delete(listener);
}

function notifyPrefs(prefs: SavedPrefs): void {
  prefsListeners.forEach((listener) => {
    try {
      listener({ ...prefs });
    } catch (error) {
      console.error('Prefs listener failed', error);
    }
  });
}

/** Merge a partial change into stored preferences and return the full result. */
export function updatePrefs(patch: Partial<SavedPrefs>): SavedPrefs {
  const current = loadFullPrefs();
  const next: SavedPrefs = {
    ...current,
    ...patch,
    count: normalizeCount(patch.count ?? current.count, current.count),
    mistakeThreshold: normalizeThreshold(
      patch.mistakeThreshold !== undefined ? patch.mistakeThreshold : current.mistakeThreshold,
    ),
    difficulty: normalizeDifficulty(patch.difficulty !== undefined ? patch.difficulty : current.difficulty),
  };
  savePrefs(next);
  notifyPrefs(next);
  return next;
}

/* ----------------------------------------------------------------------------
 * Local profiles — Guest keeps the original keys so old progress stays put.
 * ------------------------------------------------------------------------- */

export interface Profile {
  id: string;
  name: string;
  createdAt: number;
  /** Set for profiles created with Google sign-in; progress stays local to this browser. */
  googleSub?: string;
  email?: string;
  picture?: string;
}

export interface GoogleIdentity {
  sub: string;
  name?: string;
  email?: string;
  picture?: string;
}

function sanitizeGoogleClientId(raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  return GOOGLE_CLIENT_ID_RE.test(value) ? value : '';
}

/** Google OAuth Client ID baked into the page's meta tag. */
export function loadGoogleClientId(): string {
  if (typeof document === 'undefined') return '';
  const meta = document.querySelector<HTMLMetaElement>('meta[name="google-oauth-client-id"]');
  return sanitizeGoogleClientId(meta?.content ?? '');
}

function cleanOptionalText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return undefined;
  return trimmed;
}

function cleanPicture(value: unknown): string | undefined {
  const picture = cleanOptionalText(value, 2048);
  return picture && /^https:\/\//i.test(picture) ? picture : undefined;
}

export interface ProfilesState {
  activeId: string;
  profiles: Profile[];
}

const GUEST_PROFILE: Profile = { id: GUEST_ID, name: GUEST_NAME, createdAt: 0 };

let profilesState: ProfilesState | null = null;
const profileListeners = new Set<(state: ProfilesState) => void>();

function isProfile(value: unknown): value is Profile {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  if (typeof entry.id !== 'string' || !entry.id || entry.id === GUEST_ID) return false;
  if (typeof entry.name !== 'string' || !entry.name.trim()) return false;
  if (entry.id.includes('/') || entry.id.includes('.')) return false;
  return true;
}

function sanitizeProfileName(raw: string): string {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);
}

function loadProfilesState(): ProfilesState {
  if (profilesState) return profilesState;
  const parsed = readJson<unknown>(PROFILES_KEY, null);
  const profiles: Profile[] = [];
  let activeId = GUEST_ID;
  if (parsed && typeof parsed === 'object') {
    const record = parsed as Record<string, unknown>;
    if (Array.isArray(record.profiles)) {
      for (const item of record.profiles) {
        if (!isProfile(item)) continue;
        const profile: Profile = {
          id: item.id,
          name: sanitizeProfileName(item.name),
          createdAt: Number(item.createdAt) || Date.now(),
        };
        const extra = item as unknown as Record<string, unknown>;
        if (typeof extra.googleSub === 'string' && GOOGLE_SUB_RE.test(extra.googleSub)) {
          profile.googleSub = extra.googleSub;
          const email = cleanOptionalText(extra.email, 254);
          if (email && email.includes('@')) profile.email = email;
          const picture = cleanPicture(extra.picture);
          if (picture) profile.picture = picture;
        }
        profiles.push(profile);
      }
    }
    if (typeof record.activeId === 'string') activeId = record.activeId;
  }
  const all = [GUEST_PROFILE, ...profiles];
  if (!all.some((profile) => profile.id === activeId)) activeId = GUEST_ID;
  profilesState = { activeId, profiles: all };
  return profilesState;
}

function persistProfiles(): void {
  if (!profilesState) return;
  writeJson(PROFILES_KEY, profilesState);
}

function notifyProfileChange(): void {
  const snapshot = getProfilesState();
  profileListeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch (error) {
      console.error('Profile listener failed', error);
    }
  });
}

export function getProfilesState(): ProfilesState {
  const state = loadProfilesState();
  return { activeId: state.activeId, profiles: state.profiles.map((profile) => ({ ...profile })) };
}

export function getActiveProfile(): Profile {
  const state = loadProfilesState();
  return { ...(state.profiles.find((profile) => profile.id === state.activeId) ?? GUEST_PROFILE) };
}

export function activeProfileId(): string {
  return loadProfilesState().activeId;
}

export function onProfileChange(listener: (state: ProfilesState) => void): () => void {
  profileListeners.add(listener);
  return () => profileListeners.delete(listener);
}

/** Storage key for one profile's data. Guest keeps the original `kotoba-lab.<kind>.v1` keys. */
export function profileStorageKey(kind: 'daily' | 'stats', profileId: string = activeProfileId()): string {
  if (profileId === GUEST_ID) return `kotoba-lab.${kind}.v1`;
  return `kotoba-lab.${profileId}.${kind}.v1`;
}

function newProfileId(): string {
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Sign in by name: switches to the matching profile or creates a new one. */
export function signInProfile(rawName: string): { profile: Profile; created: boolean } {
  const name = sanitizeProfileName(rawName);
  if (!name) throw new Error('Enter a name to sign in.');
  const state = loadProfilesState();
  const existing = state.profiles.find(
    (profile) => profile.id !== GUEST_ID && !profile.googleSub && profile.name.toLowerCase() === name.toLowerCase(),
  );
  if (existing) {
    const changed = state.activeId !== existing.id;
    state.activeId = existing.id;
    persistProfiles();
    if (changed) notifyProfileChange();
    return { profile: { ...existing }, created: false };
  }
  const profile: Profile = { id: newProfileId(), name, createdAt: Date.now() };
  state.profiles.push(profile);
  state.activeId = profile.id;
  persistProfiles();
  notifyProfileChange();
  return { profile: { ...profile }, created: true };
}

/** Sign in with a verified Google identity. Progress stays in this browser. */
export function signInGoogleProfile(identity: GoogleIdentity): { profile: Profile; created: boolean } {
  const sub = typeof identity?.sub === 'string' ? identity.sub.trim() : '';
  if (!GOOGLE_SUB_RE.test(sub)) throw new Error('Google sign-in returned an invalid account id.');
  const email = cleanOptionalText(identity.email, 254);
  const safeEmail = email && email.includes('@') ? email : undefined;
  const fallbackName = safeEmail ? safeEmail.split('@')[0] : 'Google user';
  const name = sanitizeProfileName(identity.name || fallbackName) || 'Google user';
  const picture = cleanPicture(identity.picture);
  const id = `g-${sub}`;

  const state = loadProfilesState();
  const existing = state.profiles.find((profile) => profile.id === id);
  if (existing) {
    const changed =
      state.activeId !== existing.id ||
      existing.name !== name ||
      existing.email !== safeEmail ||
      existing.picture !== picture;
    existing.name = name;
    existing.googleSub = sub;
    if (safeEmail) existing.email = safeEmail;
    else delete existing.email;
    if (picture) existing.picture = picture;
    else delete existing.picture;
    state.activeId = existing.id;
    persistProfiles();
    if (changed) notifyProfileChange();
    return { profile: { ...existing }, created: false };
  }

  const profile: Profile = { id, name, createdAt: Date.now(), googleSub: sub };
  if (safeEmail) profile.email = safeEmail;
  if (picture) profile.picture = picture;
  state.profiles.push(profile);
  state.activeId = profile.id;
  persistProfiles();
  notifyProfileChange();
  return { profile: { ...profile }, created: true };
}

export function switchProfile(profileId: string): boolean {
  const state = loadProfilesState();
  if (!state.profiles.some((profile) => profile.id === profileId)) return false;
  if (state.activeId === profileId) return true;
  state.activeId = profileId;
  persistProfiles();
  notifyProfileChange();
  return true;
}

export function signOutProfile(): void {
  switchProfile(GUEST_ID);
}

export function loadDailyLog(): SessionLogEntry[] {
  const parsed = readJson<unknown>(profileStorageKey('daily'), []);
  if (!Array.isArray(parsed)) return [];
  const rows: SessionLogEntry[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (typeof row.at !== 'number') continue;
    const total = Math.max(0, Number(row.total) || 0);
    const wordsTyped = Number(row.wordsTyped);
    rows.push({
      at: row.at,
      deckName: typeof row.deckName === 'string' ? row.deckName : '',
      wordsTyped: Number.isFinite(wordsTyped) ? Math.max(0, wordsTyped) : total,
      total,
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
  writeJson(profileStorageKey('daily'), next);
  return next;
}
