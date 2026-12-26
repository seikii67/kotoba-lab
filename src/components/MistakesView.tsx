import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Check, ChevronDown, ExternalLink, Play, RefreshCw, Search, Send, X } from 'lucide-react';
import type { ArchivedRecord, CardKind, Ease, StatRecord } from '../types';
import { archiveAndDeleteStats, getAllArchived, getAllStats } from '../lib/db';
import { getDeckSource } from '../lib/anki';
import { playWordAudio, stopWordAudio } from '../lib/audio';
import { loadPrefs } from '../lib/storage';
import { isSteady, isWeak, lastAttemptVerdict, statKind, verdictEase, weaknessScore, type AttemptVerdict } from '../lib/grade';
import { sortStatsForBook, type BookSort } from '../lib/session';
import { jishoUrl } from '../lib/jisho';

interface Props {
  onStart: () => void;
  onDrill: (cards: { cardId: number; kind: CardKind }[]) => Promise<string | null>;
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

type KindFilter = 'all' | CardKind;

const KIND_FILTERS: { value: KindFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'word', label: 'Words' },
  { value: 'sentence', label: 'Sentences' },
];

function verdictLabel(verdict: AttemptVerdict | null): string {
  if (verdict === 'pass') return 'Passed';
  if (verdict === 'fail') return 'Failed';
  return 'Not rated';
}

function EaseMetaLabel(ease: Ease): string {
  return ease === 3 ? 'Good' : ease === 1 ? 'Again' : ease === 2 ? 'Hard' : 'Easy';
}

interface SendEntry {
  card: number;
  ease: Ease;
  verdict: AttemptVerdict;
}

export default function MistakesView({ onStart, onDrill }: Props) {
  const [stats, setStats] = useState<StatRecord[]>([]);
  const [archived, setArchived] = useState<ArchivedRecord[]>([]);
  const [showArchive, setShowArchive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [drillError, setDrillError] = useState<string | null>(null);
  const [drilling, setDrilling] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<BookSort>('weak-first');
  const [kind, setKind] = useState<KindFilter>('all');
  const [now, setNow] = useState(() => Date.now());
  const [checked, setChecked] = useState<Set<number>>(() => new Set());
  const selectAllRef = useRef<HTMLInputElement>(null);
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
      const [rows, archivedRows] = await Promise.all([getAllStats(), getAllArchived()]);
      setStats(rows);
      setArchived(archivedRows);
      setNow(Date.now());
      const liveIds = new Set(rows.map((row) => row.cardId));
      setChecked((prev) => {
        const next = new Set([...prev].filter((id) => liveIds.has(id)));
        return next.size === prev.size ? prev : next;
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read local history.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  // Selection applies to the visible section; changing the filter or search drops it.
  useEffect(() => {
    setChecked(new Set());
  }, [kind, query]);

  const sorted = useMemo(() => sortStatsForBook(stats, now, sort), [stats, now, sort]);
  const weakCount = sorted.filter((stat) => isWeak(stat)).length;
  const kindCounts = useMemo(() => {
    let word = 0;
    let sentence = 0;
    for (const stat of stats) {
      if (statKind(stat) === 'sentence') sentence += 1;
      else word += 1;
    }
    return { all: stats.length, word, sentence };
  }, [stats]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sorted.filter((stat) => {
      if (kind !== 'all' && statKind(stat) !== kind) return false;
      if (!needle) return true;
      return [stat.prompt, stat.reading, stat.meaning, stat.deckName].some((value) =>
        value.toLowerCase().includes(needle),
      );
    });
  }, [kind, query, sorted]);

  const checkedFiltered = useMemo(
    () => filtered.filter((stat) => checked.has(stat.cardId)),
    [filtered, checked],
  );
  const allFilteredChecked = filtered.length > 0 && checkedFiltered.length === filtered.length;
  const someFilteredChecked = checkedFiltered.length > 0 && !allFilteredChecked;

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someFilteredChecked;
  }, [someFilteredChecked]);

  function toggleCheck(cardId: number) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) next.delete(cardId);
      else next.add(cardId);
      return next;
    });
  }

  function toggleAllFiltered() {
    setChecked((prev) => {
      const next = new Set(prev);
      if (allFilteredChecked) {
        for (const stat of filtered) next.delete(stat.cardId);
      } else {
        for (const stat of filtered) next.add(stat.cardId);
      }
      return next;
    });
  }

  function toggleRating(cardId: number, verdict: AttemptVerdict) {
    setRating((prev) => {
      const next = { ...prev.verdicts };
      const removing = next[cardId] === verdict;
      if (removing) delete next[cardId];
      else next[cardId] = verdict;
      // Open the review panel on the first pick so the click visibly lands.
      return { ...prev, verdicts: next, enabled: removing ? prev.enabled : true, error: null };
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

  function bulkSetVerdict(verdict: AttemptVerdict) {
    if (checkedFiltered.length === 0) return;
    setNotice(null);
    setRating((prev) => {
      const next: Partial<Record<number, AttemptVerdict>> = { ...prev.verdicts };
      for (const stat of checkedFiltered) next[stat.cardId] = verdict;
      return { ...prev, verdicts: next, enabled: true, error: null };
    });
  }

  function bulkReview() {
    if (checkedFiltered.length === 0) return;
    setNotice(null);
    setRating((prev) => {
      const next: Partial<Record<number, AttemptVerdict>> = { ...prev.verdicts };
      for (const stat of checkedFiltered) {
        if (!next[stat.cardId]) next[stat.cardId] = defaultVerdict(stat);
      }
      return { ...prev, verdicts: next, enabled: true, error: null };
    });
  }

  function clearChecked() {
    setChecked(new Set());
  }

  async function gradeFiltered() {
    if (filtered.length === 0 || drilling) return;
    setDrilling(true);
    setDrillError(null);
    try {
      const errorMessage = await onDrill(
        filtered.map((stat) => ({ cardId: stat.cardId, kind: statKind(stat) })),
      );
      if (errorMessage) setDrillError(errorMessage);
    } catch (cause) {
      setDrillError(cause instanceof Error ? cause.message : 'Could not start the review session.');
    } finally {
      setDrilling(false);
    }
  }

  useEffect(() => () => stopWordAudio(), []);

  // Rating lives in its own modal: lock the page behind it and close on Esc.
  useEffect(() => {
    if (!rating.enabled) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || rating.sending) return;
      event.preventDefault();
      setRating((prev) => ({ ...prev, enabled: false, error: null }));
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [rating.enabled, rating.sending]);

  function closeModal() {
    if (rating.sending) return;
    stopWordAudio();
    setRating((prev) => ({ ...prev, enabled: false, error: null }));
  }

  async function handlePlayAudio(stat: StatRecord) {
    stopWordAudio();
    const backend = loadPrefs().backend ?? 'anki';
    try {
      await playWordAudio(backend, stat.audio, stat.reading || stat.prompt);
    } catch (cause) {
      console.error('Could not play audio', cause);
    }
  }

  async function sendMistakeRatings(entries: SendEntry[]) {
    const backend = loadPrefs().backend ?? 'anki';
    setRating((prev) => ({ ...prev, sending: true, error: null }));
    setNotice(null);

    // Demo-deck rows have negative IDs that AnkiConnect rejects; keep them in the book.
    const usableEntries =
      backend === 'anki'
        ? entries.filter((entry) => Number.isSafeInteger(entry.card) && entry.card > 0)
        : entries;
    const skippedEntries = entries.filter((entry) => !usableEntries.includes(entry));

    if (usableEntries.length === 0) {
      setRating((prev) => ({
        ...prev,
        sending: false,
        error:
          'These cards are from the demo deck, so Anki cannot rate them. Switch the backend to Demo deck to send them.',
      }));
      return;
    }

    try {
      const results = await getDeckSource(backend).answerCards(
        usableEntries.map(({ card, ease }) => ({ card, ease })),
      );
      const succeeded = usableEntries.filter((_, index) => results[index] === true);
      const failed = [
        ...usableEntries.filter((_, index) => results[index] !== true),
        ...skippedEntries,
      ];

      if (succeeded.length > 0) {
        await archiveAndDeleteStats(
          succeeded.map((entry) => ({
            cardId: entry.card,
            verdict: entry.verdict,
            ease: entry.ease,
          })),
        );
      }

      const succeededIds = new Set(succeeded.map((entry) => entry.card));
      setChecked((prev) => {
        if (succeededIds.size === 0) return prev;
        const next = new Set(prev);
        for (const id of succeededIds) next.delete(id);
        return next;
      });

      if (succeeded.length > 0) {
        const count = succeeded.length;
        const ratings = `rating${count === 1 ? '' : 's'}`;
        const cards = `card${count === 1 ? '' : 's'}`;
        setNotice(
          backend === 'mock'
            ? `Saved ${count} ${ratings} to the demo deck and archived ${count} ${cards} out of the mistake book.`
            : `Sent ${count} ${ratings} to Anki and archived ${count} ${cards} out of the mistake book.`,
        );
      }

      if (failed.length === 0) {
        setRating({ enabled: false, sending: false, verdicts: {}, error: null });
      } else {
        const failedVerdicts: Partial<Record<number, AttemptVerdict>> = {};
        for (const entry of failed) failedVerdicts[entry.card] = entry.verdict;
        const skippedNote =
          skippedEntries.length > 0
            ? ` ${skippedEntries.length} demo-deck card${skippedEntries.length === 1 ? '' : 's'} stayed (Anki can't rate demo cards).`
            : ` ${failed.length} stayed in the mistake book — retry when Anki is ready.`;
        setRating({
          enabled: true,
          sending: false,
          verdicts: failedVerdicts,
          error: `Sent ${succeeded.length} of ${entries.length} ratings.${skippedNote}`,
        });
      }
      await load();
    } catch (cause) {
      setRating((prev) => ({
        ...prev,
        sending: false,
        error:
          cause instanceof Error
            ? cause.message
            : backend === 'mock'
              ? 'Could not save ratings to the demo deck.'
              : 'Could not send ratings to Anki.',
      }));
    }
  }

  const isDemo = (loadPrefs().backend ?? 'anki') === 'mock';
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
              Sort by pass or fail, then mark each word <span className="font-semibold text-[var(--good)]">Good</span>{' '}
              (passed) or <span className="font-semibold text-[var(--bad)]">Again</span> (failed) to send back to Anki.
            </p>
            <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[var(--faint)]">
              <span className="font-medium text-[var(--bad)]">Needs work</span>: missed at least once and not yet
              steady (steady = 3 clean first tries in a row across 2 days).{' '}
              <span className="font-medium text-[var(--good)]">Steady</span>: recovered and holding.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[var(--muted)]">
            <span>{stats.length} tracked</span>
            <span aria-hidden="true" className="text-[var(--faint)]">·</span>
            <span>{weakCount} need work</span>
            {selectedEntries.length > 0 && (
              <>
                <span aria-hidden="true" className="text-[var(--faint)]">·</span>
                <span className="font-medium text-[var(--text)]">{selectedEntries.length} selected</span>
              </>
            )}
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
        {notice && (
          <p className="kl-notice mt-5" role="status">{notice}</p>
        )}
        {drillError && (
          <p className="kl-alert mt-5" role="alert">{drillError}</p>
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
              <span className="text-xs text-[var(--faint)]">Show</span>
              <div className="kl-seg w-auto" role="group" aria-label="Filter by card type">
                {KIND_FILTERS.map((entry) => (
                  <button
                    key={entry.value}
                    type="button"
                    className="kl-seg-btn"
                    aria-pressed={kind === entry.value}
                    onClick={() => setKind(entry.value)}
                  >
                    {entry.label}
                    <span className="kl-seg-count">{kindCounts[entry.value]}</span>
                  </button>
                ))}
              </div>
              <span className="ml-2 text-xs text-[var(--faint)]">Sort by</span>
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

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="kl-btn kl-btn-primary"
                disabled={filtered.length === 0 || drilling}
                onClick={() => void gradeFiltered()}
                title="Start a review session for the cards in the current filter and search"
              >
                <Play size={15} />
                {drilling ? 'Building review…' : `Grade cards (${filtered.length})`}
              </button>
              <span className="text-xs text-[var(--muted)]">
                Starts a review session for the current filtered section.
              </span>
            </div>

            {filtered.length === 0 ? (
              <p className="mt-6 text-sm text-[var(--muted)]">
                {query.trim()
                  ? `No tracked ${kind === 'all' ? 'cards' : kind === 'word' ? 'words' : 'sentences'} match “${query.trim()}”.`
                  : `No tracked ${kind === 'word' ? 'words' : 'sentences'} yet.`}
              </p>
            ) : (
              <>
                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--muted)]">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      className="kl-check"
                      checked={allFilteredChecked}
                      onChange={toggleAllFiltered}
                      aria-label="Select all filtered cards"
                    />
                    Select all filtered ({filtered.length})
                  </label>
                  {checkedFiltered.length > 0 && (
                    <div className="kl-bulk-bar flex flex-wrap items-center gap-2">
                      <span className="px-1 text-xs font-medium text-[var(--text)]">
                        {checkedFiltered.length} checked
                      </span>
                      <button
                        type="button"
                        className="kl-btn kl-btn-good px-3! py-1.5! text-xs"
                        onClick={() => bulkSetVerdict('pass')}
                        title="Mark checked cards passed → Good in the review panel"
                      >
                        <Check size={14} /> Mark Good
                      </button>
                      <button
                        type="button"
                        className="kl-btn kl-btn-again px-3! py-1.5! text-xs"
                        onClick={() => bulkSetVerdict('fail')}
                        title="Mark checked cards failed → Again in the review panel"
                      >
                        <X size={14} /> Mark Again
                      </button>
                      <button
                        type="button"
                        className="kl-btn px-3! py-1.5! text-xs"
                        onClick={bulkReview}
                        title="Open the review panel for checked cards using their default verdicts"
                      >
                        Review checked ({checkedFiltered.length})
                      </button>
                      <button
                        type="button"
                        className="kl-btn kl-btn-ghost px-2.5! py-1.5! text-xs"
                        onClick={clearChecked}
                      >
                        Clear checked
                      </button>
                    </div>
                  )}
                </div>

                <ul className="kl-panel mt-3 divide-y divide-[var(--line)]">
                  {filtered.map((stat) => {
                    const steady = isSteady(stat);
                    const weak = isWeak(stat);
                    const accuracy =
                      stat.attempts > 0 ? Math.round(((stat.attempts - stat.misses) / stat.attempts) * 100) : 0;
                    const score = weak ? Math.round(weaknessScore(stat, now)) : 0;
                    const lastVerdict = lastAttemptVerdict(stat);
                    const selected = rating.verdicts[stat.cardId];
                    const isChecked = checked.has(stat.cardId);
                    return (
                      <li
                        key={stat.cardId}
                        className={`px-4 py-4 transition-colors sm:px-5 ${
                          selected ? 'kl-mistake-selected' : isChecked ? 'kl-mistake-checked' : ''
                        }`}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
                        <label className="flex shrink-0 cursor-pointer items-center self-start pt-1">
                          <input
                            type="checkbox"
                            className="kl-check"
                            checked={isChecked}
                            onChange={() => toggleCheck(stat.cardId)}
                            aria-label={`Select ${stat.prompt}`}
                          />
                        </label>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                            <a
                              href={jishoUrl(stat.prompt)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="kl-jisho-link font-jp inline-flex items-baseline gap-1 text-xl font-semibold"
                              title={`Open ${stat.prompt} on Jisho in a new tab`}
                            >
                              {stat.prompt}
                              <ExternalLink size={12} aria-hidden="true" className="self-center opacity-55" />
                            </a>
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
                              title={
                                weak
                                  ? 'Missed at least once and not yet steady: 3 clean first tries across 2 days clears it.'
                                  : steady
                                    ? 'Steady: 3+ clean first tries in a row across at least 2 different days.'
                                    : 'No misses yet; not enough clean history to call it steady.'
                              }
                            >
                              {weak ? 'Needs work' : steady ? 'Steady' : 'Watching'}
                            </span>
                            {lastVerdict && (
                              <span
                                className={`text-xs font-medium ${
                                  lastVerdict === 'pass' ? 'text-[var(--good)]' : 'text-[var(--bad)]'
                                }`}
                                title="Result of the most recent first attempt"
                              >
                                Last: {verdictLabel(lastVerdict)}
                              </span>
                            )}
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
                            className="kl-btn kl-btn-good px-3! py-1.5! text-xs"
                            aria-pressed={selected === 'pass'}
                            onClick={() => toggleRating(stat.cardId, 'pass')}
                            title="Mark this card passed → Good when sent to Anki"
                          >
                            <Check size={14} /> {selected === 'pass' ? 'Good ✓' : 'Good'}
                          </button>
                          <button
                            type="button"
                            className="kl-btn kl-btn-again px-3! py-1.5! text-xs"
                            aria-pressed={selected === 'fail'}
                            onClick={() => toggleRating(stat.cardId, 'fail')}
                            title="Mark this card failed → Again when sent to Anki"
                          >
                            <X size={14} /> {selected === 'fail' ? 'Again ✓' : 'Again'}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-6 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="kl-btn"
                    disabled={rating.sending || selectedEntries.length === 0}
                    onClick={() =>
                      setRating((prev) => ({ ...prev, enabled: !prev.enabled, error: null }))
                    }
                  >
                    {`Review ${selectedEntries.length} selected`}
                  </button>
                  <button
                    type="button"
                    className="kl-btn kl-btn-again px-3! py-2! text-sm"
                    disabled={failCount === 0}
                    onClick={() => selectByVerdict('fail')}
                  >
                    Select Again ({failCount})
                  </button>
                  <button
                    type="button"
                    className="kl-btn kl-btn-good px-3! py-2! text-sm"
                    disabled={passCount === 0}
                    onClick={() => selectByVerdict('pass')}
                  >
                    Select Good ({passCount})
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

        {archived.length > 0 && (
          <section className="mt-10" aria-label="Archived cards">
            <button
              type="button"
              className="kl-btn kl-btn-ghost px-2.5! py-1.5! text-sm"
              aria-expanded={showArchive}
              onClick={() => setShowArchive((value) => !value)}
            >
              <Archive size={15} />
              Archived cards ({archived.length})
              <ChevronDown
                size={15}
                aria-hidden="true"
                className={`transition-transform ${showArchive ? 'rotate-180' : ''}`}
              />
            </button>
            {showArchive && (
              <ul className="kl-panel mt-3 divide-y divide-[var(--line)]">
                {archived.map((row) => (
                  <li key={row.cardId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <a
                          href={jishoUrl(row.prompt)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="kl-jisho-link font-jp inline-flex items-baseline gap-1 text-base font-semibold"
                          title={`Open ${row.prompt} on Jisho in a new tab`}
                        >
                          {row.prompt}
                          <ExternalLink size={11} aria-hidden="true" className="self-center opacity-55" />
                        </a>
                        <span className="font-jp-sans text-sm font-semibold text-[var(--good)]">{row.reading}</span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--faint)]">
                        {row.deckName} · archived {relativeDay(row.archivedAt, now)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-xs">
                      <span className={row.verdict === 'pass' ? 'font-medium text-[var(--good)]' : 'font-medium text-[var(--bad)]'}>
                        {(() => {
                          const verdict = row.verdict === 'pass' ? 'Good' : 'Again';
                          const ease = EaseMetaLabel(row.ease);
                          return ease === verdict ? verdict : `${verdict} (${ease})`;
                        })()}
                      </span>
                      <span className="text-[var(--faint)]">
                        {row.attempts} attempt{row.attempts === 1 ? '' : 's'} · {row.misses} miss{row.misses === 1 ? '' : 'es'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      {rating.enabled && (
        <div
          className="kl-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            className="kl-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mistake-rating-title"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-5 py-4">
              <div>
                <h2 id="mistake-rating-title" className="text-lg font-semibold">
                  Rate selected cards
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Good for passed cards, Again for failed cards. Sent cards leave the mistake book and move to
                  the archive.{' '}
                  {isDemo
                    ? 'This is the demo deck, so nothing leaves your browser.'
                    : 'Nothing changes in Anki until you confirm.'}
                </p>
              </div>
              <button
                type="button"
                className="kl-btn kl-btn-ghost shrink-0 px-2! py-1.5!"
                onClick={closeModal}
                disabled={rating.sending}
                aria-label="Close rating window"
                title="Close (Esc)"
                autoFocus
              >
                <X size={16} />
              </button>
            </div>

            <div className="kl-modal-body">
              {selectedEntries.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">
                  No cards selected. Close this window and pick Good or Again.
                </p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {selectedEntries.map(([cardIdStr, verdict]) => {
                    const cardId = Number(cardIdStr);
                    const stat = stats.find((s) => s.cardId === cardId);
                    if (!stat) return null;
                    return (
                      <li
                        key={cardId}
                        className="flex items-center justify-between gap-3 rounded-lg border border-[var(--line)] px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <a
                            href={jishoUrl(stat.prompt)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="kl-jisho-link font-jp inline-flex max-w-full items-baseline gap-1 truncate text-sm font-semibold"
                            title={`Open ${stat.prompt} on Jisho in a new tab`}
                          >
                            <span className="truncate">{stat.prompt}</span>
                            <ExternalLink size={11} aria-hidden="true" className="shrink-0 opacity-55" />
                          </a>
                          <p className="text-xs text-[var(--muted)]">
                            {verdict === 'pass' ? 'Good' : 'Again'}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="kl-btn kl-btn-ghost shrink-0 px-2! py-1! text-xs"
                          disabled={rating.sending}
                          onClick={() => toggleRating(cardId, (verdict ?? 'pass') === 'pass' ? 'fail' : 'pass')}
                        >
                          Switch to {verdict === 'pass' ? 'Again' : 'Good'}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {rating.error && (
              <p className="kl-alert mx-5 mb-3" role="alert">
                {rating.error}
              </p>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-[var(--line)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                className="kl-btn kl-btn-ghost"
                disabled={rating.sending}
                onClick={closeModal}
              >
                Cancel
              </button>
              <button
                type="button"
                className="kl-btn kl-btn-primary kl-btn-lg"
                disabled={rating.sending || selectedEntries.length === 0}
                onClick={() => {
                  const entries: SendEntry[] = selectedEntries.map(([cardIdStr, verdict]) => {
                    const resolved = verdict ?? 'pass';
                    return {
                      card: Number(cardIdStr),
                      ease: verdictEase(resolved),
                      verdict: resolved,
                    };
                  });
                  void sendMistakeRatings(entries);
                }}
              >
                {rating.sending ? (
                  'Sending…'
                ) : (
                  <span className="inline-flex items-center gap-2">
                    <Send size={15} /> {isDemo ? 'Save to demo deck' : 'Send to Anki'}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
