import { BookOpen, Check, Clock, Layers, RefreshCw, Sparkles, Target } from 'lucide-react';
import type { SessionConfig, SessionReport } from '../types';

interface Props {
  config: SessionConfig;
  report: SessionReport;
  onNewSession: () => void;
  onOpenMistakes: () => void;
}

function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function sendMessage(config: SessionConfig, report: SessionReport): { text: string; tone: string } {
  if (config.mode === 'practice') {
    return { text: 'Practice session complete — Anki’s schedule was not touched.', tone: 'kl-chip kl-chip-info' };
  }
  const send = report.send;
  if (!send) return { text: 'Session saved locally. Ratings were not sent to Anki.', tone: 'kl-chip kl-chip-warn' };
  if (send.skipped) return { text: 'Finished without sending ratings to Anki.', tone: 'kl-chip kl-chip-warn' };
  if (send.demo) return { text: 'Demo session finished. Ratings stayed in this browser — nothing was sent to Anki.', tone: 'kl-chip kl-chip-info' };
  if (send.failed > 0) {
    return { text: `Sent ${send.succeeded} of ${send.attempted} ratings. ${send.failed} failed — check Anki before trying again.`, tone: 'kl-chip kl-chip-bad' };
  }
  return { text: `Sent ${send.succeeded} ratings to Anki.`, tone: 'kl-chip kl-chip-good' };
}

export default function SummaryView({ config, report, onNewSession, onOpenMistakes }: Props) {
  const { outcomes, send } = report;
  const clean = outcomes.filter((outcome) => outcome.firstTry === 'correct').length;
  const misses = outcomes.filter((outcome) => outcome.firstTry === 'miss');
  const typos = outcomes.filter((outcome) => outcome.firstTry === 'typo');
  const graded = clean + misses.length;
  const accuracy = graded > 0 ? Math.round((clean / graded) * 100) : 0;
  const cleanTimes = outcomes.filter((outcome) => outcome.firstTry === 'correct').map((outcome) => outcome.elapsedMs);
  const averageMs = cleanTimes.length > 0 ? cleanTimes.reduce((sum, value) => sum + value, 0) / cleanTimes.length : 0;
  const message = sendMessage(config, report);

  return (
    <div className="kl-shell pb-20 pt-5 sm:pt-9">
      <div className="mx-auto max-w-4xl">
        <div className="mb-7 text-center">
          <div className="animate-float mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[rgba(240,182,125,0.3)] bg-[rgba(240,182,125,0.12)] text-[var(--accent-strong)]">
            <Sparkles size={26} />
          </div>
          <p className="kl-eyebrow mb-2">{config.deckName}</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">Session complete</h1>
          <div className="mt-4 flex justify-center">
            <span className={`${message.tone} !whitespace-normal !text-center !text-xs`}>{message.text}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="kl-panel p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <span className="kl-label !mb-0">First-try recall</span>
              <Target size={16} className="text-[var(--mint)]" />
            </div>
            <p className="text-4xl font-semibold tabular-nums tracking-tight text-[var(--text)]">{accuracy}%</p>
            <p className="mt-1.5 text-xs text-[var(--muted)]">
              {clean} clean of {graded} graded attempt{graded === 1 ? '' : 's'}
            </p>
          </div>

          <div className="kl-panel p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <span className="kl-label !mb-0">Clean first tries</span>
              <Check size={16} className="text-[var(--mint)]" />
            </div>
            <p className="text-4xl font-semibold tabular-nums tracking-tight text-[var(--text)]">{clean}</p>
            <p className="mt-1.5 text-xs text-[var(--muted)]">
              {misses.length} missed{typos.length > 0 ? ` · ${typos.length} marked typo` : ''}
            </p>
          </div>

          <div className="kl-panel p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <span className="kl-label !mb-0">Avg. clean time</span>
              <Clock size={16} className="text-[var(--accent)]" />
            </div>
            <p className="text-4xl font-semibold tabular-nums tracking-tight text-[var(--text)]">
              {cleanTimes.length > 0 ? formatSeconds(averageMs) : '—'}
            </p>
            <p className="mt-1.5 text-xs text-[var(--muted)]">Across correct first attempts</p>
          </div>

          <div className="kl-panel p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <span className="kl-label !mb-0">Cards</span>
              <Layers size={16} className="text-[var(--sky)]" />
            </div>
            <p className="text-4xl font-semibold tabular-nums tracking-tight text-[var(--text)]">{outcomes.length}</p>
            <p className="mt-1.5 text-xs text-[var(--muted)]">
              {config.source === 'whole' ? 'Whole deck' : config.source === 'due-today' ? 'Due today' : 'Due tomorrow'}
              {' · '}
              {config.order === 'weak-first' ? 'Weak first' : config.order === 'deck-order' ? 'Deck order' : 'Shuffle'}
            </p>
          </div>
        </div>

        <div className="kl-panel mt-4 p-5 sm:p-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="kl-eyebrow mb-1">Worth another look</p>
              <h2 className="text-lg font-semibold text-[var(--text)]">
                {misses.length > 0 ? `${misses.length} word${misses.length === 1 ? '' : 's'} missed on the first try` : 'Clean run — no misses'}
              </h2>
            </div>
            {typos.length > 0 && (
              <span className="kl-chip kl-chip-warn">{typos.length} typo{typos.length === 1 ? '' : 's'} excluded from stats</span>
            )}
          </div>

          {misses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-5 py-8 text-center">
              <p className="text-sm text-[var(--muted)]">
                {clean > 0
                  ? 'Every graded card came back correct on the first attempt. These will drift down the weak list as you keep hitting them.'
                  : 'No graded cards in this session yet. Try a few more cards.'}
              </p>
            </div>
          ) : (
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {misses.map((outcome) => (
                <li key={outcome.card.cardId} className="kl-panel-soft flex items-start gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5">
                      <span className="font-jp text-2xl font-semibold text-[var(--text)]">{outcome.card.prompt}</span>
                      <span className="font-jp-sans text-base font-semibold text-[var(--mint)]">{outcome.card.accepted[0]}</span>
                    </div>
                    {outcome.card.meaning && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">{outcome.card.meaning}</p>
                    )}
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {outcome.typed && <span className="kl-chip kl-chip-bad">You typed {outcome.typed}</span>}
                      {outcome.retry && (
                        <span className={`kl-chip ${outcome.retry === 'correct' ? 'kl-chip-good' : 'kl-chip-bad'}`}>
                          Retry {outcome.retry === 'correct' ? 'correct' : 'missed'}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {config.mode === 'review' && send && !send.demo && !send.skipped && send.failed > 0 && (
            <p className="mt-4 text-xs leading-relaxed text-[var(--danger)]">
              Some ratings were rejected by Anki. Open Anki to check that the cards still exist, then retry from a new session or grade them in Anki.
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
          <button type="button" className="kl-btn kl-btn-primary kl-btn-lg" onClick={onNewSession}>
            <RefreshCw size={17} />
            Start another session
          </button>
          <button type="button" className="kl-btn kl-btn-lg" onClick={onOpenMistakes}>
            <BookOpen size={17} />
            Open mistake book
          </button>
        </div>
      </div>
    </div>
  );
}
