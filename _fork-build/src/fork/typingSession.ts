import type {
  FirstTry,
  SessionConfig,
  SessionOutcome,
  SessionSummaryData,
  StatRecord,
  StudyCard,
} from '../types';
import { countMistakes, recordAttempt } from '../lib/history';
import { isMistake } from '../lib/grade';
import {
  clearSessionSnapshot,
  configForSnapshot,
  type SessionSnapshotMeta,
} from '../lib/snapshot';
import type { SessionPoolMode } from '../lib/poolIdentity';
import { CycleQueue } from '../lib/typingQueue';
import { toggleMeaningShown } from './boardTiles';
import { typedRomajiFor, wordForCard, WordTypingSession } from './smart';

export type LockState = 'none' | 'wrong' | 'row';

export interface TouchEntry {
  misses: number;
  firstKind: FirstTry | null;
  firstMs: number;
}

export interface RestoredCardInput {
  wordTyped?: string;
  cardElapsedMs?: number;
}

export interface CorrectResult {
  card: StudyCard;
  cycleDone: boolean;
  cycle: number;
}

export interface TypingSessionOptions {
  cards: StudyCard[];
  config: SessionConfig;
  initialStats: StatRecord[];
  sessionId: string;
  profileId: string;
  poolKey: string;
  poolMode: SessionPoolMode;
  restore?: SessionSnapshotMeta | null;
  onKeySound?: () => void;
  /** Word input display changed: the shell should render and queue a snapshot. */
  onChange?: () => void;
  /** A word was answered correctly; the shell advances the board. */
  onCorrect?: (result: CorrectResult) => void;
  onMistakeCount?: (count: number) => void;
  onStatsError?: (error: unknown) => void;
}

function commonPrefixLength(a: string, b: string): number {
  const left = [...a.toLowerCase()];
  const right = [...b.toLowerCase()];
  let index = 0;
  while (index < left.length && index < right.length && left[index] === right[index]) index += 1;
  return index;
}

/**
 * Typing session state and history: queue, inputs, stats, touches, meanings,
 * timing, snapshot metadata and the finish summary. No DOM access.
 */
export class TypingSession {
  readonly cards: StudyCard[];
  readonly queue: CycleQueue<StudyCard>;
  readonly sessionId: string;
  readonly profileId: string;
  readonly poolKey: string;
  readonly poolMode: SessionPoolMode;

  private readonly baseConfig: SessionConfig;
  private readonly callbacks: {
    onKeySound?: () => void;
    onChange?: () => void;
    onCorrect?: (result: CorrectResult) => void;
    onMistakeCount?: (count: number) => void;
    onStatsError?: (error: unknown) => void;
  };
  private readonly stats = new Map<number, StatRecord>();
  private readonly touches = new Map<number, TouchEntry>();
  private readonly meaningOpenSet: Set<number>;
  private readonly meaningClosedSet: Set<number>;
  private readonly startedAt: number;
  private readonly elapsedBaseMs: number;

  private _threshold: number | null;
  private _romajiOn: boolean;
  private _allMeanings: boolean;
  private _activeSlot = 0;
  private _lockState: LockState = 'none';
  private _finished = false;
  private _disposed = false;
  private _attemptToken = 0;
  private _typedTotal: number;
  private _missesTotal: number;
  private lastMistakeCount = -1;
  private wordSession: WordTypingSession | null = null;
  private cardStartedAt: number;

  constructor(options: TypingSessionOptions) {
    const restore = options.restore ?? null;
    this.cards = options.cards;
    this.queue = new CycleQueue<StudyCard>(options.cards);
    if (restore) this.queue.restoreState(restore.queue);

    this.sessionId = options.sessionId;
    this.profileId = options.profileId;
    this.poolKey = options.poolKey;
    this.poolMode = options.poolMode;
    this.baseConfig = options.config;
    this.callbacks = {
      onKeySound: options.onKeySound,
      onChange: options.onChange,
      onCorrect: options.onCorrect,
      onMistakeCount: options.onMistakeCount,
      onStatsError: options.onStatsError,
    };

    for (const row of options.initialStats) this.stats.set(row.cardId, row);
    this._threshold =
      options.config.mistakeThreshold === null || !Number.isFinite(options.config.mistakeThreshold)
        ? null
        : Math.max(1, Math.round(options.config.mistakeThreshold));
    this._romajiOn = restore ? restore.romajiOn : true;
    this.meaningOpenSet = new Set(restore ? restore.meaningOpen : []);
    this.meaningClosedSet = new Set(restore ? restore.meaningClosed : []);
    this._allMeanings = restore ? restore.allMeanings : false;
    this._typedTotal = restore ? restore.typedTotal : 0;
    this._missesTotal = restore ? restore.missesTotal : 0;
    if (restore) {
      for (const entry of restore.touches) {
        this.touches.set(entry.cardId, {
          misses: entry.misses,
          firstKind: entry.firstKind,
          firstMs: entry.firstMs,
        });
      }
    }
    this.elapsedBaseMs = restore ? Math.max(0, restore.elapsedMs) : 0;
    const now = performance.now();
    this.startedAt = now;
    this.cardStartedAt = now;
  }

  get lockState(): LockState {
    return this._lockState;
  }

  get activeSlot(): number {
    return this._activeSlot;
  }

  get finished(): boolean {
    return this._finished;
  }

  get attemptToken(): number {
    return this._attemptToken;
  }

  get typedTotal(): number {
    return this._typedTotal;
  }

  get romajiOn(): boolean {
    return this._romajiOn;
  }

  get allMeanings(): boolean {
    return this._allMeanings;
  }

  get meaningOpen(): ReadonlySet<number> {
    return this.meaningOpenSet;
  }

  get meaningClosed(): ReadonlySet<number> {
    return this.meaningClosedSet;
  }

  currentCard(): StudyCard | null {
    return this.queue.current();
  }

  statFor(cardId: number): StatRecord | undefined {
    return this.stats.get(cardId);
  }

  cardIsMistake(cardId: number): boolean {
    const stat = this.stats.get(cardId);
    return stat ? isMistake(stat, this._threshold) : false;
  }

  setActiveSlot(slot: number): void {
    this._activeSlot = slot;
  }

  advanceSlot(): void {
    this._activeSlot += 1;
  }

  lockRow(): void {
    this._lockState = 'row';
  }

  clearLock(): void {
    this._lockState = 'none';
  }

  notifyMistakeCount(force = false): void {
    const count = countMistakes([...this.stats.values()], this._threshold);
    if (!force && count === this.lastMistakeCount) return;
    this.lastMistakeCount = count;
    this.callbacks.onMistakeCount?.(count);
  }

  inputDisplay(): { chars: string[]; wrong: number } {
    if (this._finished || this._disposed || this._lockState !== 'none') {
      return { chars: [], wrong: 0 };
    }
    const card = this.queue.current();
    if (!card) return { chars: [], wrong: 0 };
    if (!this.wordSession) return { chars: [], wrong: 0 };
    const state = this.wordSession.getState();
    return { chars: state.typed, wrong: state.wrong };
  }

  liveDisplay(): { typed: string[]; wrong: number } | null {
    if (this._finished || this._disposed || this._lockState !== 'none' || !this.wordSession) return null;
    const state = this.wordSession.getState();
    return { typed: state.typed, wrong: state.wrong };
  }

  private touch(cardId: number): TouchEntry {
    let entry = this.touches.get(cardId);
    if (!entry) {
      entry = { misses: 0, firstKind: null, firstMs: 0 };
      this.touches.set(cardId, entry);
    }
    return entry;
  }

  private currentElapsedMs(): number {
    return Math.max(0, Math.round(this.elapsedBaseMs + Math.max(0, performance.now() - this.startedAt)));
  }

  private notifyChange(): void {
    if (this._disposed) return;
    this.callbacks.onChange?.();
  }

  /** Build the resumable snapshot; field mappings are overlaid fresh on restore. */
  snapshotMeta(): SessionSnapshotMeta {
    const now = performance.now();
    const rowLocked = this._lockState === 'row';
    const unlocked = this._lockState === 'none';
    const activeCard = this.queue.current();
    const wordTyped = unlocked && this.wordSession && activeCard ? this.wordSession.getTypedDisplay() : '';
    return {
      version: 1,
      sessionId: this.sessionId,
      profileId: this.profileId,
      poolKey: this.poolKey,
      poolMode: this.poolMode,
      config: configForSnapshot(this.baseConfig, this._threshold),
      queue: this.queue.exportState(),
      activeSlot: rowLocked ? 0 : this._activeSlot,
      typedTotal: this._typedTotal,
      missesTotal: this._missesTotal,
      touches: [...this.touches.entries()].map(([cardId, entry]) => ({
        cardId,
        misses: entry.misses,
        firstKind: entry.firstKind,
        firstMs: entry.firstMs,
      })),
      allMeanings: this._allMeanings,
      meaningOpen: [...this.meaningOpenSet],
      meaningClosed: [...this.meaningClosedSet],
      elapsedMs: this.currentElapsedMs(),
      cardElapsedMs: this._lockState === 'none' ? Math.max(0, Math.round(now - this.cardStartedAt)) : 0,
      wordTyped,
      romajiOn: this._romajiOn,
      savedAt: Date.now(),
    };
  }

  /** Prepare the active card; returns the hidden mobile input seed. */
  startCard(restored?: RestoredCardInput): string {
    if (this._finished || this._disposed) return '';
    const card = this.queue.current();
    if (!card) return '';
    this._attemptToken += 1;
    const token = this._attemptToken;
    this.cardStartedAt = performance.now() - Math.max(0, Math.round(restored?.cardElapsedMs ?? 0));
    let mobileSeed = '';
    const word = wordForCard(card);
    const canonical = typedRomajiFor(word);
    const wordSession = new WordTypingSession(word, {
      keepMistakes: false,
      onKeySound: () => this.callbacks.onKeySound?.(),
      onDisplayChange: () => {
        if (token !== this._attemptToken || this._lockState !== 'none' || this._finished || this._disposed) return;
        this.notifyChange();
      },
      onMistake: (typed) => {
        if (token !== this._attemptToken || this._lockState !== 'none' || this._finished || this._disposed) return;
        const valid = commonPrefixLength(typed, canonical);
        this.handleWrong(card, Math.max(1, typed.length - valid));
      },
      onComplete: () => {
        if (token !== this._attemptToken || this._lockState !== 'none' || this._finished || this._disposed) return;
        this.handleCorrect(card);
      },
    });
    this.wordSession = wordSession;
    if (restored?.wordTyped) {
      wordSession.restoreTyped(restored.wordTyped);
      mobileSeed = wordSession.getTypedDisplay();
    }
    this.notifyChange();
    return mobileSeed;
  }

  typeKey(key: string): void {
    if (this._lockState !== 'none' || this._finished || this._disposed) return;
    const card = this.queue.current();
    if (!card) return;
    if (key !== 'Backspace' && key.length !== 1) return;
    this.wordSession?.handleKey(key);
  }

  /** A reveal shortcut was used while the word was active and fail-on-reveal is on. Returns true if a miss was recorded. */
  failReveal(): boolean {
    if (this._lockState !== 'none' || this._finished || this._disposed) return false;
    const card = this.queue.current();
    if (!card) return false;
    this.handleWrong(card, 1);
    return this._lockState === 'wrong';
  }

  private handleWrong(card: StudyCard, wrongCount: number): void {
    void wrongCount;
    if (this._lockState !== 'none' || this._finished || this._disposed) return;
    this._attemptToken += 1;
    this._lockState = 'wrong';
    const elapsedMs = Math.max(0, Math.round(performance.now() - this.cardStartedAt));
    this._missesTotal += 1;
    const entry = this.touch(card.cardId);
    entry.misses += 1;
    if (entry.firstKind === null) {
      entry.firstKind = 'miss';
      entry.firstMs = elapsedMs;
    }
    const result = recordAttempt(
      card,
      this.stats.get(card.cardId),
      { firstTry: 'miss', elapsedMs, now: Date.now() },
      this.profileId,
    );
    this.stats.set(card.cardId, result.stat);
    if (result.error) this.callbacks.onStatsError?.(result.error);
    this.notifyMistakeCount();
    // Clear the input and word session at once, but keep the same card active.
    this.wordSession = null;
    this.notifyChange();
  }

  private handleCorrect(card: StudyCard): void {
    if (this._lockState !== 'none' || this._finished || this._disposed) return;
    this._attemptToken += 1;
    const elapsedMs = Math.max(0, Math.round(performance.now() - this.cardStartedAt));
    const result = recordAttempt(
      card,
      this.stats.get(card.cardId),
      { firstTry: 'correct', elapsedMs, now: Date.now() },
      this.profileId,
    );
    this.stats.set(card.cardId, result.stat);
    if (result.error) this.callbacks.onStatsError?.(result.error);
    const entry = this.touch(card.cardId);
    if (entry.firstKind === null) {
      entry.firstKind = 'correct';
      entry.firstMs = elapsedMs;
    }
    this._typedTotal += 1;

    const clearedIndex = this.queue.currentIndex();
    const cycleDone = this.queue.clearAt(clearedIndex);
    this.queue.advance();
    this.wordSession = null;

    this.callbacks.onCorrect?.({ card, cycleDone, cycle: this.queue.cycle });
    this.notifyChange();
  }

  toggleMeaning(cardId: number): void {
    if (this._finished || this._disposed) return;
    toggleMeaningShown(cardId, this.meaningClosedSet, this.meaningOpenSet, this._allMeanings);
    this.notifyChange();
  }

  toggleAllMeanings(): void {
    if (this._finished || this._disposed) return;
    this._allMeanings = !this._allMeanings;
    this.notifyChange();
  }

  toggleRomaji(): void {
    if (this._finished || this._disposed) return;
    this._romajiOn = !this._romajiOn;
    this.notifyChange();
  }

  setThreshold(next: number | null): void {
    if (this._finished || this._disposed) return;
    const value = next === null || !Number.isFinite(next) ? null : Math.max(1, Math.round(next));
    if (value === this._threshold) return;
    this._threshold = value;
    this.notifyMistakeCount();
    this.notifyChange();
  }

  finish(): SessionSummaryData | null {
    if (this._finished || this._disposed) return null;
    this._finished = true;
    this._attemptToken += 1;
    this._lockState = 'none';
    this.wordSession = null;
    const outcomes: SessionOutcome[] = [];
    for (const card of this.cards) {
      const entry = this.touches.get(card.cardId);
      if (!entry || entry.firstKind === null) continue;
      outcomes.push({
        card,
        firstTry: entry.firstKind,
        elapsedMs: Math.max(0, Math.round(entry.firstMs)),
        misses: entry.misses,
      });
    }
    const clean = outcomes.filter((outcome) => outcome.firstTry === 'correct').length;
    const summary: SessionSummaryData = {
      wordsTyped: this._typedTotal,
      misses: this._missesTotal,
      clean,
      unique: outcomes.length,
      loaded: this.cards.length,
      cycles: this.queue.cycle,
      elapsedMs: this.currentElapsedMs(),
      outcomes,
    };
    clearSessionSnapshot(this.profileId, this.sessionId);
    return summary;
  }

  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    this._attemptToken += 1;
    this.wordSession = null;
    this._lockState = 'none';
  }
}
