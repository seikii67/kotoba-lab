import type {
  Backend,
  CardKind,
  CardSource,
  Difficulty,
  OrderMode,
  SessionConfig,
  StatRecord,
  StudyCard,
} from '../types';
import { AnkiUnavailableError, getDeckSource } from '../lib/anki';
import { getAllStats } from '../lib/db';
import { isMistake, statKind, weaknessScore } from '../lib/grade';
import { buildSessionCards, filterDrillCardsForBackend, shuffle } from '../lib/session';
import {
  ankiSessionPoolKey,
  clearSessionSnapshot,
  deleteSessionCards,
  loadSessionCards,
  loadSessionSnapshotMeta,
  loadSessionSnapshotMetaAsync,
  mistakesSessionPoolKey,
  newSessionId,
  saveSessionCards,
  type SessionSnapshotMeta,
} from '../lib/sessionStore';
import {
  COUNT_CHOICES,
  activeProfileId,
  loadFullPrefs,
  loadSavedMappings,
  onPrefsChange,
  updatePrefs,
  type SavedPrefs,
} from '../lib/storage';
import { MOCK_DECK_NAME } from '../data/mockDeck';
import { esc, errorMessage, icon, spinner, type AppContext, type ViewHandle } from './helpers';
import { mountBoard, type BoardHandle } from './typing';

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

const MISTAKE_ORDERS: { value: OrderMode; label: string }[] = [
  { value: 'weak-first', label: 'Weak first' },
  { value: 'shuffle', label: 'Shuffle' },
  { value: 'deck-order', label: 'Most misses' },
];

const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'expert', label: 'Expert' },
];

const CARD_TYPES: { value: CardKind; label: string }[] = [
  { value: 'word', label: 'Word' },
  { value: 'sentence', label: 'Sentence' },
];

type MistakeKind = 'all' | CardKind;

const MISTAKE_KINDS: { value: MistakeKind; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'word', label: 'Word' },
  { value: 'sentence', label: 'Sentence' },
];

function difficultyHint(threshold: number): string {
  return `Normal +1 miss · Expert +${threshold} (whole threshold)`;
}

type PoolMode = 'anki' | 'mistakes';

interface AlertAction {
  action: string;
  label: string;
  value?: string;
  primary?: boolean;
}

interface AlertSpec {
  tone: 'offline' | 'error' | 'empty';
  title: string;
  body: string;
  detail?: string;
  actions: AlertAction[];
}

type StageState =
  | { kind: 'loading'; message: string }
  | { kind: 'alert'; alert: AlertSpec }
  | { kind: 'ready' };

/** Set by the Mistake Book view so the next mount of TYPE starts in the mistake pool. */
let pendingMistakePool = false;

export function requestMistakePool(): void {
  pendingMistakePool = true;
}

function effectiveDeck(prefs: SavedPrefs): string {
  return prefs.backend === 'mock' ? MOCK_DECK_NAME : prefs.deckName;
}

function formatCount(value: number): string {
  try {
    return new Intl.NumberFormat('en-US').format(value);
  } catch {
    return String(value);
  }
}

function isAbort(cause: unknown): boolean {
  if (!cause || typeof cause !== 'object') return false;
  const name = (cause as { name?: string }).name;
  return name === 'AbortError';
}

function sortMistakeRows(rows: StatRecord[], order: OrderMode, now: number): StatRecord[] {
  if (order === 'shuffle') return shuffle(rows, Math.random);
  const sorted = [...rows];
  if (order === 'weak-first') {
    sorted.sort(
      (a, b) =>
        weaknessScore(b, now) - weaknessScore(a, now) ||
        b.misses - a.misses ||
        (b.lastMissAt ?? 0) - (a.lastMissAt ?? 0) ||
        a.prompt.localeCompare(b.prompt),
    );
  } else {
    sorted.sort(
      (a, b) =>
        b.misses - a.misses ||
        (b.lastMissAt ?? 0) - (a.lastMissAt ?? 0) ||
        a.prompt.localeCompare(b.prompt),
    );
  }
  return sorted;
}

function alertButton(item: AlertAction): string {
  const cls = item.primary ? 'kl-btn kl-btn-primary tt-alert-btn' : 'kl-btn tt-alert-btn';
  const valueAttr = item.value !== undefined ? ` data-value="${esc(item.value)}"` : '';
  return `<button type="button" class="${cls}" data-action="${esc(item.action)}"${valueAttr}>${esc(item.label)}</button>`;
}

export function mountType(root: HTMLElement, ctx: AppContext): ViewHandle {
  let destroyed = false;
  const profileId = activeProfileId();
  let prefs: SavedPrefs = loadFullPrefs();
  const bootSnapshot = loadSessionSnapshotMeta(profileId);
  let poolMode: PoolMode;
  if (pendingMistakePool) {
    poolMode = 'mistakes';
    pendingMistakePool = false;
  } else if (bootSnapshot) {
    poolMode = bootSnapshot.poolMode;
  } else {
    poolMode = 'anki';
  }
  let mistakeKind: MistakeKind =
    poolMode === 'mistakes' && bootSnapshot?.poolMode === 'mistakes' ? bootSnapshot.mistakeKind : 'all';
  let mistakeCount = 0;

  let board: BoardHandle | null = null;
  let controller: AbortController | null = null;
  let loadSeq = 0;
  let countsSeq = 0;
  let counts: Partial<Record<CardSource, number>> | null = null;
  let countsKey = '';
  let offlineError: string | null = null;
  let statusText = '';
  let stageState: StageState = { kind: 'loading', message: 'Loading…' };

  root.innerHTML = `<div class="tt-page">
    <div class="tt-shell">
      <header class="tt-head">
        <div class="tt-head-row">
          <div class="tt-tabs" role="group" aria-label="Card pool">
            <button type="button" class="tt-tab" data-action="mode" data-value="anki">Anki</button>
            <button type="button" class="tt-tab" data-action="mode" data-value="mistakes">Mistake Book <span class="tt-tab-count" data-mistake-count>0</span></button>
          </div>
          <div class="tt-head-tools">
            <button type="button" class="tt-tool" data-action="reload" title="Reload cards" aria-label="Reload cards">${icon('refresh', 15)}</button>
            <button type="button" class="tt-tool" data-action="open-anki" title="Deck and field mapping" aria-label="Deck and field mapping">${icon('layers', 15)}</button>
            <button type="button" class="tt-tool" data-action="open-config" title="Typing settings (Ctrl K)" aria-label="Open typing settings">${icon('sliders', 15)}</button>
          </div>
        </div>
        <div class="tt-head-meta">
          <span class="tt-deck-kind"></span>
          <span class="tt-deck-name"></span>
          <span class="tt-status" role="status" aria-live="polite"></span>
        </div>
      </header>
      <div class="tt-chips" data-chips></div>
      <p class="tt-book-note" data-book-note hidden></p>
      <div class="tt-stage" id="tt-stage"></div>
    </div>
  </div>`;

  const stageEl = root.querySelector<HTMLElement>('#tt-stage') as HTMLElement;
  const chipsEl = root.querySelector<HTMLElement>('[data-chips]') as HTMLElement;
  const bookNoteEl = root.querySelector<HTMLElement>('[data-book-note]') as HTMLElement;
  const kindEl = root.querySelector<HTMLElement>('.tt-deck-kind') as HTMLElement;
  const nameEl = root.querySelector<HTMLElement>('.tt-deck-name') as HTMLElement;
  const statusEl = root.querySelector<HTMLElement>('.tt-status') as HTMLElement;
  const tabAnki = root.querySelector<HTMLElement>('.tt-tab[data-value="anki"]') as HTMLElement;
  const tabMistakes = root.querySelector<HTMLElement>('.tt-tab[data-value="mistakes"]') as HTMLElement;

  /* ------------------------------------------------------------- shell sync */

  function chip(action: string, value: string, label: string, active: boolean, extra = ''): string {
    return `<button type="button" class="tt-chip${active ? ' is-active' : ''}" data-action="${esc(action)}" data-value="${esc(value)}" aria-pressed="${active}">${esc(label)}${extra}</button>`;
  }

  function group(label: string, inner: string, hint = ''): string {
    return `<div class="tt-chip-group"><span class="tt-chip-label">${esc(label)}</span><div class="tt-chip-row" role="group" aria-label="${esc(label)}">${inner}</div>${hint}</div>`;
  }

  function countChip(value: number, label: string, active: boolean): string {
    return chip('count', String(value), label, active);
  }

  function chipsHTML(): string {
    const parts: string[] = [];
    if (poolMode === 'anki') {
      const poolChips = SOURCES.map((source) => {
        const count = counts?.[source.value];
        const suffix = `<span class="tt-chip-count">${count === undefined ? '…' : esc(formatCount(count))}</span>`;
        return chip('source', source.value, source.label, prefs.source === source.value, suffix);
      }).join('');
      parts.push(group('Pool', poolChips));

      const choices = COUNT_CHOICES as readonly number[];
      const countChips: string[] = [];
      if (prefs.count > 0 && !choices.includes(prefs.count)) {
        countChips.push(countChip(prefs.count, String(prefs.count), true));
      }
      for (const n of choices) countChips.push(countChip(n, String(n), prefs.count === n));
      countChips.push(countChip(0, 'Max', prefs.count === 0));
      parts.push(group('How many', countChips.join('')));

      parts.push(
        group(
          'Order',
          ORDERS.map((order) => chip('order', order.value, order.label, prefs.order === order.value)).join(''),
        ),
      );
      parts.push(
        group(
          'Type',
          CARD_TYPES.map((type) => chip('cardType', type.value, type.label, prefs.cardType === type.value)).join(''),
        ),
      );
    } else {
      parts.push(
        group(
          'Order',
          MISTAKE_ORDERS.map((order) => chip('order', order.value, order.label, prefs.order === order.value)).join(''),
        ),
      );
      parts.push(
        group(
          'Type',
          MISTAKE_KINDS.map((kind) =>
            chip('mistake-kind', kind.value, kind.label, mistakeKind === kind.value),
          ).join(''),
        ),
      );
    }
    parts.push(
      group(
        'Level',
        DIFFICULTIES.map((level) =>
          chip('difficulty', level.value, level.label, prefs.difficulty === level.value),
        ).join(''),
        `<span class="tt-chip-hint">${esc(difficultyHint(prefs.mistakeThreshold))}</span>`,
      ),
    );
    return parts.join('');
  }

  function updateBookNote(): void {
    if (poolMode !== 'mistakes') {
      bookNoteEl.hidden = true;
      bookNoteEl.innerHTML = '';
      return;
    }
    const threshold = prefs.mistakeThreshold;
    bookNoteEl.hidden = false;
    bookNoteEl.innerHTML = `<span class="tt-book-note-text">Mistake Book shows words with at least ${threshold} cumulative miss${threshold === 1 ? '' : 'es'}. Each wrong key adds 1 miss on Normal and ${threshold} on Expert.</span><button type="button" class="tt-book-back" data-action="mode" data-value="anki">Back to deck pool</button>`;
  }

  function syncShell(): void {
    if (destroyed) return;
    tabAnki.classList.toggle('is-active', poolMode === 'anki');
    tabAnki.setAttribute('aria-pressed', String(poolMode === 'anki'));
    tabMistakes.classList.toggle('is-active', poolMode === 'mistakes');
    tabMistakes.setAttribute('aria-pressed', String(poolMode === 'mistakes'));
    const countEl = tabMistakes.querySelector<HTMLElement>('[data-mistake-count]');
    if (countEl) countEl.textContent = String(mistakeCount);

    kindEl.textContent = poolMode === 'anki' ? (prefs.backend === 'mock' ? 'Demo deck' : 'Anki deck') : 'Mistake Book';
    nameEl.textContent = poolMode === 'anki' ? effectiveDeck(prefs) || 'No deck selected' : 'Review pool';
    const showOffline = Boolean(offlineError) && stageState.kind !== 'loading';
    statusEl.textContent = showOffline ? 'Anki offline' : statusText;
    chipsEl.innerHTML = chipsHTML();
    updateBookNote();
  }

  function setMistakeCount(count: number): void {
    mistakeCount = Math.max(0, count);
    const countEl = tabMistakes.querySelector<HTMLElement>('[data-mistake-count]');
    if (countEl) countEl.textContent = String(mistakeCount);
  }

  function setStatus(text: string): void {
    statusText = text;
    const showOffline = Boolean(offlineError) && stageState.kind !== 'loading';
    statusEl.textContent = showOffline ? 'Anki offline' : statusText;
  }

  /* ------------------------------------------------------------ stage render */

  function renderStage(): void {
    if (destroyed) return;
    if (stageState.kind === 'loading') {
      stageEl.innerHTML = `<div class="tt-state tt-loading" role="status">${spinner(18)}<span>${esc(stageState.message)}</span></div>`;
      return;
    }
    if (stageState.kind === 'alert') {
      const alert = stageState.alert;
      stageEl.innerHTML = `<div class="tt-state tt-alert tt-alert-${alert.tone}" role="alert">
        <h2 class="tt-alert-title">${esc(alert.title)}</h2>
        <p class="tt-alert-body">${esc(alert.body)}</p>
        ${alert.detail ? `<p class="tt-alert-detail">${esc(alert.detail)}</p>` : ''}
        <div class="tt-alert-actions">${alert.actions.map(alertButton).join('')}</div>
      </div>`;
    }
  }

  function destroyBoard(keepSnapshot = true): void {
    if (board) {
      try {
        board.destroy({ keepSnapshot });
      } catch (error) {
        console.error('Board cleanup failed', error);
      }
      board = null;
    }
    stageEl.innerHTML = '';
  }

  function isCurrent(seq: number): boolean {
    return !destroyed && seq === loadSeq;
  }

  function currentPoolKey(): string {
    const deck = effectiveDeck(prefs);
    if (poolMode === 'mistakes') {
      return mistakesSessionPoolKey(
        profileId,
        { backend: prefs.backend, deckName: deck, order: prefs.order },
        mistakeKind,
      );
    }
    return ankiSessionPoolKey(profileId, {
      backend: prefs.backend,
      deckName: deck,
      source: prefs.source,
      order: prefs.order,
      count: prefs.count,
      cardType: prefs.cardType,
    });
  }

  /** Remove any saved session snapshot for this profile. */
  function discardSnapshot(): void {
    const snapshot = loadSessionSnapshotMeta(profileId);
    if (snapshot) clearSessionSnapshot(profileId, snapshot.sessionId);
  }

  async function resolveSnapshot(): Promise<SessionSnapshotMeta | null> {
    const sync = loadSessionSnapshotMeta(profileId);
    if (sync) return sync;
    try {
      return await loadSessionSnapshotMetaAsync(profileId);
    } catch {
      return null;
    }
  }

  /** Restored sessions keep the current difficulty, mistake threshold and field mappings. */
  function restoredConfig(snapshot: SessionSnapshotMeta): SessionConfig {
    return {
      ...snapshot.config,
      difficulty: prefs.difficulty,
      mistakeThreshold: prefs.mistakeThreshold,
      mappings: loadSavedMappings(),
    };
  }

  async function tryRestoreBoard(
    signal: AbortSignal,
    seq: number,
    snapshot: SessionSnapshotMeta | null,
  ): Promise<'restored' | 'fresh' | 'stop'> {
    if (!snapshot) return 'fresh';
    if (!isCurrent(seq) || signal.aborted) return 'stop';
    if (
      snapshot.profileId !== profileId ||
      snapshot.poolMode !== poolMode ||
      snapshot.poolKey !== currentPoolKey()
    ) {
      clearSessionSnapshot(profileId, snapshot.sessionId);
      return 'fresh';
    }
    const cards = await loadSessionCards(profileId, snapshot.sessionId);
    if (!isCurrent(seq) || signal.aborted) return 'stop';
    if (!cards || cards.length === 0) {
      clearSessionSnapshot(profileId, snapshot.sessionId);
      return 'fresh';
    }
    let allStats: StatRecord[] = [];
    try {
      allStats = await getAllStats();
    } catch {
      allStats = [];
    }
    if (!isCurrent(seq) || signal.aborted) return 'stop';
    const config = restoredConfig(snapshot);
    setMistakeCount(allStats.filter((stat) => isMistake(stat, config.mistakeThreshold)).length);
    mountStage(cards, config, allStats, snapshot.sessionId, snapshot);
    return 'restored';
  }

  async function mountFresh(
    cards: StudyCard[],
    config: SessionConfig,
    allStats: StatRecord[],
    signal: AbortSignal,
    seq: number,
  ): Promise<void> {
    if (!isCurrent(seq) || signal.aborted) return;
    const sessionId = newSessionId();
    clearSessionSnapshot(profileId);
    try {
      await saveSessionCards(profileId, sessionId, cards);
    } catch (cause) {
      console.warn('Could not persist session cards', cause);
    }
    if (!isCurrent(seq) || signal.aborted) {
      deleteSessionCards(profileId, sessionId);
      return;
    }
    mountStage(cards, config, allStats, sessionId, null);
  }

  /* --------------------------------------------------------------- loading */

  async function loadCounts(): Promise<void> {
    const seq = ++countsSeq;
    const backend = prefs.backend;
    const deck = effectiveDeck(prefs);
    const key = `${backend}|${deck}`;
    if (!deck) {
      counts = null;
      countsKey = '';
      return;
    }
    if (countsKey !== key) {
      counts = null;
      countsKey = key;
    }
    const source = getDeckSource(backend);
    try {
      const results = await Promise.all(SOURCES.map((entry) => source.listCards(deck, entry.value)));
      if (destroyed || seq !== countsSeq) return;
      const next: Partial<Record<CardSource, number>> = {};
      SOURCES.forEach((entry, index) => {
        next[entry.value] = results[index]?.length ?? 0;
      });
      counts = next;
      countsKey = key;
      if (offlineError) {
        offlineError = null;
      }
      if (poolMode === 'anki') syncShell();
    } catch (cause) {
      if (destroyed || seq !== countsSeq) return;
      offlineError = errorMessage(cause, 'Anki is not answering.');
      if (poolMode === 'anki') setStatus(statusText);
    }
  }

  function offlineAlert(cause: unknown): AlertSpec {
    return {
      tone: 'offline',
      title: 'Anki is not answering',
      body: errorMessage(cause, 'Anki is not answering. Open the Anki desktop app with AnkiConnect installed, then retry.'),
      actions: [
        { action: 'retry', label: 'Retry connection', primary: true },
        { action: 'try-demo', label: 'Try demo deck' },
        { action: 'open-anki', label: 'Open ANKI' },
      ],
    };
  }

  function genericErrorAlert(cause: unknown): AlertSpec {
    return {
      tone: 'error',
      title: 'Could not load these cards',
      body: 'Something went wrong while building the typing board.',
      detail: errorMessage(cause, 'Unknown error'),
      actions: [
        { action: 'retry', label: 'Retry', primary: true },
        { action: 'open-anki', label: 'Open ANKI' },
        { action: 'try-demo', label: 'Try demo deck' },
      ],
    };
  }

  function emptyPoolAlert(cardType: CardKind, source: CardSource): AlertSpec {
    const actions: AlertAction[] = [];
    if (source !== 'whole') {
      actions.push({ action: 'try-whole', label: 'Load whole deck', primary: true });
    }
    actions.push({ action: 'open-anki', label: 'Open ANKI', primary: actions.length === 0 });
    return {
      tone: 'empty',
      title: 'No typable cards in this pool',
      body:
        cardType === 'sentence'
          ? 'No typable sentences in this pool. Check the sentence field in Field mapping, try another pool, or load the whole deck.'
          : 'No typable kanji cards in this pool. A card needs a kanji prompt and a reading or furigana field that parses as kana. Try another pool, check the field mapping, or load the whole deck.',
      actions,
    };
  }

  function mountStage(
    cards: StudyCard[],
    config: SessionConfig,
    allStats: StatRecord[],
    sessionId: string,
    restore: SessionSnapshotMeta | null,
  ): void {
    stageEl.innerHTML = '';
    stageState = { kind: 'ready' };
    statusText = `${cards.length} card${cards.length === 1 ? '' : 's'} loaded · endless cycles`;
    const mounted = mountBoard(stageEl, {
      cards,
      config,
      initialStats: allStats,
      sessionId,
      profileId,
      poolKey: currentPoolKey(),
      poolMode,
      mistakeKind: poolMode === 'mistakes' ? mistakeKind : 'all',
      restore,
      onFinish: (summary) => {
        if (destroyed) return;
        const latest = loadFullPrefs();
        ctx.finishSession(summary, {
          ...config,
          difficulty: latest.difficulty,
          mistakeThreshold: latest.mistakeThreshold,
          mappings: loadSavedMappings(),
        });
      },
      onMistakeCount: (count) => {
        if (destroyed) return;
        if (count !== mistakeCount) updateMistakeCount(count);
      },
    });
    board = mounted;
    syncShell();
    mounted.focus();
  }

  function updateMistakeCount(count: number): void {
    setMistakeCount(count);
  }

  function progressMessage(loaded: number, total: number, count: number): string {
    if (total <= 0) return 'Loading…';
    const target = count <= 0 ? total : Math.min(total, count);
    if (target <= 0) return 'Loading…';
    return `Loading… ${Math.min(loaded, target)} / ${target}`;
  }

  async function loadAnkiBoard(
    signal: AbortSignal,
    seq: number,
    snapshot: SessionSnapshotMeta | null,
  ): Promise<void> {
    const backend = prefs.backend;
    const deck = effectiveDeck(prefs);
    if (backend === 'anki' && !deck) {
      if (snapshot) clearSessionSnapshot(profileId, snapshot.sessionId);
      stageState = {
        kind: 'alert',
        alert: {
          tone: 'error',
          title: 'No deck selected',
          body: 'Pick an Anki deck on the ANKI page first, or try the demo deck to start typing right away.',
          actions: [
            { action: 'open-anki', label: 'Open ANKI', primary: true },
            { action: 'try-demo', label: 'Try demo deck' },
          ],
        },
      };
      statusText = 'No deck selected';
      syncShell();
      renderStage();
      return;
    }

    const restored = await tryRestoreBoard(signal, seq, snapshot);
    if (restored !== 'fresh') return;

    let allStats: StatRecord[] = [];
    try {
      allStats = await getAllStats();
    } catch {
      allStats = [];
    }
    if (!isCurrent(seq)) return;
    setMistakeCount(allStats.filter((stat) => isMistake(stat, prefs.mistakeThreshold)).length);

    const config: SessionConfig = {
      backend,
      deckName: deck,
      source: prefs.source,
      order: prefs.order,
      count: prefs.count,
      difficulty: prefs.difficulty,
      cardType: prefs.cardType,
      mistakeThreshold: prefs.mistakeThreshold,
      mappings: loadSavedMappings(),
    };

    let cards: StudyCard[] = [];
    try {
      const source = getDeckSource(backend);
      cards = await buildSessionCards(source, config, allStats, Date.now(), Math.random, {
        signal,
        onProgress: (loaded, _examined, total) => {
          if (!isCurrent(seq)) return;
          const message = progressMessage(loaded, total, config.count);
          stageState = { kind: 'loading', message };
          setStatus(message);
          renderStage();
        },
      });
    } catch (cause) {
      if (!isCurrent(seq) || isAbort(cause)) return;
      console.error('Could not build the typing board', cause);
      if (cause instanceof AnkiUnavailableError) {
        offlineError = errorMessage(cause, 'Anki is not answering.');
        statusText = 'Anki offline';
        stageState = { kind: 'alert', alert: offlineAlert(cause) };
      } else {
        statusText = 'Could not load cards';
        stageState = { kind: 'alert', alert: genericErrorAlert(cause) };
      }
      syncShell();
      renderStage();
      return;
    }
    if (!isCurrent(seq)) return;

    if (cards.length === 0) {
      statusText = 'No cards loaded';
      stageState = { kind: 'alert', alert: emptyPoolAlert(config.cardType, config.source) };
      syncShell();
      renderStage();
      return;
    }

    await mountFresh(cards, config, allStats, signal, seq);
  }

  async function loadMistakeBoard(
    signal: AbortSignal,
    seq: number,
    snapshot: SessionSnapshotMeta | null,
  ): Promise<void> {
    const restored = await tryRestoreBoard(signal, seq, snapshot);
    if (restored !== 'fresh') return;

    let allStats: StatRecord[] = [];
    try {
      allStats = await getAllStats();
    } catch (cause) {
      if (!isCurrent(seq)) return;
      statusText = 'Could not read local history';
      stageState = {
        kind: 'alert',
        alert: {
          tone: 'error',
          title: 'Could not read local history',
          body: 'The Mistake Book is stored in this browser and could not be read.',
          detail: errorMessage(cause, 'Unknown error'),
          actions: [{ action: 'retry', label: 'Retry', primary: true }],
        },
      };
      syncShell();
      renderStage();
      return;
    }
    if (!isCurrent(seq)) return;

    const backend = prefs.backend;
    const threshold = prefs.mistakeThreshold;
    const rowsAll = allStats.filter((stat) => isMistake(stat, threshold));
    setMistakeCount(rowsAll.length);

    if (rowsAll.length === 0) {
      statusText = 'No Mistake Book words yet';
      stageState = {
        kind: 'alert',
        alert: {
          tone: 'empty',
          title: 'No Mistake Book words yet',
          body: `Words join the Mistake Book once their cumulative misses reach ${threshold}. A wrong key adds 1 miss on Normal and ${threshold} on Expert.`,
          actions: [
            { action: 'mode', value: 'anki', label: 'Back to deck pool', primary: true },
            { action: 'open-config', label: 'Open Config' },
          ],
        },
      };
      syncShell();
      renderStage();
      return;
    }

    const rowsKind = mistakeKind === 'all' ? rowsAll : rowsAll.filter((stat) => statKind(stat) === mistakeKind);
    if (rowsKind.length === 0) {
      statusText = 'No matching Mistake Book words';
      stageState = {
        kind: 'alert',
        alert: {
          tone: 'empty',
          title: 'No matching Mistake Book words',
          body: `The Mistake Book has ${rowsAll.length} word${rowsAll.length === 1 ? '' : 's'}, but none of type ${mistakeKind === 'word' ? 'Word' : 'Sentence'}. Switch Type to All, or head back to the deck pool.`,
          actions: [
            { action: 'mode', value: 'anki', label: 'Back to deck pool', primary: true },
            { action: 'open-config', label: 'Open Config' },
          ],
        },
      };
      syncShell();
      renderStage();
      return;
    }

    const sorted = sortMistakeRows(rowsKind, prefs.order, Date.now());
    const usable = filterDrillCardsForBackend(backend, sorted);
    if (usable.length === 0) {
      statusText = 'No usable Mistake Book cards';
      stageState = {
        kind: 'alert',
        alert: {
          tone: 'empty',
          title: 'Only demo-deck rows here',
          body: 'These Mistake Book rows come from the demo deck, so Anki cannot load them. Switch to the demo deck to review them.',
          actions: [
            { action: 'try-demo', label: 'Try demo deck', primary: true },
            { action: 'mode', value: 'anki', label: 'Back to deck pool' },
            { action: 'open-anki', label: 'Open ANKI' },
          ],
        },
      };
      syncShell();
      renderStage();
      return;
    }

    const drillCardKinds: Record<number, CardKind> = {};
    for (const row of usable) drillCardKinds[row.cardId] = statKind(row);
    const config: SessionConfig = {
      backend,
      deckName: backend === 'mock' ? MOCK_DECK_NAME : prefs.deckName,
      source: prefs.source,
      order: prefs.order,
      count: usable.length,
      difficulty: prefs.difficulty,
      cardType: statKind(usable[0]),
      mistakeThreshold: threshold,
      mistakeBook: true,
      drillCardIds: usable.map((row) => row.cardId),
      drillCardKinds,
      mappings: loadSavedMappings(),
    };

    let cards: StudyCard[] = [];
    try {
      const source = getDeckSource(backend);
      cards = await buildSessionCards(source, config, allStats, Date.now(), Math.random, {
        signal,
        onProgress: (loaded, _examined, total) => {
          if (!isCurrent(seq)) return;
          const message = progressMessage(loaded, total, usable.length);
          stageState = { kind: 'loading', message };
          setStatus(message);
          renderStage();
        },
      });
    } catch (cause) {
      if (!isCurrent(seq) || isAbort(cause)) return;
      console.error('Could not build the typing board', cause);
      if (cause instanceof AnkiUnavailableError) {
        offlineError = errorMessage(cause, 'Anki is not answering.');
        statusText = 'Anki offline';
        stageState = { kind: 'alert', alert: offlineAlert(cause) };
      } else {
        statusText = 'Could not load Mistake Book cards';
        stageState = { kind: 'alert', alert: genericErrorAlert(cause) };
      }
      syncShell();
      renderStage();
      return;
    }
    if (!isCurrent(seq)) return;

    if (cards.length === 0) {
      statusText = 'Could not load Mistake Book cards';
      stageState = {
        kind: 'alert',
        alert: {
          tone: 'empty',
          title: 'Could not load Mistake Book cards',
          body: 'Anki returned no usable cards for these rows. Refresh the book, or review from the deck pool instead.',
          actions: [
            { action: 'retry', label: 'Refresh', primary: true },
            { action: 'open-anki', label: 'Open ANKI' },
            { action: 'mode', value: 'anki', label: 'Back to deck pool' },
          ],
        },
      };
      syncShell();
      renderStage();
      return;
    }

    await mountFresh(cards, config, allStats, signal, seq);
  }

  async function reloadAll(): Promise<void> {
    if (destroyed) return;
    controller?.abort();
    controller = null;
    loadSeq += 1;
    countsSeq += 1;
    destroyBoard(false);
    discardSnapshot();
    counts = null;
    countsKey = '';
    offlineError = null;
    stageState = { kind: 'loading', message: 'Reloading cards…' };
    statusText = 'Reloading cards…';
    syncShell();
    renderStage();
    try {
      await getDeckSource(prefs.backend).clearCache?.();
    } catch (cause) {
      console.warn('Could not clear the card cache', cause);
    }
    if (destroyed) return;
    if (poolMode === 'anki') void loadCounts();
    await loadBoard({ fresh: true });
  }

  async function loadBoard(options?: { fresh?: boolean }): Promise<void> {
    if (destroyed) return;
    const fresh = Boolean(options?.fresh);
    controller?.abort();
    const ac = new AbortController();
    controller = ac;
    const seq = ++loadSeq;
    destroyBoard(!fresh);
    if (fresh) discardSnapshot();
    offlineError = null;
    const poolKey = currentPoolKey();
    let snapshot: SessionSnapshotMeta | null = null;
    if (!fresh) {
      const candidate = await resolveSnapshot();
      if (!isCurrent(seq) || ac.signal.aborted) return;
      if (candidate) {
        if (
          candidate.profileId === profileId &&
          candidate.poolMode === poolMode &&
          candidate.poolKey === poolKey
        ) {
          snapshot = candidate;
        } else {
          clearSessionSnapshot(profileId, candidate.sessionId);
        }
      }
    }
    const restoring = snapshot !== null;
    const checking = !restoring && poolMode === 'anki' && prefs.backend === 'anki';
    const message = restoring ? 'Restoring board…' : checking ? 'Checking Anki…' : 'Loading…';
    stageState = { kind: 'loading', message };
    statusText = message;
    syncShell();
    renderStage();
    if (poolMode === 'anki') await loadAnkiBoard(ac.signal, seq, snapshot);
    else await loadMistakeBoard(ac.signal, seq, snapshot);
  }

  /* ------------------------------------------------------------- actions */

  function blurActive(): void {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      active.id !== 'tt-mobile-input' &&
      root.contains(active)
    ) {
      active.blur();
    }
  }

  function handleAction(action: string, value: string): void {
    switch (action) {
      case 'mode': {
        if (value !== 'anki' && value !== 'mistakes') return;
        poolMode = value;
        offlineError = null;
        statusText = '';
        if (poolMode === 'anki' && !counts) {
          void loadCounts();
        }
        syncShell();
        void loadBoard();
        break;
      }
      case 'source': {
        if (value !== 'whole' && value !== 'due-today' && value !== 'due-tomorrow') return;
        if (prefs.source === value) return;
        updatePrefs({ source: value });
        break;
      }
      case 'order': {
        if (value !== 'weak-first' && value !== 'shuffle' && value !== 'deck-order') return;
        if (prefs.order === value) {
          // Clicking Shuffle again reshuffles into a fresh session.
          if (value === 'shuffle') void loadBoard({ fresh: true });
          return;
        }
        updatePrefs({ order: value });
        break;
      }
      case 'count': {
        const count = Number(value);
        if (!Number.isInteger(count) || count < 0) return;
        if (prefs.count === count) return;
        updatePrefs({ count });
        break;
      }
      case 'difficulty': {
        if (value !== 'normal' && value !== 'expert') return;
        if (prefs.difficulty === value) return;
        updatePrefs({ difficulty: value });
        break;
      }
      case 'cardType': {
        if (value !== 'word' && value !== 'sentence') return;
        if (prefs.cardType === value) return;
        updatePrefs({ cardType: value });
        break;
      }
      case 'mistake-kind': {
        if (value !== 'all' && value !== 'word' && value !== 'sentence') return;
        if (mistakeKind === value) return;
        mistakeKind = value;
        syncShell();
        void loadBoard();
        break;
      }
      case 'reload': {
        void reloadAll();
        break;
      }
      case 'retry': {
        counts = null;
        countsKey = '';
        offlineError = null;
        if (poolMode === 'anki') void loadCounts();
        void loadBoard();
        break;
      }
      case 'try-demo': {
        if (prefs.backend === 'mock') return;
        updatePrefs({ backend: 'mock' });
        break;
      }
      case 'try-whole': {
        if (prefs.source === 'whole') return;
        updatePrefs({ source: 'whole' });
        break;
      }
      case 'open-anki': {
        ctx.go('anki');
        break;
      }
      case 'open-config': {
        ctx.go('config');
        break;
      }
      default:
        break;
    }
  }

  function onRootClick(event: MouseEvent): void {
    if (destroyed) return;
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
    if (!target || !root.contains(target)) return;
    if (target instanceof HTMLButtonElement && target.disabled) return;
    handleAction(target.dataset.action || '', target.dataset.value || '');
    blurActive();
  }

  function handlePrefsChange(next: SavedPrefs): void {
    if (destroyed) return;
    const prev = prefs;
    prefs = next;
    const prevDeck = effectiveDeck(prev);
    const nextDeck = effectiveDeck(next);
    const deckChanged = prevDeck !== nextDeck || prev.backend !== next.backend;
    const backendChanged = prev.backend !== next.backend;

    if (deckChanged) {
      counts = null;
      countsKey = '';
      offlineError = null;
    }
    if (prev.difficulty !== next.difficulty) {
      board?.setDifficulty(next.difficulty);
    }
    if (prev.mistakeThreshold !== next.mistakeThreshold) {
      board?.setThreshold(next.mistakeThreshold);
    }
    if (poolMode === 'anki' && deckChanged) {
      void loadCounts();
    }

    let reload = false;
    if (poolMode === 'anki') {
      reload =
        deckChanged ||
        prev.source !== next.source ||
        prev.count !== next.count ||
        prev.cardType !== next.cardType ||
        prev.order !== next.order;
    } else {
      reload = backendChanged || prev.order !== next.order;
    }
    if (reload) offlineError = null;
    syncShell();
    if (reload) void loadBoard();
  }

  const unsubscribePrefs = onPrefsChange(handlePrefsChange);
  root.addEventListener('click', onRootClick);

  syncShell();
  renderStage();
  if (poolMode === 'anki' && effectiveDeck(prefs)) {
    void loadCounts();
  }
  void loadBoard();

  return {
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      loadSeq += 1;
      countsSeq += 1;
      controller?.abort();
      controller = null;
      unsubscribePrefs();
      root.removeEventListener('click', onRootClick);
      destroyBoard();
      root.innerHTML = '';
    },
  };
}
