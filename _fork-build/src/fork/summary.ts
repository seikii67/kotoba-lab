import type { Difficulty, SessionConfig, SessionFailReason, SessionOutcome, SessionSummaryData } from '../types';
import { esc, icon, setHTML, type ViewHandle } from './helpers';

export interface SummaryProps {
  summary: SessionSummaryData;
  config: SessionConfig;
  onBackToTyping: () => void;
  onOpenMistakes: () => void;
}

const POOL_LABEL = { whole: 'Whole deck', 'due-today': 'Due today', 'due-tomorrow': 'Due tomorrow' } as const;
const ORDER_LABEL = { 'weak-first': 'Weak first', shuffle: 'Shuffle', 'deck-order': 'Deck order' } as const;
const DIFFICULTY_LABEL: Record<Difficulty, string> = { normal: 'Normal', expert: 'Expert', master: 'Master' };
const FAIL_REASON_SHORT: Record<SessionFailReason, string> = {
  'wrong-key': 'one wrong key ends a Master test',
};

function formatDuration(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  if (safe < 60_000) return `${(safe / 1000).toFixed(1)}s`;
  const totalSeconds = Math.round(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

function readingFor(outcome: SessionOutcome): string {
  return outcome.card.accepted[0] ?? outcome.card.sentence?.reading ?? '—';
}

function summaryMeta(config: SessionConfig): string {
  const source = config.mistakeBook ? 'Mistake Book' : POOL_LABEL[config.source];
  const deck = config.mistakeBook ? 'Mistake Book' : config.deckName;
  const difficulty = DIFFICULTY_LABEL[config.difficulty] ?? DIFFICULTY_LABEL.normal;
  return `${deck} · ${source} · ${ORDER_LABEL[config.order]} · ${difficulty} difficulty`;
}

function missedListHTML(missed: SessionOutcome[], zeroTyped: boolean): string {
  if (missed.length === 0) {
    return `<p class="kl-summary-empty">${
      zeroTyped
        ? 'No cards were missed before the test ended.'
        : 'No missed cards — every touched card was cleared cleanly on its first attempt.'
    }</p>`;
  }
  return `<ul class="kl-summary-list">${missed
    .map((outcome) => {
      const misses = Math.max(1, outcome.misses);
      return `<li class="kl-summary-item">
        <div class="kl-summary-main">
          <div class="kl-summary-title-row">
            <span class="font-jp kl-summary-prompt kl-summary-prompt-sm">${esc(outcome.card.prompt)}</span>
            <span class="font-jp-sans kl-summary-reading">${esc(readingFor(outcome))}</span>
            <span class="kl-pill kl-pill-bad">${misses} miss${misses === 1 ? '' : 'es'}</span>
          </div>
          ${outcome.card.meaning ? `<p class="kl-summary-meaning">${esc(outcome.card.meaning)}</p>` : ''}
        </div>
        <span class="kl-summary-time">${esc(formatDuration(outcome.elapsedMs))}</span>
      </li>`;
    })
    .join('')}</ul>`;
}

function cleanListHTML(clean: SessionOutcome[], zeroTyped: boolean, failed: boolean): string {
  if (clean.length === 0) {
    return `<p class="kl-summary-empty">${
      failed
        ? 'No clean first-try clears before the test failed.'
        : zeroTyped
          ? 'No cards were touched before the test ended.'
          : 'No clean first-try clears this session. Missed words stay in the loop until cleared.'
    }</p>`;
  }
  return `<ul class="kl-summary-list">${clean
    .map(
      (outcome) => `<li class="kl-summary-item kl-summary-item-tight">
        <div class="kl-summary-main">
          <div class="kl-summary-title-row">
            <span class="font-jp kl-summary-prompt kl-summary-prompt-sm">${esc(outcome.card.prompt)}</span>
            <span class="font-jp-sans kl-summary-reading">${esc(readingFor(outcome))}</span>
          </div>
          ${outcome.card.meaning ? `<p class="kl-summary-meaning">${esc(outcome.card.meaning)}</p>` : ''}
        </div>
        <span class="kl-summary-time">${esc(formatDuration(outcome.elapsedMs))}</span>
      </li>`,
    )
    .join('')}</ul>`;
}

export function mountSummary(root: HTMLElement, props: SummaryProps): ViewHandle {
  const { summary, config, onBackToTyping, onOpenMistakes } = props;
  let destroyed = false;

  const zeroTyped = summary.wordsTyped === 0 && summary.unique === 0;
  const missed = summary.outcomes.filter((outcome) => outcome.firstTry === 'miss');
  const cleanList = summary.outcomes.filter((outcome) => outcome.firstTry === 'correct');
  const avgCleanMs =
    cleanList.length > 0 ? cleanList.reduce((sum, outcome) => sum + outcome.elapsedMs, 0) / cleanList.length : 0;

  const failed = summary.failReason;
  const eyebrow = failed ? 'Test failed' : zeroTyped ? 'Test ended' : 'Session complete';
  const title = failed
    ? 'Failed on a wrong key'
    : zeroTyped
      ? 'Nothing typed this time'
      : `${summary.clean} of ${summary.unique} clean`;
  const cyclesLabel = `${summary.cycles} full cycle${summary.cycles === 1 ? '' : 's'}`;
  const cardsWord = `card${summary.loaded === 1 ? '' : 's'}`;
  const lead = failed
    ? `${summaryMeta(config)} · Failed: ${FAIL_REASON_SHORT[failed]} · ${summary.unique} of ${summary.loaded} ${cardsWord} touched · ${formatDuration(summary.elapsedMs)}`
    : zeroTyped
      ? `${summaryMeta(config)} · ${summary.loaded} ${cardsWord} loaded · ended before any card was cleared`
      : `${summaryMeta(config)} · ${summary.unique} of ${summary.loaded} ${cardsWord} touched · ${formatDuration(summary.elapsedMs)}`;
  const threshold = config.mistakeThreshold;
  const thresholdNote =
    threshold === null
      ? 'Anki was not touched — this test only updates local stats. The Mistake Book is off (threshold None), so no words were added.'
      : `Anki was not touched — this test only updates local stats and the Mistake Book. Words at ${threshold} cumulative miss${threshold === 1 ? '' : 'es'} or more appear there.`;
  const summaryNote = failed
    ? `${thresholdNote} The test stopped early and kept the stats recorded so far.`
    : thresholdNote;

  setHTML(
    root,
    `<div class="kl-shell kl-page">
      <div class="kl-narrow">
        <header class="kl-head">
          <p class="kl-eyebrow">${esc(eyebrow)}</p>
          <h1 class="kl-title">${esc(title)}</h1>
          <p class="kl-lede">${esc(lead)}</p>
        </header>

        <div class="kl-panel kl-summary-grid tt-summary-grid">
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular">${summary.wordsTyped}</p>
            <p class="kl-stat-label">Words typed</p>
            <p class="kl-stat-sub">correct clears</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular kl-text-good">${summary.clean}</p>
            <p class="kl-stat-label">Clean clears</p>
            <p class="kl-stat-sub">no wrong keys</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular">${summary.unique}<span class="tt-stat-of">/${summary.loaded}</span></p>
            <p class="kl-stat-label">Cards touched</p>
            <p class="kl-stat-sub">of ${summary.loaded} loaded</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular${summary.misses > 0 ? ' kl-text-bad' : ''}">${summary.misses}</p>
            <p class="kl-stat-label">Wrong keys</p>
            <p class="kl-stat-sub">${summary.misses === 0 ? 'none this test' : failed ? 'ended the test' : 'still in the loop'}</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular">${summary.cycles}</p>
            <p class="kl-stat-label">Full cycles</p>
            <p class="kl-stat-sub">${esc(cyclesLabel)}</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-tabular">${esc(formatDuration(summary.elapsedMs))}</p>
            <p class="kl-stat-label">Time</p>
            <p class="kl-stat-sub">${cleanList.length > 0 ? `${esc(formatDuration(avgCleanMs))} avg clean` : 'no clean clears yet'}</p>
          </div>
        </div>

        <div class="kl-stack-lg">
          <section class="kl-panel kl-panel-pad" aria-label="Missed first">
            <div class="kl-section-head">
              <h2 class="kl-section-title">Missed first (${missed.length})</h2>
              <span class="kl-section-note">${failed ? 'Ended the test' : 'Still in the loop'} · Anki untouched</span>
            </div>
            ${missedListHTML(missed, zeroTyped)}
          </section>

          <section class="kl-panel kl-panel-pad" aria-label="Clean first try">
            <div class="kl-section-head">
              <h2 class="kl-section-title">Clean first try (${cleanList.length})</h2>
              <span class="kl-section-note">No wrong keys</span>
            </div>
            ${cleanListHTML(cleanList, zeroTyped, Boolean(failed))}
          </section>
        </div>

        <p class="kl-send-note tt-summary-note">${esc(summaryNote)}</p>

        <div class="kl-summary-actions">
          <button type="button" class="kl-btn kl-btn-primary kl-btn-lg" data-action="back-typing">${icon('arrowRight', 15)} Back to typing</button>
          <button type="button" class="kl-btn kl-btn-lg" data-action="open-mistakes">${icon('bookOpen', 15)} Open Mistake Book</button>
        </div>
      </div>
    </div>`,
  );

  function onClick(event: MouseEvent): void {
    if (destroyed) return;
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
    if (!target || !root.contains(target)) return;
    const action = target.dataset.action;
    if (action === 'back-typing') onBackToTyping();
    else if (action === 'open-mistakes') onOpenMistakes();
  }

  root.addEventListener('click', onClick);

  return {
    destroy() {
      destroyed = true;
      root.removeEventListener('click', onClick);
      root.innerHTML = '';
    },
  };
}
