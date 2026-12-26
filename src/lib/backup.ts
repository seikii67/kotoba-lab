import type { ArchivedRecord, MappingsMap, PendingRating, SessionLogEntry, StatRecord } from '../types';
import { getAllArchived, getAllStats, replaceAllArchived, replaceAllStats } from './db';
import {
  loadDailyLog,
  loadMistakeBookPrefs,
  loadPendingRatings,
  loadPrefs,
  loadPresets,
  loadSavedMappings,
  saveDailyLog,
  saveMappings,
  saveMistakeBookPrefs,
  savePrefs,
  savePresets,
  type MistakeBookPrefs,
  type SavedPrefs,
  type SessionPreset,
} from './storage';

export interface BackupPayload {
  app: 'kotoba-lab';
  version: 1;
  exportedAt: number;
  prefs: Partial<SavedPrefs>;
  mappings: MappingsMap;
  presets: SessionPreset[];
  mistakePrefs: Partial<MistakeBookPrefs>;
  dailyLog: SessionLogEntry[];
  pendingRatings: PendingRating[];
  stats: StatRecord[];
  archived: ArchivedRecord[];
}

export async function buildBackup(): Promise<BackupPayload> {
  return {
    app: 'kotoba-lab',
    version: 1,
    exportedAt: Date.now(),
    prefs: loadPrefs(),
    mappings: loadSavedMappings(),
    presets: loadPresets(),
    mistakePrefs: loadMistakeBookPrefs(),
    dailyLog: loadDailyLog(),
    pendingRatings: loadPendingRatings(),
    stats: await getAllStats(),
    archived: await getAllArchived(),
  };
}

function isStatRecord(value: unknown): value is StatRecord {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.cardId === 'number' &&
    typeof row.deckName === 'string' &&
    typeof row.prompt === 'string' &&
    typeof row.reading === 'string' &&
    typeof row.attempts === 'number' &&
    typeof row.misses === 'number'
  );
}

function isArchivedRecord(value: unknown): value is ArchivedRecord {
  if (!isStatRecord(value)) return false;
  const row = value as unknown as Record<string, unknown>;
  return (
    (row.verdict === 'pass' || row.verdict === 'fail') &&
    (row.ease === 1 || row.ease === 2 || row.ease === 3 || row.ease === 4) &&
    typeof row.archivedAt === 'number'
  );
}

export function parseBackup(text: string): { payload: BackupPayload | null; error: string | null } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { payload: null, error: 'That file is not valid JSON.' };
  }
  if (!parsed || typeof parsed !== 'object') return { payload: null, error: 'Backup file is empty or malformed.' };
  const data = parsed as Record<string, unknown>;
  if (data.app !== 'kotoba-lab') return { payload: null, error: 'That JSON is not a Kotoba Lab backup.' };
  if (data.version !== 1) return { payload: null, error: `Unsupported backup version: ${String(data.version)}` };
  if (!Array.isArray(data.stats) || !data.stats.every(isStatRecord)) {
    return { payload: null, error: 'Backup stats are missing or malformed.' };
  }
  const payload: BackupPayload = {
    app: 'kotoba-lab',
    version: 1,
    exportedAt: typeof data.exportedAt === 'number' ? data.exportedAt : Date.now(),
    prefs: data.prefs && typeof data.prefs === 'object' ? (data.prefs as Partial<SavedPrefs>) : {},
    mappings: data.mappings && typeof data.mappings === 'object' ? (data.mappings as MappingsMap) : {},
    presets: Array.isArray(data.presets) ? (data.presets as SessionPreset[]) : [],
    mistakePrefs:
      data.mistakePrefs && typeof data.mistakePrefs === 'object' ? (data.mistakePrefs as Partial<MistakeBookPrefs>) : {},
    dailyLog: Array.isArray(data.dailyLog) ? (data.dailyLog as SessionLogEntry[]) : [],
    pendingRatings: Array.isArray(data.pendingRatings) ? (data.pendingRatings as PendingRating[]) : [],
    stats: data.stats,
    archived: Array.isArray(data.archived) ? data.archived.filter(isArchivedRecord) : [],
  };
  return { payload, error: null };
}

/** Replace local history, prefs, mappings, presets and logs with the backup contents. */
export async function applyBackup(payload: BackupPayload): Promise<void> {
  await replaceAllStats(payload.stats);
  await replaceAllArchived(payload.archived ?? []);
  if (payload.prefs && typeof payload.prefs === 'object') {
    savePrefs({ ...(payload.prefs as SavedPrefs) });
  }
  saveMappings(payload.mappings ?? {});
  savePresets(payload.presets ?? []);
  saveDailyLog(payload.dailyLog ?? []);
  if (payload.mistakePrefs) {
    saveMistakeBookPrefs({
      query: payload.mistakePrefs.query ?? '',
      sort: payload.mistakePrefs.sort ?? 'weak-first',
      filter: payload.mistakePrefs.filter ?? 'all',
      deck: payload.mistakePrefs.deck ?? '',
    });
  }
  try {
    localStorage.setItem('kotoba-lab.pending.v1', JSON.stringify(payload.pendingRatings ?? []));
  } catch {
    // Non-fatal.
  }
}

export function downloadText(filename: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadBackupFile(): Promise<void> {
  const payload = await buildBackup();
  const stamp = new Date().toISOString().slice(0, 10);
  downloadText(`kotoba-lab-backup-${stamp}.json`, JSON.stringify(payload, null, 2), 'application/json');
}
