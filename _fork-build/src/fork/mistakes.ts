import type { ArchivedRecord, CardKind, Ease, StatRecord } from '../types';
import { archiveAndDeleteStats, getAllArchived, getAllStats } from '../lib/db';
import { getDeckSource } from '../lib/anki';
import { playWordAudio, stopWordAudio } from '../lib/audio';
import { loadPrefs } from '../lib/storage';
import {
  isSteady,
  isWeak,
  lastAttemptVerdict,
  statKind,
  verdictEase,
  weaknessScore,
  type AttemptVerdict,
} from '../lib/grade';
import { sortStatsForBook, type BookSort } from '../lib/session';
import { jishoUrl } from '../lib/jisho';
import { esc, errorMessage, icon, spinner, type AppContext, type ViewHandle } from './helpers';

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

interface SendEntry {
  card: number;
  ease: Ease;
  verdict: AttemptVerdict;
}

interface RatingState {
  enabled: boolean;
  sending: boolean;
  verdicts: Partial<Record<number, AttemptVerdict>>;
  error: string | null;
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

function verdictLabel(verdict: AttemptVerdict | null): string {
  if (verdict === 'pass') return 'Passed';
  if (verdict === 'fail') return 'Failed';
  return 'Not rated';
}

function easeMetaLabel(ease: Ease): string {
  return ease === 3 ? 'Good' : ease === 1 ? 'Again' : ease === 2 ? 'Hard' : 'Easy';
}

function archivedVerdictLabel(row: ArchivedRecord): string {
  const verdict = row.verdict === 'pass' ? 'Good' : 'Again';
  const ease = easeMetaLabel(row.ease);
  return ease === verdict ? verdict : `${verdict} (${ease})`;
}

export function mountMistakes(root: HTMLElement, ctx: AppContext): ViewHandle {
  let destroyed = false;
  let stats: StatRecord[] = [];
  let archived: ArchivedRecord[] = [];
  let showArchive = false;
  let loading = true;
  let error: string | null = null;
  let notice: string | null = null;
  let drillError: string | null = null;
  let drilling = false;
  let query = '';
  let sort: BookSort = 'weak-first';
  let kind: KindFilter = 'all';
  let now = Date.now();
  const checked = new Set<number>();
  let rating: RatingState = { enabled: false, sending: false, verdicts: {}, error: null };

  let modalActive = false;
  let modalWasOpen = false;
  let previousOverflow = '';

  function sortedStats(): StatRecord[] {
    return sortStatsForBook(stats, now, sort);
  }

  function kindCounts(): { all: number; word: number; sentence: number } {
    let word = 0;
    let sentence = 0;
    for (const stat of stats) {
      if (statKind(stat) === 'sentence') sentence += 1;
      else word += 1;
    }
    return { all: stats.length, word, sentence };
  }

  function filteredStats(list: StatRecord[] = sortedStats()): StatRecord[] {
    const needle = query.trim().toLowerCase();
    return list.filter((stat) => {
      if (kind !== 'all' && statKind(stat) !== kind) return false;
      if (!needle) return true;
      return [stat.prompt, stat.reading, stat.meaning, stat.deckName].some((value) =>
        String(value ?? '').toLowerCase().includes(needle),
      );
    });
  }

  function defaultVerdict(stat: StatRecord): AttemptVerdict {
    return lastAttemptVerdict(stat) ?? (isWeak(stat) ? 'fail' : 'pass');
  }

  function selectedEntries(): [string, AttemptVerdict | undefined][] {
    return Object.entries(rating.verdicts);
  }

  function onWindowKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || rating.sending) return;
    event.preventDefault();
    closeModal();
  }

  function syncModal(): void {
    if (rating.enabled) {
      if (!modalActive) {
        modalActive = true;
        previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onWindowKeyDown);
      }
      if (!modalWasOpen) {
        const closeButton = root.querySelector<HTMLButtonElement>('#mistakes-close-btn');
        if (closeButton) closeButton.focus();
      }
      modalWasOpen = true;
    } else {
      if (modalActive) {
        modalActive = false;
        document.body.style.overflow = previousOverflow;
        window.removeEventListener('keydown', onWindowKeyDown);
      }
      modalWasOpen = false;
    }
  }

  async function load(): Promise<void> {
    loading = true;
    error = null;
    render();
    try {
      const [rows, archivedRows] = await Promise.all([getAllStats(), getAllArchived()]);
      if (destroyed) return;
      stats = rows;
      archived = archivedRows;
      now = Date.now();
      const liveIds = new Set(rows.map((row) => row.cardId));
      for (const id of [...checked]) {
        if (!liveIds.has(id)) checked.delete(id);
      }
    } catch (cause) {
      if (!destroyed) error = errorMessage(cause, 'Could not read local history.');
    } finally {
      if (!destroyed) {
        loading = false;
        render();
      }
    }
  }

  function toggleCheck(cardId: number): void {
    if (checked.has(cardId)) checked.delete(cardId);
    else checked.add(cardId);
  }

  function toggleAllFiltered(): void {
    const filtered = filteredStats();
    const checkedFiltered = filtered.filter((stat) => checked.has(stat.cardId));
    const allChecked = filtered.length > 0 && checkedFiltered.length === filtered.length;
    if (allChecked) {
      for (const stat of filtered) checked.delete(stat.cardId);
    } else {
      for (const stat of filtered) checked.add(stat.cardId);
    }
  }

  function toggleRating(cardId: number, verdict: AttemptVerdict): void {
    const removing = rating.verdicts[cardId] === verdict;
    if (removing) delete rating.verdicts[cardId];
    else rating.verdicts[cardId] = verdict;
    if (!removing) rating.enabled = true;
    rating.error = null;
    render();
  }

  function selectByVerdict(verdict: AttemptVerdict): void {
    const filtered = filteredStats();
    const next: Partial<Record<number, AttemptVerdict>> = { ...rating.verdicts };
    for (const stat of filtered) {
      if (defaultVerdict(stat) === verdict) next[stat.cardId] = verdict;
    }
    rating = { ...rating, verdicts: next };
    render();
  }

  function checkedFilteredStats(): StatRecord[] {
    return filteredStats().filter((stat) => checked.has(stat.cardId));
  }

  function bulkSetVerdict(verdict: AttemptVerdict): void {
    const list = checkedFilteredStats();
    if (list.length === 0) return;
    notice = null;
    const next: Partial<Record<number, AttemptVerdict>> = { ...rating.verdicts };
    for (const stat of list) next[stat.cardId] = verdict;
    rating = { ...rating, verdicts: next, enabled: true, error: null };
    render();
  }

  function bulkReview(): void {
    const list = checkedFilteredStats();
    if (list.length === 0) return;
    notice = null;
    const next: Partial<Record<number, AttemptVerdict>> = { ...rating.verdicts };
    for (const stat of list) {
      if (!next[stat.cardId]) next[stat.cardId] = defaultVerdict(stat);
    }
    rating = { ...rating, verdicts: next, enabled: true, error: null };
    render();
  }

  function clearChecked(): void {
    checked.clear();
    renderResults();
  }

  async function gradeFiltered(): Promise<void> {
    const filtered = filteredStats();
    if (filtered.length === 0 || drilling) return;
    drilling = true;
    drillError = null;
    render();
    try {
      const result = await ctx.startDrill(
        filtered.map((stat) => ({ cardId: stat.cardId, kind: statKind(stat) })),
      );
      if (destroyed) return;
      if (result) {
        drillError = result;
        render();
      }
    } catch (cause) {
      if (destroyed) return;
      drillError = errorMessage(cause, 'Could not start the review session.');
      render();
    } finally {
      if (!destroyed) {
        drilling = false;
        render();
      }
    }
  }

  function closeModal(): void {
    if (rating.sending) return;
    stopWordAudio();
    rating = { ...rating, enabled: false, error: null };
    render();
  }

  async function handlePlayAudio(stat: StatRecord): Promise<void> {
    stopWordAudio();
    const backend = loadPrefs().backend ?? 'anki';
    try {
      await playWordAudio(backend, stat.audio, stat.reading || stat.prompt);
    } catch (cause) {
      console.error('Could not play audio', cause);
    }
  }

  async function sendMistakeRatings(entries: SendEntry[]): Promise<void> {
    const backend = loadPrefs().backend ?? 'anki';
    rating = { ...rating, sending: true, error: null };
    notice = null;
    render();

    const usableEntries =
      backend === 'anki'
        ? entries.filter((entry) => Number.isSafeInteger(entry.card) && entry.card > 0)
        : entries;
    const skippedEntries = entries.filter((entry) => !usableEntries.includes(entry));

    if (usableEntries.length === 0) {
      rating = {
        ...rating,
        sending: false,
        error:
          'These cards are from the demo deck, so Anki cannot rate them. Switch the backend to Demo deck to send them.',
      };
      render();
      return;
    }

    try {
      const results = await getDeckSource(backend).answerCards(
        usableEntries.map(({ card, ease }) => ({ card, ease })),
      );
      if (destroyed) return;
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
      if (destroyed) return;

      const succeededIds = new Set(succeeded.map((entry) => entry.card));
      if (succeededIds.size > 0) {
        for (const id of succeededIds) checked.delete(id);
      }

      if (succeeded.length > 0) {
        const count = succeeded.length;
        const ratings = `rating${count === 1 ? '' : 's'}`;
        const cards = `card${count === 1 ? '' : 's'}`;
        notice =
          backend === 'mock'
            ? `Saved ${count} ${ratings} to the demo deck and archived ${count} ${cards} out of the mistake book.`
            : `Sent ${count} ${ratings} to Anki and archived ${count} ${cards} out of the mistake book.`;
      }

      if (failed.length === 0) {
        rating = { enabled: false, sending: false, verdicts: {}, error: null };
      } else {
        const failedVerdicts: Partial<Record<number, AttemptVerdict>> = {};
        for (const entry of failed) failedVerdicts[entry.card] = entry.verdict;
        const skippedNote =
          skippedEntries.length > 0
            ? ` ${skippedEntries.length} demo-deck card${skippedEntries.length === 1 ? '' : 's'} stayed (Anki can't rate demo cards).`
            : ` ${failed.length} stayed in the mistake book — retry when Anki is ready.`;
        rating = {
          enabled: true,
          sending: false,
          verdicts: failedVerdicts,
          error: `Sent ${succeeded.length} of ${entries.length} ratings.${skippedNote}`,
        };
      }
      await load();
    } catch (cause) {
      if (destroyed) return;
      rating = {
        ...rating,
        sending: false,
        error: errorMessage(
          cause,
          backend === 'mock'
            ? 'Could not save ratings to the demo deck.'
            : 'Could not send ratings to Anki.',
        ),
      };
      render();
    }
  }

  function rowHTML(stat: StatRecord, currentNow: number): string {
    const steady = isSteady(stat);
    const weak = isWeak(stat);
    const accuracy =
      stat.attempts > 0 ? Math.round(((stat.attempts - stat.misses) / stat.attempts) * 100) : 0;
    const score = weak ? Math.round(weaknessScore(stat, currentNow)) : 0;
    const lastVerdict = lastAttemptVerdict(stat);
    const selected = rating.verdicts[stat.cardId];
    const isChecked = checked.has(stat.cardId);
    const rowClass = selected ? ' kl-mistake-selected' : isChecked ? ' kl-mistake-checked' : '';
    const statusClass = weak ? ' kl-tone-bad' : steady ? ' kl-tone-good' : ' kl-tone-faint';
    const statusLabel = weak ? 'Needs work' : steady ? 'Steady' : 'Watching';
    const statusTitle = weak
      ? 'Missed at least once and not yet steady: 3 clean first tries across 2 days clears it.'
      : steady
        ? 'Steady: 3+ clean first tries in a row across at least 2 different days.'
        : 'No misses yet; not enough clean history to call it steady.';
    const meaning = stat.meaning ? `<p class="kl-mistake-meaning">${esc(stat.meaning)}</p>` : '';
    const last = lastVerdict
      ? `<span class="kl-mistake-verdict ${lastVerdict === 'pass' ? 'kl-tone-good' : 'kl-tone-bad'}" title="Result of the most recent first attempt">Last: ${esc(verdictLabel(lastVerdict))}</span>`
      : '';
    const typoNote =
      stat.typoCount > 0 ? ` · ${stat.typoCount} typo${stat.typoCount === 1 ? '' : 's'}` : '';
    const jisho = jishoUrl(stat.prompt);
    return `<li class="kl-mistake-row${rowClass}">
      <div class="kl-mistake-main">
        <label class="kl-mistake-check-wrap">
          <input type="checkbox" class="kl-check" data-check="row" data-id="${stat.cardId}" data-focus-key="check-${stat.cardId}" ${isChecked ? 'checked' : ''} aria-label="Select ${esc(stat.prompt)}" />
        </label>
        <div class="kl-mistake-content">
          <div class="kl-mistake-title-line">
            <a href="${esc(jisho)}" target="_blank" rel="noopener noreferrer" class="kl-jisho-link font-jp kl-mistake-prompt" title="Open ${esc(stat.prompt)} on Jisho in a new tab">${esc(stat.prompt)}${icon('externalLink', 12, 'kl-jisho-icon')}</a>
            <span class="font-jp-sans kl-mistake-reading">${esc(stat.reading)}</span>
            <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn kl-audio-btn" data-action="play-audio" data-id="${stat.cardId}" aria-label="Play audio for ${esc(stat.prompt)}" title="Play word audio">${icon('play', 13)}</button>
            <span class="kl-mistake-status${statusClass}" title="${esc(statusTitle)}">${statusLabel}</span>
            ${last}
          </div>
          ${meaning}
          <p class="kl-mistake-meta">${esc(stat.deckName)} · last attempt ${esc(relativeDay(stat.lastAttemptAt, currentNow))}${esc(typoNote)}</p>
        </div>
        <dl class="kl-mistake-stats">
          <div class="kl-mistake-stat"><dt>Misses</dt><dd class="kl-tabular">${stat.misses}</dd></div>
          <div class="kl-mistake-stat"><dt>Hits</dt><dd class="kl-tabular">${accuracy}%</dd></div>
          <div class="kl-mistake-stat"><dt>Streak</dt><dd class="kl-tabular">${stat.currentCleanStreak}</dd></div>
          <div class="kl-mistake-stat"><dt>Weight</dt><dd class="kl-tabular">${weak ? score : '—'}</dd></div>
        </dl>
      </div>
      <div class="kl-mistake-actions">
        <button type="button" class="kl-btn kl-btn-good kl-btn-xs" data-action="rate" data-id="${stat.cardId}" data-verdict="pass" aria-pressed="${selected === 'pass'}" title="Mark this card passed → Good when sent to Anki">${icon('check', 14)} ${selected === 'pass' ? 'Good ✓' : 'Good'}</button>
        <button type="button" class="kl-btn kl-btn-again kl-btn-xs" data-action="rate" data-id="${stat.cardId}" data-verdict="fail" aria-pressed="${selected === 'fail'}" title="Mark this card failed → Again when sent to Anki">${icon('x', 14)} ${selected === 'fail' ? 'Again ✓' : 'Again'}</button>
      </div>
    </li>`;
  }

  function resultsHTML(): string {
    const sorted = sortedStats();
    const filtered = filteredStats(sorted);
    const checkedFiltered = filtered.filter((stat) => checked.has(stat.cardId));
    const allFilteredChecked = filtered.length > 0 && checkedFiltered.length === filtered.length;
    const someFilteredChecked = checkedFiltered.length > 0 && !allFilteredChecked;
    const passCount = filtered.filter((stat) => defaultVerdict(stat) === 'pass').length;
    const failCount = filtered.length - passCount;
    const entries = selectedEntries();

    const gradeBar = `<div class="kl-mistakes-gradebar">
      <button type="button" class="kl-btn kl-btn-primary" data-action="grade-filtered" ${filtered.length === 0 || drilling ? 'disabled' : ''} title="Start a review session for the cards in the current filter and search">${icon('play', 15)} ${drilling ? 'Building review…' : `Grade cards (${filtered.length})`}</button>
      <span class="kl-mistakes-grade-note">Starts a review session for the current filtered section.</span>
    </div>`;

    if (filtered.length === 0) {
      const label = query.trim()
        ? `No tracked ${kind === 'all' ? 'cards' : kind === 'word' ? 'words' : 'sentences'} match “${query.trim()}”.`
        : `No tracked ${kind === 'word' ? 'words' : 'sentences'} yet.`;
      return `${gradeBar}<p class="kl-mistakes-empty-filter">${esc(label)}</p>`;
    }

    const bulkBar =
      checkedFiltered.length > 0
        ? `<div class="kl-bulk-bar kl-mistakes-bulk">
            <span class="kl-bulk-count">${checkedFiltered.length} checked</span>
            <button type="button" class="kl-btn kl-btn-good kl-btn-xs" data-action="bulk-good" title="Mark checked cards passed → Good in the review panel">${icon('check', 14)} Mark Good</button>
            <button type="button" class="kl-btn kl-btn-again kl-btn-xs" data-action="bulk-again" title="Mark checked cards failed → Again in the review panel">${icon('x', 14)} Mark Again</button>
            <button type="button" class="kl-btn kl-btn-xs" data-action="bulk-review" title="Open the review panel for checked cards using their default verdicts">Review checked (${checkedFiltered.length})</button>
            <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="clear-checked">Clear checked</button>
          </div>`
        : '';

    const rows = filtered.map((stat) => rowHTML(stat, now)).join('');

    return `${gradeBar}
      <div class="kl-mistakes-selectbar">
        <label class="kl-mistakes-selectall">
          <input id="mistakes-select-all" type="checkbox" class="kl-check" data-check="all" data-focus-key="select-all" ${allFilteredChecked ? 'checked' : ''} aria-label="Select all filtered cards" />
          Select all filtered (${filtered.length})
        </label>
        ${bulkBar}
      </div>
      <ul class="kl-panel kl-mistakes-list">${rows}</ul>
      <div class="kl-mistakes-bottom">
        <button type="button" class="kl-btn" data-action="review-selected" ${rating.sending || entries.length === 0 ? 'disabled' : ''}>Review ${entries.length} selected</button>
        <button type="button" class="kl-btn kl-btn-again" data-action="select-fail" ${failCount === 0 ? 'disabled' : ''}>Select Again (${failCount})</button>
        <button type="button" class="kl-btn kl-btn-good" data-action="select-pass" ${passCount === 0 ? 'disabled' : ''}>Select Good (${passCount})</button>
        ${entries.length > 0 ? `<button type="button" class="kl-btn kl-btn-ghost" data-action="clear-verdicts">Clear</button>` : ''}
        <span class="kl-mistakes-bottom-count">${entries.length} selected</span>
        <button type="button" class="kl-btn kl-btn-primary" data-action="start">Start a session</button>
      </div>
      <span class="hidden" data-some-checked="${someFilteredChecked}"></span>`;
  }

  function updateSelectAll(): void {
    const selectAll = root.querySelector<HTMLInputElement>('#mistakes-select-all');
    if (!selectAll) return;
    const filtered = filteredStats();
    const checkedFiltered = filtered.filter((stat) => checked.has(stat.cardId));
    const allChecked = filtered.length > 0 && checkedFiltered.length === filtered.length;
    const someChecked = checkedFiltered.length > 0 && !allChecked;
    selectAll.indeterminate = someChecked;
  }

  /** Partial refresh used by search typing and checkbox changes so the search box keeps focus. */
  function renderResults(): void {
    if (destroyed) return;
    const container = root.querySelector<HTMLElement>('#mistakes-results');
    if (!container) {
      render();
      return;
    }
    const active = document.activeElement as HTMLElement | null;
    const focusKey = active && root.contains(active) ? active.dataset.focusKey : undefined;
    container.innerHTML = resultsHTML();
    updateSelectAll();
    if (focusKey) {
      const target = [...root.querySelectorAll<HTMLElement>('[data-focus-key]')].find(
        (element) => element.dataset.focusKey === focusKey,
      );
      if (target) target.focus();
    }
  }

  function controlsHTML(): string {
    const counts = kindCounts();
    const kindButtons = KIND_FILTERS.map(
      (entry) =>
        `<button type="button" class="kl-seg-btn${kind === entry.value ? ' is-active' : ''}" data-action="kind" data-value="${esc(entry.value)}" aria-pressed="${kind === entry.value}">${esc(entry.label)}<span class="kl-seg-count">${counts[entry.value]}</span></button>`,
    ).join('');
    const sortButtons = SORTS.map(
      (entry) =>
        `<button type="button" class="kl-seg-btn${sort === entry.value ? ' is-active' : ''}" data-action="sort" data-value="${esc(entry.value)}" aria-pressed="${sort === entry.value}">${esc(entry.label)}</button>`,
    ).join('');
    return `<div class="kl-mistakes-search-wrap">
        ${icon('search', 15, 'kl-mistakes-search-icon')}
        <input type="search" class="kl-search kl-mistakes-search" data-search value="${esc(query)}" placeholder="Search word, reading, meaning or deck" aria-label="Search tracked cards" autocomplete="off" />
      </div>
      <div class="kl-mistakes-filters">
        <span class="kl-mistakes-filter-label">Show</span>
        <div class="kl-seg kl-mistakes-seg" role="group" aria-label="Filter by card type">${kindButtons}</div>
        <span class="kl-mistakes-filter-label kl-mistakes-filter-gap">Sort by</span>
        <div class="kl-seg kl-mistakes-seg" role="group" aria-label="Sort mistake book">${sortButtons}</div>
      </div>`;
  }

  function bodyHTML(): string {
    if (loading && stats.length === 0) {
      return '<p class="kl-mistakes-loading">Reading local history…</p>';
    }
    if (stats.length === 0) {
      return `<div class="kl-panel kl-mistakes-empty">
        <h2 class="kl-mistakes-empty-title">No tracked cards yet</h2>
        <p class="kl-mistakes-empty-copy">Every first attempt from a typing session lands here. Words you miss will show up first in weak-first sessions.</p>
        <button type="button" class="kl-btn kl-btn-primary kl-mistakes-empty-btn" data-action="start">Start a session</button>
      </div>`;
    }
    return `${controlsHTML()}<div id="mistakes-results" class="kl-mistakes-results">${resultsHTML()}</div>`;
  }

  function archiveHTML(): string {
    if (archived.length === 0) return '';
    const rows = showArchive
      ? `<ul class="kl-panel kl-archive-list">${archived
          .map((row) => {
            const jisho = jishoUrl(row.prompt);
            const verdictText = archivedVerdictLabel(row);
            return `<li class="kl-archive-row">
              <div class="kl-archive-main">
                <div class="kl-archive-title-line">
                  <a href="${esc(jisho)}" target="_blank" rel="noopener noreferrer" class="kl-jisho-link font-jp kl-archive-prompt" title="Open ${esc(row.prompt)} on Jisho in a new tab">${esc(row.prompt)}${icon('externalLink', 11, 'kl-jisho-icon')}</a>
                  <span class="font-jp-sans kl-archive-reading">${esc(row.reading)}</span>
                </div>
                <p class="kl-archive-meta">${esc(row.deckName)} · archived ${esc(relativeDay(row.archivedAt, now))}</p>
              </div>
              <div class="kl-archive-side">
                <span class="kl-archive-verdict ${row.verdict === 'pass' ? 'kl-tone-good' : 'kl-tone-bad'}">${esc(verdictText)}</span>
                <span class="kl-archive-counts">${row.attempts} attempt${row.attempts === 1 ? '' : 's'} · ${row.misses} miss${row.misses === 1 ? '' : 'es'}</span>
              </div>
            </li>`;
          })
          .join('')}</ul>`
      : '';
    return `<section class="kl-archive-section" aria-label="Archived cards">
      <button type="button" class="kl-btn kl-btn-ghost kl-archive-toggle" data-action="archive-toggle" aria-expanded="${showArchive}">${icon('archive', 15)} Archived cards (${archived.length}) ${icon('chevronDown', 15, `kl-archive-chevron${showArchive ? ' rotated' : ''}`)}</button>
      ${rows}
    </section>`;
  }

  function modalHTML(): string {
    if (!rating.enabled) return '';
    const isDemo = (loadPrefs().backend ?? 'anki') === 'mock';
    const entries = selectedEntries();
    const listHTML =
      entries.length === 0
        ? '<p class="kl-modal-empty">No cards selected. Close this window and pick Good or Again.</p>'
        : `<ul class="kl-rate-list">${entries
            .map(([cardIdStr, verdict]) => {
              const cardId = Number(cardIdStr);
              const stat = stats.find((item) => item.cardId === cardId);
              if (!stat) return '';
              const jisho = jishoUrl(stat.prompt);
              return `<li class="kl-rate-item">
                <div class="kl-rate-item-main">
                  <a href="${esc(jisho)}" target="_blank" rel="noopener noreferrer" class="kl-jisho-link font-jp kl-rate-prompt" title="Open ${esc(stat.prompt)} on Jisho in a new tab"><span class="kl-rate-prompt-text">${esc(stat.prompt)}</span>${icon('externalLink', 11, 'kl-jisho-icon')}</a>
                  <p class="kl-rate-verdict">${verdict === 'pass' ? 'Good' : 'Again'}</p>
                </div>
                <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="switch-verdict" data-card="${cardId}" data-current="${verdict ?? ''}" ${rating.sending ? 'disabled' : ''}>Switch to ${verdict === 'pass' ? 'Again' : 'Good'}</button>
              </li>`;
            })
            .join('')}</ul>`;

    return `<div class="kl-modal-backdrop" data-modal-backdrop role="presentation">
      <div class="kl-modal kl-rate-modal" role="dialog" aria-modal="true" aria-labelledby="mistake-rating-title">
        <div class="kl-modal-head">
          <div class="kl-modal-head-copy">
            <h2 id="mistake-rating-title" class="kl-modal-title">Rate selected cards</h2>
            <p class="kl-modal-lead">Good for passed cards, Again for failed cards. Sent cards leave the mistake book and move to the archive. ${isDemo ? 'This is the demo deck, so nothing leaves your browser.' : 'Nothing changes in Anki until you confirm.'}</p>
          </div>
          <button type="button" id="mistakes-close-btn" class="kl-btn kl-btn-ghost kl-icon-btn kl-modal-close" data-action="close-modal" ${rating.sending ? 'disabled' : ''} aria-label="Close rating window" title="Close (Esc)">${icon('x', 16)}</button>
        </div>
        <div class="kl-modal-body">${listHTML}</div>
        ${rating.error ? `<p class="kl-alert kl-modal-error" role="alert">${esc(rating.error)}</p>` : ''}
        <div class="kl-modal-footer">
          <button type="button" class="kl-btn kl-btn-ghost" data-action="close-modal" ${rating.sending ? 'disabled' : ''}>Cancel</button>
          <button type="button" class="kl-btn kl-btn-primary kl-btn-lg" data-action="send-ratings" ${rating.sending || entries.length === 0 ? 'disabled' : ''}>${
            rating.sending
              ? 'Sending…'
              : `<span class="kl-inline-status">${icon('send', 15)} ${isDemo ? 'Save to demo deck' : 'Send to Anki'}</span>`
          }</button>
        </div>
      </div>
    </div>`;
  }

  function render(): void {
    if (destroyed) return;
    const sorted = sortedStats();
    const weakCount = sorted.filter((stat) => isWeak(stat)).length;
    const entries = selectedEntries();
    const selectedCount = entries.length;

    const summary = `<div class="kl-mistakes-summary">
      <span>${stats.length} tracked</span>
      <span class="kl-mistakes-dot" aria-hidden="true">·</span>
      <span>${weakCount} need work</span>
      ${
        selectedCount > 0
          ? `<span class="kl-mistakes-dot" aria-hidden="true">·</span><span class="kl-mistakes-selected-count">${selectedCount} selected</span>`
          : ''
      }
      <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn kl-mistakes-refresh" data-action="refresh" aria-label="Refresh history" title="Refresh history">${icon('refresh', 14, loading ? 'animate-spin' : '')}</button>
    </div>`;

    const messages = `${error ? `<p class="kl-alert kl-mistakes-message" role="alert">${esc(error)}</p>` : ''}${
      notice ? `<p class="kl-notice kl-mistakes-message" role="status">${esc(notice)}</p>` : ''
    }${drillError ? `<p class="kl-alert kl-mistakes-message" role="alert">${esc(drillError)}</p>` : ''}`;

    root.innerHTML = `<div class="kl-view kl-mistakes-view">
      <div class="kl-shell kl-view-shell">
        <div class="kl-mistakes-inner">
          <div class="kl-mistakes-header">
            <div class="kl-mistakes-heading">
              <h1 class="kl-view-title">Mistake book</h1>
              <p class="kl-mistakes-lead">Sort by pass or fail, then mark each word <span class="kl-tone-good kl-strong">Good</span> (passed) or <span class="kl-tone-bad kl-strong">Again</span> (failed) to send back to Anki.</p>
              <p class="kl-mistakes-legend"><span class="kl-tone-bad kl-weight-medium">Needs work</span>: missed at least once and not yet steady (steady = 3 clean first tries in a row across 2 days). <span class="kl-tone-good kl-weight-medium">Steady</span>: recovered and holding.</p>
            </div>
            ${summary}
          </div>
          ${messages ? `<div class="kl-mistakes-messages">${messages}</div>` : ''}
          <div class="kl-mistakes-body">${bodyHTML()}</div>
          ${archiveHTML()}
        </div>
      </div>
      <div id="mistakes-modal-root">${modalHTML()}</div>
    </div>`;

    updateSelectAll();
    syncModal();
  }

  function onClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const actionEl = target.closest<HTMLElement>('[data-action]');
    if (!actionEl || !root.contains(actionEl)) return;
    const action = actionEl.dataset.action || '';
    switch (action) {
      case 'refresh':
        void load();
        break;
      case 'start':
        ctx.go('type');
        break;
      case 'kind':
        kind = (actionEl.dataset.value as KindFilter) || 'all';
        checked.clear();
        render();
        break;
      case 'sort':
        sort = (actionEl.dataset.value as BookSort) || 'weak-first';
        render();
        break;
      case 'grade-filtered':
        void gradeFiltered();
        break;
      case 'bulk-good':
        bulkSetVerdict('pass');
        break;
      case 'bulk-again':
        bulkSetVerdict('fail');
        break;
      case 'bulk-review':
        bulkReview();
        break;
      case 'clear-checked':
        clearChecked();
        break;
      case 'rate': {
        const cardId = Number(actionEl.dataset.id);
        const verdict = actionEl.dataset.verdict as AttemptVerdict;
        if (Number.isFinite(cardId) && (verdict === 'pass' || verdict === 'fail')) {
          toggleRating(cardId, verdict);
        }
        break;
      }
      case 'play-audio': {
        const cardId = Number(actionEl.dataset.id);
        const stat = stats.find((item) => item.cardId === cardId);
        if (stat) void handlePlayAudio(stat);
        break;
      }
      case 'review-selected':
        if (!rating.sending) {
          rating = { ...rating, enabled: !rating.enabled, error: null };
          render();
        }
        break;
      case 'select-fail':
        selectByVerdict('fail');
        break;
      case 'select-pass':
        selectByVerdict('pass');
        break;
      case 'clear-verdicts':
        rating = { ...rating, verdicts: {} };
        render();
        break;
      case 'archive-toggle':
        showArchive = !showArchive;
        render();
        break;
      case 'close-modal':
        closeModal();
        break;
      case 'switch-verdict': {
        const cardId = Number(actionEl.dataset.card);
        const current = rating.verdicts[cardId] ?? 'pass';
        toggleRating(cardId, current === 'pass' ? 'fail' : 'pass');
        break;
      }
      case 'send-ratings': {
        const entries: SendEntry[] = selectedEntries().map(([cardIdStr, verdict]) => {
          const resolved = verdict ?? 'pass';
          return { card: Number(cardIdStr), ease: verdictEase(resolved), verdict: resolved };
        });
        void sendMistakeRatings(entries);
        break;
      }
      default:
        break;
    }
  }

  function onInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    if (!target || !target.matches('input[data-search]')) return;
    query = target.value;
    checked.clear();
    renderResults();
  }

  function onChange(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    if (!target || !target.matches('input[data-check]')) return;
    if (target.dataset.check === 'all') toggleAllFiltered();
    else toggleCheck(Number(target.dataset.id));
    renderResults();
  }

  function onMouseDown(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && target.matches('[data-modal-backdrop]')) closeModal();
  }

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  root.addEventListener('mousedown', onMouseDown);

  render();
  void load();

  return {
    destroy() {
      destroyed = true;
      root.removeEventListener('click', onClick);
      root.removeEventListener('input', onInput);
      root.removeEventListener('change', onChange);
      root.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onWindowKeyDown);
      if (modalActive) {
        document.body.style.overflow = previousOverflow;
        modalActive = false;
      }
      stopWordAudio();
      root.innerHTML = '';
    },
  };
}
