import type { CardOutcome, SessionConfig } from '../types';
import { getDeckSource } from '../lib/anki';
import { esc, icon, setHTML, spinner, type ViewHandle } from './helpers';

interface SummaryProps {
  config: SessionConfig;
  outcomes: CardOutcome[];
  onNewSession: () => void;
  onOpenMistakes: () => void;
}

type SendState =
  | { status: 'idle' }
  | { status: 'confirm' }
  | { status: 'sending' }
  | { status: 'done'; text: string; bad: boolean };

const POOL_LABEL = { whole: 'Whole deck', 'due-today': 'Due today', 'due-tomorrow': 'Due tomorrow' } as const;
const ORDER_LABEL = { 'weak-first': 'Weak first', shuffle: 'Shuffle', 'deck-order': 'Deck order' } as const;

function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function mountSummary(root: HTMLElement, props: SummaryProps): ViewHandle {
  const { config, outcomes, onNewSession, onOpenMistakes } = props;
  let destroyed = false;
  const firstTry = outcomes.filter((outcome) => outcome.firstTry === 'correct');
  const needReview = outcomes.filter((outcome) => outcome.firstTry !== 'correct');
  const total = outcomes.length;
  const accuracy = total > 0 ? Math.round((firstTry.length / total) * 100) : 0;
  const averageMs =
    firstTry.length > 0 ? firstTry.reduce((sum, outcome) => sum + outcome.elapsedMs, 0) / firstTry.length : 0;
  const canSend = config.mode === 'review' && firstTry.length > 0;

  let send: SendState = { status: 'idle' };

  async function confirmSend(): Promise<void> {
    if (send.status === 'sending' || firstTry.length === 0) return;
    const ratings = firstTry.map((outcome) => ({ card: outcome.card.cardId, ease: 3 as const }));
    if (config.backend === 'mock') {
      send = {
        status: 'done',
        text: `Demo session — simulated sending Good for ${ratings.length} first-try correct card${
          ratings.length === 1 ? '' : 's'
        }. Nothing was sent to Anki.`,
        bad: false,
      };
      renderSendArea();
      return;
    }

    send = { status: 'sending' };
    renderSendArea();
    try {
      // Only reached by an explicit "Confirm — send Good" click in review mode.
      const results = await getDeckSource('anki').answerCards(ratings);
      const succeeded = results.filter(Boolean).length;
      const failed = ratings.length - succeeded;
      if (failed > 0) {
        send = {
          status: 'done',
          text: `Sent Good for ${succeeded} of ${ratings.length} cards. ${failed} failed — check Anki before trying again.`,
          bad: true,
        };
      } else {
        send = {
          status: 'done',
          text: `Sent Good to Anki for ${ratings.length} first-try correct card${ratings.length === 1 ? '' : 's'}.`,
          bad: false,
        };
      }
    } catch (cause) {
      send = {
        status: 'done',
        text: `Could not send Good ratings to Anki: ${
          cause instanceof Error ? cause.message : 'unknown error'
        }. Check Anki before trying again.`,
        bad: true,
      };
    }
    renderSendArea();
  }

  function reviewListHTML(): string {
    if (needReview.length === 0) {
      return `<p class="kl-summary-empty">Nothing here — every card was typed correctly on the first try with no hints.</p>`;
    }
    return `<ul class="kl-summary-list">${needReview
      .map((outcome) => {
        const pill = outcome.hinted
          ? '<span class="kl-pill kl-pill-warn">Hint used</span>'
          : '<span class="kl-pill kl-pill-bad">Missed</span>';
        const typed = outcome.typed
          ? `<p class="kl-text-bad">You typed <span class="font-jp-sans kl-strong">${esc(outcome.typed)}</span></p>`
          : '';
        const retry =
          outcome.retry === 'correct'
            ? '<p class="kl-text-good">Cleared on retry</p>'
            : !outcome.retry
              ? '<p class="kl-text-faint">Review later</p>'
              : '';
        return `<li class="kl-summary-item">
          <div class="kl-summary-main">
            <div class="kl-summary-title-row">
              <span class="font-jp kl-summary-prompt">${esc(outcome.card.prompt)}</span>
              <span class="font-jp-sans kl-summary-reading">${esc(outcome.card.accepted[0] ?? '—')}</span>
              ${pill}
            </div>
            ${outcome.card.meaning ? `<p class="kl-summary-meaning">${esc(outcome.card.meaning)}</p>` : ''}
          </div>
          <div class="kl-summary-side">${typed}${retry}</div>
        </li>`;
      })
      .join('')}</ul>`;
  }

  function firstTryListHTML(): string {
    if (firstTry.length === 0) {
      return `<p class="kl-summary-empty">No first-try correct cards this session.</p>`;
    }
    return `<ul class="kl-summary-list">${firstTry
      .map(
        (outcome) => `<li class="kl-summary-item kl-summary-item-tight">
          <div class="kl-summary-main">
            <div class="kl-summary-title-row">
              <span class="font-jp kl-summary-prompt kl-summary-prompt-sm">${esc(outcome.card.prompt)}</span>
              <span class="font-jp-sans kl-summary-reading">${esc(outcome.card.accepted[0] ?? '—')}</span>
            </div>
            ${outcome.card.meaning ? `<p class="kl-summary-meaning">${esc(outcome.card.meaning)}</p>` : ''}
          </div>
          <span class="kl-summary-time">${esc(formatSeconds(outcome.elapsedMs))}</span>
        </li>`,
      )
      .join('')}</ul>`;
  }

  function sendAreaHTML(): string {
    if (!canSend) {
      return `<p class="kl-send-note">${
        config.mode === 'practice'
          ? 'Practice session complete — Anki was not touched.'
          : 'Nothing to send — no first-try correct cards. Anki was not touched.'
      }</p>`;
    }
    if (send.status === 'idle') {
      return `<div class="kl-send-row">
        <p class="kl-send-note">Only these first-try correct cards get Good. Cards under Need to review stay untouched.</p>
        <button type="button" class="kl-btn kl-btn-primary kl-shrink-0" data-action="send-request">${icon('send', 14)} Send Good to Anki (${firstTry.length})</button>
      </div>`;
    }
    if (send.status === 'confirm') {
      return `<div class="kl-confirm-box">
        <p class="kl-confirm-title">Send Good to Anki for ${firstTry.length} first-try correct card${firstTry.length === 1 ? '' : 's'}?</p>
        <p class="kl-confirm-text">Cards under Need to review will not be changed. This updates the Anki schedule for the first-try list only.${
          config.backend === 'mock' ? ' Demo deck: this only simulates the send.' : ''
        }</p>
        <div class="kl-confirm-actions">
          <button type="button" class="kl-btn kl-btn-primary" data-action="send-confirm">${icon('send', 14)} Confirm — send Good</button>
          <button type="button" class="kl-btn" data-action="send-cancel">Cancel</button>
        </div>
      </div>`;
    }
    if (send.status === 'sending') {
      return `<p class="kl-send-status" role="status">${spinner(14)} Sending Good to Anki…</p>`;
    }
    return `<p class="kl-send-status ${send.bad ? 'kl-text-bad' : 'kl-text-good'}" role="status">${esc(send.text)}</p>`;
  }

  setHTML(
    root,
    `<div class="kl-shell kl-page">
      <div class="kl-narrow">
        <header class="kl-head">
          <p class="kl-eyebrow">Session complete</p>
          <h1 class="kl-title">${firstTry.length} of ${total} first try</h1>
          <p class="kl-lede">${esc(config.deckName)} · ${POOL_LABEL[config.source]} · ${ORDER_LABEL[config.order]} · ${
            config.mode === 'review' ? 'Review' : 'Practice'
          } · ${total} card${total === 1 ? '' : 's'}</p>
        </header>

        <div class="kl-panel kl-summary-grid">
          <div class="kl-summary-stat">
            <p class="kl-stat-num">${accuracy}%</p>
            <p class="kl-stat-label">First-try accuracy</p>
            <p class="kl-stat-sub">${firstTry.length} of ${total}</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-text-good">${firstTry.length}</p>
            <p class="kl-stat-label">First-try correct</p>
            <p class="kl-stat-sub">${
              firstTry.length > 0 ? `${esc(formatSeconds(averageMs))} avg` : 'none this session'
            }</p>
          </div>
          <div class="kl-summary-stat">
            <p class="kl-stat-num kl-text-warn">${needReview.length}</p>
            <p class="kl-stat-label">Need to review</p>
            <p class="kl-stat-sub">missed or hinted</p>
          </div>
        </div>

        <div class="kl-stack-lg">
          <section class="kl-panel kl-panel-pad" aria-label="Need to review">
            <div class="kl-section-head">
              <h2 class="kl-section-title">Need to review (${needReview.length})</h2>
              <span class="kl-section-note">Left untouched in Anki</span>
            </div>
            ${reviewListHTML()}
          </section>

          <section class="kl-panel kl-panel-pad" aria-label="First-try correct">
            <div class="kl-section-head">
              <h2 class="kl-section-title">First-try correct (${firstTry.length})</h2>
              <span class="kl-section-note">Typed with no hints</span>
            </div>
            ${firstTryListHTML()}
            <div class="kl-send-area" id="summary-send-area">${sendAreaHTML()}</div>
          </section>
        </div>

        <div class="kl-summary-actions">
          <button type="button" class="kl-btn kl-btn-primary kl-btn-lg" data-action="new-session">Start another session</button>
          <button type="button" class="kl-btn kl-btn-lg" data-action="open-mistakes">Open mistake book</button>
        </div>
      </div>
    </div>`,
  );

  const sendArea = root.querySelector<HTMLElement>('#summary-send-area');

  function renderSendArea(): void {
    if (!destroyed && sendArea) sendArea.innerHTML = sendAreaHTML();
  }

  function onClick(event: MouseEvent): void {
    if (destroyed) return;
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'new-session') {
      onNewSession();
    } else if (action === 'open-mistakes') {
      onOpenMistakes();
    } else if (action === 'send-request') {
      send = { status: 'confirm' };
      renderSendArea();
    } else if (action === 'send-cancel') {
      send = { status: 'idle' };
      renderSendArea();
    } else if (action === 'send-confirm') {
      void confirmSend();
    }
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
