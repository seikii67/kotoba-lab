import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Send, ShieldCheck, X } from 'lucide-react';
import type { CardOutcome, Ease, SessionConfig, SessionReport, SendSummary } from '../types';
import { EASE_META, GRADE_ORDER, suggestEase, suggestEaseReason } from '../lib/grade';
import { getDeckSource } from '../lib/anki';

interface Props {
  config: SessionConfig;
  outcomes: CardOutcome[];
  onComplete: (report: SessionReport) => void;
  onExit: () => void;
}

const SWIPE_THRESHOLD = 70;

function directionToEase(dx: number, dy: number, threshold: number): Ease | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 1 : 3;
  return dy < 0 ? 4 : 2;
}

function formatTime(ms: number): string {
  const seconds = ms / 1000;
  return `${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)}s`;
}

function toneText(tone: string): string {
  if (tone === 'again') return 'text-[#f18e80]';
  if (tone === 'hard') return 'text-[#f0b67d]';
  if (tone === 'good') return 'text-[#8ad7b2]';
  return 'text-[#8fbde9]';
}

function toneChip(tone: string): string {
  if (tone === 'again') return 'kl-chip kl-chip-bad';
  if (tone === 'hard') return 'kl-chip kl-chip-warn';
  if (tone === 'good') return 'kl-chip kl-chip-good';
  return 'kl-chip kl-chip-info';
}

function leavingTransform(ease: Ease): string {
  if (ease === 1) return 'translate(-125%, 10px) rotate(-12deg)';
  if (ease === 2) return 'translate(0, 125%) rotate(3deg)';
  if (ease === 3) return 'translate(125%, 10px) rotate(12deg)';
  return 'translate(0, -125%) rotate(-3deg)';
}

export default function RatingView({ config, outcomes, onComplete, onExit }: Props) {
  const [phase, setPhase] = useState<'rate' | 'confirm' | 'sending'>('rate');
  const [index, setIndex] = useState(0);
  const [ratings, setRatings] = useState<Partial<Record<number, Ease>>>({});
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [leaving, setLeaving] = useState<Ease | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dragStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const busyRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const current = outcomes[index];
  const suggested = current ? suggestEase(current) : 3;
  const activeEase = leaving ?? directionToEase(drag.x, drag.y, 34);
  const isDemo = config.backend === 'mock';

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  function choose(ease: Ease) {
    if (!current || phase !== 'rate' || busyRef.current) return;
    busyRef.current = true;
    dragStart.current = null;
    setDragging(false);
    setLeaving(ease);
    setDrag({ x: 0, y: 0 });

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setRatings((previous) => ({ ...previous, [current.card.cardId]: ease }));
      setLeaving(null);
      setDrag({ x: 0, y: 0 });
      busyRef.current = false;
      if (index + 1 >= outcomes.length) {
        setPhase('confirm');
      } else {
        setIndex(index + 1);
      }
    }, 180);
  }

  useEffect(() => {
    if (phase !== 'rate') return;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      const map: Record<string, Ease> = {
        ArrowLeft: 1,
        ArrowDown: 2,
        ArrowRight: 3,
        ArrowUp: 4,
        '1': 1,
        '2': 2,
        '3': 3,
        '4': 4,
      };
      const ease = map[event.key];
      if (ease) {
        event.preventDefault();
        choose(ease);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!current) return null;

  const card = current.card;
  const reading = card.accepted[0] ?? '';

  function goBack() {
    if (busyRef.current || index === 0) return;
    const previous = outcomes[index - 1];
    setRatings((existing) => {
      const next = { ...existing };
      delete next[previous.card.cardId];
      return next;
    });
    setDrag({ x: 0, y: 0 });
    setLeaving(null);
    busyRef.current = false;
    setIndex(index - 1);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (busyRef.current || phase !== 'rate') return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    setDragging(true);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    setDrag({ x: event.clientX - start.x, y: event.clientY - start.y });
  }

  function handlePointerEnd(event: React.PointerEvent<HTMLDivElement>) {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    dragStart.current = null;
    setDragging(false);
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const ease = directionToEase(dx, dy, SWIPE_THRESHOLD);
    if (ease) {
      choose(ease);
    } else {
      setDrag({ x: 0, y: 0 });
    }
  }

  function handlePointerCancel() {
    dragStart.current = null;
    setDragging(false);
    setDrag({ x: 0, y: 0 });
  }

  function handleExit() {
    if (window.confirm('Discard these unsent ratings and leave the session?')) onExit();
  }

  function backToRating() {
    if (busyRef.current) return;
    setError(null);
    setPhase('rate');
    setIndex(outcomes.length - 1);
  }

  async function sendRatings() {
    if (phase === 'sending') return;
    setError(null);
    setPhase('sending');

    const entries: { card: number; ease: Ease }[] = [];
    for (const outcome of outcomes) {
      const ease = ratings[outcome.card.cardId];
      if (ease) entries.push({ card: outcome.card.cardId, ease });
    }

    try {
      const results = await getDeckSource(config.backend).answerCards(entries);
      const succeeded = results.filter(Boolean).length;
      const summary: SendSummary = {
        attempted: entries.length,
        succeeded,
        failed: entries.length - succeeded,
        demo: isDemo,
        skipped: false,
      };
      onComplete({ outcomes, ratings, send: summary });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send ratings to Anki.');
      setPhase('confirm');
    }
  }

  function finishWithoutSending() {
    onComplete({
      outcomes,
      ratings,
      send: { attempted: 0, succeeded: 0, failed: 0, demo: isDemo, skipped: true },
    });
  }

  if (phase === 'confirm' || phase === 'sending') {
    const sending = phase === 'sending';
    const suggestedCounts = { again: 0, hard: 0, good: 0, easy: 0 };
    for (const outcome of outcomes) {
      const ease = ratings[outcome.card.cardId];
      if (!ease) continue;
      suggestedCounts[EASE_META[ease].tone] += 1;
    }

    return (
      <div className="kl-shell pb-20 pt-4 sm:pt-7">
        <div className="mx-auto max-w-3xl">
          <div className="mb-7 text-center">
            <p className="kl-eyebrow mb-3">Final check</p>
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
              {isDemo ? 'Finish this demo session?' : 'Send these ratings to Anki?'}
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[var(--muted)]">
              {isDemo
                ? 'This is the demo deck, so nothing leaves your browser. In a real Anki session these grades would update the cards’ schedules now.'
                : 'Nothing has changed in Anki yet. Confirming grades every card below with its ease (1–4) and moves its due date.'}
            </p>
          </div>

          <div className="kl-panel p-5 sm:p-7">
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <span className="kl-chip">{outcomes.length} cards</span>
              {(['again', 'hard', 'good', 'easy'] as const).map((tone) => {
                const label = tone[0].toUpperCase() + tone.slice(1);
                const count = suggestedCounts[tone];
                return (
                  <span key={tone} className={`${toneChip(tone)} ${count === 0 ? 'opacity-45' : ''}`}>
                    {label} {count}
                  </span>
                );
              })}
            </div>

            <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[rgba(5,10,9,0.25)]">
              {outcomes.map((outcome) => {
                const ease = ratings[outcome.card.cardId] ?? 3;
                const meta = EASE_META[ease];
                const wasSuggested = suggestEase(outcome) === ease;
                return (
                  <li key={outcome.card.cardId} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="font-jp text-xl font-semibold text-[var(--text)]">{outcome.card.prompt}</span>
                        <span className="font-jp-sans text-sm text-[var(--muted)]">{outcome.card.accepted[0]}</span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--faint)]">
                        {outcome.firstTry === 'correct'
                          ? `First try · ${formatTime(outcome.elapsedMs)}`
                          : outcome.firstTry === 'miss'
                            ? 'Missed on first try'
                            : 'Marked as typo'}
                        {outcome.retry ? ` · Retry ${outcome.retry === 'correct' ? 'correct' : 'missed'}` : ''}
                      </p>
                    </div>
                    <span className="hidden text-[11px] text-[var(--faint)] sm:inline">
                      {wasSuggested ? 'suggested' : ''}
                    </span>
                    <span className={`${toneChip(meta.tone)} shrink-0`}>
                      <span>{meta.arrow}</span>
                      {meta.label}
                    </span>
                  </li>
                );
              })}
            </ul>

            {error && (
              <div
                className="mt-4 rounded-xl border border-[rgba(241,142,128,0.3)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
                role="alert"
              >
                {error}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <button type="button" className="kl-btn kl-btn-ghost" onClick={backToRating} disabled={sending}>
                  <ArrowLeft size={15} />
                  Back to rating
                </button>
                <button type="button" className="kl-btn kl-btn-ghost" onClick={finishWithoutSending} disabled={sending}>
                  Finish without sending
                </button>
              </div>
              <button
                type="button"
                className="kl-btn kl-btn-primary kl-btn-lg"
                onClick={() => void sendRatings()}
                disabled={sending}
              >
                {sending ? 'Sending…' : isDemo ? 'Finish demo session' : `Send ${outcomes.length} ratings to Anki`}
                {!sending && <Send size={16} />}
              </button>
            </div>
          </div>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-[var(--faint)]">
            <ShieldCheck size={13} />
            Retry results never change a suggested grade. You have the final say on every swipe.
          </p>
        </div>
      </div>
    );
  }

  const transform = leaving !== null
    ? leavingTransform(leaving)
    : `translate(${drag.x}px, ${drag.y}px) rotate(${Math.max(-12, Math.min(12, drag.x * 0.055))}deg)`;
  const activeMeta = activeEase ? EASE_META[activeEase] : null;
  const progress = Math.round(((index + 1) / outcomes.length) * 100);

  return (
    <div className="kl-shell pb-20 pt-3 sm:pt-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="kl-chip kl-chip-warn">Swipe rating</span>
            <span className="text-xs text-[var(--faint)]">Rate your first attempt, not how it feels after seeing the answer.</span>
          </div>
          <button type="button" className="kl-btn kl-btn-ghost !px-3 !py-2 text-xs" onClick={handleExit}>
            <X size={15} />
            Exit
          </button>
        </div>

        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--faint)]">
          <span>Review &amp; rate</span>
          <span className="tabular-nums">
            {index + 1} / {outcomes.length}
          </span>
        </div>
        <div className="kl-progress" role="progressbar" aria-valuemin={0} aria-valuemax={outcomes.length} aria-valuenow={index + 1}>
          <div className="kl-progress-bar" style={{ width: `${progress}%` }} />
        </div>

        <div className="relative mt-6 select-none">
          <div className="kl-panel rating-card overflow-hidden px-5 py-6 sm:px-9 sm:py-8" style={{
            transform,
            opacity: leaving !== null ? 0.2 : 1,
            transition: dragging && leaving === null ? 'none' : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease',
          }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerCancel}
          >
            {activeMeta && (
              <div className={`pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-full border border-current bg-[rgba(9,16,14,0.92)] px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.2em] ${toneText(activeMeta.tone)}`}>
                {activeMeta.arrow} {activeMeta.label}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="kl-chip">{card.modelName}</span>
              <span className={`${toneChip(EASE_META[suggested].tone)}`}>
                Suggested: {EASE_META[suggested].label}
              </span>
            </div>

            <div className="px-1 pb-1 pt-7 text-center">
              <h1 className="font-jp break-words text-[clamp(3.5rem,12vw,6.6rem)] font-semibold leading-[1.12] tracking-tight text-[#fff9ef]">
                {card.prompt}
              </h1>
              <p className="font-jp-sans mt-4 text-2xl font-semibold tracking-wide text-[var(--mint)]">{reading}</p>
              {card.meaning && (
                <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[var(--muted)]">{card.meaning}</p>
              )}
            </div>

            <div className="mt-7 rounded-2xl border border-[var(--border)] bg-[rgba(5,10,9,0.28)] px-4 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  {current.firstTry === 'correct' && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--mint)]">
                      <Check size={15} strokeWidth={2.5} />
                      First try · {formatTime(current.elapsedMs)}
                    </span>
                  )}
                  {current.firstTry === 'miss' && (
                    <span className="font-semibold text-[var(--danger)]">Missed on the first try</span>
                  )}
                  {current.firstTry === 'typo' && (
                    <span className="font-semibold text-[var(--accent-strong)]">Marked as a typo</span>
                  )}
                  {current.firstTry === 'miss' && current.typed && (
                    <span className="text-xs text-[var(--faint)]">
                      you typed <span className="font-jp-sans text-[var(--danger)]">{current.typed}</span>
                    </span>
                  )}
                  {current.retry && (
                    <span className={`kl-chip ${current.retry === 'correct' ? 'kl-chip-good' : 'kl-chip-bad'}`}>
                      Retry {current.retry === 'correct' ? 'correct' : 'missed'}
                    </span>
                  )}
                </div>
                <span className="text-xs text-[var(--faint)]">
                  {suggestEaseReason(current)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {GRADE_ORDER.map((ease) => {
            const meta = EASE_META[ease];
            const isSuggested = ease === suggested;
            return (
              <button
                key={ease}
                type="button"
                className="kl-rating-btn"
                data-tone={meta.tone}
                data-suggested={isSuggested}
                disabled={leaving !== null}
                onClick={() => choose(ease)}
              >
                <span className={`flex items-center gap-1.5 text-sm font-bold ${toneText(meta.tone)}`}>
                  <span>{meta.arrow}</span>
                  {meta.label}
                  <span className="kl-kbd !h-5 !min-w-5 !border-white/10 !text-[10px]">{meta.key}</span>
                </span>
                <span className="text-[11px] text-[var(--muted)]">{isSuggested ? 'Suggested' : meta.hint}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--faint)]">
          <button type="button" className="kl-btn kl-btn-ghost !px-2.5 !py-1.5 text-xs" onClick={goBack} disabled={index === 0 || leaving !== null}>
            <ArrowLeft size={14} />
            Previous card
          </button>
          <span className="text-center sm:text-right">
            Drag the card in a direction, or use arrow keys / 1–4. Nothing is sent until you confirm.
          </span>
        </div>
      </div>
    </div>
  );
}
