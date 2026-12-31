import type { Backend, CardKind, CardSource, Difficulty, OrderMode, SessionConfig, StudyMode } from '../types';
import { getDeckSource } from '../lib/anki';
import { loadFullPrefs, loadSavedMappings, updatePrefs, type SavedPrefs } from '../lib/storage';
import { MOCK_DECK_NAME } from '../data/mockDeck';
import { esc, errorMessage, icon, spinner, type AppContext, type ViewHandle } from './helpers';

const SOURCES: { value: CardSource; label: string }[] = [
  { value: 'whole', label: 'Whole deck' },
  { value: 'due-today', label: 'Due today' },
  { value: 'due-tomorrow', label: 'Due tomorrow' },
];

const ORDERS: { value: OrderMode; label: string }[] = [
  { value: 'weak-first', label: 'Weak first' },
  { value: 'shuffle', label: 'Shuffle' },
  { value: 'deck-order', label: 'Deck order' },
];

const COUNTS = [10, 25, 50, 100];

const MODES: { value: StudyMode; label: string }[] = [
  { value: 'practice', label: 'Practice' },
  { value: 'review', label: 'Review' },
];

const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'expert', label: 'Expert' },
  { value: 'master', label: 'Master' },
];

const DIFFICULTY_HINTS: Record<Difficulty, string> = {
  normal: 'Wrong keys stay red and editable. Backspace removes them; the card stays open.',
  expert: 'A wrong key clears what you typed on this card so you start it again.',
  master: 'One wrong key ends the card. It comes back for review later in the session.',
};

const CARD_TYPES: { value: CardKind; label: string }[] = [
  { value: 'word', label: 'Word' },
  { value: 'sentence', label: 'Sentence' },
];

const CARD_TYPE_HINTS: Record<CardKind, string> = {
  word: 'Type the reading of each vocabulary word on its own.',
  sentence:
    'Type the reading of the whole sentence. The target word stays highlighted; furigana comes from the deck or is derived automatically.',
};

/** Last known pool counts per backend + deck so tabs paint instantly when reopened. */
const countsCache = new Map<string, Partial<Record<CardSource, number>>>();

function countsKey(backend: Backend, deck: string): string {
  return `${backend}|${deck}`;
}

let typeBuilding = false;
const buildingListeners = new Set<(building: boolean) => void>();

export function isTypeBuilding(): boolean {
  return typeBuilding;
}

/** Shared building flag so the TYPE view shows its spinner while cards are being built. */
export function setTypeBuilding(value: boolean): void {
  const next = Boolean(value);
  if (next === typeBuilding) return;
  typeBuilding = next;
  buildingListeners.forEach((listener) => {
    try {
      listener(next);
    } catch (error) {
      console.error('Building listener failed', error);
    }
  });
}

function normalizeCount(count: number): number {
  return COUNTS.includes(count) ? count : COUNTS[0];
}

function cloneCounts(value: Partial<Record<CardSource, number>> | undefined): Partial<Record<CardSource, number>> | null {
  return value ? { ...value } : null;
}

export function mountType(root: HTMLElement, ctx: AppContext): ViewHandle {
  let destroyed = false;
  let loadSeq = 0;
  let prefs: SavedPrefs = (() => {
    const loaded = loadFullPrefs();
    return { ...loaded, count: normalizeCount(loaded.count) };
  })();
  const effectiveDeck = () => (prefs.backend === 'mock' ? MOCK_DECK_NAME : prefs.deckName);
  let counts: Partial<Record<CardSource, number>> | null = cloneCounts(
    countsCache.get(countsKey(prefs.backend, effectiveDeck())),
  );
  let loading = false;
  let loadError: string | null = null;
  let startError: string | null = null;

  function orderHint(): string {
    if (prefs.order === 'weak-first') {
      return 'Weak-first puts cards you keep missing at the front of this pool; the rest follow in random order.';
    }
    if (prefs.order === 'shuffle') return 'Shuffle ignores your local history and mixes the chosen pool.';
    return 'Deck order follows the order Anki returns for this search.';
  }

  function render(): void {
    if (destroyed) return;
    const deck = effectiveDeck();
    const poolCount = counts ? counts[prefs.source] : undefined;
    const effectiveCount = poolCount === undefined ? prefs.count : Math.min(prefs.count, poolCount);
    const ankiNeedsDeck = prefs.backend === 'anki' && !deck;
    const offline = Boolean(loadError);
    const blocked = ankiNeedsDeck || offline;
    const hasCounts = counts !== null && !offline;
    const readyToStart = Boolean(deck) && hasCounts && !typeBuilding && effectiveCount > 0;

    let status = '';
    if (prefs.backend === 'mock') {
      status = 'Demo deck — nothing leaves this browser.';
    } else if (ankiNeedsDeck) {
      status = 'Pick a deck in the ANKI tab to start.';
    } else if (loading && counts === null) {
      status = `<span class="kl-inline-status">${spinner(12)} Checking Anki…</span>`;
    } else if (offline) {
      status = 'Not connected to Anki.';
    } else if (counts !== null) {
      status = 'Connected to AnkiConnect.';
    }

    const sourceButtons = SOURCES.map((entry) => {
      const value = counts ? counts[entry.value] : undefined;
      const countLabel = value === undefined ? '…' : String(value);
      return `<button type="button" class="kl-seg-btn kl-type-seg-btn${prefs.source === entry.value ? ' is-active' : ''}" data-action="source" data-value="${esc(entry.value)}" aria-pressed="${prefs.source === entry.value}">${esc(entry.label)}<span class="kl-seg-count">${esc(countLabel)}</span></button>`;
    }).join('');

    const orderButtons = ORDERS.map(
      (entry) =>
        `<button type="button" class="kl-seg-btn kl-type-seg-btn${prefs.order === entry.value ? ' is-active' : ''}" data-action="order" data-value="${esc(entry.value)}" aria-pressed="${prefs.order === entry.value}">${esc(entry.label)}</button>`,
    ).join('');

    const countButtons = COUNTS.map(
      (value) =>
        `<button type="button" class="kl-seg-btn kl-type-seg-btn kl-tabular${prefs.count === value ? ' is-active' : ''}" data-action="count" data-value="${value}" aria-pressed="${prefs.count === value}">${value}</button>`,
    ).join('');

    const modeButtons = MODES.map(
      (entry) =>
        `<button type="button" class="kl-seg-btn kl-type-seg-btn${prefs.mode === entry.value ? ' is-active' : ''}" data-action="mode" data-value="${esc(entry.value)}" aria-pressed="${prefs.mode === entry.value}">${esc(entry.label)}</button>`,
    ).join('');

    const difficultyButtons = DIFFICULTIES.map(
      (entry) =>
        `<button type="button" class="kl-seg-btn kl-type-seg-btn${prefs.difficulty === entry.value ? ' is-active' : ''}" data-action="difficulty" data-value="${esc(entry.value)}" aria-pressed="${prefs.difficulty === entry.value}">${esc(entry.label)}</button>`,
    ).join('');

    const cardTypeButtons = CARD_TYPES.map(
      (entry) =>
        `<button type="button" class="kl-seg-btn kl-type-seg-btn${prefs.cardType === entry.value ? ' is-active' : ''}" data-action="cardType" data-value="${esc(entry.value)}" aria-pressed="${prefs.cardType === entry.value}">${esc(entry.label)}</button>`,
    ).join('');

    const modeHint =
      prefs.mode === 'review'
        ? 'At the end, confirm once to send Good to Anki for the first-try correct cards. Cards you missed or hinted at stay untouched.'
        : 'Type only. Nothing is sent to Anki, even if you finish the session.';

    const blockedHTML = blocked
      ? `<div class="kl-type-alert" role="alert">
          <p class="kl-type-alert-title">${ankiNeedsDeck ? 'No Anki deck chosen yet' : 'Anki is not answering'}</p>
          <p class="kl-type-alert-body">${
            ankiNeedsDeck
              ? 'Open the ANKI tab, connect to AnkiConnect, and choose the deck you want to type.'
              : 'Open the Anki desktop app with AnkiConnect installed, then retry. You can also try the demo deck.'
          }</p>
          ${loadError ? `<p class="kl-type-alert-detail">${esc(loadError)}</p>` : ''}
          <div class="kl-type-alert-actions">
            ${
              !ankiNeedsDeck
                ? `<button type="button" class="kl-btn kl-btn-primary" data-action="retry">${icon('refresh', 14)} Retry connection</button>
                   <button type="button" class="kl-btn" data-action="try-demo">Try the demo deck</button>`
                : ''
            }
            <button type="button" class="kl-btn" data-action="open-anki">Open ANKI tab</button>
          </div>
        </div>`
      : `<div class="kl-type-form">
          <div class="kl-row">
            <span id="pool-label" class="kl-row-label">Card pool</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="pool-label">${sourceButtons}</div>
              <p class="kl-hint">Counts are unsuspended cards in the deck.</p>
            </div>
          </div>

          <div class="kl-row">
            <span id="difficulty-label" class="kl-row-label">Difficulty</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="difficulty-label">${difficultyButtons}</div>
              <p class="kl-hint">${esc(DIFFICULTY_HINTS[prefs.difficulty])}</p>
            </div>
          </div>

          <div class="kl-row">
            <span id="mode-label" class="kl-row-label">Mode</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="mode-label">${modeButtons}</div>
              <p class="kl-hint">${esc(modeHint)}</p>
            </div>
          </div>

          <div class="kl-row">
            <span id="card-type-label" class="kl-row-label">Card type</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="card-type-label">${cardTypeButtons}</div>
              <p class="kl-hint">${esc(CARD_TYPE_HINTS[prefs.cardType])}</p>
            </div>
          </div>

          <div class="kl-row">
            <span id="order-label" class="kl-row-label">Order</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="order-label">${orderButtons}</div>
              <p class="kl-hint">${esc(orderHint())}</p>
            </div>
          </div>

          <div class="kl-row">
            <span id="count-label" class="kl-row-label">How many</span>
            <div class="kl-row-body">
              <div class="kl-seg kl-type-seg" role="group" aria-labelledby="count-label">${countButtons}</div>
            </div>
          </div>
        </div>

        ${
          poolCount === 0
            ? `<p class="kl-type-empty">Nothing in this pool right now. Pick another pool in TYPE or another deck in ANKI.</p>`
            : ''
        }

        ${startError ? `<p class="kl-alert kl-type-error" role="alert">${esc(startError)}</p>` : ''}

        <div class="kl-type-footer">
          <p class="kl-type-footer-hint">
            <span class="kl-kbd">Tab</span> reading · <span class="kl-kbd">Shift</span> meaning · either
            hint marks “Need to review”. Missed or hinted words return after ${prefs.retryDelayMin} min.
          </p>
          <button type="button" class="kl-btn kl-btn-primary kl-btn-lg kl-type-start" data-action="start" ${
            readyToStart ? '' : 'disabled'
          }>
            ${
              typeBuilding
                ? `${spinner(16)} Building session…`
                : `Start ${esc(prefs.mode)} · ${effectiveCount} card${effectiveCount === 1 ? '' : 's'}${icon('arrowRight', 16)}`
            }
          </button>
        </div>`;

    root.innerHTML = `<div class="kl-view kl-type-view">
      <div class="kl-shell kl-view-shell">
        <div class="kl-type-inner">
          <header class="kl-desk-head">
            <div class="kl-type-deck">
              <p class="kl-type-deck-kind">${prefs.backend === 'mock' ? 'Demo deck' : 'Anki deck'}</p>
              <h1 class="kl-type-deck-name">${esc(deck || 'No deck selected')}</h1>
              <p class="kl-type-status" role="status">${status}</p>
            </div>
            <button type="button" class="kl-btn kl-btn-sm kl-type-deck-btn" data-action="open-anki">${
              prefs.backend === 'mock' ? 'Change deck' : 'Deck &amp; mapping'
            }</button>
          </header>
          ${blockedHTML}

          <div class="kl-type-under">
            <p class="kl-type-under-note">Sessions log every attempt to your local history and mistake book.</p>
            <div class="kl-type-under-links">
              <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="open-config">${icon('sliders', 13)} Text &amp; timing</button>
              <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="open-mistakes">${icon('bookOpen', 13)} Mistake book</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;

    bind();
  }

  function bind(): void {
    const on = (selector: string, event: string, handler: (target: HTMLElement) => void) => {
      root.querySelectorAll<HTMLElement>(selector).forEach((element) => {
        element.addEventListener(event, () => handler(element));
      });
    };
    on('[data-action="source"]', 'click', (el) => applyPrefs({ source: el.dataset.value as CardSource }));
    on('[data-action="order"]', 'click', (el) => applyPrefs({ order: el.dataset.value as OrderMode }));
    on('[data-action="count"]', 'click', (el) => applyPrefs({ count: Number(el.dataset.value) }));
    on('[data-action="mode"]', 'click', (el) => applyPrefs({ mode: el.dataset.value as StudyMode }));
    on('[data-action="difficulty"]', 'click', (el) => applyPrefs({ difficulty: el.dataset.value as Difficulty }));
    on('[data-action="cardType"]', 'click', (el) => applyPrefs({ cardType: el.dataset.value as CardKind }));
    on('[data-action="retry"]', 'click', () => {
      void loadCounts();
    });
    on('[data-action="try-demo"]', 'click', () => applyPrefs({ backend: 'mock' }));
    on('[data-action="open-anki"]', 'click', () => ctx.go('anki'));
    on('[data-action="open-config"]', 'click', () => ctx.go('config'));
    on('[data-action="open-mistakes"]', 'click', () => ctx.go('mistakes'));
    on('[data-action="start"]', 'click', () => void handleStart());
  }

  function applyPrefs(patch: Partial<SavedPrefs>): void {
    const previousBackend = prefs.backend;
    prefs = updatePrefs(patch);
    startError = null;
    if (prefs.backend !== previousBackend) {
      counts = cloneCounts(countsCache.get(countsKey(prefs.backend, effectiveDeck())));
      loadError = null;
      void loadCounts();
    }
    render();
  }

  async function loadCounts(): Promise<void> {
    if (destroyed) return;
    const seq = ++loadSeq;
    const deck = effectiveDeck();
    const backend = prefs.backend;
    const key = countsKey(backend, deck);
    loadError = null;
    if (!deck) {
      counts = null;
      loading = false;
      render();
      return;
    }
    counts = cloneCounts(countsCache.get(key));
    loading = true;
    render();
    const src = getDeckSource(backend);
    if (backend === 'anki') src.clearCache?.();
    try {
      const lists = await Promise.all(SOURCES.map((entry) => src.listCards(deck, entry.value)));
      if (destroyed || seq !== loadSeq) return;
      const fresh: Partial<Record<CardSource, number>> = {
        whole: lists[0].length,
        'due-today': lists[1].length,
        'due-tomorrow': lists[2].length,
      };
      counts = fresh;
      countsCache.set(key, { ...fresh });
    } catch (cause) {
      if (destroyed || seq !== loadSeq) return;
      loadError = errorMessage(cause, 'Anki is not answering.');
    } finally {
      if (!destroyed && seq === loadSeq) {
        loading = false;
        render();
      }
    }
  }

  async function handleStart(): Promise<void> {
    if (destroyed || typeBuilding) return;
    const deck = effectiveDeck();
    const poolCount = counts ? counts[prefs.source] : undefined;
    const effectiveCount = poolCount === undefined ? prefs.count : Math.min(prefs.count, poolCount);
    const ankiNeedsDeck = prefs.backend === 'anki' && !deck;
    const offline = Boolean(loadError);
    const readyToStart = Boolean(deck) && counts !== null && !offline && !typeBuilding && effectiveCount > 0;
    if (!readyToStart || ankiNeedsDeck) return;
    startError = null;
    const config: SessionConfig = {
      backend: prefs.backend,
      deckName: deck,
      source: prefs.source,
      order: prefs.order,
      count: prefs.count,
      mode: prefs.mode,
      difficulty: prefs.difficulty,
      cardType: prefs.cardType,
      soundEnabled: false,
      soundProfile: 'auto',
      autoRevealAfter: 0,
      autoNextDelayMs: 0,
      retryDelayMs: prefs.retryDelayMin * 60_000,
      mappings: loadSavedMappings(),
    };
    const error = await ctx.startSession(config);
    if (destroyed) return;
    if (error) {
      startError = error;
      render();
    }
  }

  const onBuilding = () => {
    if (!destroyed) render();
  };
  buildingListeners.add(onBuilding);

  render();
  void loadCounts();

  return {
    destroy() {
      destroyed = true;
      loadSeq += 1;
      buildingListeners.delete(onBuilding);
      root.innerHTML = '';
    },
  };
}
