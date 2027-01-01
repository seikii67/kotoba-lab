import type {
  AnkiCardInfo,
  Backend,
  CardKind,
  CardSource,
  ConnectionStatus,
  FieldMapping,
  MappingsMap,
  StudyCard,
} from '../types';
import { getDeckSource } from '../lib/anki';
import { getAllStats } from '../lib/db';
import { isSteady, isWeak } from '../lib/grade';
import {
  cardToSentenceStudyCard,
  cardToStudyCard,
  fieldNamesFromCards,
  inferMapping,
  inferSentenceMapping,
  mappingKey,
  validateSavedMapping,
} from '../lib/mapping';
import { enrichSentenceCard } from '../lib/sentence';
import { pickEvenly } from '../lib/session';
import { loadFullPrefs, loadSavedMappings, saveMapping, updatePrefs } from '../lib/storage';
import { MOCK_DECK_NAME } from '../data/mockDeck';
import { esc, errorMessage, icon, spinner, type AppContext, type ViewHandle } from './helpers';
import { sentenceSegmentsHTML } from './boardTiles';

interface ModelMapping {
  modelName: string;
  fields: string[];
  mapping: FieldMapping;
  sample: AnkiCardInfo[];
}

interface DeskStats {
  total: number;
  weak: number;
  steady: number;
}

interface AnkiSnapshot {
  connection: ConnectionStatus;
  connectionError: string | null;
  decks: string[];
  deckName: string;
  counts: Partial<Record<CardSource, number>> | null;
  models: ModelMapping[];
  sampleError: string | null;
  desk: DeskStats | null;
}

/** Last seen state per backend so the ANKI tab paints instantly when reopened. */
const snapshots: Partial<Record<Backend, AnkiSnapshot>> = {};

type SentenceState =
  | { status: 'empty' }
  | { status: 'loading' }
  | { status: 'ready'; card: StudyCard }
  | { status: 'unavailable' };

const SOURCES: { value: CardSource; label: string }[] = [
  { value: 'whole', label: 'Whole deck' },
  { value: 'due-today', label: 'Due today' },
  { value: 'due-tomorrow', label: 'Due tomorrow' },
];

const CARD_TYPES: { value: CardKind; label: string }[] = [
  { value: 'word', label: 'Word' },
  { value: 'sentence', label: 'Sentence' },
];

const CARD_TYPE_HINTS: Record<CardKind, string> = {
  word: 'Type the reading of each vocabulary word on its own.',
  sentence:
    'Type the reading of the whole sentence. The word you are learning stays highlighted; furigana comes from the deck or is derived automatically.',
};

const SAMPLE_SIZE = 48;
const SENTENCE_FIELDS: (keyof FieldMapping)[] = [
  'expression',
  'reading',
  'meaning',
  'sentence',
  'sentenceReading',
  'sentenceMeaning',
  'sentenceTarget',
];

function sentenceSampleKey(card: AnkiCardInfo, mapping: FieldMapping): string {
  return [String(card.cardId), ...SENTENCE_FIELDS.map((field) => String(mapping[field] ?? ''))].join('\u241F');
}

function sentenceSampleInner(state: SentenceState): string {
  if (state.status === 'empty') {
    return '<p class="kl-sample-note kl-sample-warn">Skipped: pick a sentence field that holds Japanese text.</p>';
  }
  if (state.status === 'loading') {
    return '<p class="kl-sample-note kl-sample-faint">Deriving furigana automatically…</p>';
  }
  if (state.status === 'unavailable') {
    return '<p class="kl-sample-note kl-sample-warn">Furigana could not be derived for this sentence.</p>';
  }
  const ready = state.card;
  const target = ready.target
    ? `<span class="kl-sample-target-wrap">Target <span class="font-jp kl-sample-target">${esc(ready.target)}</span></span>`
    : '';
  const segments = ready.sentence ? sentenceSegmentsHTML(ready.sentence.segments) : esc(ready.prompt);
  const meaning = ready.meaning ? `<span class="kl-sample-meaning">${esc(ready.meaning)}</span>` : '';
  return `<div class="kl-sentence-sample-inner">
    <div class="kl-sentence-sample-line">${target}<span class="kl-sentence font-jp kl-sentence-sample-text">${segments}</span></div>
    <div class="kl-sentence-sample-meta">
      <span class="font-jp-sans kl-sample-reading">${esc(ready.sentence?.reading ?? '')}</span>
      ${meaning}
    </div>
  </div>`;
}

function fieldOptionsHTML(fields: string[], selected: string): string {
  return fields
    .map(
      (name) =>
        `<option value="${esc(name)}"${name === selected ? ' selected' : ''}>${esc(name)}</option>`,
    )
    .join('');
}

export function mountAnki(root: HTMLElement, ctx: AppContext): ViewHandle {
  const initial = loadFullPrefs();
  let destroyed = false;
  let connectionSeq = 0;
  let poolSeq = 0;
  const mappingsRef: MappingsMap = loadSavedMappings();
  let savedDeck = initial.deckName;

  let backend: Backend = initial.backend;
  const cached = snapshots[backend];
  let connection: ConnectionStatus = cached?.connection ?? (backend === 'mock' ? 'online' : 'checking');
  let connectionError: string | null = cached?.connectionError ?? null;
  let decks: string[] = cached ? [...cached.decks] : backend === 'mock' ? [MOCK_DECK_NAME] : [];
  let deckName = cached?.deckName ?? (backend === 'mock' ? MOCK_DECK_NAME : initial.deckName);
  let source: CardSource = initial.source;
  let cardType: CardKind = initial.cardType;

  let counts: Partial<Record<CardSource, number>> | null = cached?.counts ? { ...cached.counts } : null;
  let poolLoading = false;
  let models: ModelMapping[] = cached?.models ?? [];
  let sampleLoading = false;
  let sampleError: string | null = cached?.sampleError ?? null;

  let desk: DeskStats | null = cached?.desk ? { ...cached.desk } : null;

  const sentenceCache = new Map<string, SentenceState>();
  const pendingDerivations = new Set<string>();

  function deckReady(): boolean {
    return Boolean(deckName) && (backend === 'mock' || connection === 'online');
  }

  function patchSentenceSlots(key: string, state: SentenceState): void {
    if (destroyed) return;
    const html = sentenceSampleInner(state);
    root.querySelectorAll<HTMLElement>('[data-sentence-sample]').forEach((slot) => {
      if (slot.dataset.sampleKey === key) slot.innerHTML = html;
    });
  }

  function startDerivation(key: string, base: StudyCard): void {
    if (pendingDerivations.has(key)) return;
    pendingDerivations.add(key);
    void enrichSentenceCard(base)
      .then((ready) => {
        pendingDerivations.delete(key);
        const next: SentenceState = ready ? { status: 'ready', card: ready } : { status: 'unavailable' };
        sentenceCache.set(key, next);
        patchSentenceSlots(key, next);
      })
      .catch(() => {
        pendingDerivations.delete(key);
        const next: SentenceState = { status: 'unavailable' };
        sentenceCache.set(key, next);
        patchSentenceSlots(key, next);
      });
  }

  function getSentenceState(card: AnkiCardInfo, mapping: FieldMapping): SentenceState {
    const key = sentenceSampleKey(card, mapping);
    const cached = sentenceCache.get(key);
    if (cached) return cached;
    const base = cardToSentenceStudyCard(card, mapping);
    let state: SentenceState;
    if (!base) {
      state = { status: 'empty' };
    } else if (base.sentence?.reading) {
      state = { status: 'ready', card: base };
    } else {
      state = { status: 'loading' };
      startDerivation(key, base);
    }
    sentenceCache.set(key, state);
    return state;
  }

  async function loadDesk(): Promise<void> {
    try {
      const rows = await getAllStats();
      if (destroyed) return;
      desk = {
        total: rows.length,
        weak: rows.filter(isWeak).length,
        steady: rows.filter(isSteady).length,
      };
    } catch {
      if (destroyed) return;
      if (!desk) desk = { total: 0, weak: 0, steady: 0 };
    }
    render();
  }

  function saveSnapshot(): void {
    snapshots[backend] = {
      connection,
      connectionError,
      decks: [...decks],
      deckName,
      counts: counts ? { ...counts } : null,
      models,
      sampleError,
      desk: desk ? { ...desk } : null,
    };
  }

  function restoreSnapshot(next: Backend): boolean {
    const snap = snapshots[next];
    if (!snap) return false;
    connection = snap.connection;
    connectionError = snap.connectionError;
    decks = [...snap.decks];
    deckName = snap.deckName;
    counts = snap.counts ? { ...snap.counts } : null;
    models = snap.models;
    sampleError = snap.sampleError;
    desk = snap.desk ? { ...snap.desk } : null;
    return true;
  }

  async function loadConnection(options: { clearCache?: boolean } = {}): Promise<void> {
    if (destroyed) return;
    const seq = ++connectionSeq;
    ++poolSeq;
    poolLoading = false;
    sampleLoading = false;

    if (options.clearCache) {
      try {
        await getDeckSource(backend).clearCache?.();
      } catch (cause) {
        console.warn('Could not clear the card cache', cause);
      }
      if (destroyed || seq !== connectionSeq) return;
    }

    if (backend === 'mock') {
      connection = 'online';
      connectionError = null;
      decks = [MOCK_DECK_NAME];
      deckName = MOCK_DECK_NAME;
      render();
      void loadPool();
      return;
    }

    const src = getDeckSource('anki');
    try {
      const list = await src.listDecks();
      if (destroyed || seq !== connectionSeq) return;
      connection = 'online';
      connectionError = null;
      decks = list;
      const saved = savedDeck;
      const preferred =
        saved && list.includes(saved)
          ? saved
          : list.includes('Mining')
            ? 'Mining'
            : (list.find((name) => name !== 'Default') ?? list[0] ?? '');
      if (preferred !== deckName) {
        deckName = preferred;
        counts = null;
        models = [];
        sampleError = null;
      }
      if (preferred && preferred !== saved) {
        savedDeck = preferred;
        updatePrefs({ deckName: preferred });
      }
      render();
      void loadPool();
    } catch (cause) {
      if (destroyed || seq !== connectionSeq) return;
      connection = 'offline';
      decks = [];
      deckName = '';
      counts = null;
      models = [];
      sampleError = null;
      connectionError = errorMessage(cause, 'Anki is not answering.');
      render();
    }
  }

  async function loadPool(): Promise<void> {
    if (destroyed) return;
    const seq = ++poolSeq;
    if (!deckReady()) {
      poolLoading = false;
      sampleLoading = false;
      render();
      return;
    }
    const deck = deckName;
    const currentSource = source;
    const src = getDeckSource(backend);

    poolLoading = true;
    sampleLoading = true;
    sampleError = null;
    render();

    try {
      const lists = await Promise.all(SOURCES.map((entry) => src.listCards(deck, entry.value)));
      if (destroyed || seq !== poolSeq) return;
      counts = {
        whole: lists[0].length,
        'due-today': lists[1].length,
        'due-tomorrow': lists[2].length,
      };
      poolLoading = false;
      render();

      const poolIndex = SOURCES.findIndex((entry) => entry.value === currentSource);
      const selected = lists[poolIndex] ?? [];
      const samplePool = selected.length > 0 ? selected : lists[0];
      const infos = await src.cardsInfo(pickEvenly(samplePool, SAMPLE_SIZE));
      if (destroyed || seq !== poolSeq) return;

      const groups = new Map<string, AnkiCardInfo[]>();
      for (const info of infos) {
        const group = groups.get(info.modelName);
        if (group) group.push(info);
        else groups.set(info.modelName, [info]);
      }

      const built: ModelMapping[] = [];
      for (const [modelName, group] of groups) {
        const fields = fieldNamesFromCards(group);
        const key = mappingKey(deck, modelName);
        const validated = validateSavedMapping(mappingsRef[key], fields);
        let mapping = validated ?? inferMapping(group, fields);
        if (!mapping.sentence) {
          const sentenceGuess = inferSentenceMapping(group, fields);
          if (sentenceGuess.sentence) mapping = { ...mapping, ...sentenceGuess };
        }
        built.push({ modelName, fields, mapping, sample: group.slice(0, 2) });
      }
      models = built;
      render();
    } catch (cause) {
      if (destroyed || seq !== poolSeq) return;
      sampleError = errorMessage(cause, 'Could not read cards from this deck.');
    } finally {
      if (!destroyed && seq === poolSeq) {
        poolLoading = false;
        sampleLoading = false;
        render();
      }
    }
  }

  function changeBackend(next: Backend): void {
    if (next === backend) return;
    updatePrefs({ backend: next });
    backend = next;
    ++connectionSeq;
    ++poolSeq;
    if (!restoreSnapshot(next)) {
      connection = next === 'mock' ? 'online' : 'checking';
      connectionError = null;
      decks = next === 'mock' ? [MOCK_DECK_NAME] : [];
      deckName = next === 'mock' ? MOCK_DECK_NAME : savedDeck;
      counts = null;
      models = [];
      sampleError = null;
      desk = null;
    }
    render();
    void loadConnection();
    void loadDesk();
  }

  function changeDeck(next: string): void {
    deckName = next;
    if (backend === 'anki') {
      savedDeck = next;
      updatePrefs({ deckName: next });
    }
    counts = null;
    models = [];
    sampleError = null;
    render();
    void loadPool();
  }

  function changeSource(next: CardSource): void {
    source = next;
    updatePrefs({ source: next });
    models = [];
    sampleError = null;
    render();
    void loadPool();
  }

  function changeCardType(next: CardKind): void {
    cardType = next;
    updatePrefs({ cardType: next });
    render();
  }

  function updateMapping(modelName: string, field: keyof FieldMapping, rawValue: string): void {
    const entry = models.find((item) => item.modelName === modelName);
    if (!entry) return;
    const isSentenceField =
      field === 'sentence' || field === 'sentenceReading' || field === 'sentenceMeaning' || field === 'sentenceTarget';
    const value = isSentenceField ? rawValue || undefined : rawValue;
    const mapping: FieldMapping = { ...entry.mapping, [field]: value } as FieldMapping;
    const key = mappingKey(deckName, modelName);
    saveMapping(key, mapping);
    mappingsRef[key] = mapping;
    entry.mapping = mapping;
    render();
  }

  function resetMapping(modelName: string): void {
    const entry = models.find((item) => item.modelName === modelName);
    if (!entry) return;
    const mapping = inferMapping(entry.sample, entry.fields);
    const key = mappingKey(deckName, modelName);
    saveMapping(key, mapping);
    mappingsRef[key] = mapping;
    entry.mapping = mapping;
    render();
  }

  function renderModels(): string {
    return models
      .map((entry) => {
        const wordPreviews = entry.sample.map((card) => cardToStudyCard(card, entry.mapping));
        const sentencePreviews = entry.sample.map((card) => cardToSentenceStudyCard(card, entry.mapping));
        const previews = cardType === 'sentence' ? sentencePreviews : wordPreviews;
        const usable = previews.filter(Boolean).length;

        let mappingControls: string;
        if (cardType === 'sentence') {
          const sentenceOptions = fieldOptionsHTML(entry.fields, entry.mapping.sentence ?? '');
          const readingOptions = fieldOptionsHTML(entry.fields, entry.mapping.sentenceReading ?? '');
          const meaningOptions = fieldOptionsHTML(entry.fields, entry.mapping.sentenceMeaning ?? '');
          const targetOptions = fieldOptionsHTML(entry.fields, entry.mapping.sentenceTarget ?? '');
          mappingControls = `<div class="kl-mapping-grid kl-mapping-grid-sentence">
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Sentence (Japanese)</span>
              <select class="kl-select kl-mapping-select" data-mapping="sentence" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.sentence ? ' selected' : ''}>None — not typable</option>
                ${sentenceOptions}
              </select>
            </label>
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Sentence furigana / reading</span>
              <select class="kl-select kl-mapping-select" data-mapping="sentenceReading" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.sentenceReading ? ' selected' : ''}>None — derive automatically</option>
                ${readingOptions}
              </select>
            </label>
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Sentence meaning</span>
              <select class="kl-select kl-mapping-select" data-mapping="sentenceMeaning" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.sentenceMeaning ? ' selected' : ''}>None — use word meaning</option>
                ${meaningOptions}
              </select>
            </label>
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Highlight word</span>
              <select class="kl-select kl-mapping-select" data-mapping="sentenceTarget" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.sentenceTarget ? ' selected' : ''}>None</option>
                ${targetOptions}
              </select>
            </label>
          </div>`;
        } else {
          const expressionOptions = fieldOptionsHTML(entry.fields, entry.mapping.expression);
          const readingOptions = fieldOptionsHTML(entry.fields, entry.mapping.reading);
          const meaningOptions = fieldOptionsHTML(entry.fields, entry.mapping.meaning);
          mappingControls = `<div class="kl-mapping-grid kl-mapping-grid-word">
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Prompt (kanji)</span>
              <select class="kl-select kl-mapping-select" data-mapping="expression" data-model="${esc(entry.modelName)}">${expressionOptions}</select>
            </label>
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Reading / furigana</span>
              <select class="kl-select kl-mapping-select" data-mapping="reading" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.reading ? ' selected' : ''}>None</option>
                ${readingOptions}
              </select>
            </label>
            <label class="kl-mapping-field">
              <span class="kl-label kl-mapping-label">Meaning</span>
              <select class="kl-select kl-mapping-select" data-mapping="meaning" data-model="${esc(entry.modelName)}">
                <option value=""${!entry.mapping.meaning ? ' selected' : ''}>None</option>
                ${meaningOptions}
              </select>
            </label>
          </div>`;
        }

        let sampleHTML: string;
        if (cardType === 'sentence') {
          sampleHTML = entry.sample
            .map((card) => {
              const key = sentenceSampleKey(card, entry.mapping);
              const state = getSentenceState(card, entry.mapping);
              return `<div class="kl-sentence-sample-slot" data-sentence-sample data-sample-key="${esc(key)}">${sentenceSampleInner(state)}</div>`;
            })
            .join('');
        } else {
          sampleHTML = entry.sample
            .map((card, index) => {
              const preview = wordPreviews[index];
              if (!preview) {
                return '<p class="kl-sample-note kl-sample-warn">Skipped: needs a kanji prompt and a reading that parses as kana.</p>';
              }
              const meaning = preview.meaning
                ? `<span class="kl-word-sample-meaning">${esc(preview.meaning)}</span>`
                : '';
              return `<div class="kl-word-sample">
                <span class="font-jp kl-word-sample-prompt">${esc(preview.prompt)}</span>
                <span class="kl-word-sample-arrow" aria-hidden="true">→</span>
                <span class="font-jp-sans kl-word-sample-reading">${esc(preview.accepted.join(' / '))}</span>
                ${meaning}
              </div>`;
            })
            .join('');
        }

        const meta =
          usable > 0 ? `${usable} of ${previews.length} samples typable` : 'not typable yet';
        return `<div class="kl-model-block" data-model-block="${esc(entry.modelName)}">
          <div class="kl-model-head">
            <div class="kl-model-heading">
              <h3 class="kl-model-name">${esc(entry.modelName)}</h3>
              <span class="kl-model-meta">${esc(entry.fields.length)} fields · ${esc(meta)}</span>
            </div>
            <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="reset-mapping" data-model="${esc(entry.modelName)}">${icon('rotateCcw', 12)} Reset to auto</button>
          </div>
          ${mappingControls}
          <div class="kl-sample-list">${sampleHTML}</div>
        </div>`;
      })
      .join('');
  }

  function renderMappingBody(): string {
    if (!deckReady()) {
      return '<p class="kl-mapping-note">Connect Anki or switch to the demo deck to inspect fields.</p>';
    }
    if (sampleError && models.length === 0) {
      return `<p class="kl-alert" role="alert">${esc(sampleError)}</p>`;
    }
    if (models.length === 0) {
      if (sampleLoading || poolLoading) {
        return `<p class="kl-mapping-note kl-mapping-loading">${spinner(14)} Reading a sample of cards…</p>`;
      }
      return '<p class="kl-mapping-note">No cards in this pool to sample.</p>';
    }
    return `<div class="kl-model-list">${renderModels()}</div>`;
  }

  function render(): void {
    if (destroyed) return;
    const ankiOffline = backend === 'anki' && connection === 'offline';
    const ready = deckReady();

    let connectionStatus = '';
    if (backend === 'mock') {
      connectionStatus = 'Demo deck — nothing leaves this browser.';
    } else if (connection === 'checking') {
      connectionStatus = `<span class="kl-inline-status">${spinner(12)} Looking for Anki on 127.0.0.1:8765…</span>`;
    } else if (connection === 'online') {
      connectionStatus = 'Connected to AnkiConnect.';
    } else if (connection === 'offline') {
      connectionStatus = 'Not connected.';
    }

    const backendButtons = `<button type="button" class="kl-seg-btn${backend === 'anki' ? ' is-active' : ''}" data-action="backend" data-value="anki" aria-pressed="${backend === 'anki'}">Anki collection</button>
      <button type="button" class="kl-seg-btn${backend === 'mock' ? ' is-active' : ''}" data-action="backend" data-value="mock" aria-pressed="${backend === 'mock'}">Demo deck</button>`;

    let connectionBody: string;
    if (ankiOffline) {
      connectionBody = `<div class="kl-alert kl-anki-offline kl-grid-full" role="alert">
        <p class="kl-anki-offline-title">Anki is not answering</p>
        <p class="kl-anki-offline-body">Open the Anki desktop app with AnkiConnect installed, then retry. Kotoba Lab reaches it at 127.0.0.1:8765 directly.</p>
        ${connectionError ? `<p class="kl-anki-offline-detail">${esc(connectionError)}</p>` : ''}
        <div class="kl-type-alert-actions">
          <button type="button" class="kl-btn kl-btn-primary" data-action="retry">${icon('refresh', 14)} Retry connection</button>
          <button type="button" class="kl-btn" data-action="try-demo">Try the demo deck</button>
        </div>
      </div>`;
    } else {
      const sourceButtons = SOURCES.map((entry) => {
        const value = counts ? counts[entry.value] : undefined;
        const countLabel = value === undefined ? '…' : String(value);
        return `<button type="button" class="kl-seg-btn kl-anki-seg-btn${source === entry.value ? ' is-active' : ''}" data-action="source" data-value="${esc(entry.value)}" aria-pressed="${source === entry.value}">${esc(entry.label)}<span class="kl-seg-count">${esc(countLabel)}</span></button>`;
      }).join('');
      const cardTypeButtons = CARD_TYPES.map(
        (entry) =>
          `<button type="button" class="kl-seg-btn kl-anki-seg-btn${cardType === entry.value ? ' is-active' : ''}" data-action="card-type" data-value="${esc(entry.value)}" aria-pressed="${cardType === entry.value}">${esc(entry.label)}</button>`,
      ).join('');
      const deckOptions =
        decks.length === 0
          ? '<option value="">Loading decks…</option>'
          : decks
              .map(
                (name) =>
                  `<option value="${esc(name)}"${name === deckName ? ' selected' : ''}>${esc(name)}</option>`,
              )
              .join('');
      connectionBody = `
        <label for="deck-select" class="kl-label kl-config-label">Deck</label>
        <div class="kl-config-field">
          <div class="kl-deck-row">
            <select id="deck-select" class="kl-select kl-deck-select" data-change="deck" ${decks.length === 0 ? 'disabled' : ''}>${deckOptions}</select>
            <button type="button" class="kl-btn kl-btn-icon kl-deck-reload" data-action="reload" aria-label="Reload decks and cards" title="Reload decks and cards">${icon('refresh', 15, connection === 'checking' ? 'animate-spin' : '')}</button>
          </div>
        </div>

        <span id="pool-label" class="kl-label kl-config-label">Card pool</span>
        <div class="kl-config-field">
          <div class="kl-seg kl-anki-seg" role="group" aria-labelledby="pool-label">${sourceButtons}</div>
          <p class="kl-hint">Counts are unsuspended cards in the deck. Field mapping previews sample from this pool.</p>
        </div>

        <span id="card-type-label" class="kl-label kl-config-label">Card type</span>
        <div class="kl-config-field">
          <div class="kl-seg kl-anki-seg" role="group" aria-labelledby="card-type-label">${cardTypeButtons}</div>
          <p class="kl-hint">${esc(CARD_TYPE_HINTS[cardType])}</p>
        </div>`;
    }

    const emptyPool =
      !ankiOffline && ready && counts && counts[source] === 0
        ? '<p class="kl-type-empty kl-anki-empty">Nothing in this pool right now. Pick another pool or deck.</p>'
        : '';

    const mappingDescription =
      (cardType === 'sentence'
        ? 'Sentence mode maps the sentence, its furigana or reading, a translation, and the target word to highlight. If a card has no furigana, it is derived automatically.'
        : 'Kotoba Lab guesses the prompt, reading and meaning fields for each note type.') +
      ' Check the previews; edits are saved in this browser.';

    const deskTotal = desk ? String(desk.total) : '—';
    const deskWeak = desk ? String(desk.weak) : '—';
    const deskSteady = desk ? String(desk.steady) : '—';

    root.innerHTML = `<div class="kl-view kl-anki-view">
      <div class="kl-shell kl-view-shell">
        <header class="kl-view-header kl-view-header-wide">
          <p class="kl-view-eyebrow">Anki</p>
          <h1 class="kl-view-title">Deck &amp; fields</h1>
          <p class="kl-view-lead">Connect AnkiConnect, choose the deck and card type, and check the field mapping your sessions use.</p>
        </header>

        <div class="kl-anki-grid">
          <section class="kl-panel kl-config-panel kl-anki-connection" aria-label="Anki connection and deck">
            <h2 class="kl-config-panel-title">Connection</h2>
            <div class="kl-config-rows kl-anki-form">
              <span id="backend-label" class="kl-label kl-config-label">Card source</span>
              <div class="kl-config-field">
                <div class="kl-seg kl-anki-seg" role="group" aria-labelledby="backend-label">${backendButtons}</div>
                <p class="kl-hint kl-connection-status" role="status">${connectionStatus}</p>
              </div>
              ${connectionBody}
            </div>
            ${emptyPool}
          </section>

          <aside class="kl-anki-aside">
            <section class="kl-panel kl-config-panel" aria-label="Your local progress">
              <h2 class="kl-config-panel-title">Your desk</h2>
              <div class="kl-desk-stats">
                <div class="kl-desk-stat">
                  <p class="kl-desk-value kl-tabular">${deskTotal}</p>
                  <p class="kl-desk-label">Tracked</p>
                </div>
                <div class="kl-desk-stat">
                  <p class="kl-desk-value kl-tabular">${deskWeak}</p>
                  <p class="kl-desk-label">Need work</p>
                </div>
                <div class="kl-desk-stat">
                  <p class="kl-desk-value kl-tabular">${deskSteady}</p>
                  <p class="kl-desk-label">Steady</p>
                </div>
              </div>
              <p class="kl-hint kl-desk-note">History stays in this browser, keyed by Anki card ID.</p>
              <button type="button" class="kl-btn kl-btn-block kl-desk-btn" data-action="open-mistakes">Open mistake book</button>
            </section>

            <section class="kl-panel kl-config-panel" aria-label="Typing settings">
              <h2 class="kl-config-panel-title">Next step</h2>
              <p class="kl-hint kl-desk-note">Card text sizes, Mistake Book threshold, font, theme and sounds live in the CONFIG tab. Pick your session pool, order and card count in the TYPE tab.</p>
            </section>
          </aside>
        </div>

        <section class="kl-panel kl-config-panel kl-anki-mapping" aria-label="Field mapping">
          <h2 class="kl-config-panel-title">Field mapping</h2>
          <p class="kl-anki-mapping-lead">${esc(mappingDescription)}</p>
          <div class="kl-anki-mapping-body">${renderMappingBody()}</div>
        </section>
      </div>
    </div>`;

    saveSnapshot();
    bind();
  }

  function bind(): void {
    root.querySelectorAll<HTMLElement>('[data-action]').forEach((element) => {
      element.addEventListener('click', () => {
        const action = element.dataset.action || '';
        switch (action) {
          case 'backend':
            changeBackend((element.dataset.value as Backend) || 'anki');
            break;
          case 'source':
            changeSource((element.dataset.value as CardSource) || 'whole');
            break;
          case 'card-type':
            changeCardType((element.dataset.value as CardKind) || 'word');
            break;
          case 'retry':
            void loadConnection();
            break;
          case 'reload':
            void loadConnection({ clearCache: true });
            break;
          case 'try-demo':
            changeBackend('mock');
            break;
          case 'reset-mapping':
            resetMapping(element.dataset.model || '');
            break;
          case 'open-mistakes':
            ctx.go('mistakes');
            break;
          default:
            break;
        }
      });
    });

    root.querySelectorAll<HTMLSelectElement>('select[data-change]').forEach((select) => {
      select.addEventListener('change', () => {
        if (select.dataset.change === 'deck') changeDeck(select.value);
      });
    });

    root.querySelectorAll<HTMLSelectElement>('select[data-mapping]').forEach((select) => {
      select.addEventListener('change', () => {
        const field = select.dataset.mapping as keyof FieldMapping | undefined;
        if (field) updateMapping(select.dataset.model || '', field, select.value);
      });
    });
  }

  render();
  void loadDesk();
  void loadConnection();

  return {
    destroy() {
      destroyed = true;
      connectionSeq += 1;
      poolSeq += 1;
      root.innerHTML = '';
    },
  };
}
