import type { AnkiCardInfo, Backend, CardSource, DeckSource, FieldValue } from '../types';
import { mockDeckSource } from '../data/mockDeck';
import {
  clearCardCache,
  readCachedCardInfos,
  readCachedPool,
  writeCachedCardInfos,
  writeCachedPool,
} from './cardCache';
import { cacheEpoch, poolCacheKey } from './poolIdentity';

interface AnkiResponse<T> {
  result: T | null;
  error: string | null;
}

export class AnkiUnavailableError extends Error {}

const DIRECT_ENDPOINT = 'http://127.0.0.1:8765';
// Served over http(s), the page first tries scripts/serve.mjs at /anki, which
// forwards the JSON-RPC call to 127.0.0.1:8765. AnkiConnect's default CORS
// allowlist only accepts http://localhost, so the local server avoids a
// browser block. A static deployment has no /anki route (404/405), so fall back
// to calling AnkiConnect directly and ask for origin permission when needed.
const PROXY_ENDPOINT = '/anki';
const useLocalProxy = location.protocol === 'http:' || location.protocol === 'https:';
let directMode = !useLocalProxy;
let permissionRequest: Promise<boolean> | null = null;

function directBlockedMessage(): string {
  return `AnkiConnect blocked this site (${location.origin}). Approve the Anki prompt if shown, or add ${location.origin} to AnkiConnect's webCorsOriginList in Tools → Add-ons → AnkiConnect → Config, then retry.`;
}

function directUnreachableMessage(): string {
  return `Could not reach AnkiConnect at 127.0.0.1:8765. Open the Anki desktop app with AnkiConnect installed, allow ${location.origin} if prompted, then retry.`;
}

async function postAnki(url: string, body: string, headers: Record<string, string>, timeoutMs: number): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers,
    body,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function requestDirectPermission(): Promise<boolean> {
  if (permissionRequest) return permissionRequest;
  permissionRequest = (async () => {
    try {
      const response = await postAnki(
        DIRECT_ENDPOINT,
        JSON.stringify({ action: 'requestPermission', version: 6, params: {} }),
        { 'Content-Type': 'application/json' },
        120_000,
      );
      if (!response.ok) return false;
      const payload = (await response.json()) as AnkiResponse<{ permission?: string }>;
      const permission = payload.result?.permission;
      return !payload.error && typeof permission === 'string' && permission !== 'denied';
    } catch {
      return false;
    }
  })();
  try {
    return await permissionRequest;
  } finally {
    permissionRequest = null;
  }
}

async function ankiRequest<T>(action: string, params: Record<string, unknown> = {}): Promise<T> {
  const body = JSON.stringify({ action, version: 6, params });
  let response: Response | null = null;

  if (!directMode) {
    try {
      response = await postAnki(
        PROXY_ENDPOINT,
        body,
        { 'Content-Type': 'application/json', 'X-Kotoba-Client': '1' },
        8000,
      );
    } catch {
      throw new AnkiUnavailableError('Anki is not answering. Open the Anki desktop app with AnkiConnect installed, then retry.');
    }
    if (response.status === 404 || response.status === 405) {
      directMode = true;
      response = null;
    }
  }

  if (!response) {
    const sendDirect = (): Promise<Response> =>
      postAnki(DIRECT_ENDPOINT, body, { 'Content-Type': 'application/json' }, 8000);
    try {
      response = await sendDirect();
    } catch {
      throw new AnkiUnavailableError(directUnreachableMessage());
    }
    if (response.status === 403) {
      const granted = await requestDirectPermission();
      if (!granted) throw new AnkiUnavailableError(directBlockedMessage());
      try {
        response = await sendDirect();
      } catch {
        throw new AnkiUnavailableError(directUnreachableMessage());
      }
      if (response.status === 403) throw new AnkiUnavailableError(directBlockedMessage());
    }
  }

  if (!response.ok) {
    throw new AnkiUnavailableError('Anki is not answering on localhost:8765. Is Anki open?');
  }

  let payload: AnkiResponse<T>;
  try {
    payload = (await response.json()) as AnkiResponse<T>;
  } catch {
    throw new AnkiUnavailableError('Anki returned an unexpected response. Is AnkiConnect enabled?');
  }

  if (payload.error) throw new AnkiUnavailableError(payload.error);
  return payload.result as T;
}

function quoteDeckName(name: string): string {
  return `"${name.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** Anki search behind each card-source option. Due today excludes new cards, like TangoType. */
export function buildAnkiQuery(deckName: string, source: CardSource): string {
  const base = `deck:${quoteDeckName(deckName)} -is:suspended`;
  if (source === 'due-today') return `${base} is:due`;
  if (source === 'due-tomorrow') return `${base} prop:due=1`;
  return base;
}

interface RawNoteInfo {
  noteId: number;
  modelName?: string;
  fields?: Record<string, { value?: unknown; order?: unknown }>;
}

function mapFields(raw: Record<string, { value?: unknown; order?: unknown }> | undefined): Record<string, FieldValue> {
  const fields: Record<string, FieldValue> = {};
  for (const [name, field] of Object.entries(raw ?? {})) {
    fields[name] = {
      value: field?.value == null ? '' : String(field.value),
      order: Number.isFinite(Number(field?.order)) ? Number(field?.order) : 0,
    };
  }
  return fields;
}

function audioMime(filename: string): string {
  const ext = filename.toLowerCase().split('.').pop() ?? '';
  if (ext === 'mp3') return 'audio/mpeg';
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'ogg' || ext === 'oga' || ext === 'opus') return 'audio/ogg';
  if (ext === 'm4a' || ext === 'mp4' || ext === 'aac') return 'audio/mp4';
  if (ext === 'flac') return 'audio/flac';
  return 'application/octet-stream';
}

class AnkiDeckSource implements DeckSource {
  readonly backend = 'anki' as const;
  private poolRequests = new Map<string, Promise<number[]>>();
  private mediaUrls = new Map<string, string>();

  async clearCache(): Promise<void> {
    this.poolRequests.clear();
    await clearCardCache();
  }

  async listDecks(): Promise<string[]> {
    await ankiRequest<number>('version');
    const decks = await ankiRequest<string[]>('deckNames');
    return [...(decks ?? [])].sort((a, b) => a.localeCompare(b));
  }

  async listCards(deck: string, source: CardSource): Promise<number[]> {
    const key = poolCacheKey(this.backend, deck, source);
    const cached = await readCachedPool(key);
    if (cached) return cached;

    const startEpoch = cacheEpoch();
    const flightKey = `${startEpoch}\u241E${key}`;
    const existing = this.poolRequests.get(flightKey);
    if (existing) return existing;

    const pending = (async () => {
      const ids = (await ankiRequest<number[]>('findCards', { query: buildAnkiQuery(deck, source) })) ?? [];
      const normalized = ids.map(Number).filter(Number.isFinite);
      void writeCachedPool(key, normalized, startEpoch);
      return normalized;
    })();
    this.poolRequests.set(flightKey, pending);
    void pending.then(
      () => {
        if (this.poolRequests.get(flightKey) === pending) this.poolRequests.delete(flightKey);
      },
      () => {
        if (this.poolRequests.get(flightKey) === pending) this.poolRequests.delete(flightKey);
      },
    );
    return pending;
  }

  private async fetchCardsInfo(ids: number[]): Promise<AnkiCardInfo[]> {
    // cardsInfo includes rendered question/answer HTML and CSS (~100 KB per card).
    // cardsToNotes + notesInfo returns the same fields without that extra payload,
    // which keeps 100-card sessions light.
    const noteByCard = new Map<number, number>();
    for (let start = 0; start < ids.length; start += 100) {
      const chunk = ids.slice(start, start + 100);
      const notes = (await ankiRequest<(number | null)[]>('cardsToNotes', { cards: chunk })) ?? [];
      chunk.forEach((cardId, index) => {
        const noteId = Number(notes[index]);
        if (Number.isFinite(noteId) && noteId > 0) noteByCard.set(cardId, noteId);
      });
    }

    const noteIds = [...new Set(noteByCard.values())];
    const noteById = new Map<number, RawNoteInfo>();
    for (let start = 0; start < noteIds.length; start += 100) {
      const chunk = noteIds.slice(start, start + 100);
      const raw = (await ankiRequest<RawNoteInfo[]>('notesInfo', { notes: chunk })) ?? [];
      for (const note of raw) {
        if (note && Number.isFinite(Number(note.noteId))) noteById.set(Number(note.noteId), note);
      }
    }

    const cards: AnkiCardInfo[] = [];
    for (const cardId of ids) {
      const noteId = noteByCard.get(cardId);
      if (noteId === undefined) continue;
      const note = noteById.get(noteId);
      if (!note) continue;
      cards.push({
        cardId,
        noteId,
        deckName: '',
        modelName: String(note.modelName ?? ''),
        fields: mapFields(note.fields),
      });
    }
    return cards;
  }

  async cardsInfo(cardIds: number[]): Promise<AnkiCardInfo[]> {
    if (cardIds.length === 0) return [];
    const uniqueIds: number[] = [];
    const seen = new Set<number>();
    for (const value of cardIds) {
      const id = Number(value);
      if (!Number.isFinite(id) || seen.has(id)) continue;
      seen.add(id);
      uniqueIds.push(id);
    }
    if (uniqueIds.length === 0) return [];

    const startEpoch = cacheEpoch();
    const cached = await readCachedCardInfos(uniqueIds);
    const missing = uniqueIds.filter((id) => !cached.has(id));
    const fetchedById = new Map<number, AnkiCardInfo>();
    if (missing.length > 0) {
      const fetched = await this.fetchCardsInfo(missing);
      for (const info of fetched) fetchedById.set(info.cardId, info);
      if (fetched.length > 0 && startEpoch === cacheEpoch()) {
        void writeCachedCardInfos(fetched, startEpoch);
      }
    }

    const cards: AnkiCardInfo[] = [];
    for (const id of uniqueIds) {
      const info = cached.get(id) ?? fetchedById.get(id);
      if (info) cards.push(info);
    }
    return cards;
  }

  // This app is read-only towards Anki: it never schedules or answers cards.

  async getMediaUrl(filename: string): Promise<string | null> {
    const cached = this.mediaUrls.get(filename);
    if (cached) return cached;
    try {
      const data = await ankiRequest<string | false>('retrieveMediaFile', { filename });
      if (!data) return null;
      const binary = atob(data);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      const url = URL.createObjectURL(new Blob([bytes], { type: audioMime(filename) }));
      this.mediaUrls.set(filename, url);
      return url;
    } catch {
      return null;
    }
  }
}

export const realDeckSource = new AnkiDeckSource();

export function getDeckSource(backend: Backend): DeckSource {
  return backend === 'mock' ? mockDeckSource : realDeckSource;
}
