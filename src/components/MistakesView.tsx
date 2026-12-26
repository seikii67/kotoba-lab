import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, RefreshCw, Search } from 'lucide-react';
import type { StatRecord } from '../types';
import { getAllStats } from '../lib/db';
import { isSteady, isWeak, weaknessScore } from '../lib/grade';
import { sortStatsForBook } from '../lib/session';

interface Props {
  onBack: () => void;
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

export default function MistakesView({ onBack, onStart }: Props) {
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
    <div className="kl-shell pb-20 pt-4 sm:pt-7">
      <div className="mx-auto max-w-4xl">
        <button type="button" className="kl-btn kl-btn-ghost mb-5 !px-2.5 !py-2 text-sm" onClick={onBack}>
          <ArrowLeft size={15} />
          Back to study
        </button>

        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="kl-eyebrow mb-2">Local typing history</p>
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">Mistake book</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
              Words you missed most, recently and often, rise to the top. Three clean first tries across two days marks a card steady.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="kl-chip">{stats.length} tracked</span>
            <span className={`kl-chip ${weakCount > 0 ? 'kl-chip-bad' : 'kl-chip-good'}`}>{weakCount} need work</span>
            <button type="button" className="kl-btn !px-3 !py-2 text-xs" onClick={() => void load()} aria-label="Refresh history">
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl border border-[rgba(241,142,128,0.3)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]" role="alert">
            {error}
          </div>
        )}

        {loading && stats.length === 0 ? (
          <div className="kl-panel p-10 text-center text-sm text-[var(--muted)]">Reading local history…</div>
        ) : stats.length === 0 ? (
          <div className="kl-panel px-6 py-14 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--accent)]">
              <BookOpen size={25} />
            </div>
            <h2 className="text-xl font-semibold text-[var(--text)]">No tracked cards yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--muted)]">
              Finish a typing session and every first attempt lands here. Words you miss will start showing up first in weak-first sessions.
            </p>
            <button type="button" className="kl-btn kl-btn-primary mt-6" onClick={onStart}>
              Start a session
            </button>
          </div>
        ) : (
          <>
            <div className="relative mb-4">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search word, reading, meaning or deck"
                aria-label="Search tracked cards"
                className="w-full rounded-xl border border-[var(--border)] bg-[rgba(8,15,13,0.55)] py-2.5 pl-10 pr-4 text-sm text-[var(--text)] placeholder:text-[var(--faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[rgba(240,182,125,0.15)]"
              />
            </div>

            {filtered.length === 0 ? (
              <div className="kl-panel px-6 py-10 text-center text-sm text-[var(--muted)]">
                No tracked cards match “{query}”.
              </div>
            ) : (
              <ul className="space-y-2.5">
                {filtered.map((stat) => {
                  const steady = isSteady(stat);
                  const weak = isWeak(stat);
                  const accuracy = stat.attempts > 0 ? Math.round(((stat.attempts - stat.misses) / stat.attempts) * 100) : 0;
                  const score = weak ? Math.round(weaknessScore(stat, now)) : 0;
                  return (
                    <li key={stat.cardId} className="kl-panel flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="font-jp text-2xl font-semibold text-[#fff9ef]">{stat.prompt}</span>
                          <span className="font-jp-sans text-base font-semibold text-[var(--mint)]">{stat.reading}</span>
                          {weak && <span className="kl-chip kl-chip-bad">Needs work</span>}
                          {steady && <span className="kl-chip kl-chip-good">Steady</span>}
                          {!weak && !steady && <span className="kl-chip">Watching</span>}
                        </div>
                        {stat.meaning && <p className="mt-1 line-clamp-1 text-xs leading-relaxed text-[var(--muted)]">{stat.meaning}</p>}
                        <p className="mt-2 text-[11px] text-[var(--faint)]">
                          {stat.deckName} · last attempt {relativeDay(stat.lastAttemptAt, now)}
                          {stat.typoCount > 0 ? ` · ${stat.typoCount} typo${stat.typoCount === 1 ? '' : 's'}` : ''}
                        </p>
                      </div>

                      <div className="grid shrink-0 grid-cols-4 gap-2 text-center sm:w-[19rem]">
                        <div className="rounded-xl bg-[rgba(5,10,9,0.3)] px-2 py-2">
                          <p className="text-lg font-semibold tabular-nums text-[var(--text)]">{stat.misses}</p>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--faint)]">Misses</p>
                        </div>
                        <div className="rounded-xl bg-[rgba(5,10,9,0.3)] px-2 py-2">
                          <p className="text-lg font-semibold tabular-nums text-[var(--text)]">{accuracy}%</p>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--faint)]">Hits</p>
                        </div>
                        <div className="rounded-xl bg-[rgba(5,10,9,0.3)] px-2 py-2">
                          <p className="text-lg font-semibold tabular-nums text-[var(--text)]">{stat.currentCleanStreak}</p>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--faint)]">Streak</p>
                        </div>
                        <div className="rounded-xl bg-[rgba(5,10,9,0.3)] px-2 py-2">
                          <p className="text-lg font-semibold tabular-nums text-[var(--text)]">{weak ? score : '—'}</p>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--faint)]">Weight</p>
                        </div>
                      </div>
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
