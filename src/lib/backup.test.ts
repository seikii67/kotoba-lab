import { describe, expect, it } from 'vitest';
import { parseBackup } from './backup';

function stat(cardId: number) {
  return {
    cardId,
    deckName: 'Mining',
    prompt: '遠慮',
    reading: 'えんりょ',
    meaning: 'reserve; restraint; holding back',
    attempts: 3,
    misses: 3,
    typoCount: 0,
    totalMs: 4742,
    currentCleanStreak: 0,
    lastCleanDates: [],
    audio: [],
    lastResult: 'fail' as const,
    lastAttemptAt: 1_000,
    lastMissAt: 1_000,
    updatedAt: 1_000,
    kind: 'word' as const,
  };
}

function archived(cardId: number) {
  return {
    ...stat(cardId),
    verdict: 'pass' as const,
    ease: 3 as const,
    archivedAt: 2_000,
  };
}

function basePayload(extra: Record<string, unknown> = {}) {
  return {
    app: 'kotoba-lab',
    version: 1,
    exportedAt: 1_700_000_000_000,
    prefs: { backend: 'anki' },
    mappings: {},
    presets: [],
    mistakePrefs: {},
    dailyLog: [],
    pendingRatings: [],
    stats: [stat(1)],
    ...extra,
  };
}

describe('parseBackup', () => {
  it('round-trips archived records alongside active stats', () => {
    const text = JSON.stringify(basePayload({ archived: [archived(10), archived(11)] }));
    const { payload, error } = parseBackup(text);

    expect(error).toBeNull();
    expect(payload?.stats.map((row) => row.cardId)).toEqual([1]);
    expect(payload?.archived.map((row) => row.cardId)).toEqual([10, 11]);
    expect(payload?.archived[0].verdict).toBe('pass');
    expect(payload?.archived[0].ease).toBe(3);
    expect(payload?.archived[0].archivedAt).toBe(2_000);
  });

  it('accepts backups written before the archive table existed', () => {
    const { payload, error } = parseBackup(JSON.stringify(basePayload()));

    expect(error).toBeNull();
    expect(payload?.archived).toEqual([]);
    expect(payload?.stats).toHaveLength(1);
  });

  it('drops archived rows that are missing verdict, ease or archivedAt', () => {
    const good = archived(20);
    const badEase = { ...archived(21), ease: 9 };
    const badVerdict = { ...archived(22), verdict: 'maybe' };
    const { archivedAt: _omitted, ...noTimestamp } = archived(23);
    const notAnObject = 'nope';
    const text = JSON.stringify(
      basePayload({ archived: [good, badEase, badVerdict, noTimestamp, notAnObject] }),
    );

    const { payload, error } = parseBackup(text);

    expect(error).toBeNull();
    expect(payload?.archived.map((row) => row.cardId)).toEqual([20]);
  });

  it('rejects non-Kotoba files, wrong versions and malformed stats', () => {
    expect(parseBackup('not json').error).toBe('That file is not valid JSON.');
    expect(parseBackup('[]').error).toBe('That JSON is not a Kotoba Lab backup.');
    expect(parseBackup(JSON.stringify(basePayload({ app: 'other' }))).error).toBe(
      'That JSON is not a Kotoba Lab backup.',
    );
    expect(parseBackup(JSON.stringify(basePayload({ version: 2 }))).error).toBe(
      'Unsupported backup version: 2',
    );
    expect(parseBackup(JSON.stringify(basePayload({ stats: [{ cardId: 1 }] }))).error).toBe(
      'Backup stats are missing or malformed.',
    );
  });

  it('carries archived rows through even when stats are empty', () => {
    const text = JSON.stringify(basePayload({ stats: [], archived: [archived(30)] }));
    const { payload, error } = parseBackup(text);

    expect(error).toBeNull();
    expect(payload?.stats).toEqual([]);
    expect(payload?.archived.map((row) => row.prompt)).toEqual(['遠慮']);
  });
});
