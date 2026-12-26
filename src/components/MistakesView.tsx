import { useEffect, useMemo, useState } from 'react';
import { Play, RefreshCw, Search, Send } from 'lucide-react';
import type { Ease, StatRecord } from '../types';
import { getAllStats } from '../lib/db';
import { getDeckSource } from '../lib/anki';
import { playWordAudio } from '../lib/audio';
import { loadPrefs } from '../lib/storage';
import { isSteady, isWeak, lastAttemptVerdict, verdictEase, weaknessScore, type AttemptVerdict } from '../lib/grade';
import { sortStatsForBook, type BookSort } from '../lib/session';

interface Props {
  onStart: () => void;
}

function relativeDay(timestamp: number | null, now: number): string {
  if (!timestamp) return 'never';
  const start = new Date(timestamp);
  start.setHours(0, 0, 0, 0);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - start.getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

const SORTS: { value: BookSort; label: string }[] = [
  { value: 'weak-first', label: 'Needs work first' },
  { value: 'failed-first', label: 'Failed first' },
  { value: 'passed-first', label: 'Passed first' },
];

function verdictLabel(verdict: AttemptVerdict | null): string {
  if (verdict === 'pass') return 'Passed';
  if (verdict === 'fail') return 'Failed';
  return 'Not rated';
}

export default function MistakesView({ onStart }: Props) {
  const [stats, setStats] = useState<StatRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<BookSort>('weak-first');
  const [now, setNow] = useState(() => Date.now());
  const [rating, setRating] = useState<{
    enabled: boolean;
    sending: boolean;
    verdicts: Partial<Record<number, AttemptVerdict>>;
    error: string | null;
  }>({
    enabled: false,
    sending: false,
    verdicts: {},
    error: null,
  });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const rows = await getAllStats();
      setStats(rows);
      setNow(Date.now());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read local history.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const sorted = useMemo(() => sortStatsForBook(stats, now, sort), [stats, now, sort]);
  const weakCount = sorted.filter((stat) => isWeak(stat)).length;
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return sorted;
    return sorted.filter((stat) =>
      [stat.prompt, stat.reading, stat.meaning, stat.deckName].some((value) =>
        value.toLowerCase().includes(needle),
      ),
    );
  }, [query, sorted]);

  function toggleRating(cardId: number, verdict: AttemptVerdict) {
    setRating((prev) => {
      const next = { ...prev.verdicts };
      if (next[cardId] === verdict) delete next[cardId];
      else next[cardId] = verdict;
      return { ...prev, verdicts: next };
    });
  }

  function defaultVerdict(stat: StatRecord): AttemptVerdict {
    const v = lastAttemptVerdict(stat);
    return v ?? (isWeak(stat) ? 'fail' : 'pass');
  }

  function selectByVerdict(verdict: AttemptVerdict) {
    setRating((prev) => {
      const next: Partial<Record<number, AttemptVerdict>> = { ...prev.verdicts };
      for (const stat of filtered) {
        if (defaultVerdict(stat) === verdict) next[stat.cardId] = verdict;
      }
      return { ...prev, verdicts: next };
    });
  }

  async function handlePlayAudio(stat: StatRecord) {
    const backend = loadPrefs().backend ?? 'anki';
    try {
      await playWordAudio(backend, stat.audio, stat.reading || stat.prompt);
    } catch (cause) {
      console.error('Could not play audio', cause);
    }
  }

  async function sendMistakeRatings(entries: { card: number; ease: Ease }[]) {
    const backend = loadPrefs().backend ?? 'anki';
    setRating((prev) => ({ ...prev, sending: true, error: null }));
    try {
      const results = await getDeckSource(backend).answerCards(entries);
      const succeeded = results.filter(Boolean).length;
      setRating((prev) => ({
        ...prev,
        sending: false,
        enabled: false,
        verdicts: {},
        error: succeeded < entries.length ? `Sent ${succeeded} of ${entries.length} ratings.` : null,
      }));
      void load();
    } catch (cause) {
      setRating((prev) => ({
        ...prev,
        sending: false,
        error: cause instanceof Error ? cause.message : 'Could not send ratings to Anki.',
      }));
    }
  }

  const selectedEntries = Object.entries(rating.verdicts);
  const passCount = filtered.filter((stat) => defaultVerdict(stat) === 'pass').length;
  const failCount = filtered.length - passCount;

  return (
    <div className="kl-shell pb-16 pt-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Mistake book</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted)]">
              Sort by pass or fail, pick the words to send, then rate them back to Anki (Good for passed, Again for
              failed).
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[var(--muted)]">
            <span>{stats.length} tracked</span>
            <span aria-hidden="true" className="text-[var(--faint)]">·</span>
            <span>{weakCount} need work</span>
            <button
              type="button"
              className="kl-btn kl-btn-ghost px-2! py-1.5!"
              onClick={() => void load()}
              aria-label="Refresh history"
              title="Refresh history"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {error && (
          <p className="kl-alert mt-5" role="alert">{error}</p>
        )}

        {loading && stats.length === 0 ? (
          <p className="mt-8 text-sm text-[var(--muted)]">Reading local history…</p>
        ) : stats.length === 0 ? (
          <div className="kl-panel mt-6 px-6 py-12 text-center">
            <h2 className="text-lg font-semibold">No tracked cards yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--muted)]">
              Every first attempt from a typing session lands here. Words you miss will show up first in weak-first
              sessions.
            </p>
            <button type="button" className="kl-btn kl-btn-primary mt-5" onClick={onStart}>
              Start a session
            </button>
          </div>
        ) : (
          <>
            <div className="relative mt-6">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--faint)]"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search word, reading, meaning or deck"
                aria-label="Search tracked cards"
                className="kl-search"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-[var(--faint)]">Sort by</span>
              <div className="kl-seg w-auto" role="group" aria-label="Sort mistake book">
                {SORTS.map((entry) => (
                  <button
                    key={entry.value}
                    type="button"
                    className="kl-seg-btn"
                    aria-pressed={sort === entry.value}
                    onClick={() => setSort(entry.value)}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
            </div>

            {filtered.length === 0 ? (
              <p className="mt-6 text-sm text-[var(--muted)]">No tracked cards match “{query}”.</p>
            ) : (
              <>
                <ul className="kl-panel mt-4 divide-y divide-[var(--line)]">
                  {filtered.map((stat) => {
                    const steady = isSteady(stat);
                    const weak = isWeak(stat);
                    const accuracy =
                      stat.attempts > 0 ? Math.round(((stat.attempts - stat.misses) / stat.attempts) * 100) : 0;
                    const score = weak ? Math.round(weaknessScore(stat, now)) : 0;
                    const lastVerdict = lastAttemptVerdict(stat);
                    const selected = rating.verdicts[stat.cardId];
                    return (
                      <li key={stat.cardId} className="px-4 py-4 sm:px-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                            <span className="font-jp text-xl font-semibold">{stat.prompt}</span>
                            <span className="font-jp-sans text-sm font-semibold text-[var(--good)]">
                              {stat.reading}
                            </span>
                            <button
                              type="button"
                              className="kl-btn kl-btn-ghost inline-flex px-1.5! py-1!"
                              onClick={() => void handlePlayAudio(stat)}
                              aria-label={`Play audio for ${stat.prompt}`}
                              title="Play word audio"
                            >
                              <Play size={13} />
                            </button>
                            <span
                              className={`text-xs font-medium ${
                                weak ? 'text-[var(--bad)]' : steady ? 'text-[var(--good)]' : 'text-[var(--faint)]'
                              }`}
                            >
                              {weak ? 'Needs work' : steady ? 'Steady' : 'Watching'}
                            </span>
                            <span
                              className={`text-xs font-medium ${
                                lastVerdict === 'pass'
                                  ? 'text-[var(--good)]'
                                  : lastVerdict === 'fail'
                                    ? 'text-[var(--bad)]'
                                    : 'text-[var(--faint)]'
                              }`}
                            >
                              {verdictLabel(lastVerdict)}
                            </span>
                          </div>
                          {stat.meaning && (
                            <p className="mt-0.5 truncate text-xs text-[var(--muted)]">{stat.meaning}</p>
                          )}
                          <p className="mt-1 text-xs text-[var(--faint)]">
                            {stat.deckName} · last attempt {relativeDay(stat.lastAttemptAt, now)}
                            {stat.typoCount > 0
                              ? ` · ${stat.typoCount} typo${stat.typoCount === 1 ? '' : 's'}`
                              : ''}
                          </p>
                        </div>

                        <dl className="flex shrink-0 flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--muted)] sm:grid sm:grid-cols-4 sm:gap-x-4 sm:text-right">
                          <div>
                            <dt>Misses</dt>
                            <dd className="text-sm font-semibold tabular-nums text-[var(--text)]">{stat.misses}</dd>
                          </div>
                          <div>
                            <dt>Hits</dt>
                            <dd className="text-sm font-semibold tabular-nums text-[var(--text)]">{accuracy}%</dd>
                          </div>
                          <div>
                            <dt>Streak</dt>
                            <dd className="text-sm font-semibold tabular-nums text-[var(--text)]">
                              {stat.currentCleanStreak}
                            </dd>
                          </div>
                          <div>
                            <dt>Weight</dt>
                            <dd className="text-sm font-semibold tabular-nums text-[var(--text)]">
                              {weak ? score : '—'}
                            </dd>
                          </div>
                        </dl>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            className={`kl-btn kl-btn-ghost px-2.5! py-1.5! text-xs ${
                              selected === 'pass' ? 'bg-[var(--good-soft)] text-[var(--good)] border-[var(--good)]' : ''
                            }`}
                            aria-pressed={selected === 'pass'}
                            onClick={() => toggleRating(stat.cardId, 'pass')}
                            title="Rate passed → Good"
                          >
                            Pass → Good
                          </button>
                          <button
                            type="button"
                            className={`kl-btn kl-btn-ghost px-2.5! py-1.5! text-xs ${
                              selected === 'fail' ? 'bg-[var(--bad-soft)] text-[var(--bad)] border-[var(--bad)]' : ''
                            }`}
                            aria-pressed={selected === 'fail'}
                            onClick={() => toggleRating(stat.cardId, 'fail')}
                            title="Rate failed → Again"
                          >
                            Fail → Again
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {rating.enabled && (
                  <div className="kl-panel mt-6 p-5">
                    <h2 className="mb-3 text-base font-semibold">Rate selected to Anki</h2>
                    <p className="mb-4 text-sm text-[var(--muted)]">
                      Passed → Good, Failed → Again. Nothing changes in Anki until you confirm.
                    </p>
                    <div className="mb-4">
                      {selectedEntries.length === 0 && (
                        <p className="text-sm text-[var(--muted)]">No words selected.</p>
                      )}
                      {selectedEntries.map(([cardIdStr, verdict]) => {
                        const cardId = Number(cardIdStr);
                        const stat = stats.find((s) => s.cardId === cardId);
                        if (!stat) return null;
                        const ease = verdictEase(verdict ?? 'pass');
                        return (
                          <div
                            key={cardId}
                            className="flex items-center justify-between gap-3 rounded-lg border border-[var(--line)] px-3 py-2"
                          >
                            <div className="min-w-0 flex-1">
                              <span className="font-jp text-sm font-semibold">{stat.prompt}</span>
                              <p className="text-xs text-[var(--muted)]">
                                {verdict} → {EaseMetaLabel(ease)}
                              </p>
                            </div>
                            <button
                              type="button"
                              className="kl-btn kl-btn-ghost px-2! py-1! text-xs"
                              onClick={() => toggleRating(cardId, (verdict ?? 'pass') === 'pass' ? 'fail' : 'pass')}
                            >
                              Switch to {verdict === 'pass' ? 'fail' : 'pass'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <button
                        type="button"
                        className="kl-btn kl-btn-ghost"
                        disabled={rating.sending}
                        onClick={() => setRating((prev) => ({ ...prev, enabled: false, error: null }))}
                      >
                        Back to list
                      </button>
                      <button
                        type="button"
                        className="kl-btn kl-btn-primary kl-btn-lg"
                        disabled={rating.sending || selectedEntries.length === 0}
                        onClick={() => {
                          const entries = selectedEntries.map(([cardIdStr, verdict]) => ({
                            card: Number(cardIdStr),
                            ease: verdictEase(verdict ?? 'pass'),
                          }));
                          void sendMistakeRatings(entries);
                        }}
                      >
                        {rating.sending ? 'Sending…' : <span className="inline-flex items-center gap-2"><Send size={15} /> Send to Anki</span>}
                      </button>
                    </div>
                    {rating.error && (
                      <p className="kl-alert mt-4" role="alert">{rating.error}</p>
                    )}
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="kl-btn"
                    disabled={rating.sending || selectedEntries.length === 0}
                    onClick={() =>
                      setRating((prev) => ({ ...prev, enabled: !prev.enabled, error: null }))
                    }
                  >
                    {rating.enabled ? 'Hide rating panel' : `Review ${selectedEntries.length} selected`}
                  </button>
                  <button
                    type="button"
                    className="kl-btn kl-btn-ghost"
                    disabled={failCount === 0}
                    onClick={() => selectByVerdict('fail')}
                  >
                    Select failed ({failCount})
                  </button>
                  <button
                    type="button"
                    className="kl-btn kl-btn-ghost"
                    disabled={passCount === 0}
                    onClick={() => selectByVerdict('pass')}
                  >
                    Select passed ({passCount})
                  </button>
                  {selectedEntries.length > 0 && (
                    <button
                      type="button"
                      className="kl-btn kl-btn-ghost"
                      onClick={() => setRating((prev) => ({ ...prev, verdicts: {} }))}
                    >
                      Clear
                    </button>
                  )}
                  <span className="ml-auto text-xs text-[var(--muted)]">
                    {selectedEntries.length} selected
                  </span>
                  <button type="button" className="kl-btn kl-btn-primary" onClick={onStart}>
                    Start a session
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function EaseMetaLabel(ease: Ease): string {
  return ease === 3 ? 'Good' : ease === 1 ? 'Again' : ease === 2 ? 'Hard' : 'Easy';
}
