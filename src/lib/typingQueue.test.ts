import { describe, expect, it } from 'vitest';
import type { StudyCard } from '../types';
import { createTypingQueue, isSessionComplete, pullNextCard, scheduleRetry } from './typingQueue';

function card(cardId: number): StudyCard {
  return {
    cardId,
    noteId: cardId,
    deckName: 'Deck',
    modelName: 'Model',
    prompt: `語${cardId}`,
    accepted: ['ご'],
    meaning: 'word',
    audio: [],
  };
}

describe('typingQueue', () => {
  it('serves fresh cards in their original order before any retry', () => {
    const a = card(1);
    const b = card(2);
    let queue = createTypingQueue([a, b]);
    queue = scheduleRetry(queue, a, 1_000);

    const first = pullNextCard(queue, 5_000);
    expect(first.next).toEqual({ card: a, fromRetry: false, early: false });
    const second = pullNextCard(first.queue, 5_000);
    expect(second.next).toEqual({ card: b, fromRetry: false, early: false });
  });

  it('pulls the earliest-due retry once the fresh queue is empty', () => {
    const a = card(1);
    const b = card(2);
    const c = card(3);
    let queue = createTypingQueue([a]);
    queue = pullNextCard(queue, 0).queue;
    queue = scheduleRetry(queue, a, 10_000);
    queue = scheduleRetry(queue, b, 5_000);
    queue = scheduleRetry(queue, c, 7_000);

    const first = pullNextCard(queue, 4_000);
    expect(first.next).toEqual({ card: b, fromRetry: true, early: true });
    const second = pullNextCard(first.queue, 4_000);
    expect(second.next).toEqual({ card: c, fromRetry: true, early: true });
    const third = pullNextCard(second.queue, 4_000);
    expect(third.next).toEqual({ card: a, fromRetry: true, early: true });
    expect(isSessionComplete(third.queue)).toBe(true);
  });

  it('marks a retry as early only when it is not due yet', () => {
    const a = card(1);
    let queue = createTypingQueue([]);
    queue = scheduleRetry(queue, a, 5_000);

    const onTime = pullNextCard(queue, 5_000);
    expect(onTime.next).toEqual({ card: a, fromRetry: true, early: false });
    const late = pullNextCard(queue, 6_000);
    expect(late.next).toEqual({ card: a, fromRetry: true, early: false });
    const early = pullNextCard(queue, 4_999);
    expect(early.next).toEqual({ card: a, fromRetry: true, early: true });
  });

  it('breaks due-time ties by insertion order', () => {
    const a = card(1);
    const b = card(2);
    let queue = createTypingQueue([]);
    queue = scheduleRetry(queue, a, 3_000);
    queue = scheduleRetry(queue, b, 3_000);

    const first = pullNextCard(queue, 0);
    expect(first.next?.card).toBe(a);
    const second = pullNextCard(first.queue, 0);
    expect(second.next?.card).toBe(b);
  });

  it('returns null and reports completion when nothing is left', () => {
    const empty = createTypingQueue([]);
    expect(isSessionComplete(empty)).toBe(true);
    expect(pullNextCard(empty, 0).next).toBeNull();

    const a = card(1);
    let queue = createTypingQueue([a]);
    expect(isSessionComplete(queue)).toBe(false);
    const taken = pullNextCard(queue, 0);
    expect(isSessionComplete(taken.queue)).toBe(true);
    queue = scheduleRetry(taken.queue, a, 100);
    expect(isSessionComplete(queue)).toBe(false);
    expect(isSessionComplete(pullNextCard(queue, 100).queue)).toBe(true);
  });

  it('keeps the same card requeueable until it is finally answered', () => {
    const a = card(1);
    let queue = createTypingQueue([a]);
    const first = pullNextCard(queue, 0);
    queue = scheduleRetry(first.queue, a, 1_000);
    const second = pullNextCard(queue, 0);
    expect(second.next).toEqual({ card: a, fromRetry: true, early: true });
    queue = scheduleRetry(second.queue, a, 2_000);
    const third = pullNextCard(queue, 2_000);
    expect(third.next).toEqual({ card: a, fromRetry: true, early: false });
    expect(isSessionComplete(third.queue)).toBe(true);
  });
});
