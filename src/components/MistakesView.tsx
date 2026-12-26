import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import type { StatRecord } from '../types';
import { getAllStats } from '../lib/db';
import { isSteady, isWeak, weaknessScore } from '../lib/grade';
import { sortStatsForBook } from '../lib/session';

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

export default function MistakesView({ onStart }: Props) {
  const [stats, setStats] = useState<StatRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());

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

  const sorted = useMemo(() => sortStatsForBook(stats, now), [stats, now]);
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

  return (
    <div className="kl-shell pb-16 pt-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Mistake book</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted)]">
              Words you miss most rise to the top. Three clean first tries across two days marks a card steady.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[var(--muted)]">
            <span>{stats.length} tracked</span>
            <span aria-hidden="true" className="text-[var(--faint)]">
              ·
            </span>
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
          <p className="kl-alert mt-5" role="alert">
            {error}
          </p>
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

            {filtered.length === 0 ? (
              <p className="mt-6 text-sm text-[var(--muted)]">No tracked cards match “{query}”.</p>
            ) : (
              <ul className="kl-panel mt-4 divide-y divide-[var(--line)]">
                {filtered.map((stat) => {
                  const steady = isSteady(stat);
                  const weak = isWeak(stat);
                  const accuracy =
                    stat.attempts > 0 ? Math.round(((stat.attempts - stat.misses) / stat.attempts) * 100) : 0;
                  const score = weak ? Math.round(weaknessScore(stat, now)) : 0;
                  return (
                    <li key={stat.cardId} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-5 sm:px-5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="font-jp text-xl font-semibold">{stat.prompt}</span>
                          <span className="font-jp-sans text-sm font-semibold text-[var(--good)]">{stat.reading}</span>
                          <span
                            className={`text-xs font-medium ${
                              weak ? 'text-[var(--bad)]' : steady ? 'text-[var(--good)]' : 'text-[var(--faint)]'
                            }`}
                          >
                            {weak ? 'Needs work' : steady ? 'Steady' : 'Watching'}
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
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
