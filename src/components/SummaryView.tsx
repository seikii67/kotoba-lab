import { useState } from 'react';
import { LoaderCircle, Send } from 'lucide-react';
import type { CardOutcome, SessionConfig } from '../types';
import { getDeckSource } from '../lib/anki';

interface Props {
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

export default function SummaryView({ config, outcomes, onNewSession, onOpenMistakes }: Props) {
  const [send, setSend] = useState<SendState>({ status: 'idle' });

  const firstTry = outcomes.filter((outcome) => outcome.firstTry === 'correct');
  const needReview = outcomes.filter((outcome) => outcome.firstTry !== 'correct');
  const total = outcomes.length;
  const accuracy = total > 0 ? Math.round((firstTry.length / total) * 100) : 0;
  const averageMs =
    firstTry.length > 0 ? firstTry.reduce((sum, outcome) => sum + outcome.elapsedMs, 0) / firstTry.length : 0;

  const canSend = config.mode === 'review' && firstTry.length > 0;

  async function confirmSend() {
    if (send.status === 'sending' || firstTry.length === 0) return;
    const ratings = firstTry.map((outcome) => ({ card: outcome.card.cardId, ease: 3 as const }));
    if (config.backend === 'mock') {
      setSend({
        status: 'done',
        text: `Demo session — simulated sending Good for ${ratings.length} first-try correct card${
          ratings.length === 1 ? '' : 's'
        }. Nothing was sent to Anki.`,
        bad: false,
      });
      return;
    }

    setSend({ status: 'sending' });
    try {
      const results = await getDeckSource('anki').answerCards(ratings);
      const succeeded = results.filter(Boolean).length;
      const failed = ratings.length - succeeded;
      if (failed > 0) {
        setSend({
          status: 'done',
          text: `Sent Good for ${succeeded} of ${ratings.length} cards. ${failed} failed — check Anki before trying again.`,
          bad: true,
        });
      } else {
        setSend({
          status: 'done',
          text: `Sent Good to Anki for ${ratings.length} first-try correct card${ratings.length === 1 ? '' : 's'}.`,
          bad: false,
        });
      }
    } catch (cause) {
      setSend({
        status: 'done',
        text: `Could not send Good ratings to Anki: ${
          cause instanceof Error ? cause.message : 'unknown error'
        }. Check Anki before trying again.`,
        bad: true,
      });
    }
  }

  return (
    <div className="kl-shell pb-16 pt-8">
      <div className="mx-auto max-w-3xl">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--faint)]">Session complete</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {firstTry.length} of {total} first try
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {config.deckName} · {POOL_LABEL[config.source]} · {ORDER_LABEL[config.order]} · {config.mode === 'review' ? 'Review' : 'Practice'} ·{' '}
            {total} card{total === 1 ? '' : 's'}
          </p>
        </header>

        <div className="kl-panel mt-6 grid grid-cols-3 divide-x divide-[var(--line)]">
          <div className="p-4 sm:p-5">
            <p className="text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl">{accuracy}%</p>
            <p className="mt-1 text-xs font-medium">First-try accuracy</p>
            <p className="mt-0.5 text-xs text-[var(--faint)]">
              {firstTry.length} of {total}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-2xl font-semibold tabular-nums tracking-tight text-[var(--good)] sm:text-3xl">
              {firstTry.length}
            </p>
            <p className="mt-1 text-xs font-medium">First-try correct</p>
            <p className="mt-0.5 text-xs text-[var(--faint)]">
              {firstTry.length > 0 ? `${formatSeconds(averageMs)} avg` : 'none this session'}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-2xl font-semibold tabular-nums tracking-tight text-[var(--warn)] sm:text-3xl">
              {needReview.length}
            </p>
            <p className="mt-1 text-xs font-medium">Need to review</p>
            <p className="mt-0.5 text-xs text-[var(--faint)]">missed or hinted</p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-5">
          <section className="kl-panel p-5 sm:p-6" aria-label="Need to review">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 className="text-base font-semibold">Need to review ({needReview.length})</h2>
              <span className="text-xs text-[var(--faint)]">Left untouched in Anki</span>
            </div>

            {needReview.length === 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
                Nothing here — every card was typed correctly on the first try with no hints.
              </p>
            ) : (
              <ul className="mt-4">
                {needReview.map((outcome) => (
                  <li
                    key={outcome.card.cardId}
                    className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5 border-t border-[var(--line)] py-3.5 first:border-t-0 first:pt-2 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <span className="font-jp text-xl font-semibold break-words">{outcome.card.prompt}</span>
                        <span className="font-jp-sans text-sm font-semibold text-[var(--good)]">
                          {outcome.card.accepted[0] ?? '—'}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            outcome.hinted
                              ? 'border-[color-mix(in_srgb,var(--warn)_40%,var(--line))] bg-[color-mix(in_srgb,var(--warn)_10%,var(--surface))] text-[var(--warn)]'
                              : 'border-[color-mix(in_srgb,var(--bad)_38%,var(--line))] bg-[var(--bad-soft)] text-[var(--bad)]'
                          }`}
                        >
                          {outcome.hinted ? 'Hint used' : 'Missed'}
                        </span>
                      </div>
                      {outcome.card.meaning && (
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)]">{outcome.card.meaning}</p>
                      )}
                    </div>
                    <div className="shrink-0 text-right text-xs leading-relaxed">
                      {outcome.typed && (
                        <p className="text-[var(--bad)]">
                          You typed <span className="font-jp-sans font-semibold">{outcome.typed}</span>
                        </p>
                      )}
                      {outcome.retry === 'correct' && <p className="text-[var(--good)]">Cleared on retry</p>}
                      {!outcome.retry && <p className="text-[var(--faint)]">Review later</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="kl-panel p-5 sm:p-6" aria-label="First-try correct">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 className="text-base font-semibold">First-try correct ({firstTry.length})</h2>
              <span className="text-xs text-[var(--faint)]">Typed with no hints</span>
            </div>

            {firstTry.length === 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
                No first-try correct cards this session.
              </p>
            ) : (
              <ul className="mt-4">
                {firstTry.map((outcome) => (
                  <li
                    key={outcome.card.cardId}
                    className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-t border-[var(--line)] py-3 first:border-t-0 first:pt-2 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5">
                        <span className="font-jp text-lg font-semibold break-words">{outcome.card.prompt}</span>
                        <span className="font-jp-sans text-sm font-semibold text-[var(--good)]">
                          {outcome.card.accepted[0] ?? '—'}
                        </span>
                      </div>
                      {outcome.card.meaning && (
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)]">{outcome.card.meaning}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-[var(--faint)]">
                      {formatSeconds(outcome.elapsedMs)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-5 border-t border-[var(--line)] pt-5">
              {!canSend && (
                <p className="text-xs leading-relaxed text-[var(--muted)]">
                  {config.mode === 'practice'
                    ? 'Practice session complete — Anki was not touched.'
                    : 'Nothing to send — no first-try correct cards. Anki was not touched.'}
                </p>
              )}

              {canSend && send.status === 'idle' && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-md text-xs leading-relaxed text-[var(--muted)]">
                    Only these first-try correct cards get Good. Cards under Need to review stay untouched.
                  </p>
                  <button
                    type="button"
                    className="kl-btn kl-btn-primary shrink-0"
                    onClick={() => setSend({ status: 'confirm' })}
                  >
                    <Send size={14} /> Send Good to Anki ({firstTry.length})
                  </button>
                </div>
              )}

              {canSend && send.status === 'confirm' && (
                <div className="rounded-[10px] border border-[color-mix(in_srgb,var(--accent)_36%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_7%,var(--surface))] p-4">
                  <p className="text-sm font-semibold">
                    Send Good to Anki for {firstTry.length} first-try correct card{firstTry.length === 1 ? '' : 's'}?
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                    Cards under Need to review will not be changed. This updates the Anki schedule for the first-try
                    list only.
                    {config.backend === 'mock' && ' Demo deck: this only simulates the send.'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="kl-btn kl-btn-primary"
                      onClick={() => void confirmSend()}
                    >
                      <Send size={14} /> Confirm — send Good
                    </button>
                    <button type="button" className="kl-btn" onClick={() => setSend({ status: 'idle' })}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {canSend && send.status === 'sending' && (
                <p className="flex items-center gap-2 text-sm text-[var(--muted)]" role="status">
                  <LoaderCircle size={14} className="animate-spin" /> Sending Good to Anki…
                </p>
              )}

              {canSend && send.status === 'done' && (
                <p
                  className={`text-sm leading-relaxed ${send.bad ? 'text-[var(--bad)]' : 'text-[var(--good)]'}`}
                  role="status"
                >
                  {send.text}
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button type="button" className="kl-btn kl-btn-primary kl-btn-lg" onClick={onNewSession}>
            Start another session
          </button>
          <button type="button" className="kl-btn kl-btn-lg" onClick={onOpenMistakes}>
            Open mistake book
          </button>
        </div>
      </div>
    </div>
  );
}
