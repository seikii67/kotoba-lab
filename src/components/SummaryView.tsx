import type { SessionConfig, SessionReport } from '../types';
import { computeDashboard } from '../lib/dashboard';
import { loadDailyLog } from '../lib/storage';

interface Props {
  config: SessionConfig;
  report: SessionReport;
  onNewSession: () => void;
  onOpenMistakes: () => void;
}

function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function sendMessage(config: SessionConfig, report: SessionReport): { text: string; bad: boolean } {
  if (config.mode === 'practice') {
    return { text: 'Practice session complete — Anki was not touched.', bad: false };
  }
  const send = report.send;
  if (!send) return { text: 'Session saved locally. Ratings were not sent to Anki.', bad: false };
  if (send.skipped) return { text: 'Finished without sending ratings to Anki.', bad: false };
  if (send.demo) return { text: 'Demo session finished — nothing was sent to Anki.', bad: false };
  if (send.failed > 0) {
    return {
      text: `Sent ${send.succeeded} of ${send.attempted} ratings. ${send.failed} failed — check Anki before trying again.`,
      bad: true,
    };
  }
  return { text: `Sent ${send.succeeded} ratings to Anki.`, bad: false };
}

const POOL_LABEL = { whole: 'Whole deck', 'due-today': 'Due today', 'due-tomorrow': 'Due tomorrow' } as const;
const ORDER_LABEL = { 'weak-first': 'Weak first', shuffle: 'Shuffle', 'deck-order': 'Deck order' } as const;

export default function SummaryView({ config, report, onNewSession, onOpenMistakes }: Props) {
  const { outcomes, send } = report;
  const clean = outcomes.filter((outcome) => outcome.firstTry === 'correct').length;
  const misses = outcomes.filter((outcome) => outcome.firstTry === 'miss');
  const typos = outcomes.filter((outcome) => outcome.firstTry === 'typo');
  const graded = clean + misses.length;
  const accuracy = graded > 0 ? Math.round((clean / graded) * 100) : 0;
  const cleanTimes = outcomes.filter((outcome) => outcome.firstTry === 'correct').map((outcome) => outcome.elapsedMs);
  const averageMs = cleanTimes.length > 0 ? cleanTimes.reduce((sum, value) => sum + value, 0) / cleanTimes.length : 0;
  const weeklyCleanMs = computeDashboard(loadDailyLog(), Date.now()).sevenDayCleanMs;
  const beatWeeklyBest = weeklyCleanMs > 0 && averageMs < weeklyCleanMs;
  const showCleanTime = cleanTimes.length > 0 && (weeklyCleanMs === 0 || beatWeeklyBest);
  const message = sendMessage(config, report);
  const sendFailed = config.mode === 'review' && send && !send.demo && !send.skipped && send.failed > 0;

  return (
    <div className="kl-shell pb-16 pt-8">
      <div className="mx-auto max-w-2xl">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Session complete</h1>
          <p className={`mt-2 text-sm ${message.bad ? 'text-[var(--bad)]' : 'text-[var(--muted)]'}`}>{message.text}</p>
          <p className="mt-1 text-xs text-[var(--faint)]">
            {config.deckName} · {POOL_LABEL[config.source]} · {ORDER_LABEL[config.order]} · {outcomes.length} cards
          </p>
        </header>

        <div
          className={`kl-panel mt-6 grid divide-x divide-[var(--line)] ${
            showCleanTime ? 'grid-cols-3' : 'grid-cols-2'
          }`}
        >
          <div className="p-4 sm:p-5">
            <p className="text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl">{accuracy}%</p>
            <p className="mt-1 text-xs font-medium">First-try recall</p>
            <p className="mt-0.5 text-xs text-[var(--faint)]">
              {clean} of {graded} graded
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl">{clean}</p>
            <p className="mt-1 text-xs font-medium">Clean first tries</p>
            <p className="mt-0.5 text-xs text-[var(--faint)]">
              {misses.length} missed{typos.length > 0 ? ` · ${typos.length} typo${typos.length === 1 ? '' : 's'}` : ''}
            </p>
          </div>
          {showCleanTime && (
            <div className="p-4 sm:p-5">
              <p className="text-2xl font-semibold tabular-nums tracking-tight text-[var(--good)] sm:text-3xl">
                {formatSeconds(averageMs)}
              </p>
              <p className="mt-1 text-xs font-medium">Avg. clean time</p>
              <p className="mt-0.5 text-xs text-[var(--faint)]">
                {beatWeeklyBest ? 'Beat your 7-day average' : 'Per correct first try'}
              </p>
            </div>
          )}
        </div>

        <section className="kl-panel mt-4 p-5 sm:p-6" aria-label="Words to review">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 className="text-base font-semibold">
              {misses.length > 0 ? `Missed on the first try (${misses.length})` : 'Clean run'}
            </h2>
            {typos.length > 0 && (
              <span className="text-xs text-[var(--faint)]">
                {typos.length} typo{typos.length === 1 ? '' : 's'} not counted as misses
              </span>
            )}
          </div>

          {misses.length === 0 ? (
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              {clean > 0
                ? 'Every graded card came back correct on the first try.'
                : 'No graded cards in this session yet.'}
            </p>
          ) : (
            <ul className="mt-4 space-y-4">
              {misses.map((outcome) => (
                <li key={outcome.card.cardId} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5">
                      <span className="font-jp text-xl font-semibold">{outcome.card.prompt}</span>
                      <span className="font-jp-sans text-sm font-semibold text-[var(--good)]">
                        {outcome.card.accepted[0]}
                      </span>
                    </div>
                    {outcome.card.meaning && (
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)]">{outcome.card.meaning}</p>
                    )}
                  </div>
                  <div className="shrink-0 text-right text-xs leading-relaxed">
                    {outcome.typed && (
                      <p className="text-[var(--bad)]">
                        You typed <span className="font-jp-sans">{outcome.typed}</span>
                      </p>
                    )}
                    {outcome.retry && (
                      <p className={outcome.retry === 'correct' ? 'text-[var(--good)]' : 'text-[var(--faint)]'}>
                        Retry {outcome.retry === 'correct' ? 'correct' : 'missed'}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {sendFailed && (
            <p className="mt-4 text-xs leading-relaxed text-[var(--bad)]">
              Some ratings were rejected by Anki. Check that the cards still exist in Anki, then grade them there or
              retry in a new session.
            </p>
          )}
        </section>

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
