import type { FuriganaSegment, StatRecord, StudyCard } from '../types';
import type { CycleQueue } from '../lib/typingQueue';
import { WORDS_PER_ROW_AUTO, type AppearanceSettings } from './appearance';
import { clamp, esc } from './helpers';
import { displayTextFor, typedRomajiFor, wordForCard } from './smart';

const NARROW_BREAKPOINT = 680;

export interface TileState {
  index: number;
  card: StudyCard;
  el: HTMLElement;
  wordEl: HTMLElement;
  romajiEl: HTMLElement;
  meaningEl: HTMLElement;
  historyEl: HTMLElement;
  missEl: HTMLElement;
  streakEl: HTMLElement;
  streakDots: HTMLElement[];
  sentence: boolean;
}

export function isSentenceCard(card: StudyCard): boolean {
  return card.kind === 'sentence' && Boolean(card.sentence);
}

export function sentenceSegmentsHTML(segments: FuriganaSegment[]): string {
  return segments
    .map((segment) => {
      const content =
        segment.reading && segment.reading !== segment.text
          ? `<ruby>${esc(segment.text)}<rt>${esc(segment.reading)}</rt></ruby>`
          : esc(segment.text);
      return segment.target ? `<mark class="kl-target">${content}</mark>` : content;
    })
    .join('');
}

export function computeColumns(settings: AppearanceSettings, hasSentenceCards: boolean): number {
  const narrow = window.innerWidth <= NARROW_BREAKPOINT;
  const setting = settings.wordsPerRow;
  if (setting === WORDS_PER_ROW_AUTO) {
    if (hasSentenceCards) return narrow ? 1 : 3;
    return narrow ? 3 : 6;
  }
  const requested = clamp(parseInt(setting, 10) || 6, 1, 10);
  if (hasSentenceCards) return narrow ? 1 : Math.min(requested, 3);
  return narrow ? Math.min(requested, 3) : requested;
}

export function applyBoardAppearance(
  boardEl: HTMLElement,
  settings: AppearanceSettings,
  hasSentenceCards: boolean,
  romajiOn: boolean,
): { fontClass: string; cols: number } {
  boardEl.classList.toggle('tt-no-input', settings.inputBoxHidden);
  boardEl.classList.toggle('tt-hide-romaji', !romajiOn);
  return { fontClass: settings.font, cols: computeColumns(settings, hasSentenceCards) };
}

export function createBoardElement(cardCount: number): HTMLElement {
  const boardEl = document.createElement('div');
  boardEl.className = 'tt-board';
  boardEl.innerHTML = `
    <div class="tt-grid" id="tt-grid"></div>
    <div class="tt-input-wrap">
      <div class="tt-input-box" id="tt-input-box">
        <span class="tt-input-placeholder">Type active word…</span>
        <span class="tt-input-text" id="tt-input-text"></span>
        <span class="tt-caret" aria-hidden="true"></span>
      </div>
    </div>
    <input class="tt-mobile-input" id="tt-mobile-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" tabindex="-1" aria-label="Type the active word" />
    <div class="tt-footer" aria-live="off">
      <span class="tt-foot"><span class="tt-foot-label">Words typed</span> <span class="tt-foot-num" id="tt-words-typed">0</span></span>
      <span class="tt-foot-sep" aria-hidden="true">/</span>
      <span class="tt-foot"><span class="tt-foot-label">Loaded</span> <span class="tt-foot-num">${cardCount}w</span></span>
      <span class="tt-foot-sep" aria-hidden="true">/</span>
      <span class="tt-foot"><span class="tt-foot-label">Cycle</span> <span class="tt-foot-num" id="tt-cycle">1</span></span>
      <span class="tt-foot-sep" aria-hidden="true">/</span>
      <button type="button" class="tt-end-btn" id="tt-end-test" title="End test (Ctrl + Enter)">End test</button>
    </div>
    <button type="button" class="tt-focus-exit" id="tt-focus-exit" aria-label="Show typing UI">Show UI <kbd class="tt-key">ESC</kbd></button>
    <div class="tt-toast" id="tt-toast" role="status" aria-live="polite"></div>`;
  return boardEl;
}

function createTile(card: StudyCard, index: number, fontClass: string): TileState {
  const sentence = isSentenceCard(card);
  const el = document.createElement('div');
  el.className = 'tt-tile';
  el.dataset.index = String(index);
  if (sentence) el.classList.add('is-sentence');

  const mark = document.createElement('span');
  mark.className = 'tt-tile-mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = '✓';

  const wordEl = document.createElement('div');
  wordEl.className = `tt-word ${fontClass}`;

  const romajiEl = document.createElement('div');
  romajiEl.className = 'tt-romaji';

  if (sentence && card.sentence) {
    wordEl.innerHTML = card.sentence.segments.length
      ? sentenceSegmentsHTML(card.sentence.segments)
      : esc(card.sentence.text);
    romajiEl.textContent = card.sentence.reading || '';
  } else {
    const word = wordForCard(card);
    wordEl.textContent = displayTextFor(word);
    for (const ch of [...typedRomajiFor(word)]) {
      const span = document.createElement('span');
      span.className = 'ch';
      span.textContent = ch;
      romajiEl.appendChild(span);
    }
  }

  const meaningEl = document.createElement('div');
  meaningEl.className = 'tt-meaning';
  meaningEl.textContent = card.meaning || '';

  const historyEl = document.createElement('div');
  historyEl.className = 'tt-tile-history';
  const missEl = document.createElement('span');
  missEl.className = 'tt-tile-misses';
  missEl.hidden = true;
  const streakEl = document.createElement('span');
  streakEl.className = 'tt-tile-streak';
  streakEl.setAttribute('role', 'img');
  streakEl.setAttribute('aria-label', 'Clean streak');
  const streakDots = [0, 1, 2].map(() => {
    const dot = document.createElement('span');
    dot.className = 'tt-streak-dot';
    streakEl.appendChild(dot);
    return dot;
  });
  historyEl.append(missEl, streakEl);

  el.append(mark, wordEl, romajiEl, meaningEl, historyEl);
  return { index, card, el, wordEl, romajiEl, meaningEl, historyEl, missEl, streakEl, streakDots, sentence };
}

/** Build `count` tiles starting at `startOffset` relative to the queue cursor. */
export function buildTileRange(
  cards: StudyCard[],
  queue: CycleQueue<StudyCard>,
  fontClass: string,
  startOffset: number,
  count: number,
): TileState[] {
  const tiles: TileState[] = [];
  for (let position = 0; position < count; position += 1) {
    const index = queue.indexAtOffset(startOffset + position);
    if (index < 0) continue;
    const card = cards[index];
    if (!card) continue;
    const tile = createTile(card, index, fontClass);
    if (queue.isCleared(index)) tile.el.classList.add('is-cleared');
    tiles.push(tile);
  }
  return tiles;
}

export interface WindowTiles {
  tiles: TileState[];
  activeSlot: number;
}

/**
 * Build the visible cyclic window of W = min(rows * cols, cards.length) contiguous
 * slots. Without `savedSlot` the cursor sits in slot 0; with it the active word stays
 * in the top row even when the column count changed since saving.
 */
export function buildWindowTiles(
  cards: StudyCard[],
  queue: CycleQueue<StudyCard>,
  fontClass: string,
  rows: number,
  cols: number,
  savedSlot?: number,
): WindowTiles {
  const windowSize = Math.min(rows * cols, cards.length);
  const topRowLength = Math.max(1, Math.min(cols, windowSize));
  const slot =
    savedSlot === undefined ? 0 : Math.min(Math.max(0, Math.trunc(savedSlot) || 0), topRowLength - 1);
  return {
    tiles: buildTileRange(cards, queue, fontClass, -slot, windowSize),
    activeSlot: slot,
  };
}

/** Lay the persistent tiles out into rows of `cols` columns. */
export function layoutRows(gridEl: HTMLElement, tiles: TileState[], cols: number): void {
  gridEl.style.setProperty('--tt-cols', String(cols));
  gridEl.innerHTML = '';
  const fragment = document.createDocumentFragment();
  for (let start = 0; start < tiles.length; start += cols) {
    const row = document.createElement('div');
    row.className = 'tt-row';
    const end = Math.min(start + cols, tiles.length);
    for (let index = start; index < end; index += 1) row.appendChild(tiles[index].el);
    fragment.appendChild(row);
  }
  gridEl.appendChild(fragment);
}

export function syncActiveTileDom(tiles: TileState[], active: TileState | null): void {
  for (const tile of tiles) tile.el.classList.toggle('tt-active', tile === active);
}

/** Meaning visibility rule shared by the DOM sync and click toggling. */
export function meaningShown(
  cardId: number,
  meaningClosed: ReadonlySet<number>,
  meaningOpen: ReadonlySet<number>,
  allMeanings: boolean,
): boolean {
  return meaningClosed.has(cardId) ? false : allMeanings || meaningOpen.has(cardId);
}

/** Flip one word's meaning, respecting the global Shift toggle and per-card overrides. */
export function toggleMeaningShown(
  cardId: number,
  meaningClosed: Set<number>,
  meaningOpen: Set<number>,
  allMeanings: boolean,
): void {
  const shown = meaningShown(cardId, meaningClosed, meaningOpen, allMeanings);
  if (allMeanings) {
    if (shown) meaningClosed.add(cardId);
    else meaningClosed.delete(cardId);
  } else if (shown) {
    meaningOpen.delete(cardId);
  } else {
    meaningOpen.add(cardId);
    meaningClosed.delete(cardId);
  }
}

export function syncMeaningsDom(
  tiles: TileState[],
  meaningClosed: ReadonlySet<number>,
  meaningOpen: ReadonlySet<number>,
  allMeanings: boolean,
): void {
  for (const tile of tiles) {
    const show = meaningShown(tile.card.cardId, meaningClosed, meaningOpen, allMeanings);
    tile.el.classList.toggle('is-meaning', show);
  }
}

/** Paint each tile's miss tally and three clean-streak dots from its saved stats. */
export function syncTileHistory(
  tiles: TileState[],
  statFor: (cardId: number) => StatRecord | undefined,
): void {
  for (const tile of tiles) {
    const stat = statFor(tile.card.cardId);
    const misses = Math.max(0, stat?.misses ?? 0);
    tile.missEl.hidden = misses === 0;
    tile.missEl.textContent = misses > 0 ? `${misses} miss${misses === 1 ? '' : 'es'}` : '';
    const streak = clamp(stat?.currentCleanStreak ?? 0, 0, 3);
    tile.streakDots.forEach((dot, index) => dot.classList.toggle('is-filled', index < streak));
    tile.streakEl.setAttribute(
      'aria-label',
      streak === 0 ? 'Clean streak 0 of 3' : `Clean streak ${streak} of 3`,
    );
  }
}

/** Mark typed romaji characters done/current on the one live word tile. */
export function updateRomajiDom(
  tiles: TileState[],
  active: TileState | null,
  liveState: { typed: string[]; wrong: number } | null,
): void {
  for (const tile of tiles) {
    const spans = tile.romajiEl.querySelectorAll<HTMLElement>('.ch');
    if (tile !== active || tile.sentence || !liveState) {
      spans.forEach((span) => span.classList.remove('done', 'cur'));
      continue;
    }
    const validCount = Math.max(0, liveState.typed.length - liveState.wrong);
    const showCaret = liveState.wrong === 0;
    spans.forEach((span, index) => {
      span.classList.toggle('done', index < validCount);
      span.classList.toggle('cur', showCaret && index === validCount);
    });
  }
}

export function renderInputChars(
  inputBoxEl: HTMLElement,
  inputTextEl: HTMLElement,
  chars: string[],
  wrong: number,
): void {
  inputTextEl.innerHTML = '';
  const validCount = Math.max(0, chars.length - wrong);
  inputBoxEl.classList.toggle('is-filled', chars.length > 0);
  inputBoxEl.classList.toggle('is-wrong', wrong > 0);
  chars.forEach((char, index) => {
    const span = document.createElement('span');
    span.textContent = char;
    span.className = index >= validCount ? 'tt-ch-wrong' : 'tt-ch-ok';
    inputTextEl.appendChild(span);
  });
}
