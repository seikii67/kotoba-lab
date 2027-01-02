import type {
  AnkiCardInfo,
  Backend,
  CardSource,
  ConnectionStatus,
  FieldMapping,
  MappingsMap,
} from '../types';
import { getDeckSource } from '../lib/anki';
import {
  cardToStudyCard,
  fieldNamesFromCards,
  inferMapping,
  mappingKey,
  validateSavedMapping,
} from '../lib/mapping';
import { pickEvenly } from '../lib/session';
import { loadFullPrefs, loadSavedMappings, saveMapping, updatePrefs } from '../lib/storage';
import { MOCK_DECK_NAME } from '../data/mockDeck';
import { esc, errorMessage, helpTip, icon, spinner, type ViewHandle } from './helpers';

interface ModelMapping {
  modelName: string;
  fields: string[];
  mapping: FieldMapping;
  sample: AnkiCardInfo[];
}

interface AnkiSnapshot {
  connection: ConnectionStatus;
  connectionError: string | null;
  decks: string[];
  deckName: string;
  counts: Partial<Record<CardSource, number>> | null;
  models: ModelMapping[];
  sampleError: string | null;
}

/** Last seen state per backend so the ANKI tab paints instantly when reopened. */
const snapshots: Partial<Record<Backend, AnkiSnapshot>> = {};

const SOURCES: { value: CardSource; label: string }[] = [
  { value: 'whole', label: 'Whole deck' },
  { value: 'due-today', label: 'Due today' },
  { value: 'due-tomorrow', label: 'Due tomorrow' },
];

const SAMPLE_SIZE = 48;

function fieldOptionsHTML(fields: string[], selected: string): string {
  return fields
    .map(
      (name) =>
        `<option value="${esc(name)}"${name === selected ? ' selected' : ''}>${esc(name)}</option>`,
    )
    .join('');
}

export function mountAnki(root: HTMLElement): ViewHandle {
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

  let counts: Partial<Record<CardSource, number>> | null = cached?.counts ? { ...cached.counts } : null;
  let poolLoading = false;
  let models: ModelMapping[] = cached?.models ?? [];
  let sampleLoading = false;
  let sampleError: string | null = cached?.sampleError ?? null;

  function deckReady(): boolean {
    return Boolean(deckName) && (backend === 'mock' || connection === 'online');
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
        const mapping = validated ?? inferMapping(group, fields);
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
    }
    render();
    void loadConnection();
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

  function updateMapping(modelName: string, field: keyof FieldMapping, rawValue: string): void {
    const entry = models.find((item) => item.modelName === modelName);
    if (!entry) return;
    const mapping: FieldMapping = { ...entry.mapping, [field]: rawValue };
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
        const previews = entry.sample.map((card) => cardToStudyCard(card, entry.mapping));
        const usable = previews.filter(Boolean).length;

        const expressionOptions = fieldOptionsHTML(entry.fields, entry.mapping.expression);
        const readingOptions = fieldOptionsHTML(entry.fields, entry.mapping.reading);
        const meaningOptions = fieldOptionsHTML(entry.fields, entry.mapping.meaning);
        const mappingControls = `<div class="kl-mapping-grid kl-mapping-grid-word">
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

        const sampleHTML = entry.sample
          .map((card, index) => {
            const preview = previews[index];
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

        const meta = usable > 0 ? `${usable} of ${previews.length} samples typable` : 'not typable yet';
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
        <p class="kl-anki-offline-body">Open the Anki desktop app with AnkiConnect installed, then retry. If Anki asks to allow this site, approve it.</p>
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

        <div class="kl-label kl-config-label kl-label-with-help">
          <span id="pool-label">Card pool</span>
          ${helpTip('Card pool', 'Counts are unsuspended cards in the deck. Field mapping previews sample from this pool.')}
        </div>
        <div class="kl-config-field">
          <div class="kl-seg kl-anki-seg" role="group" aria-labelledby="pool-label">${sourceButtons}</div>
        </div>`;
    }

    const emptyPool =
      !ankiOffline && ready && counts && counts[source] === 0
        ? '<p class="kl-type-empty kl-anki-empty">Nothing in this pool right now. Pick another pool or deck.</p>'
        : '';

    const mappingDescription =
      'Mekuri guesses the prompt, reading and meaning fields for each note type. Check the previews; edits are saved in this browser.';

    root.innerHTML = `<div class="kl-view kl-anki-view">
      <div class="kl-shell kl-view-shell">
        <header class="kl-view-header kl-view-header-wide">
          <p class="kl-view-eyebrow">Anki</p>
          <div class="kl-title-with-help kl-title-with-help-center">
            <h1 class="kl-view-title">Deck &amp; fields</h1>
            ${helpTip('Deck & fields', 'Connect AnkiConnect, choose the deck, and check the field mapping your sessions use.')}
          </div>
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
            <section class="kl-panel kl-config-panel" aria-label="Typing settings">
              <div class="kl-panel-title-row">
                <h2 class="kl-config-panel-title">Next step</h2>
                ${helpTip('Next step', 'Card text sizes, Mistake Book threshold, font and sounds live in Config. Pick the theme from the footer theme picker or Search (Ctrl+K). Set your session pool, order and card count in the Session panel on the Type board.')}
              </div>
            </section>
          </aside>
        </div>

        <section class="kl-panel kl-config-panel kl-anki-mapping" aria-label="Field mapping">
          <div class="kl-panel-title-row">
            <h2 class="kl-config-panel-title">Field mapping</h2>
            ${helpTip('Field mapping', mappingDescription)}
          </div>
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
