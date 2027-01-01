export interface CycleQueueState {
  cursor: number;
  cleared: number[];
  cycleCount: number;
}

/**
 * Endless review cycles over a fixed list of loaded cards.
 *
 * The cursor points at the active card. Clearing a card correctly marks it done for this
 * cycle; once every card has been cleared once the cycle is complete, the marks reset and
 * the next cycle begins. A wrong key never clears a card and never moves the cursor, so
 * the same card stays active until it is typed correctly.
 */
export class CycleQueue<T> {
  readonly items: readonly T[];
  private cursor = 0;
  private cleared = new Set<number>();
  private cycleCount = 0;

  constructor(items: readonly T[]) {
    this.items = items;
  }

  get size(): number {
    return this.items.length;
  }

  /** Completed full passes through the loaded cards. */
  get cycle(): number {
    return this.cycleCount;
  }

  get clearedCount(): number {
    return this.cleared.size;
  }

  get remaining(): number {
    return Math.max(0, this.items.length - this.cleared.size);
  }

  currentIndex(): number {
    return this.items.length === 0 ? -1 : this.cursor;
  }

  current(): T | null {
    return this.items.length === 0 ? null : this.items[this.cursor];
  }

  /** Index of the card `offset` places after the active one, wrapping around. */
  indexAtOffset(offset: number): number {
    const size = this.items.length;
    if (size === 0) return -1;
    return (((this.cursor + offset) % size) + size) % size;
  }

  cardAtOffset(offset: number): T | null {
    const index = this.indexAtOffset(offset);
    return index < 0 ? null : this.items[index];
  }

  /** True when the card at `index` has already been cleared in the current cycle. */
  isCleared(index: number): boolean {
    return this.cleared.has(index);
  }

  /** Snapshot the cursor, cleared marks and completed cycle count. */
  exportState(): CycleQueueState {
    return {
      cursor: this.cursor,
      cleared: [...this.cleared].sort((a, b) => a - b),
      cycleCount: this.cycleCount,
    };
  }

  /** Restore a snapshot; invalid values are clamped or ignored. */
  restoreState(state: Partial<CycleQueueState> | null | undefined): void {
    const size = this.items.length;
    if (size === 0) {
      this.cursor = 0;
      this.cleared.clear();
      this.cycleCount = 0;
      return;
    }
    const rawCursor = Number(state?.cursor);
    this.cursor = Number.isFinite(rawCursor)
      ? Math.min(size - 1, Math.max(0, Math.trunc(rawCursor)))
      : 0;
    this.cleared.clear();
    if (Array.isArray(state?.cleared)) {
      for (const value of state.cleared) {
        const index = Number(value);
        if (Number.isInteger(index) && index >= 0 && index < size) this.cleared.add(index);
      }
    }
    if (this.cleared.size >= size) this.cleared.clear();
    const rawCycle = Number(state?.cycleCount);
    this.cycleCount = Number.isFinite(rawCycle) ? Math.max(0, Math.trunc(rawCycle)) : 0;
  }

  /** Move to the next card. The active card goes to the back of the queue. */
  advance(): void {
    if (this.items.length === 0) return;
    this.cursor = (this.cursor + 1) % this.items.length;
  }

  /**
   * Mark the card at `index` as cleared this cycle. Returns true when that was the last
   * uncleared card: the cycle count goes up and the marks reset for the next cycle.
   */
  clearAt(index: number): boolean {
    if (this.items.length === 0) return false;
    this.cleared.add(index);
    if (this.cleared.size >= this.items.length) {
      this.cleared.clear();
      this.cycleCount += 1;
      return true;
    }
    return false;
  }
}
