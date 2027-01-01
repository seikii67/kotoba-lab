import type { CardKind, CardSource, SessionConfig, StatRecord, StudyCard } from '../types';
import { AnkiUnavailableError, getDeckSource } from '../lib/anki';
import { countMistakes, filterRowsByKind, mistakeRows, readStats, sortMistakeRows } from '../lib/history';
import { buildSessionCards, filterDrillCardsForBackend } from '../lib/session';
import {
  clearSessionSnapshot,
  createFreshSession,
  discardSnapshot,
  prepareSnapshot,
  restoreSession,
  type RestoredSession,
} from '../lib/snapshot';
import { errorMessage } from './helpers';
import {
  buildAnkiConfig,
  buildMistakeConfig,
  currentPoolKey,
  effectiveDeck,
  latestSessionConfig,
  type SessionScope,
} from './sessionFlow';

export interface AlertAction {
  action: string;
  label: string;
  value?: string;
  primary?: boolean;
}

export interface AlertSpec {
  tone: 'offline' | 'error' | 'empty';
  title: string;
  body: string;
  detail?: string;
  actions: AlertAction[];
}

export interface BoardSession {
  cards: StudyCard[];
  config: SessionConfig;
  allStats: StatRecord[];
  sessionId: string;
  poolKey: string;
  restore: RestoredSession['snapshot'] | null;
}

export type BoardLoadResult =
  | { status: 'aborted' }
  | { status: 'restored'; session: BoardSession; mistakeCount: number }
  | { status: 'ready'; session: BoardSession; mistakeCount: number }
  | {
      status: 'alert';
      alert: AlertSpec;
      statusText: string;
      offlineError?: string | null;
      mistakeCount?: number;
    };

export interface BoardLoadOptions {
  scope: SessionScope;
  fresh: boolean;
  isStale: () => boolean;
  onProgress: (message: string) => void;
  signal?: AbortSignal;
}

function isAbort(cause: unknown): boolean {
  if (!cause || typeof cause !== 'object') return false;
  const name = (cause as { name?: string }).name;
  return name === 'AbortError';
}

export function offlineAlert(cause: unknown): AlertSpec {
  return {
    tone: 'offline',
    title: 'Anki is not answering',
    body: errorMessage(cause, 'Anki is not answering. Open the Anki desktop app with AnkiConnect installed, then retry.'),
    actions: [
      { action: 'retry', label: 'Retry connection', primary: true },
      { action: 'try-demo', label: 'Try demo deck' },
      { action: 'open-anki', label: 'Open Anki' },
    ],
  };
}

export function genericErrorAlert(cause: unknown): AlertSpec {
  return {
    tone: 'error',
    title: 'Could not load these cards',
    body: 'Something went wrong while building the typing board.',
    detail: errorMessage(cause, 'Unknown error'),
    actions: [
      { action: 'retry', label: 'Retry', primary: true },
      { action: 'open-anki', label: 'Open Anki' },
      { action: 'try-demo', label: 'Try demo deck' },
    ],
  };
}

export function emptyPoolAlert(cardType: CardKind, source: CardSource): AlertSpec {
  const actions: AlertAction[] = [];
  if (source !== 'whole') {
    actions.push({ action: 'try-whole', label: 'Load whole deck', primary: true });
  }
  actions.push({ action: 'open-anki', label: 'Open Anki', primary: actions.length === 0 });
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

function progressMessage(loaded: number, total: number, count: number): string {
  if (total <= 0) return 'Loading…';
  const target = count <= 0 ? total : Math.min(total, count);
  if (target <= 0) return 'Loading…';
  return `Loading… ${Math.min(loaded, target)} / ${target}`;
}

function alertResult(
  alert: AlertSpec,
  statusText: string,
  extra: { offlineError?: string | null; mistakeCount?: number } = {},
): BoardLoadResult {
  return { status: 'alert', alert, statusText, ...extra };
}

async function restoreIfAvailable(
  options: BoardLoadOptions,
  snapshot: NonNullable<Awaited<ReturnType<typeof prepareSnapshot>>>,
  poolKey: string,
): Promise<BoardLoadResult | null> {
  const { scope, isStale } = options;
  const result = await restoreSession(snapshot, {
    isStale,
    latestConfig: (base) => latestSessionConfig(base, scope.prefs),
  });
  if (result.status === 'stop') return { status: 'aborted' };
  if (result.status === 'fresh') return null;
  const { cards, config, allStats, sessionId, snapshot: restored } = result.session;
  return {
    status: 'restored',
    session: { cards, config, allStats, sessionId, poolKey, restore: restored },
    mistakeCount: countMistakes(allStats, config.mistakeThreshold),
  };
}

async function buildAndStart(
  options: BoardLoadOptions,
  poolKey: string,
  cardsPromise: Promise<StudyCard[]>,
  config: SessionConfig,
  allStats: StatRecord[],
  mistakeCount: number,
  failureStatus: { offline: string; generic: string },
  zeroCards: { alert: AlertSpec; statusText: string },
): Promise<BoardLoadResult> {
  const { scope, isStale } = options;
  let cards: StudyCard[];
  try {
    cards = await cardsPromise;
  } catch (cause) {
    if (isStale() || isAbort(cause)) return { status: 'aborted' };
    console.error('Could not build the typing board', cause);
    if (cause instanceof AnkiUnavailableError) {
      return alertResult(offlineAlert(cause), failureStatus.offline, {
        offlineError: errorMessage(cause, 'Anki is not answering.'),
        mistakeCount,
      });
    }
    return alertResult(genericErrorAlert(cause), failureStatus.generic, { mistakeCount });
  }
  if (isStale()) return { status: 'aborted' };
  if (cards.length === 0) {
    return alertResult(zeroCards.alert, zeroCards.statusText, { mistakeCount });
  }
  const prepared = await createFreshSession(scope.profileId, cards, isStale);
  if (prepared.status === 'stop') return { status: 'aborted' };
  if (isStale()) return { status: 'aborted' };
  return {
    status: 'ready',
    session: { cards, config, allStats, sessionId: prepared.sessionId, poolKey, restore: null },
    mistakeCount,
  };
}

async function loadAnkiBoard(
  options: BoardLoadOptions,
  snapshot: Awaited<ReturnType<typeof prepareSnapshot>>,
  poolKey: string,
): Promise<BoardLoadResult> {
  const { scope, isStale, onProgress } = options;
  const { prefs, profileId } = scope;
  const backend = prefs.backend;
  const deck = effectiveDeck(prefs);

  if (backend === 'anki' && !deck) {
    if (snapshot) {
      await discardSnapshot(profileId);
      if (isStale()) return { status: 'aborted' };
    }
    return alertResult(
      {
        tone: 'error',
        title: 'No deck selected',
        body: 'Pick an Anki deck on the Anki page first, or try the demo deck to start typing right away.',
        actions: [
          { action: 'open-anki', label: 'Open Anki', primary: true },
          { action: 'try-demo', label: 'Try demo deck' },
        ],
      },
      'No deck selected',
    );
  }

  if (snapshot) {
    const restored = await restoreIfAvailable(options, snapshot, poolKey);
    if (restored) return restored;
    if (isStale()) return { status: 'aborted' };
  }

  let allStats: StatRecord[] = [];
  try {
    allStats = readStats(profileId);
  } catch {
    allStats = [];
  }
  if (isStale()) return { status: 'aborted' };
  const mistakeCount = countMistakes(allStats, prefs.mistakeThreshold);
  const config = buildAnkiConfig(prefs);
  const source = getDeckSource(backend);
  const cardsPromise = buildSessionCards(source, config, allStats, Date.now(), Math.random, {
    signal: options.signal,
    profileId,
    onProgress: (loaded, _examined, total) => {
      if (isStale()) return;
      onProgress(progressMessage(loaded, total, config.count));
    },
  });

  return buildAndStart(
    options,
    poolKey,
    cardsPromise,
    config,
    allStats,
    mistakeCount,
    { offline: 'Anki offline', generic: 'Could not load cards' },
    {
      alert: emptyPoolAlert(config.cardType, config.source),
      statusText: 'No cards loaded',
    },
  );
}

async function loadMistakeBoard(
  options: BoardLoadOptions,
  snapshot: Awaited<ReturnType<typeof prepareSnapshot>>,
  poolKey: string,
): Promise<BoardLoadResult> {
  const { scope, isStale, onProgress } = options;
  const { prefs, profileId, mistakeKind } = scope;

  if (prefs.mistakeThreshold === null) {
    if (snapshot) {
      await discardSnapshot(profileId);
      if (isStale()) return { status: 'aborted' };
    }
    return alertResult(
      {
        tone: 'empty',
        title: 'Mistake Book is off',
        body: 'Mistake threshold is set to None, so no words are collected. Pick 1–10 or type a custom number in Session, or set a threshold in Config, to turn it back on.',
        actions: [
          { action: 'open-config', label: 'Open Config', primary: true },
          { action: 'mode', value: 'anki', label: 'Back to deck pool' },
        ],
      },
      'Mistake Book is off',
      { mistakeCount: 0 },
    );
  }

  if (snapshot) {
    const restored = await restoreIfAvailable(options, snapshot, poolKey);
    if (restored) return restored;
    if (isStale()) return { status: 'aborted' };
  }

  let allStats: StatRecord[];
  try {
    allStats = readStats(profileId);
  } catch (cause) {
    if (isStale()) return { status: 'aborted' };
    return alertResult(
      {
        tone: 'error',
        title: 'Could not read local history',
        body: 'The Mistake Book is stored in this browser and could not be read.',
        detail: errorMessage(cause, 'Unknown error'),
        actions: [{ action: 'retry', label: 'Retry', primary: true }],
      },
      'Could not read local history',
    );
  }
  if (isStale()) return { status: 'aborted' };

  const backend = prefs.backend;
  const threshold = prefs.mistakeThreshold;
  const rowsAll = mistakeRows(allStats, threshold);
  const mistakeCount = rowsAll.length;

  if (rowsAll.length === 0) {
    return alertResult(
      {
        tone: 'empty',
        title: 'No Mistake Book words yet',
        body: `Words join the Mistake Book once their cumulative misses reach ${threshold}. Each wrong key adds 1 miss.`,
        actions: [
          { action: 'mode', value: 'anki', label: 'Back to deck pool', primary: true },
          { action: 'open-config', label: 'Open Config' },
        ],
      },
      'No Mistake Book words yet',
      { mistakeCount },
    );
  }

  const rowsKind = filterRowsByKind(rowsAll, mistakeKind);
  if (rowsKind.length === 0) {
    return alertResult(
      {
        tone: 'empty',
        title: 'No matching Mistake Book words',
        body: `The Mistake Book has ${rowsAll.length} word${rowsAll.length === 1 ? '' : 's'}, but none of type ${mistakeKind === 'word' ? 'Word' : 'Sentence'}. Switch Type to All, or head back to the deck pool.`,
        actions: [
          { action: 'mode', value: 'anki', label: 'Back to deck pool', primary: true },
          { action: 'open-config', label: 'Open Config' },
        ],
      },
      'No matching Mistake Book words',
      { mistakeCount },
    );
  }

  const sorted = sortMistakeRows(rowsKind, prefs.order, Date.now());
  const usable = filterDrillCardsForBackend(backend, sorted);
  if (usable.length === 0) {
    return alertResult(
      {
        tone: 'empty',
        title: 'Only demo-deck rows here',
        body: 'These Mistake Book rows come from the demo deck, so Anki cannot load them. Switch to the demo deck to review them.',
        actions: [
          { action: 'try-demo', label: 'Try demo deck', primary: true },
          { action: 'mode', value: 'anki', label: 'Back to deck pool' },
          { action: 'open-anki', label: 'Open Anki' },
        ],
      },
      'No usable Mistake Book cards',
      { mistakeCount },
    );
  }

  const config = buildMistakeConfig(prefs, usable);
  const source = getDeckSource(backend);
  const cardsPromise = buildSessionCards(source, config, allStats, Date.now(), Math.random, {
    signal: options.signal,
    profileId,
    onProgress: (loaded, _examined, total) => {
      if (isStale()) return;
      onProgress(progressMessage(loaded, total, usable.length));
    },
  });

  return buildAndStart(
    options,
    poolKey,
    cardsPromise,
    config,
    allStats,
    mistakeCount,
    { offline: 'Anki offline', generic: 'Could not load Mistake Book cards' },
    {
      alert: {
        tone: 'empty',
        title: 'Could not load Mistake Book cards',
        body: 'Anki returned no usable cards for these rows. Refresh the book, or review from the deck pool instead.',
        actions: [
          { action: 'retry', label: 'Refresh', primary: true },
          { action: 'open-anki', label: 'Open Anki' },
          { action: 'mode', value: 'anki', label: 'Back to deck pool' },
        ],
      },
      statusText: 'Could not load Mistake Book cards',
    },
  );
}

/** Prepare, restore or build the board for the given scope. Never touches the DOM. */
export async function loadBoardData(options: BoardLoadOptions): Promise<BoardLoadResult> {
  const { scope, isStale } = options;
  const poolKey = currentPoolKey(scope);
  let snapshot = await prepareSnapshot(
    { profileId: scope.profileId, poolKey, poolMode: scope.poolMode },
    options.fresh,
  );
  if (isStale()) return { status: 'aborted' };
  // The mistake pool key does not include the threshold, so a saved mistake session
  // only restores when it was built under the same threshold (and the book is on).
  if (snapshot && scope.poolMode === 'mistakes') {
    const threshold = scope.prefs.mistakeThreshold;
    if (threshold === null || snapshot.config.mistakeThreshold !== threshold) {
      clearSessionSnapshot(snapshot.profileId, snapshot.sessionId);
      snapshot = null;
    }
  }
  if (snapshot) options.onProgress('Restoring board…');
  else if (scope.poolMode === 'anki' && scope.prefs.backend === 'anki') options.onProgress('Checking Anki…');
  else options.onProgress('Loading…');
  if (scope.poolMode === 'mistakes') return loadMistakeBoard(options, snapshot, poolKey);
  return loadAnkiBoard(options, snapshot, poolKey);
}
