import type {
  CardKind,
  CardSource,
  Difficulty,
  OrderMode,
  SessionConfig,
  StatRecord,
  StudyCard,
} from '../types';
import { getDeckSource } from '../lib/anki';
import { readSnapshotMeta, type SessionSnapshotMeta } from '../lib/snapshot';
import {
  COUNT_CHOICES,
  activeProfileId,
  loadFullPrefs,
  onPrefsChange,
  updatePrefs,
  type SavedPrefs,
} from '../lib/storage';
import { esc, errorMessage, icon, spinner, type AppContext, type ViewHandle } from './helpers';
import {
  loadBoardData,
  type AlertAction,
  type AlertSpec,
} from './boardLoader';
import {
  effectiveDeck,
  latestSessionConfig,
  type SessionScope,
} from './sessionFlow';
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

type StageState =
  | { kind: 'loading'; message: string }
  | { kind: 'alert'; alert: AlertSpec }
  | { kind: 'ready' };

/** Set by the Mistake Book view so the next mount of TYPE starts in the mistake pool. */
let pendingMistakePool = false;

export function requestMistakePool(): void {
  pendingMistakePool = true;
}

function formatCount(value: number): string {
  try {
    return new Intl.NumberFormat('en-US').format(value);
  } catch {
    return String(value);
  }
}

function alertButton(item: AlertAction): string {
  const cls = item.primary ? 'kl-btn kl-btn-primary tt-alert-btn' : 'kl-btn tt-alert-btn';
  const valueAttr = item.value !== undefined ? ` data-value="${esc(item.value)}"` : '';
  return `<button type="button" class="${cls}" data-action="${esc(item.action)}"${valueAttr}>${esc(item.label)}</button>`;
}

export function mountType(root: HTMLElement, ctx: AppContext): ViewHandle {
  let destroyed = false;
  let booting = true;
  const queuedActions: { action: string; value: string }[] = [];
  const profileId = activeProfileId();
  let prefs: SavedPrefs = loadFullPrefs();
  let poolMode: PoolMode = 'anki';
  let mistakeKind: MistakeKind = 'all';
  let mistakeCount = 0;
  let sessionOpen = false;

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
      <h1 class="kl-sr-only">Live typing board</h1>
      <header class="tt-head">
        <div class="tt-head-row">
          <div class="tt-tabs" role="group" aria-label="Card pool">
            <button type="button" class="tt-tab" data-action="mode" data-value="anki">Deck pool</button>
            <button type="button" class="tt-tab" data-action="mode" data-value="mistakes">Mistake pool <span class="tt-tab-count" data-mistake-count>0</span></button>
          </div>
          <div class="tt-head-tools">
            <button type="button" class="tt-tool" data-action="reload" title="Reload cards" aria-label="Reload cards">${icon('refresh', 15)}</button>
            <button type="button" class="tt-tool tt-session-toggle" data-action="toggle-session" aria-expanded="false" aria-controls="tt-session-panel">Session ${icon('chevronDown', 14)}</button>
          </div>
        </div>
        <div class="tt-head-meta">
          <span class="tt-deck-kind"></span>
          <span class="tt-deck-name"></span>
          <span class="tt-status" role="status" aria-live="polite"></span>
        </div>
        <div class="tt-session-pop" id="tt-session-panel" data-session-panel hidden>
          <p class="tt-session-summary" data-session-summary></p>
          <div class="tt-chips" data-chips></div>
          <div class="tt-shortcuts" aria-label="Shortcuts">
            <span class="tt-shortcut"><kbd class="tt-key">TAB</kbd> Romaji readings</span>
            <span class="tt-shortcut"><kbd class="tt-key">SHIFT</kbd> Toggle meanings</span>
            <span class="tt-shortcut"><kbd class="tt-key">CLICK</kbd> Toggle meaning</span>
            <span class="tt-shortcut"><kbd class="tt-key">CTRL + ENTER</kbd> End test</span>
            <span class="tt-shortcut"><kbd class="tt-key">ESC</kbd> Show UI</span>
          </div>
        </div>
      </header>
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
  const sessionPanelEl = root.querySelector<HTMLElement>('[data-session-panel]') as HTMLElement;
  const sessionSummaryEl = root.querySelector<HTMLElement>('[data-session-summary]') as HTMLElement;
  const sessionToggleEl = root.querySelector<HTMLButtonElement>('.tt-session-toggle') as HTMLButtonElement;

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

  function labelFor<T extends string>(items: readonly { value: T; label: string }[], value: T): string {
    return items.find((item) => item.value === value)?.label ?? value;
  }

  function sessionSummary(): string {
    const difficulty = labelFor(DIFFICULTIES, prefs.difficulty);
    if (poolMode === 'anki') {
      const source = labelFor(SOURCES, prefs.source);
      const count = prefs.count === 0 ? 'Max cards' : `${formatCount(prefs.count)} card${prefs.count === 1 ? '' : 's'}`;
      const order = labelFor(ORDERS, prefs.order);
      const cardType = labelFor(CARD_TYPES, prefs.cardType);
      return `${source} · ${count} · ${order} · ${cardType} · ${difficulty}`;
    }
    const order = labelFor(MISTAKE_ORDERS, prefs.order);
    const kind = labelFor(MISTAKE_KINDS, mistakeKind);
    return `Mistake pool · ${kind} · ${order} · ${difficulty}`;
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
    sessionPanelEl.hidden = !sessionOpen;
    sessionToggleEl.setAttribute('aria-expanded', String(sessionOpen));
    sessionToggleEl.classList.toggle('is-active', sessionOpen);
    sessionSummaryEl.textContent = sessionSummary();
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

  function currentScope(): SessionScope {
    return { profileId, poolMode, mistakeKind, prefs };
  }

  function showLoading(message: string): void {
    stageState = { kind: 'loading', message };
    statusText = message;
    syncShell();
    renderStage();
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

  function mountStage(
    cards: StudyCard[],
    config: SessionConfig,
    allStats: StatRecord[],
    sessionId: string,
    restore: SessionSnapshotMeta | null,
    poolKey: string,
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
      poolKey,
      poolMode,
      mistakeKind: poolMode === 'mistakes' ? mistakeKind : 'all',
      restore,
      onFinish: (summary) => {
        if (destroyed) return;
        ctx.finishSession(summary, latestSessionConfig(config, loadFullPrefs()));
      },
      onMistakeCount: (count) => {
        if (destroyed) return;
        if (count !== mistakeCount) setMistakeCount(count);
      },
    });
    board = mounted;
    syncShell();
    mounted.focus();
  }

  async function loadBoard(options?: { fresh?: boolean; clearCache?: boolean }): Promise<void> {
    if (destroyed || booting) return;
    const fresh = Boolean(options?.fresh);
    controller?.abort();
    const ac = new AbortController();
    controller = ac;
    const seq = ++loadSeq;
    destroyBoard(!fresh);
    offlineError = null;
    if (options?.clearCache) {
      countsSeq += 1;
      counts = null;
      countsKey = '';
      showLoading('Reloading cards…');
      try {
        await getDeckSource(prefs.backend).clearCache?.();
      } catch (cause) {
        console.warn('Could not clear the card cache', cause);
      }
      if (!isCurrent(seq) || ac.signal.aborted) return;
      if (poolMode === 'anki') void loadCounts();
    } else {
      showLoading('Loading…');
    }
    const result = await loadBoardData({
      scope: currentScope(),
      fresh,
      signal: ac.signal,
      isStale: () => !isCurrent(seq) || ac.signal.aborted,
      onProgress: (message) => {
        if (!isCurrent(seq) || ac.signal.aborted) return;
        stageState = { kind: 'loading', message };
        setStatus(message);
        renderStage();
      },
    });
    if (!isCurrent(seq) || ac.signal.aborted) return;
    if (result.status === 'aborted') return;
    if (result.mistakeCount !== undefined) setMistakeCount(result.mistakeCount);
    if (result.status === 'alert') {
      if (result.offlineError) offlineError = result.offlineError;
      statusText = result.statusText;
      stageState = { kind: 'alert', alert: result.alert };
      syncShell();
      renderStage();
      return;
    }
    const { cards, config, allStats, sessionId, restore, poolKey } = result.session;
    mountStage(cards, config, allStats, sessionId, restore, poolKey);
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
    if (booting) {
      queuedActions.push({ action, value });
      return;
    }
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
        void loadBoard({ fresh: true, clearCache: true });
        break;
      }
      case 'toggle-session': {
        sessionOpen = !sessionOpen;
        syncShell();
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
    if (booting) {
      prefs = next;
      syncShell();
      return;
    }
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

  async function boot(): Promise<void> {
    const fromMistakeBook = pendingMistakePool;
    if (fromMistakeBook) pendingMistakePool = false;
    let bootSnapshot: SessionSnapshotMeta | null = null;
    try {
      bootSnapshot = await readSnapshotMeta(profileId);
    } catch {
      bootSnapshot = null;
    }
    if (destroyed) return;
    if (fromMistakeBook) poolMode = 'mistakes';
    else if (bootSnapshot) poolMode = bootSnapshot.poolMode;
    else poolMode = 'anki';
    mistakeKind =
      poolMode === 'mistakes' && bootSnapshot?.poolMode === 'mistakes' ? bootSnapshot.mistakeKind : 'all';
    booting = false;
    syncShell();
    const beforeSeq = loadSeq;
    const queued = queuedActions.splice(0);
    for (const item of queued) handleAction(item.action, item.value);
    if (destroyed) return;
    if (poolMode === 'anki' && effectiveDeck(prefs) && !counts) void loadCounts();
    if (loadSeq === beforeSeq) void loadBoard();
  }

  function onDocumentClick(event: MouseEvent): void {
    if (!sessionOpen) return;
    const target = event.target as Node | null;
    if (!target || sessionPanelEl.contains(target) || sessionToggleEl.contains(target)) return;
    sessionOpen = false;
    syncShell();
  }

  function onDocumentKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !sessionOpen) return;
    sessionOpen = false;
    syncShell();
  }

  const unsubscribePrefs = onPrefsChange(handlePrefsChange);
  root.addEventListener('click', onRootClick);
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onDocumentKeyDown);

  syncShell();
  renderStage();
  void boot();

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
      document.removeEventListener('click', onDocumentClick);
      document.removeEventListener('keydown', onDocumentKeyDown);
      destroyBoard();
      root.innerHTML = '';
    },
  };
}
