import type { StudyCard } from '../types';
import {
  ROW_LIMITS,
  playKeySound,
  type AppearanceSettings,
} from './appearance';
import {
  computeColumns,
  createTile,
  layoutRows,
  renderInputChars,
  syncActiveTileDom,
  updateRomajiDom,
  type TileState,
} from './boardTiles';
import { clamp } from './helpers';
import { WordTypingSession, wordForCard } from './smart';

const WRONG_LOCK_MS = 450;
const ROW_LOCK_MS = 180;

interface PreviewSample {
  prompt: string;
  reading: string;
  meaning: string;
}

/** TangoType's sample board words, used as a live preview in Config. */
const PREVIEW_SAMPLES: readonly PreviewSample[] = [
  { prompt: 'シート', reading: 'シート', meaning: 'seat; sheet' },
  { prompt: '監督', reading: 'かんとく', meaning: 'director; supervisor' },
  { prompt: '的確', reading: 'てきかく', meaning: 'accurate; precise' },
  { prompt: '自我', reading: 'じが', meaning: 'ego; self' },
  { prompt: '客人', reading: 'きゃくじん', meaning: 'guest; visitor' },
  { prompt: '足手まとい', reading: 'あしでまとい', meaning: 'hindrance; burden' },
  { prompt: '後方', reading: 'こうほう', meaning: 'rear; behind' },
  { prompt: '心を開く', reading: 'こころをひらく', meaning: "open one's heart" },
  { prompt: '雷', reading: 'かみなり', meaning: 'thunder; lightning' },
  { prompt: '拉致', reading: 'らち', meaning: 'abduction; kidnapping' },
  { prompt: '切り捨てる', reading: 'きりすてる', meaning: 'cut down; discard' },
  { prompt: '退く', reading: 'しりぞく', meaning: 'retreat; withdraw' },
  { prompt: 'かけら', reading: 'かけら', meaning: 'fragment; piece' },
  { prompt: '持って行く', reading: 'もっていく', meaning: 'take along' },
  { prompt: '思いつき', reading: 'おもいつき', meaning: 'idea; whim' },
  { prompt: '暗殺', reading: 'あんさつ', meaning: 'assassination' },
  { prompt: '関与', reading: 'かんよ', meaning: 'involvement; participation' },
  { prompt: 'ときたら', reading: 'ときたら', meaning: 'when it comes to; speaking of' },
];

const PREVIEW_CARDS: StudyCard[] = PREVIEW_SAMPLES.map((sample, index) => ({
  cardId: 900_001 + index,
  noteId: 900_001 + index,
  deckName: 'Preview',
  modelName: 'Preview',
  prompt: sample.prompt,
  accepted: [sample.reading],
  meaning: sample.meaning,
  audio: [],
}));

function cardForSequence(sequence: number): StudyCard {
  const length = PREVIEW_CARDS.length;
  const index = ((sequence % length) + length) % length;
  return PREVIEW_CARDS[index] as StudyCard;
}

export interface ConfigPreviewHandle {
  update(settings: AppearanceSettings): void;
  destroy(): void;
}

/**
 * TangoType-style live typing board under Config settings.
 * It uses the real tile/typing helpers but never writes stats, snapshots or cache.
 */
export function mountConfigPreview(container: HTMLElement, initial: AppearanceSettings): ConfigPreviewHandle {
  let destroyed = false;
  let settings: AppearanceSettings = { ...initial };
  let cols = computeColumns(settings);
  let rows = clamp(Math.round(settings.rowCount), ROW_LIMITS.min, ROW_LIMITS.max);

  /** Sequence index of the active word in the rolling sample list. */
  let activeSeq = 0;
  /** Active tile's slot inside the visible top row. */
  let activeSlot = 0;
  /** Sequence index of the tile in slot 0 of the visible window. */
  let windowStartSeq = 0;

  let tiles: TileState[] = [];
  let wrongTimer: number | null = null;
  let rowTimer: number | null = null;
  let lockedWrong = false;
  let lockedRow = false;
  let wordSession: WordTypingSession | null = null;
  const manualMeanings = new Set<HTMLElement>();

  const boardEl = document.createElement('div');
  boardEl.className = 'tt-board kl-config-preview-board';
  boardEl.innerHTML = `
    <div class="tt-grid"></div>
    <div class="tt-hint-row" aria-hidden="true">
      <span class="tt-hint"><kbd class="tt-key">Type</kbd> TRY THE BOARD</span>
      <span class="tt-hint-dot">•</span>
      <span class="tt-hint"><kbd class="tt-key">Click</kbd> SHOW MEANING</span>
    </div>
    <div class="tt-input-wrap">
      <div class="tt-input-box">
        <span class="tt-input-placeholder">Type active word…</span>
        <span class="tt-input-text"></span>
        <span class="tt-caret" aria-hidden="true"></span>
      </div>
    </div>`;
  container.appendChild(boardEl);

  const gridEl = boardEl.querySelector<HTMLElement>('.tt-grid') as HTMLElement;
  const inputBoxEl = boardEl.querySelector<HTMLElement>('.tt-input-box') as HTMLElement;
  const inputTextEl = boardEl.querySelector<HTMLElement>('.tt-input-text') as HTMLElement;

  function applyBoardClasses(): void {
    boardEl.classList.toggle('tt-no-input', settings.inputBoxHidden);
    boardEl.classList.toggle('tt-hide-romaji', false);
  }

  function activeTile(): TileState | null {
    return tiles[activeSlot] ?? null;
  }

  function clearTimers(): void {
    if (wrongTimer !== null) {
      clearTimeout(wrongTimer);
      wrongTimer = null;
    }
    if (rowTimer !== null) {
      clearTimeout(rowTimer);
      rowTimer = null;
    }
  }

  function render(): void {
    if (destroyed) return;
    const active = lockedRow ? null : activeTile();
    for (const tile of tiles) {
      const wrong = lockedWrong && tile === active;
      tile.el.classList.toggle('tt-wrong', wrong);
      tile.el.classList.toggle('tt-shake', wrong);
      tile.el.classList.toggle('is-meaning', tile === active || manualMeanings.has(tile.el));
    }
    syncActiveTileDom(tiles, active);
    const state = active && wordSession && !lockedWrong && !lockedRow ? wordSession.getState() : null;
    updateRomajiDom(tiles, active, state ? { typed: state.typed, wrong: state.wrong } : null);
    const input = state ? { chars: state.typed, wrong: state.wrong } : { chars: [], wrong: 0 };
    renderInputChars(inputBoxEl, inputTextEl, input.chars, input.wrong);
    applyBoardClasses();
  }

  function handleWrong(): void {
    if (destroyed || lockedWrong || lockedRow) return;
    lockedWrong = true;
    wordSession = null;
    if (wrongTimer !== null) clearTimeout(wrongTimer);
    wrongTimer = window.setTimeout(() => {
      wrongTimer = null;
      if (destroyed) return;
      lockedWrong = false;
      restartWord();
      render();
    }, WRONG_LOCK_MS);
    render();
  }

  function handleComplete(): void {
    if (destroyed || lockedWrong || lockedRow) return;
    const active = activeTile();
    if (active) {
      active.el.classList.remove('tt-active', 'tt-wrong', 'tt-shake');
      active.el.classList.add('is-correct');
    }
    wordSession = null;
    if (activeSlot >= cols - 1) {
      lockedRow = true;
      if (rowTimer !== null) clearTimeout(rowTimer);
      rowTimer = window.setTimeout(() => {
        rowTimer = null;
        if (destroyed) return;
        finishRowLock();
      }, ROW_LOCK_MS);
      render();
      return;
    }
    activeSlot += 1;
    activeSeq += 1;
    restartWord();
    render();
  }

  function finishRowLock(): void {
    if (destroyed || !lockedRow) return;
    const oldWindowStart = windowStartSeq;
    const removed = tiles.splice(0, cols);
    for (const tile of removed) {
      manualMeanings.delete(tile.el);
      tile.el.remove();
    }
    const remaining = tiles.length;
    const appendStart = oldWindowStart + rows * cols;
    for (let offset = 0; offset < cols; offset += 1) {
      tiles.push(createTile(cardForSequence(appendStart + offset), remaining + offset, settings.font));
    }
    windowStartSeq = oldWindowStart + cols;
    activeSeq += 1;
    activeSlot = 0;
    lockedRow = false;
    layoutRows(gridEl, tiles, cols);
    restartWord();
    render();
  }

  function restartWord(): void {
    wordSession = null;
    if (destroyed) return;
    const active = activeTile();
    if (!active) return;
    wordSession = new WordTypingSession(wordForCard(active.card), {
      keepMistakes: false,
      onKeySound: () => playKeySound(),
      onDisplayChange: () => {
        if (destroyed || lockedWrong || lockedRow) return;
        render();
      },
      onMistake: () => {
        if (destroyed || lockedWrong || lockedRow) return;
        handleWrong();
      },
      onComplete: () => {
        if (destroyed || lockedWrong || lockedRow) return;
        handleComplete();
      },
    });
  }

  function handleKey(key: string): void {
    if (destroyed || lockedWrong) return;
    if (lockedRow) {
      if (key !== 'Backspace' && key.length === 1) {
        if (rowTimer !== null) {
          clearTimeout(rowTimer);
          rowTimer = null;
        }
        finishRowLock();
        if (!destroyed && wordSession) wordSession.handleKey(key);
      }
      return;
    }
    wordSession?.handleKey(key);
  }

  function buildGrid(): void {
    windowStartSeq = activeSeq - activeSlot;
    const total = rows * cols;
    tiles = [];
    for (let position = 0; position < total; position += 1) {
      tiles.push(createTile(cardForSequence(windowStartSeq + position), position, settings.font));
    }
    manualMeanings.clear();
    layoutRows(gridEl, tiles, cols);
  }

  function update(next: AppearanceSettings): void {
    if (destroyed) return;
    const nextCols = computeColumns(next);
    const nextRows = clamp(Math.round(next.rowCount), ROW_LIMITS.min, ROW_LIMITS.max);
    const layoutChanged = nextCols !== cols || nextRows !== rows;
    settings = { ...next };

    if (!layoutChanged) {
      applyBoardClasses();
      for (const tile of tiles) tile.wordEl.className = `tt-word ${settings.font}`;
      render();
      return;
    }

    clearTimers();
    let preserveSession = !lockedWrong && !lockedRow ? wordSession : null;
    if (lockedRow) {
      activeSeq += 1;
      activeSlot = 0;
    }
    if (lockedWrong) preserveSession = null;
    lockedWrong = false;
    lockedRow = false;
    if (!preserveSession) wordSession = null;
    rows = nextRows;
    cols = nextCols;
    if (activeSlot >= cols) activeSlot = cols - 1;

    buildGrid();
    const previousWord = preserveSession?.word ?? null;
    const nextWord = activeTile() ? wordForCard(activeTile()!.card) : null;
    if (previousWord && nextWord === previousWord) {
      wordSession = preserveSession;
    } else {
      restartWord();
    }
    render();
  }

  function overlaysOpen(): boolean {
    for (const id of ['palette-overlay', 'profile-modal', 'theme-popover']) {
      const element = document.getElementById(id);
      if (element instanceof HTMLElement && !element.hidden) return true;
    }
    return false;
  }

  function isControlTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    return Boolean(target.closest('input, select, textarea, button, a, [contenteditable="true"]'));
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (destroyed || event.isComposing) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (overlaysOpen()) return;
    if (isControlTarget(event.target)) return;
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused !== document.body && isControlTarget(focused)) return;

    const key = event.key;
    if (key === 'Backspace') {
      event.preventDefault();
      handleKey('Backspace');
      return;
    }
    if (key.length === 1 && key !== ' ') {
      event.preventDefault();
      handleKey(key);
    }
  }

  function onResize(): void {
    if (destroyed) return;
    if (computeColumns(settings) !== cols) update(settings);
  }

  function onBoardClick(event: MouseEvent): void {
    if (destroyed) return;
    const target = event.target;
    if (target instanceof HTMLElement) {
      const tileEl = target.closest<HTMLElement>('.tt-tile');
      if (tileEl && gridEl.contains(tileEl)) {
        const tile = tiles.find((entry) => entry.el === tileEl);
        const active = activeTile();
        if (tile && tile !== active && !tile.el.classList.contains('is-correct')) {
          if (manualMeanings.has(tile.el)) manualMeanings.delete(tile.el);
          else manualMeanings.add(tile.el);
          render();
        }
      }
    }
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused !== document.body) focused.blur();
  }

  buildGrid();
  applyBoardClasses();
  restartWord();
  render();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);
  boardEl.addEventListener('click', onBoardClick);

  return {
    update,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearTimers();
      wordSession = null;
      manualMeanings.clear();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      boardEl.removeEventListener('click', onBoardClick);
      boardEl.remove();
    },
  };
}
