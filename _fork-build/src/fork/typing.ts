import type { SessionConfig, SessionSummaryData, StatRecord, StudyCard } from '../types';
import {
  clearSessionSnapshot,
  saveSnapshotMeta,
  type SessionSnapshotMeta,
} from '../lib/snapshot';
import type { SessionPoolMode } from '../lib/poolIdentity';
import { playWordAudio, stopWordAudio } from '../lib/audio';
import {
  ROW_LIMITS,
  getAppearance,
  onAppearanceChange,
  playKeySound,
  type AppearanceSettings,
} from './appearance';
import {
  applyBoardAppearance,
  buildTileRange,
  buildWindowTiles,
  createBoardElement,
  layoutRows,
  renderInputChars,
  syncActiveTileDom,
  syncMeaningsDom,
  syncTileHistory,
  updateRomajiDom,
  type TileState,
} from './boardTiles';
import { clamp } from './helpers';
import { loadKanjiYomi } from './smart';
import {
  TypingSession,
  type CorrectResult,
  type LockState,
  type RestoredCardInput,
} from './typingSession';

export interface BoardProps {
  cards: StudyCard[];
  config: SessionConfig;
  initialStats: StatRecord[];
  sessionId: string;
  profileId: string;
  poolKey: string;
  poolMode: SessionPoolMode;
  restore?: SessionSnapshotMeta | null;
  onFinish: (summary: SessionSummaryData) => void;
  onMistakeCount: (count: number) => void;
}

export interface BoardHandle {
  destroy(options?: { keepSnapshot?: boolean }): void;
  setThreshold(threshold: number | null): void;
  focus(): void;
}

/** How long the finished top row stays visible before it is removed and the next row rises. */
const ROW_LOCK_MS = 180;
/** How long the active word stays locked and shaking after a wrong key. */
const WRONG_LOCK_MS = 450;
const TOAST_MS = 1600;

function isTouchPointer(): boolean {
  try {
    return window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  } catch {
    return false;
  }
}

/**
 * The live TangoType-style typing board.
 *
 * Fixed slots form a contiguous cyclic window of the loaded cards. The active word sits
 * in the top row; a correct answer fades its tile in place and moves to the tile on its
 * right. When the row is used up it fades out, the remaining rows shift up and a fresh
 * row enters at the bottom. A wrong key shakes the active tile and keeps the same word
 * active after a short lock. Clearing every card finishes a cycle; the loop continues.
 */
export function mountBoard(stage: HTMLElement, props: BoardProps): BoardHandle {
  const restore = props.restore ?? null;
  const boardEl = createBoardElement(props.cards.length);
  stage.appendChild(boardEl);

  const gridEl = boardEl.querySelector<HTMLElement>('#tt-grid') as HTMLElement;
  const inputBoxEl = boardEl.querySelector<HTMLElement>('#tt-input-box') as HTMLElement;
  const inputTextEl = boardEl.querySelector<HTMLElement>('#tt-input-text') as HTMLElement;
  const mobileInput = boardEl.querySelector<HTMLInputElement>('#tt-mobile-input') as HTMLInputElement;
  const wordsTypedEl = boardEl.querySelector<HTMLElement>('#tt-words-typed') as HTMLElement;
  const cycleEl = boardEl.querySelector<HTMLElement>('#tt-cycle') as HTMLElement;
  const toastEl = boardEl.querySelector<HTMLElement>('#tt-toast') as HTMLElement;
  const focusExitEl = boardEl.querySelector<HTMLButtonElement>('#tt-focus-exit') as HTMLButtonElement;
  const endTestEl = boardEl.querySelector<HTMLButtonElement>('#tt-end-test') as HTMLButtonElement;

  let appearance: AppearanceSettings = getAppearance();
  let fontClass = appearance.font;
  let currentCols = 6;

  let destroyed = false;
  let focusMode = false;
  let lastPointerX: number | null = null;
  let lastPointerY: number | null = null;
  let wrongTimer: number | null = null;
  let rowTimer: number | null = null;
  let toastTimer: number | null = null;
  let mobileInputLast = '';

  /** Persistent slot tiles, ordered row by row from the top-left slot. */
  const tiles: TileState[] = [];

  const session = new TypingSession({
    cards: props.cards,
    config: props.config,
    initialStats: props.initialStats,
    sessionId: props.sessionId,
    profileId: props.profileId,
    poolKey: props.poolKey,
    poolMode: props.poolMode,
    restore,
    onKeySound: () => playKeySound(),
    onChange: () => {
      render();
      scheduleSnapshot();
    },
    onCorrect: (result) => handleCorrectResult(result),
    onMistakeCount: (count) => {
      if (!destroyed) props.onMistakeCount(count);
    },
    onStatsError: (error) => {
      console.error('Could not save typing stats', error);
    },
  });

  /* --------------------------------------------------------------- rendering */

  function render(): void {
    if (destroyed) return;
    const active = session.lockState === 'row' ? null : (tiles[session.activeSlot] ?? null);
    for (const tile of tiles) {
      const wrong = session.lockState === 'wrong' && tile === active;
      tile.el.classList.toggle('tt-wrong', wrong);
      tile.el.classList.toggle('tt-shake', wrong);
    }
    syncActiveTileDom(tiles, active);
    syncMeaningsDom(tiles, session.meaningClosed, session.meaningOpen, session.allMeanings);
    syncTileHistory(
      tiles,
      (cardId) => session.statFor(cardId),
      (cardId) => session.cardIsMistake(cardId),
    );
    updateRomajiDom(tiles, active, session.liveDisplay());
    const input = session.inputDisplay();
    renderInputChars(inputBoxEl, inputTextEl, input.chars, input.wrong);
    wordsTypedEl.textContent = String(session.typedTotal);
    cycleEl.textContent = String(session.queue.cycle + 1);
    boardEl.classList.toggle('tt-hide-romaji', !session.romajiOn);
  }

  function applyAppearanceToBoard(): void {
    const applied = applyBoardAppearance(boardEl, appearance, session.romajiOn);
    fontClass = applied.fontClass;
    currentCols = applied.cols;
  }

  function showToast(text: string): void {
    toastEl.textContent = text;
    toastEl.classList.add('is-visible');
    if (toastTimer !== null) clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastTimer = null;
      toastEl.classList.remove('is-visible');
    }, TOAST_MS);
  }

  /* ---------------------------------------------------------------- snapshots */

  function scheduleSnapshot(): void {
    if (destroyed || session.finished) return;
    saveSnapshotMeta(session.snapshotMeta());
  }

  function saveSnapshotImmediate(): void {
    if (destroyed || session.finished) return;
    saveSnapshotMeta(session.snapshotMeta(), true);
  }

  /* ------------------------------------------------------------------- tiles */

  /**
   * Build (or rebuild) the visible cyclic window around the current cursor. The window
   * holds W = min(rows * cols, cards.length) contiguous slots starting at the cursor,
   * or around `savedSlot` when restoring.
   */
  function populateTiles(savedSlot?: number): void {
    const rows = clamp(Math.round(appearance.rowCount), ROW_LIMITS.min, ROW_LIMITS.max);
    const built = buildWindowTiles(session.cards, session.queue, fontClass, rows, currentCols, savedSlot);
    tiles.length = 0;
    tiles.push(...built.tiles);
    session.setActiveSlot(built.activeSlot);
    layoutRows(gridEl, tiles, currentCols);
  }

  function rebuildAroundCursor(): void {
    if (destroyed || session.finished) return;
    const wasLock: LockState = session.lockState;
    if (wasLock === 'row') {
      if (rowTimer !== null) {
        clearTimeout(rowTimer);
        rowTimer = null;
      }
      session.clearLock();
    }
    populateTiles();
    if (wasLock === 'wrong') {
      resetMobileInput();
      render();
      return;
    }
    if (wasLock === 'row') {
      // The completed row is gone; the cursor already points at the next word.
      restartCard();
      return;
    }
    // Unlocked: keep the live word session and mobile input untouched.
    render();
  }

  function resetMobileInput(seed = ''): void {
    mobileInput.value = seed;
    mobileInputLast = seed;
  }

  function restartCard(restored?: RestoredCardInput): void {
    const seed = session.startCard(restored);
    resetMobileInput(seed);
  }

  /* ------------------------------------------------------------- card results */

  function scheduleWrongTimer(): void {
    if (wrongTimer !== null) clearTimeout(wrongTimer);
    wrongTimer = window.setTimeout(() => {
      wrongTimer = null;
      if (destroyed || session.finished) return;
      if (session.lockState !== 'wrong') return;
      session.clearLock();
      restartCard();
    }, WRONG_LOCK_MS);
  }

  function scheduleRowTimer(): void {
    if (rowTimer !== null) clearTimeout(rowTimer);
    rowTimer = window.setTimeout(() => {
      rowTimer = null;
      if (destroyed || session.finished) return;
      if (session.lockState !== 'row') return;
      finishRowLock();
    }, ROW_LOCK_MS);
  }

  function playCardAudio(card: StudyCard): void {
    void playWordAudio(props.config.backend, card.audio, card.accepted[0] ?? card.prompt);
  }

  function triggerRevealFailure(): void {
    if (!session.failReveal()) return;
    resetMobileInput();
    scheduleWrongTimer();
  }

  function handleCorrectResult(result: CorrectResult): void {
    const tile = tiles[session.activeSlot] ?? null;
    if (appearance.autoplayAudio) playCardAudio(result.card);
    if (tile) {
      tile.el.classList.remove('tt-active', 'tt-wrong', 'tt-shake');
      tile.el.classList.add('is-correct');
    }
    if (result.cycleDone) {
      showToast(`Cycle ${result.cycle} complete`);
      // The just-completed tiles stay faded until their row disappears; every other
      // visible tile is back in the new cycle and loses its old cleared mark now.
      for (const visible of tiles) {
        if (!visible.el.classList.contains('is-correct')) visible.el.classList.remove('is-cleared');
      }
    }
    const topRowLength = Math.min(currentCols, tiles.length);
    const rowDone = session.activeSlot >= topRowLength - 1;
    resetMobileInput();
    if (rowDone) {
      session.lockRow();
      scheduleRowTimer();
    } else {
      session.advanceSlot();
      restartCard();
    }
  }

  /** Drop the finished top row, let the remaining rows rise and append a fresh row. */
  function finishRowLock(): void {
    if (destroyed || session.finished) return;
    session.clearLock();
    const oldLength = tiles.length;
    if (oldLength === 0) return;
    const rowLength = Math.min(currentCols, oldLength);
    const removed = tiles.splice(0, rowLength);
    for (const tile of removed) tile.el.remove();

    // The cursor already advanced by `rowLength`. The remaining slots sit at offsets
    // 0..W-rowLength-1 relative to it; the appended tiles continue at W-rowLength..W-1.
    tiles.push(...buildTileRange(session.cards, session.queue, fontClass, tiles.length, rowLength));
    session.setActiveSlot(0);
    layoutRows(gridEl, tiles, currentCols);
    restartCard();
  }

  /* ------------------------------------------------------------- typing paths */

  function handleAnswerKey(key: string): void {
    if (destroyed || session.finished || session.lockState !== 'none') return;
    const card = session.currentCard();
    if (!card) return;
    if (key !== 'Backspace' && key.length === 1) enterFocusMode();
    session.typeKey(key);
    if (session.lockState === 'wrong') {
      resetMobileInput();
      scheduleWrongTimer();
    }
  }

  function readMobileInput(): void {
    if (destroyed || session.finished) return;
    const incoming = mobileInput.value;
    if (session.lockState === 'row') {
      // Finish the row immediately so a fast mobile typist does not lose the next letter.
      if (rowTimer !== null) {
        clearTimeout(rowTimer);
        rowTimer = null;
      }
      finishRowLock();
    }
    if (session.lockState !== 'none') {
      mobileInput.value = '';
      mobileInputLast = '';
      return;
    }
    mobileInput.value = incoming;
    const now = incoming;
    const before = mobileInputLast;
    mobileInputLast = now;
    const token = session.attemptToken;
    let shared = 0;
    while (shared < now.length && shared < before.length && now[shared] === before[shared]) shared += 1;
    for (let i = before.length - shared; i > 0; i -= 1) {
      handleAnswerKey('Backspace');
      if (token !== session.attemptToken) return;
    }
    for (const ch of now.slice(shared)) {
      handleAnswerKey(ch);
      if (token !== session.attemptToken) return;
    }
    if (now.length > 64) {
      mobileInput.value = '';
      mobileInputLast = '';
    }
  }

  /* ---------------------------------------------------------- focus & meaning */

  function enterFocusMode(): void {
    if (focusMode || destroyed || session.finished) return;
    focusMode = true;
    document.body.classList.add('tt-focus-mode');
  }

  function exitFocusMode(): void {
    if (!focusMode) return;
    focusMode = false;
    document.body.classList.remove('tt-focus-mode');
  }

  function onMouseMove(event: MouseEvent): void {
    if (destroyed) return;
    const x = event.clientX;
    const y = event.clientY;
    const moved = lastPointerX === null || x !== lastPointerX || y !== lastPointerY;
    lastPointerX = x;
    lastPointerY = y;
    if (moved && focusMode) exitFocusMode();
  }

  /* ------------------------------------------------------------ ending a test */

  function finish(): void {
    if (destroyed || session.finished) return;
    if (wrongTimer !== null) {
      clearTimeout(wrongTimer);
      wrongTimer = null;
    }
    if (rowTimer !== null) {
      clearTimeout(rowTimer);
      rowTimer = null;
    }
    exitFocusMode();
    stopWordAudio();
    const summary = session.finish();
    if (summary) props.onFinish(summary);
  }

  /* --------------------------------------------------------------- listeners */

  function toggleRomaji(): void {
    session.toggleRomaji();
  }

  function overlaysOpen(): boolean {
    const palette = document.getElementById('palette-overlay');
    if (palette && !(palette as HTMLElement).hidden) return true;
    const modal = document.getElementById('profile-modal');
    if (modal && !(modal as HTMLElement).hidden) return true;
    return false;
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (destroyed || session.finished || event.isComposing) return;
    const target = event.target as HTMLElement | null;
    if (target) {
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target.isContentEditable) return;
    }
    if (overlaysOpen()) return;

    if (event.key === 'Shift') {
      if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const revealing = !session.allMeanings;
        session.toggleAllMeanings();
        if (revealing && appearance.failOnReveal) triggerRevealFailure();
      }
      return;
    }

    const mod = event.ctrlKey || event.metaKey;
    if (event.altKey && !mod && event.code === 'KeyP') {
      event.preventDefault();
      const card = session.currentCard();
      if (card) playCardAudio(card);
      return;
    }
    if (mod && event.key === 'Enter') {
      event.preventDefault();
      finish();
      return;
    }
    if (event.key === 'Tab') {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      const revealing = !session.romajiOn;
      toggleRomaji();
      if (revealing && appearance.failOnReveal) triggerRevealFailure();
      return;
    }
    if (event.key === 'Escape') {
      if (focusMode) {
        event.preventDefault();
        exitFocusMode();
      }
      return;
    }
    if (mod || event.altKey) return;
    if (session.lockState === 'row') {
      // A new key press finishes the row right away so fast typing never loses a letter.
      if (event.key.length === 1) {
        event.preventDefault();
        if (rowTimer !== null) {
          clearTimeout(rowTimer);
          rowTimer = null;
        }
        finishRowLock();
        handleAnswerKey(event.key);
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        return;
      }
      return;
    }
    if (session.lockState !== 'none') {
      if (event.key.length === 1 || event.key === 'Backspace') event.preventDefault();
      return;
    }
    if (event.key === 'Backspace') {
      event.preventDefault();
      handleAnswerKey('Backspace');
      return;
    }
    if (event.key.length === 1) {
      event.preventDefault();
      handleAnswerKey(event.key);
    }
  }

  function onWindowBlur(): void {
    if (destroyed) return;
    saveSnapshotImmediate();
  }

  function onVisibilityChange(): void {
    if (destroyed) return;
    if (document.visibilityState === 'hidden') saveSnapshotImmediate();
  }

  function onPageHide(): void {
    if (destroyed) return;
    saveSnapshotImmediate();
  }

  function onBoardClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const tileEl = target.closest<HTMLElement>('.tt-tile');
    if (tileEl && gridEl.contains(tileEl)) {
      const tile = tiles.find((entry) => entry.el === tileEl);
      if (tile) session.toggleMeaning(tile.card.cardId);
    } else if (target.closest('button, a, input, select, textarea')) {
      return;
    }
    if (isTouchPointer()) {
      mobileInput.focus({ preventScroll: true });
      return;
    }
    if (document.activeElement instanceof HTMLElement && document.activeElement !== mobileInput) {
      document.activeElement.blur();
    }
  }

  function onResize(): void {
    if (destroyed || session.finished) return;
    applyAppearanceToBoard();
    rebuildAroundCursor();
  }

  const unsubscribeAppearance = onAppearanceChange((settings) => {
    if (destroyed) return;
    appearance = settings;
    applyAppearanceToBoard();
    rebuildAroundCursor();
  });

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('mousemove', onMouseMove, { passive: true });
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('resize', onResize);
  mobileInput.addEventListener('input', readMobileInput);
  boardEl.addEventListener('click', onBoardClick);
  focusExitEl.addEventListener('click', exitFocusMode);
  endTestEl.addEventListener('click', finish);

  applyAppearanceToBoard();
  void loadKanjiYomi();
  session.notifyMistakeCount(true);
  if (restore) {
    populateTiles(restore.activeSlot);
    restartCard({
      wordTyped: restore.wordTyped,
      cardElapsedMs: restore.cardElapsedMs,
    });
  } else {
    populateTiles();
    restartCard();
  }

  return {
    destroy(options?: { keepSnapshot?: boolean }): void {
      if (destroyed) return;
      const keepSnapshot = options?.keepSnapshot !== false;
      if (!session.finished && keepSnapshot) saveSnapshotImmediate();
      destroyed = true;
      stopWordAudio();
      session.dispose();
      if (wrongTimer !== null) {
        clearTimeout(wrongTimer);
        wrongTimer = null;
      }
      if (rowTimer !== null) {
        clearTimeout(rowTimer);
        rowTimer = null;
      }
      if (toastTimer !== null) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
      exitFocusMode();
      if (!keepSnapshot) clearSessionSnapshot(session.profileId, session.sessionId);
      unsubscribeAppearance();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      mobileInput.removeEventListener('input', readMobileInput);
      boardEl.removeEventListener('click', onBoardClick);
      focusExitEl.removeEventListener('click', exitFocusMode);
      endTestEl.removeEventListener('click', finish);
      boardEl.remove();
    },
    setThreshold(next: number | null): void {
      session.setThreshold(next);
    },
    focus(): void {
      if (destroyed) return;
      if (isTouchPointer()) {
        mobileInput.focus({ preventScroll: true });
        return;
      }
      const active = document.activeElement;
      if (active instanceof HTMLElement && active !== document.body && active !== mobileInput) active.blur();
    },
  };
}
