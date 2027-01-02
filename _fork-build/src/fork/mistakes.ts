import type { StatRecord } from '../types';
import { playWordAudio, stopWordAudio } from '../lib/audio';
import {
  filterBookRows,
  mistakeRows as pickMistakeRows,
  readStats,
  sortMistakeBook,
} from '../lib/history';
import { loadFullPrefs } from '../lib/storage';
import { filterDrillCardsForBackend } from '../lib/session';
import { jishoUrl } from '../lib/jisho';
import { esc, errorMessage, helpTip, icon, spinner, type AppContext, type ViewHandle } from './helpers';
import { requestMistakePool } from './type';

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

function missLabel(count: number): string {
  return `${count} miss${count === 1 ? '' : 'es'}`;
}

export function mountMistakes(root: HTMLElement, ctx: AppContext): ViewHandle {
  let destroyed = false;
  let stats: StatRecord[] = [];
  let mistakeRows: StatRecord[] = [];
  let loading = true;
  let error: string | null = null;
  let query = '';
  let now = Date.now();
  let threshold = loadFullPrefs().mistakeThreshold;

  function visibleRows(): StatRecord[] {
    return filterBookRows(mistakeRows, query);
  }

  async function load(): Promise<void> {
    loading = true;
    error = null;
    if (stats.length === 0) render();
    try {
      const rows = readStats();
      if (destroyed) return;
      stats = rows;
      const prefs = loadFullPrefs();
      threshold = prefs.mistakeThreshold;
      now = Date.now();
      mistakeRows = sortMistakeBook(pickMistakeRows(rows, threshold), now);
    } catch (cause) {
      if (!destroyed) error = errorMessage(cause, 'Could not read local history.');
    } finally {
      if (!destroyed) {
        loading = false;
        render();
      }
    }
  }

  async function handlePlayAudio(stat: StatRecord): Promise<void> {
    stopWordAudio();
    const backend = loadFullPrefs().backend;
    try {
      await playWordAudio(backend, stat.audio, stat.reading || stat.prompt);
    } catch (cause) {
      console.error('Could not play audio', cause);
    }
  }

  function headerHTML(): string {
    const usableCount = filterDrillCardsForBackend(loadFullPrefs().backend, mistakeRows).length;
    const lead =
      threshold === null
        ? 'The Mistake Book is off: threshold is set to None, so no words are collected.'
        : `Words join the Book once their cumulative misses reach ${threshold}.`;
    const legend =
      threshold === null
        ? 'Each wrong key still adds a miss, but no words join the Book while the threshold is None. Turn it back on in Config or the Session panel.'
        : `Each wrong key adds 1 miss. Misses are cumulative, so the Book keeps what needs work. Change the threshold in Config — currently ${missLabel(threshold)}.`;
    const help = `${lead} ${legend} Nothing here writes to Anki — review book words in the live typing board instead. Review in typing board loads every usable Book word into the live typing board in endless cycles.`;
    return `<div class="kl-mistakes-header">
      <div class="kl-mistakes-title-row">
        <h1 class="kl-view-title">Mistake book</h1>
        ${helpTip('Mistake Book', help)}
      </div>
      <div class="kl-mistakes-meta-row">
        <div class="kl-mistakes-summary" aria-label="Mistake Book summary">
          <span class="kl-mistakes-stat"><span class="kl-mistakes-stat-label">Tracked</span><strong class="kl-tabular">${stats.length}</strong></span>
          <span class="kl-mistakes-stat"><span class="kl-mistakes-stat-label">In Book</span><strong class="kl-tabular">${mistakeRows.length}</strong></span>
          <span class="kl-mistakes-stat"><span class="kl-mistakes-stat-label">Usable</span><strong class="kl-tabular">${usableCount}</strong></span>
        </div>
        <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn kl-mistakes-refresh" data-action="refresh" aria-label="Refresh history" title="Refresh history">${icon('refresh', 14, loading ? 'animate-spin' : '')}</button>
      </div>
    </div>`;
  }

  function controlsHTML(): string {
    const usableCount = filterDrillCardsForBackend(loadFullPrefs().backend, mistakeRows).length;
    return `<div class="kl-mistakes-controls">
      <div class="kl-mistakes-search-wrap">
        ${icon('search', 15, 'kl-mistakes-search-icon')}
        <input type="search" class="kl-search kl-mistakes-search" data-search value="${esc(query)}" placeholder="Search Mistake Book word, reading, meaning or deck" aria-label="Search Mistake Book" autocomplete="off" />
      </div>
      <button type="button" class="kl-btn kl-btn-primary kl-mistakes-review-btn" data-action="review" ${usableCount === 0 ? 'disabled' : ''}>${icon('arrowRight', 15)} Review in typing board (${usableCount})</button>
    </div>`;
  }

  function rowHTML(stat: StatRecord): string {
    const jisho = jishoUrl(stat.prompt);
    const lastMiss = stat.lastMissAt ? relativeDay(stat.lastMissAt, now) : '—';
    const meaning = stat.meaning ? `<p class="kl-mistake-meaning">${esc(stat.meaning)}</p>` : '';
    const statusTitle =
      threshold === null
        ? 'Cumulative misses; the Mistake Book is off'
        : `Cumulative misses; at or above the ${threshold}-miss threshold`;
    return `<li class="kl-mistake-row">
      <div class="kl-mistake-main">
        <div class="kl-mistake-content">
          <div class="kl-mistake-title-line">
            <a href="${esc(jisho)}" target="_blank" rel="noopener noreferrer" class="kl-jisho-link font-jp kl-mistake-prompt" title="Open ${esc(stat.prompt)} on Jisho in a new tab">${esc(stat.prompt)}${icon('externalLink', 12, 'kl-jisho-icon')}</a>
            <span class="font-jp-sans kl-mistake-reading">${esc(stat.reading)}</span>
            <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn kl-audio-btn" data-action="play-audio" data-id="${stat.cardId}" aria-label="Play audio for ${esc(stat.prompt)}" title="Play word audio">${icon('play', 13)}</button>
            <span class="kl-mistake-status kl-tone-bad kl-mistake-miss-badge" title="${esc(statusTitle)}">${esc(missLabel(stat.misses))}</span>
          </div>
          ${meaning}
          <p class="kl-mistake-meta">${esc(stat.deckName)} · last miss ${esc(lastMiss)}${stat.lastAttemptAt ? ` · last attempt ${esc(relativeDay(stat.lastAttemptAt, now))}` : ''}</p>
        </div>
        <dl class="kl-mistake-stats">
          <div class="kl-mistake-stat"><dt>Misses</dt><dd class="kl-tabular">${stat.misses}</dd></div>
          <div class="kl-mistake-stat"><dt>Attempts</dt><dd class="kl-tabular">${stat.attempts}</dd></div>
          <div class="kl-mistake-stat"><dt>Streak</dt><dd class="kl-tabular">${stat.currentCleanStreak}</dd></div>
          <div class="kl-mistake-stat"><dt>Last miss</dt><dd>${esc(lastMiss)}</dd></div>
        </dl>
      </div>
    </li>`;
  }

  function resultsHTML(): string {
    const backend = loadFullPrefs().backend;
    const usableRows = filterDrillCardsForBackend(backend, mistakeRows);
    const usableCount = usableRows.length;
    const skippedDemo = mistakeRows.length - usableCount;
    const filtered = visibleRows();

    let reviewNote = '';
    if (usableCount === 0) {
      reviewNote = `<p class="kl-notice kl-mistakes-review-note">${esc(
        backend === 'anki'
          ? 'Only demo-deck rows are in the Book right now. Switch the backend to Demo deck on the ANKI page to review them.'
          : 'No usable rows in the Book right now.',
      )}</p>`;
    } else if (skippedDemo > 0) {
      reviewNote = `<p class="kl-mistakes-review-skip">${esc(
        `${skippedDemo} demo-deck row${skippedDemo === 1 ? '' : 's'} skipped while Anki is the backend. `,
      )}</p>`;
    }
    const noticeHTML = reviewNote ? `<div class="kl-mistakes-notices">${reviewNote}</div>` : '';

    if (filtered.length === 0) {
      const label = query.trim()
        ? `No Mistake Book words match “${query.trim()}”.`
        : 'No Mistake Book words match.';
      return `${noticeHTML}<div class="kl-mistakes-empty-filter">
        <p>${esc(label)}</p>
        <button type="button" class="kl-btn kl-btn-xs" data-action="clear-filters">Clear filters</button>
      </div>`;
    }

    return `${noticeHTML}
      <p class="kl-mistakes-count">Showing ${filtered.length} of ${mistakeRows.length} Book word${mistakeRows.length === 1 ? '' : 's'} · sorted by misses</p>
      <ul class="kl-panel kl-mistakes-list">${filtered.map(rowHTML).join('')}</ul>`;
  }

  function bodyHTML(): string {
    if (error && stats.length === 0) {
      return `<p class="kl-alert kl-mistakes-message" role="alert">${esc(error)}</p>
        <div class="kl-mistakes-empty-actions"><button type="button" class="kl-btn kl-btn-primary" data-action="refresh">${icon('rotateCcw', 14)} Retry</button></div>`;
    }
    if (loading && stats.length === 0) {
      return `<p class="kl-mistakes-loading">${spinner(16)} Reading local history…</p>`;
    }
    if (threshold === null) {
      const errorBanner = error ? `<p class="kl-alert kl-mistakes-message" role="alert">${esc(error)}</p>` : '';
      const trackedNote =
        stats.length > 0
          ? ` ${stats.length} tracked card${stats.length === 1 ? '' : 's'} stay in local history, but none join the Book while it is off.`
          : '';
      return `${errorBanner}<div class="kl-panel kl-mistakes-empty">
        <h2 class="kl-mistakes-empty-title">Mistake Book is off</h2>
        <p class="kl-mistakes-empty-copy">Mistake threshold is set to None, so no words are collected in the Book.${esc(trackedNote)} Set a threshold in Config or the Session panel to turn it back on.</p>
        <div class="kl-mistakes-empty-actions">
          <button type="button" class="kl-btn kl-btn-primary" data-action="start">${icon('keyboard', 15)} Go to typing board</button>
          <button type="button" class="kl-btn" data-action="open-config">${icon('sliders', 14)} Open Config</button>
        </div>
      </div>`;
    }
    if (stats.length === 0) {
      return `<div class="kl-panel kl-mistakes-empty">
        <h2 class="kl-mistakes-empty-title">No tracked cards yet</h2>
        <p class="kl-mistakes-empty-copy">Every attempt from the live typing board is tracked locally in this browser. Wrong keys add misses to each word; once a word reaches ${threshold} cumulative ${threshold === 1 ? 'miss' : 'misses'}, it joins the Mistake Book.</p>
        <div class="kl-mistakes-empty-actions">
          <button type="button" class="kl-btn kl-btn-primary" data-action="start">${icon('keyboard', 15)} Go to typing board</button>
          <button type="button" class="kl-btn" data-action="open-config">${icon('sliders', 14)} Open Config</button>
        </div>
      </div>`;
    }
    if (mistakeRows.length === 0) {
      const closest = [...stats].sort((a, b) => b.misses - a.misses)[0];
      const closestCopy =
        closest && closest.misses > 0
          ? `Closest right now: <span class="font-jp">${esc(closest.prompt)}</span> at ${missLabel(closest.misses)} — ${threshold - closest.misses} more to enter the Book.`
          : 'No wrong keys recorded yet. Miss a word a few times and it will show up here.';
      return `<div class="kl-panel kl-mistakes-empty">
        <h2 class="kl-mistakes-empty-title">No words at ${missLabel(threshold)} yet</h2>
        <p class="kl-mistakes-empty-copy">A word joins the Mistake Book once its cumulative misses reach ${threshold}. ${closestCopy} The threshold is set in Config.</p>
        <div class="kl-mistakes-empty-actions">
          <button type="button" class="kl-btn kl-btn-primary" data-action="start">${icon('keyboard', 15)} Go to typing board</button>
          <button type="button" class="kl-btn" data-action="open-config">${icon('sliders', 14)} Open Config</button>
        </div>
      </div>`;
    }
    const errorBanner = error ? `<p class="kl-alert kl-mistakes-message" role="alert">${esc(error)}</p>` : '';
    return `${errorBanner}${controlsHTML()}<div id="mistakes-results" class="kl-mistakes-results">${resultsHTML()}</div>`;
  }

  function render(): void {
    if (destroyed) return;
    root.innerHTML = `<div class="kl-view kl-mistakes-view">
      <div class="kl-shell kl-view-shell">
        <div class="kl-mistakes-inner">
          ${headerHTML()}
          <div class="kl-mistakes-body">${bodyHTML()}</div>
        </div>
      </div>
    </div>`;
  }

  function renderResults(): void {
    if (destroyed) return;
    const container = root.querySelector<HTMLElement>('#mistakes-results');
    if (!container) {
      render();
      return;
    }
    container.innerHTML = resultsHTML();
  }

  function startReview(): void {
    const backend = loadFullPrefs().backend;
    if (filterDrillCardsForBackend(backend, mistakeRows).length === 0) return;
    requestMistakePool();
    ctx.go('type');
  }

  function onClick(event: MouseEvent): void {
    if (destroyed) return;
    const target = event.target as HTMLElement | null;
    const actionEl = target?.closest<HTMLElement>('[data-action]');
    if (!actionEl || !root.contains(actionEl)) return;
    if (actionEl instanceof HTMLButtonElement && actionEl.disabled) return;
    const action = actionEl.dataset.action || '';
    switch (action) {
      case 'refresh':
        void load();
        break;
      case 'start':
        ctx.go('type');
        break;
      case 'open-config':
        ctx.go('config');
        break;
      case 'review':
        startReview();
        break;
      case 'clear-filters':
        query = '';
        render();
        break;
      case 'play-audio': {
        const cardId = Number(actionEl.dataset.id);
        const stat = mistakeRows.find((item) => item.cardId === cardId);
        if (stat) void handlePlayAudio(stat);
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
    renderResults();
  }

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);

  render();
  void load();

  return {
    destroy() {
      destroyed = true;
      root.removeEventListener('click', onClick);
      root.removeEventListener('input', onInput);
      stopWordAudio();
      root.innerHTML = '';
    },
  };
}
