import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, LoaderCircle, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { CardKind, CardSource, OrderMode, SessionConfig, StudyMode } from '../types';
import { getDeckSource } from '../lib/anki';
import {
  loadFullPrefs,
  loadSavedMappings,
  updatePrefs,
  type SavedPrefs,
} from '../lib/storage';
import { MOCK_DECK_NAME } from '../data/mockDeck';

interface Props {
  onStart: (config: SessionConfig) => Promise<string | null>;
  onOpenAnki: () => void;
  onOpenMistakes: () => void;
  onOpenConfig: () => void;
  building: boolean;
}

const SOURCES: { value: CardSource; label: string }[] = [
  { value: 'whole', label: 'Whole deck' },
  { value: 'due-today', label: 'Due today' },
  { value: 'due-tomorrow', label: 'Due tomorrow' },
];

const ORDERS: { value: OrderMode; label: string }[] = [
  { value: 'weak-first', label: 'Weak first' },
  { value: 'shuffle', label: 'Shuffle' },
  { value: 'deck-order', label: 'Deck order' },
];

const COUNTS = [10, 25, 50, 100];

const MODES: { value: StudyMode; label: string }[] = [
  { value: 'practice', label: 'Practice' },
  { value: 'review', label: 'Review' },
];

const CARD_TYPES: { value: CardKind; label: string }[] = [
  { value: 'word', label: 'Word' },
  { value: 'sentence', label: 'Sentence' },
];

const CARD_TYPE_HINTS: Record<CardKind, string> = {
  word: 'Type the reading of each vocabulary word on its own.',
  sentence:
    'Type the reading of the whole sentence. The target word stays highlighted; furigana comes from the deck or is derived automatically.',
};

export default function TypeView({ onStart, onOpenAnki, onOpenMistakes, onOpenConfig, building }: Props) {
  const [prefs, setPrefs] = useState<SavedPrefs>(() => {
    const loaded = loadFullPrefs();
    return COUNTS.includes(loaded.count) ? loaded : { ...loaded, count: COUNTS[0] };
  });
  const [counts, setCounts] = useState<Partial<Record<CardSource, number>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [startError, setStartError] = useState<string | null>(null);

  const effectiveDeck = prefs.backend === 'mock' ? MOCK_DECK_NAME : prefs.deckName;

  useEffect(() => {
    let cancelled = false;
    setCounts(null);
    setLoadError(null);
    if (!effectiveDeck) {
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setLoading(true);
    const src = getDeckSource(prefs.backend);
    if (prefs.backend === 'anki') src.clearCache?.();

    (async () => {
      try {
        const lists = await Promise.all(SOURCES.map((entry) => src.listCards(effectiveDeck, entry.value)));
        if (cancelled) return;
        setCounts({
          whole: lists[0].length,
          'due-today': lists[1].length,
          'due-tomorrow': lists[2].length,
        });
      } catch (cause) {
        if (cancelled) return;
        setLoadError(cause instanceof Error ? cause.message : 'Anki is not answering.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [prefs.backend, effectiveDeck, reloadToken]);

  function applyPrefs(patch: Partial<SavedPrefs>) {
    setPrefs(updatePrefs(patch));
    setStartError(null);
  }

  const poolCount = counts ? counts[prefs.source] : undefined;
  const effectiveCount = poolCount === undefined ? prefs.count : Math.min(prefs.count, poolCount);
  const ankiNeedsDeck = prefs.backend === 'anki' && !effectiveDeck;
  const offline = Boolean(loadError);
  const blocked = ankiNeedsDeck || offline;
  const readyToStart =
    Boolean(effectiveDeck) && counts !== null && !loading && !offline && !building && effectiveCount > 0;

  const orderHint =
    prefs.order === 'weak-first'
      ? 'Weak-first puts cards you keep missing at the front of this pool; the rest follow in random order.'
      : prefs.order === 'shuffle'
        ? 'Shuffle ignores your local history and mixes the chosen pool.'
        : 'Deck order follows the order Anki returns for this search.';

  async function handleStart() {
    if (!readyToStart) return;
    setStartError(null);
    const config: SessionConfig = {
      backend: prefs.backend,
      deckName: effectiveDeck,
      source: prefs.source,
      order: prefs.order,
      count: prefs.count,
      mode: prefs.mode,
      difficulty: 'normal',
      cardType: prefs.cardType,
      soundEnabled: prefs.soundEnabled,
      soundProfile: prefs.soundProfile,
      autoRevealAfter: 0,
      autoNextDelayMs: 0,
      autoPlayAudio: prefs.autoPlayAudio,
      retryDelayMs: prefs.retryDelayMin * 60_000,
      mappings: loadSavedMappings(),
    };
    const error = await onStart(config);
    if (error) setStartError(error);
  }

  const labelCell = 'kl-label sm:mb-0 sm:pt-2';
  const hint = 'mt-2 text-xs leading-relaxed text-[var(--faint)]';

  return (
    <div className="kl-shell pb-16 pt-8 sm:pt-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--faint)]">Type</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Type your deck</h1>
        </header>

        <section className="kl-panel p-5 sm:p-7" aria-label="Start a typing session">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] pb-5">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--faint)]">
                {prefs.backend === 'mock' ? 'Demo deck' : 'Anki deck'}
              </p>
              <h2 className="mt-0.5 truncate text-lg font-semibold">{effectiveDeck || 'No deck selected'}</h2>
              <p className="mt-1 text-xs text-[var(--muted)]" role="status">
                {prefs.backend === 'mock' && 'Demo deck — nothing leaves this browser.'}
                {prefs.backend === 'anki' && ankiNeedsDeck && 'Pick a deck in the ANKI tab to start.'}
                {prefs.backend === 'anki' && !ankiNeedsDeck && loading && (
                  <span className="inline-flex items-center gap-1.5">
                    <LoaderCircle size={12} className="animate-spin" /> Checking Anki…
                  </span>
                )}
                {prefs.backend === 'anki' && !ankiNeedsDeck && !loading && offline && 'Not connected to Anki.'}
                {prefs.backend === 'anki' && !ankiNeedsDeck && !loading && !offline && counts !== null && (
                  'Connected to AnkiConnect.'
                )}
              </p>
            </div>
            <button type="button" className="kl-btn shrink-0 px-3! py-1.5! text-xs" onClick={onOpenAnki}>
              {prefs.backend === 'mock' ? 'Change deck' : 'Deck & mapping'}
            </button>
          </div>

          {blocked ? (
            <div className="mt-5 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)] p-4" role="alert">
              <p className="text-sm font-semibold">
                {ankiNeedsDeck ? 'No Anki deck chosen yet' : 'Anki is not answering'}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                {ankiNeedsDeck
                  ? 'Open the ANKI tab, connect to AnkiConnect, and choose the deck you want to type.'
                  : 'Open the Anki desktop app with AnkiConnect installed, then retry. You can also try the demo deck.'}
              </p>
              {loadError && <p className="mt-1 text-xs text-[var(--faint)]">{loadError}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {!ankiNeedsDeck && (
                  <button
                    type="button"
                    className="kl-btn kl-btn-primary"
                    onClick={() => setReloadToken((value) => value + 1)}
                  >
                    <RefreshCw size={14} /> Retry connection
                  </button>
                )}
                {!ankiNeedsDeck && (
                  <button type="button" className="kl-btn" onClick={() => applyPrefs({ backend: 'mock' })}>
                    Try the demo deck
                  </button>
                )}
                <button type="button" className="kl-btn" onClick={onOpenAnki}>
                  Open ANKI tab
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
                <span id="pool-label" className={labelCell}>
                  Card pool
                </span>
                <div>
                  <div className="kl-seg w-full sm:w-auto" role="group" aria-labelledby="pool-label">
                    {SOURCES.map((entry) => {
                      const value = counts ? counts[entry.value] : undefined;
                      return (
                        <button
                          key={entry.value}
                          type="button"
                          className="kl-seg-btn flex-1 sm:flex-none"
                          aria-pressed={prefs.source === entry.value}
                          onClick={() => applyPrefs({ source: entry.value })}
                        >
                          {entry.label}
                          <span className="kl-seg-count">
                            {loading || value === undefined ? '…' : value}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className={hint}>Counts are unsuspended cards in the deck.</p>
                </div>

                <span id="order-label" className={labelCell}>
                  Order
                </span>
                <div>
                  <div className="kl-seg w-full sm:w-auto" role="group" aria-labelledby="order-label">
                    {ORDERS.map((entry) => (
                      <button
                        key={entry.value}
                        type="button"
                        className="kl-seg-btn flex-1 sm:flex-none"
                        aria-pressed={prefs.order === entry.value}
                        onClick={() => applyPrefs({ order: entry.value })}
                      >
                        {entry.label}
                      </button>
                    ))}
                  </div>
                  <p className={hint}>{orderHint}</p>
                </div>

                <span id="count-label" className={labelCell}>
                  How many cards
                </span>
                <div>
                  <div
                    className="kl-seg w-full sm:w-auto sm:justify-self-start"
                    role="group"
                    aria-labelledby="count-label"
                  >
                    {COUNTS.map((value) => (
                      <button
                        key={value}
                        type="button"
                        className="kl-seg-btn flex-1 tabular-nums sm:flex-none"
                        aria-pressed={prefs.count === value}
                        onClick={() => applyPrefs({ count: value })}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>

                <span id="mode-label" className={labelCell}>
                  Mode
                </span>
                <div>
                  <div className="kl-seg w-full sm:w-auto" role="group" aria-labelledby="mode-label">
                    {MODES.map((entry) => (
                      <button
                        key={entry.value}
                        type="button"
                        className="kl-seg-btn flex-1 sm:flex-none"
                        aria-pressed={prefs.mode === entry.value}
                        onClick={() => applyPrefs({ mode: entry.value })}
                      >
                        {entry.label}
                      </button>
                    ))}
                  </div>
                  <p className={hint}>
                    {prefs.mode === 'review'
                      ? 'At the end, confirm once to send Good to Anki for the first-try correct cards. Cards you missed or hinted at stay untouched.'
                      : 'Type only. Nothing is sent to Anki, even if you finish the session.'}
                  </p>
                </div>

                <span id="card-type-label" className={labelCell}>
                  Card type
                </span>
                <div>
                  <div
                    className="kl-seg w-full sm:w-auto sm:justify-self-start"
                    role="group"
                    aria-labelledby="card-type-label"
                  >
                    {CARD_TYPES.map((entry) => (
                      <button
                        key={entry.value}
                        type="button"
                        className="kl-seg-btn flex-1 sm:flex-none"
                        aria-pressed={prefs.cardType === entry.value}
                        onClick={() => applyPrefs({ cardType: entry.value })}
                      >
                        {entry.label}
                      </button>
                    ))}
                  </div>
                  <p className={hint}>{CARD_TYPE_HINTS[prefs.cardType]}</p>
                </div>
              </div>

              {poolCount === 0 && (
                <p className="mt-5 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--muted)]">
                  Nothing in this pool right now. Pick another pool in TYPE or another deck in ANKI.
                </p>
              )}

              {startError && (
                <p className="kl-alert mt-5" role="alert">
                  {startError}
                </p>
              )}

              <div className="mt-6 flex flex-col gap-3 border-t border-[var(--line)] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-sm text-xs leading-relaxed text-[var(--faint)]">
                  <span className="kl-kbd">Tab</span> reading · <span className="kl-kbd">Shift</span> meaning · either
                  hint marks “Need to review”. Missed or hinted words return after {prefs.retryDelayMin} min.
                </p>
                <button
                  type="button"
                  className="kl-btn kl-btn-primary kl-btn-lg shrink-0"
                  disabled={!readyToStart}
                  onClick={() => void handleStart()}
                >
                  {building ? (
                    <>
                      <LoaderCircle size={16} className="animate-spin" /> Building session…
                    </>
                  ) : (
                    <>
                      Start {prefs.mode} · {effectiveCount} card{effectiveCount === 1 ? '' : 's'}
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </section>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
          <p className="text-xs text-[var(--faint)]">
            Sessions log every attempt to your local history and mistake book.
          </p>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              className="kl-btn kl-btn-ghost px-2.5! py-1.5! text-xs"
              onClick={onOpenConfig}
            >
              <SlidersHorizontal size={13} /> Text &amp; timing
            </button>
            <button
              type="button"
              className="kl-btn kl-btn-ghost px-2.5! py-1.5! text-xs"
              onClick={onOpenMistakes}
            >
              <BookOpen size={13} /> Mistake book
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
