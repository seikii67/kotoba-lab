/**
 * Endless review cycles over a fixed list of loaded cards.
 *
 * The cursor points at the active card. Clearing a card correctly marks it done for this
 * cycle; once every card has been cleared once the cycle is complete, the marks reset and
 * the next cycle begins. A wrong key never clears a card: the cursor simply moves on, so
 * the missed card stays in the cycle and comes back after the remaining cards.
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
