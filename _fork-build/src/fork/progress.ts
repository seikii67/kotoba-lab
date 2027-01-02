import { readStats, summarizeDesk } from '../lib/history';
import { loadDailyLog } from '../lib/storage';
import type { SessionLogEntry } from '../types';
import { esc, helpTip, icon, type AppContext, type ViewHandle } from './helpers';

const WEEKS = 53;
const DAYS = WEEKS * 7;
const RECENT_LIMIT = 12;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface DayStats {
  words: number;
  total: number;
  clean: number;
  sessions: number;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

function formatDuration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms <= 0) return '—';
  const seconds = ms / 1000;
  if (seconds < 10) return `${seconds.toFixed(1)}s`;
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}m ${String(whole % 60).padStart(2, '0')}s`;
}

function formatLongDate(date: Date): string {
  return `${WEEKDAY_NAMES[date.getDay()]}, ${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

function formatSessionTime(at: number): string {
  const date = new Date(at);
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()} · ${time}`;
}

function heatLevel(words: number): number {
  if (words <= 0) return 0;
  if (words < 10) return 1;
  if (words < 25) return 2;
  if (words < 50) return 3;
  return 4;
}

function tipText(date: Date, stats: DayStats | undefined): string {
  const dateLabel = formatLongDate(date);
  if (!stats || stats.sessions === 0) return `No sessions · ${dateLabel}`;
  const sessionsLabel = `${stats.sessions} session${stats.sessions === 1 ? '' : 's'}`;
  return `${formatCount(stats.words)} word${stats.words === 1 ? '' : 's'} typed · ${sessionsLabel} · ${formatCount(stats.clean)} first try · ${dateLabel}`;
}

export function mountProgress(root: HTMLElement, ctx: AppContext): ViewHandle {
  let destroyed = false;
  const rows: SessionLogEntry[] = loadDailyLog();
  let desk = { total: 0, weak: 0, steady: 0 };
  try {
    desk = summarizeDesk(readStats());
  } catch {
    // Keep the zeroed rollup if local history cannot be read.
  }

  const dayStats = new Map<string, DayStats>();
  let totalWords = 0;
  let totalCards = 0;
  let cleanCards = 0;
  let weightedCleanMs = 0;

  for (const entry of rows) {
    const words = Math.max(0, entry.wordsTyped);
    const total = Math.max(0, entry.total);
    const clean = Math.min(total, Math.max(0, entry.clean));
    totalWords += words;
    totalCards += total;
    cleanCards += clean;
    weightedCleanMs += entry.avgCleanMs * clean;
    const key = dayKey(new Date(entry.at));
    const day = dayStats.get(key) ?? { words: 0, total: 0, clean: 0, sessions: 0 };
    day.words += words;
    day.total += total;
    day.clean += clean;
    day.sessions += 1;
    dayStats.set(key, day);
  }

  const today = startOfDay(new Date());
  const yesterday = addDays(today, -1);
  const activeDays = dayStats.size;
  const firstTryPct = totalCards > 0 ? Math.round((cleanCards / totalCards) * 100) : null;
  const avgCleanMs = cleanCards > 0 ? weightedCleanMs / cleanCards : null;

  let streak = 0;
  let cursor: Date | null = null;
  if ((dayStats.get(dayKey(today))?.sessions ?? 0) > 0) cursor = today;
  else if ((dayStats.get(dayKey(yesterday))?.sessions ?? 0) > 0) cursor = yesterday;
  if (cursor) {
    while ((dayStats.get(dayKey(cursor))?.sessions ?? 0) > 0) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
  }

  // 53-week Sunday-start grid ending with the current week.
  const start = addDays(today, -today.getDay() - (WEEKS - 1) * 7);
  const monthLabels: { col: number; text: string }[] = [];
  let lastLabeledMonth = -1;

  // Column where the first month change becomes visible (if any).
  let firstChange: { col: number; month: number } | null = null;
  for (let col = 0; col < WEEKS && !firstChange; col += 1) {
    for (let row = 0; row < 7; row += 1) {
      const date = addDays(start, col * 7 + row);
      if (date.getTime() > today.getTime()) break;
      if (date.getMonth() !== start.getMonth()) {
        firstChange = { col, month: date.getMonth() };
        break;
      }
    }
  }

  // If the range opens on only a few days of a month, label that new month
  // instead so the first two labels never collide.
  let firstCol = 0;
  let firstMonth = start.getMonth();
  if (firstChange && firstChange.col <= 2) {
    firstCol = firstChange.col;
    firstMonth = firstChange.month;
  }
  monthLabels.push({ col: firstCol, text: MONTH_NAMES[firstMonth] });
  lastLabeledMonth = firstMonth;

  for (let col = firstCol + 1; col < WEEKS; col += 1) {
    const colStart = addDays(start, col * 7);
    if (colStart.getTime() > today.getTime()) break;
    for (let row = 0; row < 7; row += 1) {
      const date = addDays(colStart, row);
      if (date.getTime() > today.getTime()) break;
      if (date.getDate() === 1 && date.getMonth() !== lastLabeledMonth) {
        monthLabels.push({ col, text: MONTH_NAMES[date.getMonth()] });
        lastLabeledMonth = date.getMonth();
        break;
      }
    }
  }

  let cellsHTML = '';
  let activeHeatDays = 0;
  for (let col = 0; col < WEEKS; col += 1) {
    for (let row = 0; row < 7; row += 1) {
      const date = addDays(start, col * 7 + row);
      if (date.getTime() > today.getTime()) {
        cellsHTML += '<span class="kl-heat-cell is-future" aria-hidden="true"></span>';
        continue;
      }
      const stats = dayStats.get(dayKey(date));
      const level = heatLevel(stats?.words ?? 0);
      if (level > 0) activeHeatDays += 1;
      const tip = tipText(date, stats);
      const levelText = stats
        ? `${formatCount(stats.words)} word${stats.words === 1 ? '' : 's'} typed, ${stats.sessions} session${stats.sessions === 1 ? '' : 's'}`
        : 'No sessions';
      cellsHTML += `<span class="kl-heat-cell lvl-${level}" role="img" data-heat-cell data-tip="${esc(tip)}" aria-label="${esc(`${formatLongDate(date)}: ${levelText}`)}"></span>`;
    }
  }

  const stats = [
    { label: 'Tracked', value: formatCount(desk.total), note: 'Cards with saved history' },
    { label: 'Need work', value: formatCount(desk.weak), note: 'Missed, not steady yet' },
    { label: 'Steady', value: formatCount(desk.steady), note: 'Three clean clears over 2 days' },
    { label: 'Words typed', value: typedValue(totalWords), note: 'Last 12 months' },
    { label: 'First-try', value: firstTryPct === null ? '—' : `${firstTryPct}%`, note: `${formatCount(cleanCards)} clean of ${formatCount(totalCards)}` },
    { label: 'Sessions', value: formatCount(rows.length), note: `${activeDays} active day${activeDays === 1 ? '' : 's'}` },
    { label: 'Active days', value: formatCount(activeDays), note: 'In the last 53 weeks' },
    { label: 'Streak', value: `${streak} day${streak === 1 ? '' : 's'}`, note: 'Consecutive active days' },
    { label: 'Avg clean time', value: formatDuration(avgCleanMs), note: 'First-try answers' },
  ];

  const recent = [...rows].sort((a, b) => b.at - a.at).slice(0, RECENT_LIMIT);

  const recentHTML =
    recent.length === 0
      ? `<div class="kl-progress-empty">
          <span class="kl-progress-empty-icon" aria-hidden="true">${icon('bookOpen', 20)}</span>
          <p class="kl-progress-empty-title">No sessions yet</p>
          <p class="kl-hint">Finish a typing session on this profile and it will show up here, along with your streak and heatmap.</p>
          <button type="button" class="kl-btn kl-btn-primary kl-btn-sm" data-action="start-typing">${icon('keyboard', 14)} Go to Type</button>
        </div>`
      : `<ul class="kl-progress-sessions">${recent
          .map((entry) => {
            const clean = Math.min(entry.total, Math.max(0, entry.clean));
            return `<li class="kl-progress-session">
              <div class="kl-progress-session-main">
                <p class="kl-progress-session-deck">${esc(entry.deckName || 'Typing session')}</p>
                <p class="kl-progress-session-time">${esc(formatSessionTime(entry.at))}</p>
              </div>
              <div class="kl-progress-session-metrics">
                <span class="kl-progress-metric"><strong class="kl-tabular">${formatCount(clean)}/${formatCount(entry.total)}</strong> first try</span>
                <span class="kl-progress-metric${entry.misses > 0 ? ' is-miss' : ''}"><strong class="kl-tabular">${formatCount(entry.misses)}</strong> missed</span>
                <span class="kl-progress-metric"><strong class="kl-tabular">${esc(formatDuration(entry.avgCleanMs))}</strong> avg</span>
              </div>
            </li>`;
          })
          .join('')}</ul>`;

  root.innerHTML = `<div class="kl-view kl-progress-view">
    <div class="kl-shell kl-view-shell">
      <header class="kl-view-header kl-progress-header">
        <p class="kl-view-eyebrow">Progress</p>
        <h1 class="kl-view-title">Your progress</h1>
      </header>

      <div class="kl-progress-stats">
        ${stats
          .map(
            (stat) => `<div class="kl-panel kl-progress-stat">
              <p class="kl-progress-stat-label">${esc(stat.label)}</p>
              <p class="kl-progress-stat-value kl-tabular">${esc(stat.value)}</p>
              <p class="kl-progress-stat-note">${esc(stat.note)}</p>
            </div>`,
          )
          .join('')}
      </div>

      <section class="kl-panel kl-progress-panel" aria-label="Typing activity heatmap">
        <div class="kl-progress-panel-head">
          <div>
            <h2 class="kl-progress-panel-title">Activity</h2>
            <p class="kl-hint">${activeHeatDays} active day${activeHeatDays === 1 ? '' : 's'} in the last 53 weeks · ${formatCount(totalWords)} words typed.</p>
          </div>
        </div>
        <div class="kl-heat">
          <div class="kl-heat-days" aria-hidden="true">
            <span class="kl-heat-day"></span>
            <span class="kl-heat-day">Mon</span>
            <span class="kl-heat-day"></span>
            <span class="kl-heat-day">Wed</span>
            <span class="kl-heat-day"></span>
            <span class="kl-heat-day">Fri</span>
            <span class="kl-heat-day"></span>
          </div>
          <div class="kl-heat-scroll" role="region" aria-label="Activity heatmap" tabindex="0">
            <div class="kl-heat-inner">
              <div class="kl-heat-months" aria-hidden="true">
                ${monthLabels.map((label) => `<span style="grid-column: ${label.col + 1}">${esc(label.text)}</span>`).join('')}
              </div>
              <div class="kl-heat-grid" role="group" aria-label="Typing activity over the last 53 weeks: ${activeDays} active days and ${formatCount(totalWords)} words typed.">
                ${cellsHTML}
              </div>
            </div>
          </div>
        </div>
        <div class="kl-heat-legend" aria-hidden="true">
          <span>Less</span>
          <span class="kl-heat-cell lvl-0"></span>
          <span class="kl-heat-cell lvl-1"></span>
          <span class="kl-heat-cell lvl-2"></span>
          <span class="kl-heat-cell lvl-3"></span>
          <span class="kl-heat-cell lvl-4"></span>
          <span>More</span>
        </div>
      </section>

      <section class="kl-panel kl-progress-panel" aria-label="Recent sessions">
        <div class="kl-progress-panel-head">
          <div>
            <div class="kl-panel-title-row">
              <h2 class="kl-progress-panel-title">Recent sessions</h2>
              ${helpTip('Recent sessions', 'Newest first, with how many cards you typed cleanly on the first try.')}
            </div>
            ${rows.length > RECENT_LIMIT ? `<p class="kl-hint">Showing the latest ${RECENT_LIMIT} of ${formatCount(rows.length)} sessions.</p>` : ''}
          </div>
        </div>
        ${recentHTML}
      </section>
    </div>
  </div>`;

  const grid = root.querySelector<HTMLElement>('.kl-heat-grid');
  // Keep the most recent weeks in view when the heatmap scrolls on narrow screens.
  const heatScroll = root.querySelector<HTMLElement>('.kl-heat-scroll');
  if (heatScroll) heatScroll.scrollLeft = heatScroll.scrollWidth;
  const tip = document.createElement('div');
  tip.className = 'kl-heat-tip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.appendChild(tip);

  function showTip(cell: HTMLElement): void {
    const text = cell.dataset.tip;
    if (!text) return;
    tip.textContent = text;
    tip.hidden = false;
    const rect = cell.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const gap = 8;
    let left = rect.left + rect.width / 2 - tipRect.width / 2;
    left = Math.min(Math.max(8, left), window.innerWidth - tipRect.width - 8);
    let top = rect.top - tipRect.height - gap;
    if (top < 8) top = rect.bottom + gap;
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function hideTip(): void {
    tip.hidden = true;
  }

  function cellFromEvent(event: Event): HTMLElement | null {
    const target = event.target as Element | null;
    return target instanceof Element ? target.closest<HTMLElement>('[data-heat-cell]') : null;
  }

  const onOver = (event: Event) => {
    const cell = cellFromEvent(event);
    if (cell) showTip(cell);
  };
  const onOut = (event: Event) => {
    if (cellFromEvent(event)) hideTip();
  };

  grid?.addEventListener('mouseover', onOver);
  grid?.addEventListener('mouseout', onOut);
  grid?.addEventListener('focusin', onOver);
  grid?.addEventListener('focusout', onOut);
  window.addEventListener('scroll', hideTip, true);
  window.addEventListener('resize', hideTip);

  root.querySelector<HTMLElement>('[data-action="start-typing"]')?.addEventListener('click', () => ctx.go('type'));

  return {
    destroy() {
      destroyed = true;
      grid?.removeEventListener('mouseover', onOver);
      grid?.removeEventListener('mouseout', onOut);
      grid?.removeEventListener('focusin', onOver);
      grid?.removeEventListener('focusout', onOut);
      window.removeEventListener('scroll', hideTip, true);
      window.removeEventListener('resize', hideTip);
      tip.remove();
      root.innerHTML = '';
    },
  };
}

function typedValue(totalWords: number): string {
  return totalWords > 0 ? formatCount(totalWords) : '0';
}
