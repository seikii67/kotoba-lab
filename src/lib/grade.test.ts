import { describe, expect, it } from 'vitest';
import type { CardOutcome, StatRecord, StudyCard } from '../types';
import { applyAttempt, isSteady, isWeak, lastAttemptVerdict, statKind, suggestEase, verdictEase, weaknessScore } from './grade';

const card: StudyCard = {
  cardId: 1,
  noteId: 1,
  deckName: 'Test',
  modelName: 'Test',
  prompt: '成績',
  accepted: ['せいせき'],
  meaning: 'grades',
  audio: [],
};

const day = 86_400_000;

function outcome(firstTry: CardOutcome['firstTry'], elapsedMs: number): CardOutcome {
  return { card, firstTry, typed: '', elapsedMs };
}

describe('suggestEase', () => {
  it('never suggests Easy and follows first-attempt evidence', () => {
    expect(suggestEase(outcome('miss', 500))).toBe(1);
    expect(suggestEase(outcome('typo', 9000))).toBe(3);
    expect(suggestEase(outcome('correct', 1800))).toBe(3);
    expect(suggestEase(outcome('correct', 3500))).toBe(2);
    expect(suggestEase(outcome('correct', 20_000))).toBe(2);
  });

  it('scales the slow threshold with reading length', () => {
    const longCard: StudyCard = { ...card, accepted: ['はしりまわること'] };
    expect(
      suggestEase({ card: longCard, firstTry: 'correct', elapsedMs: 5000 }),
    ).toBe(3);
    expect(
      suggestEase({ card: longCard, firstTry: 'correct', elapsedMs: 6500 }),
    ).toBe(2);
  });
});

describe('applyAttempt and steady status', () => {
  it('tracks misses, clean streaks and dates', () => {
    const start = new Date(2026, 0, 10, 12).getTime();
    let stat = applyAttempt(undefined, card, { firstTry: 'miss', elapsedMs: 1000, now: start });
    expect(stat.misses).toBe(1);
    expect(stat.attempts).toBe(1);
    expect(isWeak(stat)).toBe(true);

    stat = applyAttempt(stat, card, { firstTry: 'correct', elapsedMs: 1200, now: start + day });
    stat = applyAttempt(stat, card, { firstTry: 'correct', elapsedMs: 1100, now: start + 2 * day });
    expect(stat.currentCleanStreak).toBe(2);
    expect(isSteady(stat)).toBe(false);

    stat = applyAttempt(stat, card, { firstTry: 'correct', elapsedMs: 1000, now: start + 3 * day });
    expect(stat.currentCleanStreak).toBe(3);
    expect(new Set(stat.lastCleanDates).size).toBe(3);
    expect(isSteady(stat)).toBe(true);
    expect(isWeak(stat)).toBe(false);
  });

  it('does not call three clean tries on the same day steady', () => {
    const start = new Date(2026, 0, 10, 12).getTime();
    let stat = applyAttempt(undefined, card, { firstTry: 'correct', elapsedMs: 1000, now: start });
    stat = applyAttempt(stat, card, { firstTry: 'correct', elapsedMs: 1000, now: start + 60_000 });
    stat = applyAttempt(stat, card, { firstTry: 'correct', elapsedMs: 1000, now: start + 120_000 });
    expect(stat.currentCleanStreak).toBe(3);
    expect(isSteady(stat)).toBe(false);
  });

  it('keeps typos out of attempts, misses and clean streaks', () => {
    const start = new Date(2026, 0, 10, 12).getTime();
    let stat = applyAttempt(undefined, card, { firstTry: 'correct', elapsedMs: 1000, now: start });
    stat = applyAttempt(stat, card, { firstTry: 'typo', elapsedMs: 500, now: start + 1000 });
    expect(stat.typoCount).toBe(1);
    expect(stat.attempts).toBe(1);
    expect(stat.misses).toBe(0);
    expect(stat.currentCleanStreak).toBe(1);
  });

  it('a later miss resets the streak', () => {
    const start = new Date(2026, 0, 10, 12).getTime();
    let stat = applyAttempt(undefined, card, { firstTry: 'correct', elapsedMs: 1000, now: start });
    stat = applyAttempt(stat, card, { firstTry: 'miss', elapsedMs: 1000, now: start + day });
    expect(stat.currentCleanStreak).toBe(0);
    expect(stat.lastCleanDates).toEqual([]);
    expect(stat.misses).toBe(1);
  });
});

describe('statKind', () => {
  it('stores the card kind on a new stat row', () => {
    const sentenceCard: StudyCard = {
      ...card,
      cardId: 2,
      kind: 'sentence',
      prompt: '私は学生です。',
      accepted: ['わたしはがくせいです'],
    };
    const row = applyAttempt(undefined, sentenceCard, { firstTry: 'miss', elapsedMs: 1000, now: Date.now() });
    expect(row.kind).toBe('sentence');
    expect(statKind(row)).toBe('sentence');
  });

  it('infers sentence vs word for rows saved before kind existed', () => {
    const legacySentence = {
      ...applyAttempt(undefined, card, { firstTry: 'miss', elapsedMs: 1000, now: Date.now() }),
      kind: undefined,
      prompt: '今日はいい天気ですね',
      reading: 'きょうはいいてんきですね',
    };
    const legacyWord = { ...legacySentence, prompt: '天気', reading: 'てんき' };
    expect(statKind(legacySentence)).toBe('sentence');
    expect(statKind(legacyWord)).toBe('word');
  });
});

describe('weaknessScore', () => {
  it('ranks frequent recent misses above one old miss', () => {
    const now = Date.now();
    const recent = {
      ...applyAttempt(undefined, card, { firstTry: 'miss', elapsedMs: 1000, now: now - day }),
    };
    recent.misses = 3;
    recent.attempts = 4;
    recent.lastMissAt = now - day;
    const old = applyAttempt(undefined, card, { firstTry: 'miss', elapsedMs: 1000, now: now - 30 * day });
    expect(weaknessScore(recent, now)).toBeGreaterThan(weaknessScore(old, now));
  });
});

describe('lastAttemptVerdict and verdictEase', () => {
  const start = new Date(2026, 0, 10, 12).getTime();

  it('infers pass/fail from attempts and maps to Good/Again', () => {
    const passed = applyAttempt(undefined, card, { firstTry: 'correct', elapsedMs: 1000, now: start });
    expect(lastAttemptVerdict(passed)).toBe('pass');
    expect(verdictEase('pass')).toBe(3);

    const failed = applyAttempt(passed, card, { firstTry: 'miss', elapsedMs: 1000, now: start + day });
    expect(lastAttemptVerdict(failed)).toBe('fail');
    expect(verdictEase('fail')).toBe(1);

    // A typo does not change the latest graded verdict.
    const withTypo = applyAttempt(failed, card, { firstTry: 'typo', elapsedMs: 500, now: start + 2 * day });
    expect(lastAttemptVerdict(withTypo)).toBe('fail');
  });

  it('returns null for untracked cards', () => {
    expect(lastAttemptVerdict(applyAttempt(undefined, card, { firstTry: 'correct', elapsedMs: 1000, now: start }))).toBe(
      'pass',
    );
    const untracked: StatRecord = {
      cardId: 9,
      deckName: 'Test',
      prompt: 'x',
      reading: 'x',
      meaning: '',
      attempts: 0,
      misses: 0,
      typoCount: 0,
      totalMs: 0,
      currentCleanStreak: 0,
      lastCleanDates: [],
      lastResult: null,
      lastAttemptAt: null,
      lastMissAt: null,
      updatedAt: start,
    };
    expect(lastAttemptVerdict(untracked)).toBeNull();
  });
});
