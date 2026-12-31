import type { StudyCard } from '../types';

export interface RetryEntry {
  card: StudyCard;
  /** Timestamp (ms) when the retry is due. */
  dueAt: number;
  /** Insertion order, used to break ties between retries due at the same time. */
  seq: number;
}

/** Fresh cards always come first in their original order; missed cards wait in `retries`. */
export interface TypingQueue {
  fresh: StudyCard[];
  retries: RetryEntry[];
  nextSeq: number;
}

export interface NextCard {
  card: StudyCard;
  /** True when the card came back from the retry schedule. */
  fromRetry: boolean;
  /** True when the retry was pulled before its due time because no fresh cards were left. */
  early: boolean;
}

export interface PullResult {
  queue: TypingQueue;
  next: NextCard | null;
}

export function createTypingQueue(cards: readonly StudyCard[]): TypingQueue {
  return { fresh: [...cards], retries: [], nextSeq: 1 };
}

/** Queue a card to come back at `dueAt` (ms timestamp). Re-scheduling replaces its pending retry. */
export function scheduleRetry(queue: TypingQueue, card: StudyCard, dueAt: number): TypingQueue {
  return {
    fresh: queue.fresh,
    retries: [
      ...queue.retries.filter((entry) => entry.card.cardId !== card.cardId),
      { card, dueAt, seq: queue.nextSeq },
    ],
    nextSeq: queue.nextSeq + 1,
  };
}

/**
 * Take the next card. Fresh cards are served first. Once none are left, the retry
 * that is due earliest comes next; if it is not due yet it is pulled forward early
 * so the session keeps moving instead of stalling on the clock.
 */
export function pullNextCard(queue: TypingQueue, now: number): PullResult {
  if (queue.fresh.length > 0) {
    const [card, ...rest] = queue.fresh;
    return {
      queue: { ...queue, fresh: rest },
      next: { card, fromRetry: false, early: false },
    };
  }
  if (queue.retries.length === 0) {
    return { queue, next: null };
  }

  let bestIndex = 0;
  for (let index = 1; index < queue.retries.length; index += 1) {
    const candidate = queue.retries[index];
    const best = queue.retries[bestIndex];
    if (candidate.dueAt < best.dueAt || (candidate.dueAt === best.dueAt && candidate.seq < best.seq)) {
      bestIndex = index;
    }
  }

  const best = queue.retries[bestIndex];
  const retries = queue.retries.filter((_, index) => index !== bestIndex);
  return {
    queue: { ...queue, retries },
    next: { card: best.card, fromRetry: true, early: best.dueAt > now },
  };
}

export function isSessionComplete(queue: TypingQueue): boolean {
  return queue.fresh.length === 0 && queue.retries.length === 0;
}
