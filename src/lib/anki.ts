import type { AnkiCardInfo, Backend, CardSource, DeckSource, Ease, FieldValue } from '../types';
import { mockDeckSource } from '../data/mockDeck';

interface AnkiResponse<T> {
  result: T | null;
  error: string | null;
}

export class AnkiUnavailableError extends Error {}

const PROXY_ENDPOINT = '/anki';
const DIRECT_ENDPOINT = 'http://127.0.0.1:8765';

function originAllowsDirectAnki(): boolean {
  if (typeof window === 'undefined') return false;
  const { protocol, hostname } = window.location;
  if (protocol !== 'http:' && protocol !== 'https:') return false;
  // Local dev/preview already proxies /anki without a network hop.
  return hostname !== 'localhost' && hostname !== '127.0.0.1' && hostname !== '[::1]';
}

// On the deployed site, talk straight to AnkiConnect like TangoType does. It is
// effectively instant compared with the Worker/tunnel fallback. The browser only
// lets this through when the site origin is in AnkiConnect's webCorsOriginList;
// otherwise we stay on the proxy for this page load.
let preferDirect = originAllowsDirectAnki();

function postAnki(body: string, endpoint: string, timeoutMs: number): Promise<Response> {
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function ankiRequest<T>(action: string, params: Record<string, unknown> = {}): Promise<T> {
  const body = JSON.stringify({ action, version: 6, params });
  let response: Response | null = null;
  if (preferDirect) {
    try {
      response = await postAnki(body, DIRECT_ENDPOINT, 8000);
    } catch {
      // Direct connection refused or blocked by CORS; fall through to the proxy.
    }
  }
  if (!response) {
    try {
      response = await postAnki(body, PROXY_ENDPOINT, 20000);
      preferDirect = false;
    } catch {
      throw new AnkiUnavailableError('Anki is not answering. Open the Anki desktop app with AnkiConnect installed, then retry.');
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
  private cardIdCache = new Map<string, number[]>();
  private mediaUrls = new Map<string, string>();

  clearCache(): void {
    this.cardIdCache.clear();
  }

  async listDecks(): Promise<string[]> {
    await ankiRequest<number>('version');
    const decks = await ankiRequest<string[]>('deckNames');
    return [...(decks ?? [])].sort((a, b) => a.localeCompare(b));
  }

  async listCards(deck: string, source: CardSource): Promise<number[]> {
    const key = `${deck}\u241F${source}`;
    const cached = this.cardIdCache.get(key);
    if (cached) return cached;
    const ids = (await ankiRequest<number[]>('findCards', { query: buildAnkiQuery(deck, source) })) ?? [];
    const normalized = ids.map(Number).filter(Number.isFinite);
    this.cardIdCache.set(key, normalized);
    return normalized;
  }

  async cardsInfo(cardIds: number[]): Promise<AnkiCardInfo[]> {
    if (cardIds.length === 0) return [];
    // cardsInfo includes rendered question/answer HTML and CSS (~100 KB per card).
    // cardsToNotes + notesInfo returns the same fields without that extra payload,
    // which keeps the proxy/tunnel usable for 100-card sessions.
    const noteByCard = new Map<number, number>();
    for (let start = 0; start < cardIds.length; start += 100) {
      const chunk = cardIds.slice(start, start + 100);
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
    const seen = new Set<number>();
    for (const cardId of cardIds) {
      if (seen.has(cardId)) continue;
      const noteId = noteByCard.get(cardId);
      if (noteId === undefined) continue;
      const note = noteById.get(noteId);
      if (!note) continue;
      seen.add(cardId);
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

  async answerCards(ratings: { card: number; ease: Ease }[]): Promise<boolean[]> {
    if (ratings.length === 0) return [];
    // AnkiConnect names the field cardId; our internal shape uses card.
    const answers = ratings.map(({ card, ease }) => ({ cardId: card, ease }));
    const result = await ankiRequest<boolean[]>('answerCards', { answers });
    this.cardIdCache.clear();
    return Array.isArray(result) ? result.map(Boolean) : ratings.map(() => false);
  }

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
