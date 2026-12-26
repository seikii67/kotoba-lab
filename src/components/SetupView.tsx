import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  CircleAlert,
  Clock,
  GraduationCap,
  Keyboard,
  Layers,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  AnkiCardInfo,
  Backend,
  CardSource,
  ConnectionStatus,
  FieldMapping,
  MappingsMap,
  OrderMode,
  SessionConfig,
  StudyMode,
} from '../types';
import { getDeckSource } from '../lib/anki';
import { getAllStats } from '../lib/db';
import { isSteady, isWeak } from '../lib/grade';
import {
  cardToStudyCard,
  fieldNamesFromCards,
  inferMapping,
  mappingKey,
  validateSavedMapping,
} from '../lib/mapping';
import { pickEvenly } from '../lib/session';
import { loadPrefs, loadSavedMappings, saveMapping, savePrefs } from '../lib/storage';
import { MOCK_DECK_NAME } from '../data/mockDeck';

interface Props {
  onStart: (config: SessionConfig) => Promise<string | null>;
  onOpenMistakes: () => void;
  building: boolean;
}

interface ModelMapping {
  modelName: string;
  fields: string[];
  mapping: FieldMapping;
  sample: AnkiCardInfo[];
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
const SAMPLE_SIZE = 48;

interface DeskStats {
  total: number;
  weak: number;
  steady: number;
}

export default function SetupView({ onStart, onOpenMistakes, building }: Props) {
  const prefsRef = useRef(loadPrefs());
  const mappingsRef = useRef<MappingsMap>(loadSavedMappings());

  const [backend, setBackend] = useState<Backend>(prefsRef.current.backend ?? 'anki');
  const [connection, setConnection] = useState<ConnectionStatus>(
    (prefsRef.current.backend ?? 'anki') === 'mock' ? 'online' : 'checking',
  );
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [decks, setDecks] = useState<string[]>([]);
  const [deckName, setDeckName] = useState('');
  const [source, setSource] = useState<CardSource>(prefsRef.current.source ?? 'due-today');
  const [order, setOrder] = useState<OrderMode>(prefsRef.current.order ?? 'weak-first');
  const [count, setCount] = useState<number>(
    prefsRef.current.count && COUNTS.includes(prefsRef.current.count) ? prefsRef.current.count : 10,
  );
  const [mode, setMode] = useState<StudyMode>(prefsRef.current.mode ?? 'review');

  const [counts, setCounts] = useState<Partial<Record<CardSource, number>> | null>(null);
  const [poolLoading, setPoolLoading] = useState(false);
  const [models, setModels] = useState<ModelMapping[]>([]);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);

  const [desk, setDesk] = useState<DeskStats | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  /* ---------- Connection + deck list ---------- */

  useEffect(() => {
    let cancelled = false;
    setStartError(null);

    if (backend === 'mock') {
      const src = getDeckSource('mock');
      void src.listDecks().then((list) => {
        if (cancelled) return;
        setConnection('online');
        setConnectionError(null);
        setDecks(list);
        setDeckName(MOCK_DECK_NAME);
      });
      return () => {
        cancelled = true;
      };
    }

    setConnection('checking');
    setConnectionError(null);
    const src = getDeckSource('anki');
    src.clearCache?.();
    void src
      .listDecks()
      .then((list) => {
        if (cancelled) return;
        setConnection('online');
        setDecks(list);
        const saved = prefsRef.current.deckName;
        const preferred =
          saved && list.includes(saved)
            ? saved
            : list.includes('Mining')
              ? 'Mining'
              : (list.find((name) => name !== 'Default') ?? list[0] ?? '');
        setDeckName(preferred);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setConnection('offline');
        setDecks([]);
        setDeckName('');
        setCounts(null);
        setModels([]);
        setConnectionError(cause instanceof Error ? cause.message : 'Anki is not answering.');
      });

    return () => {
      cancelled = true;
    };
  }, [backend, reloadToken]);

  /* ---------- Local desk stats ---------- */

  useEffect(() => {
    let cancelled = false;
    void getAllStats()
      .then((rows) => {
        if (cancelled) return;
        setDesk({
          total: rows.length,
          weak: rows.filter(isWeak).length,
          steady: rows.filter(isSteady).length,
        });
      })
      .catch(() => {
        if (!cancelled) setDesk({ total: 0, weak: 0, steady: 0 });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------- Pool counts + mapping sample for the selected deck/source ---------- */

  const deckReady = Boolean(deckName) && (backend === 'mock' || connection === 'online');

  useEffect(() => {
    if (!deckReady) return;
    let cancelled = false;
    const src = getDeckSource(backend);

    setPoolLoading(true);
    setSampleLoading(true);
    setSampleError(null);
    setCounts(null);
    setModels([]);

    (async () => {
      try {
        const lists = await Promise.all(SOURCES.map((entry) => src.listCards(deckName, entry.value)));
        if (cancelled) return;
        const nextCounts: Record<CardSource, number> = {
          whole: lists[0].length,
          'due-today': lists[1].length,
          'due-tomorrow': lists[2].length,
        };
        setCounts(nextCounts);
        setPoolLoading(false);

        const poolIndex = SOURCES.findIndex((entry) => entry.value === source);
        const selected = lists[poolIndex] ?? [];
        const samplePool = selected.length > 0 ? selected : lists[0];
        const infos = await src.cardsInfo(pickEvenly(samplePool, SAMPLE_SIZE));
        if (cancelled) return;

        const groups = new Map<string, AnkiCardInfo[]>();
        for (const info of infos) {
          const group = groups.get(info.modelName);
          if (group) group.push(info);
          else groups.set(info.modelName, [info]);
        }

        const built: ModelMapping[] = [];
        for (const [modelName, group] of groups) {
          const fields = fieldNamesFromCards(group);
          const key = mappingKey(deckName, modelName);
          const validated = validateSavedMapping(mappingsRef.current[key], fields);
          const mapping = validated ?? inferMapping(group, fields);
          built.push({ modelName, fields, mapping, sample: group.slice(0, 2) });
        }
        setModels(built);
      } catch (cause) {
        if (cancelled) return;
        setSampleError(cause instanceof Error ? cause.message : 'Could not read cards from this deck.');
      } finally {
        if (!cancelled) {
          setPoolLoading(false);
          setSampleLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [backend, deckName, source, deckReady, reloadToken]);

  /* ---------- Persisted prefs ---------- */

  useEffect(() => {
    const prefs = { backend, deckName, source, order, count, mode };
    // Do not overwrite a saved real deck name with the mock deck name.
    if (backend === 'mock' && prefsRef.current.deckName) prefs.deckName = prefsRef.current.deckName;
    savePrefs(prefs);
  }, [backend, deckName, source, order, count, mode]);

  /* ---------- Mapping edits ---------- */

  const updateMapping = useCallback(
    (modelName: string, patch: Partial<FieldMapping>) => {
      setModels((current) =>
        current.map((entry) => {
          if (entry.modelName !== modelName) return entry;
          const mapping = { ...entry.mapping, ...patch };
          saveMapping(mappingKey(deckName, modelName), mapping);
          mappingsRef.current[mappingKey(deckName, modelName)] = mapping;
          return { ...entry, mapping };
        }),
      );
    },
    [deckName],
  );

  const resetMapping = useCallback(
    (modelName: string) => {
      setModels((current) =>
        current.map((entry) => {
          if (entry.modelName !== modelName) return entry;
          const mapping = inferMapping(entry.sample, entry.fields);
          saveMapping(mappingKey(deckName, modelName), mapping);
          mappingsRef.current[mappingKey(deckName, modelName)] = mapping;
          return { ...entry, mapping };
        }),
      );
    },
    [deckName],
  );

  /* ---------- Start ---------- */

  const poolCount = counts ? counts[source] : undefined;
  const effectiveCount = poolCount === undefined ? count : Math.min(count, poolCount);
  const readyToStart = deckReady && !poolLoading && !sampleLoading && !building && effectiveCount > 0;

  async function handleStart() {
    if (!readyToStart) return;
    setStartError(null);
    const mappings: MappingsMap = { ...mappingsRef.current };
    for (const entry of models) mappings[mappingKey(deckName, entry.modelName)] = entry.mapping;
    const config: SessionConfig = { backend, deckName, source, order, count, mode, mappings };
    const error = await onStart(config);
    if (error) setStartError(error);
  }

  const sourceHint = useMemo(() => {
    if (order === 'weak-first') {
      return 'Weak-first reorders only the cards inside the pool you chose. Weak cards outside it stay out.';
    }
    if (order === 'shuffle') return 'Shuffle ignores your local history. It only mixes the chosen pool.';
    return 'Deck order follows the order Anki returns for this search.';
  }, [order]);

  const modeOptions: { value: StudyMode; title: string; body: string; icon: typeof Target }[] = [
    { value: 'practice', title: 'Practice', body: 'Type through the cards. Ratings are skipped and Anki stays untouched.', icon: Keyboard },
    { value: 'review', title: 'Review', body: 'Type, then swipe a rating for each card and send them to Anki after you confirm.', icon: GraduationCap },
  ];

  const ankiOffline = backend === 'anki' && connection === 'offline';

  return (
    <div className="kl-shell pb-20 pt-6 sm:pt-10">
      <header className="mb-7 flex flex-col gap-4 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="kl-eyebrow mb-2">Study desk</p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#fff9ef] sm:text-[4.1rem] sm:leading-[1.05]">
            Type what you know.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">
            Kotoba Lab turns your own Anki cards into reading practice, remembers what you keep missing, and hands the
            final grade to you before anything changes in Anki.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="kl-chip kl-chip-good">
            <Sparkles size={12} /> Local only
          </span>
          <span className="kl-chip">No accounts</span>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        {/* ---------------- Session builder ---------------- */}
        <section className="kl-panel p-5 sm:p-7" aria-label="Build a session">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <p className="kl-eyebrow mb-1">New session</p>
              <h2 className="text-xl font-semibold tracking-tight text-[var(--text)]">Build your round</h2>
            </div>
            <span className="kl-chip">
              <Wifi size={12} /> Localhost
            </span>
          </div>

          {/* Card source backend */}
          <div className="mb-5">
            <span className="kl-label" id="backend-label">
              Card source
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <div className="kl-seg" role="group" aria-labelledby="backend-label">
                <button
                  type="button"
                  className="kl-seg-btn"
                  aria-pressed={backend === 'anki'}
                  onClick={() => setBackend('anki')}
                >
                  <BookOpen size={14} /> Anki collection
                </button>
                <button
                  type="button"
                  className="kl-seg-btn"
                  aria-pressed={backend === 'mock'}
                  onClick={() => setBackend('mock')}
                >
                  <Sparkles size={14} /> Demo deck
                </button>
              </div>
              {backend === 'anki' ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]" role="status">
                  {connection === 'online' && (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--mint)]" />
                      AnkiConnect connected
                    </>
                  )}
                  {connection === 'checking' && (
                    <>
                      <LoaderCircle size={13} className="animate-spin" /> Looking for Anki on :8765…
                    </>
                  )}
                  {connection === 'offline' && (
                    <>
                      <WifiOff size={13} className="text-[var(--danger)]" /> Not connected
                    </>
                  )}
                </span>
              ) : (
                <span className="text-xs text-[var(--muted)]">Sandbox deck — nothing is sent anywhere.</span>
              )}
            </div>
          </div>

          {ankiOffline ? (
            <div
              className="rounded-2xl border border-[rgba(241,142,128,0.28)] bg-[var(--danger-soft)] p-5"
              role="alert"
            >
              <div className="flex items-start gap-3">
                <CircleAlert size={19} className="mt-0.5 shrink-0 text-[var(--danger)]" />
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--text)]">Anki is not answering</p>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                    {connectionError ?? 'Open the Anki desktop app with AnkiConnect installed, then try again.'}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--faint)]">
                    Kotoba Lab talks to AnkiConnect at <code>127.0.0.1:8765</code> through its own local proxy, so you
                    do not need to change AnkiConnect’s CORS settings.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="kl-btn kl-btn-primary !py-2.5 text-sm"
                      onClick={() => setReloadToken((value) => value + 1)}
                    >
                      <RefreshCw size={15} /> Retry connection
                    </button>
                    <button type="button" className="kl-btn !py-2.5 text-sm" onClick={() => setBackend('mock')}>
                      Try the demo deck instead
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Deck */}
              <div className="mb-5">
                <label htmlFor="deck-select" className="kl-label">
                  Deck
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <select
                      id="deck-select"
                      className="kl-select"
                      value={deckName}
                      disabled={decks.length === 0}
                      onChange={(event) => setDeckName(event.target.value)}
                    >
                      {decks.length === 0 && <option value="">Loading decks…</option>}
                      {decks.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]">
                      ▾
                    </span>
                  </div>
                  <button
                    type="button"
                    className="kl-btn !px-3 !py-2.5"
                    aria-label="Reload decks and cards"
                    title="Reload decks and cards"
                    onClick={() => setReloadToken((value) => value + 1)}
                  >
                    <RefreshCw size={15} className={connection === 'checking' ? 'animate-spin' : ''} />
                  </button>
                </div>
              </div>

              {/* Pool */}
              <div className="mb-5">
                <span className="kl-label" id="pool-label">
                  Card pool
                </span>
                <div className="kl-seg w-full sm:w-auto" role="group" aria-labelledby="pool-label">
                  {SOURCES.map((entry) => {
                    const value = counts ? counts[entry.value] : undefined;
                    return (
                      <button
                        key={entry.value}
                        type="button"
                        className="kl-seg-btn flex-1 sm:flex-none"
                        aria-pressed={source === entry.value}
                        onClick={() => setSource(entry.value)}
                      >
                        {entry.label}
                        <span className="kl-seg-count">{poolLoading || value === undefined ? '…' : value}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--faint)]">
                  Counts are unsuspended cards in this deck that match the pool. Kana-only prompts and cards without a
                  reading field are skipped while a session is built.
                </p>
              </div>

              {/* Order */}
              <div className="mb-5">
                <span className="kl-label" id="order-label">
                  Order
                </span>
                <div className="kl-seg w-full sm:w-auto" role="group" aria-labelledby="order-label">
                  {ORDERS.map((entry) => (
                    <button
                      key={entry.value}
                      type="button"
                      className="kl-seg-btn flex-1 sm:flex-none"
                      aria-pressed={order === entry.value}
                      onClick={() => setOrder(entry.value)}
                    >
                      {entry.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--faint)]">{sourceHint}</p>
              </div>

              {/* Count */}
              <div className="mb-5">
                <span className="kl-label" id="count-label">
                  How many cards
                </span>
                <div className="kl-seg w-full sm:w-auto" role="group" aria-labelledby="count-label">
                  {COUNTS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      className="kl-seg-btn flex-1 sm:flex-none tabular-nums"
                      aria-pressed={count === value}
                      onClick={() => setCount(value)}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mode */}
              <div className="mb-6">
                <span className="kl-label" id="mode-label">
                  Mode
                </span>
                <div className="grid gap-2.5 sm:grid-cols-2" role="group" aria-labelledby="mode-label">
                  {modeOptions.map((option) => {
                    const Icon = option.icon;
                    const active = mode === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setMode(option.value)}
                        className="rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                        style={{
                          borderColor: active ? 'rgba(240, 182, 125, 0.5)' : 'var(--border)',
                          background: active ? 'rgba(240, 182, 125, 0.09)' : 'rgba(8, 15, 13, 0.35)',
                        }}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-sm font-bold text-[var(--text)]">
                            <Icon size={16} className={active ? 'text-[var(--accent)]' : 'text-[var(--muted)]'} />
                            {option.title}
                          </span>
                          <span
                            className="flex h-4.5 w-4.5 items-center justify-center rounded-full border"
                            style={{
                              borderColor: active ? 'var(--accent)' : 'var(--border-strong)',
                              background: active ? 'var(--accent)' : 'transparent',
                            }}
                            aria-hidden="true"
                          >
                            {active && <Check size={11} strokeWidth={3} className="text-[var(--accent-ink)]" />}
                          </span>
                        </span>
                        <span className="mt-1.5 block text-xs leading-relaxed text-[var(--muted)]">{option.body}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {poolCount === 0 && (
                <div className="mb-4 rounded-xl border border-[rgba(240,182,125,0.25)] bg-[rgba(240,182,125,0.08)] px-4 py-3 text-sm text-[var(--accent-strong)]">
                  Nothing in this pool right now. Pick another pool or deck.
                </div>
              )}

              {startError && (
                <div
                  className="mb-4 rounded-xl border border-[rgba(241,142,128,0.3)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
                  role="alert"
                >
                  {startError}
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-[var(--faint)]">
                  {mode === 'review'
                    ? 'Nothing reaches Anki until you finish rating and press confirm.'
                    : 'Practice ends right after typing, with no ratings to send.'}
                </p>
                <button
                  type="button"
                  className="kl-btn kl-btn-primary kl-btn-lg shrink-0"
                  disabled={!readyToStart}
                  onClick={() => void handleStart()}
                >
                  {building ? (
                    <>
                      <LoaderCircle size={17} className="animate-spin" /> Building session…
                    </>
                  ) : (
                    <>
                      Start {mode} · {effectiveCount} card{effectiveCount === 1 ? '' : 's'}
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </section>

        {/* ---------------- Side column ---------------- */}
        <div className="flex flex-col gap-4">
          <section className="kl-panel p-5 sm:p-6" aria-label="Your local progress">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <p className="kl-eyebrow mb-1">On this device</p>
                <h2 className="text-lg font-semibold tracking-tight text-[var(--text)]">Your desk</h2>
              </div>
              <button type="button" className="kl-btn !px-3 !py-2 text-xs" onClick={onOpenMistakes}>
                <BookMarked size={14} /> Mistake book
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="kl-panel-soft px-3 py-3">
                <p className="text-2xl font-semibold tabular-nums text-[var(--text)]">{desk ? desk.total : '—'}</p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--faint)]">
                  Tracked
                </p>
              </div>
              <div className="kl-panel-soft px-3 py-3">
                <p className="text-2xl font-semibold tabular-nums text-[var(--danger)]">{desk ? desk.weak : '—'}</p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--faint)]">
                  Need work
                </p>
              </div>
              <div className="kl-panel-soft px-3 py-3">
                <p className="text-2xl font-semibold tabular-nums text-[var(--mint)]">{desk ? desk.steady : '—'}</p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--faint)]">
                  Steady
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[var(--faint)]">
              History lives in this browser only, keyed by Anki card ID. It never edits Anki’s scheduling on its own.
            </p>
          </section>

          <section className="kl-panel p-5 sm:p-6" aria-label="How a session flows">
            <p className="kl-eyebrow mb-1">The loop</p>
            <h2 className="mb-4 text-lg font-semibold tracking-tight text-[var(--text)]">How a round flows</h2>
            <ol className="space-y-3.5">
              <li className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--accent)]">
                  <Keyboard size={15} />
                </span>
                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  <span className="font-semibold text-[var(--text)]">Type the reading.</span> Romaji becomes kana as
                  you type. A clean match moves on; a wrong answer shows the reading, the meaning and a character diff.
                </p>
              </li>
              <li className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--danger)]">
                  <RotateCcw size={15} />
                </span>
                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  <span className="font-semibold text-[var(--text)]">Misses come back once.</span> A second round
                  repeats only what you missed. If it was a typo, “I knew it” keeps it out of your mistakes and skips
                  the retry.
                </p>
              </li>
              {mode === 'review' ? (
                <li className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--mint)]">
                    <Clock size={15} />
                  </span>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">
                    <span className="font-semibold text-[var(--text)]">Swipe a rating, then confirm.</span> Each card
                    starts with a suggested grade from your first try. Swipe left, down, right or up for Again, Hard,
                    Good or Easy, then review the list before sending it to Anki.
                  </p>
                </li>
              ) : (
                <li className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--mint)]">
                    <Layers size={15} />
                  </span>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">
                    <span className="font-semibold text-[var(--text)]">See what stuck.</span> Practice mode skips the
                    rating screen. Your misses still feed weak-first ordering next time.
                  </p>
                </li>
              )}
            </ol>
          </section>
        </div>
      </div>

      {/* ---------------- Field mapping ---------------- */}
      <section className="kl-panel mt-4 p-5 sm:p-7" aria-label="Field mapping">
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="kl-eyebrow mb-1">Note types in this deck</p>
            <h2 className="text-xl font-semibold tracking-tight text-[var(--text)]">Field mapping</h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
              Kotoba Lab guesses which field is the prompt, the reading and the meaning for each note type. Check the
              previews; changes are saved in this browser per deck and note type.
            </p>
          </div>
          <span className="kl-chip shrink-0">
            <Target size={12} /> Reading comes from furigana or a reading field
          </span>
        </div>

        {!deckReady ? (
          <p className="text-sm text-[var(--faint)]">Connect Anki or switch to the demo deck to inspect fields.</p>
        ) : sampleError ? (
          <div
            className="rounded-xl border border-[rgba(241,142,128,0.3)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
            role="alert"
          >
            {sampleError}
          </div>
        ) : sampleLoading || poolLoading ? (
          <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
            <LoaderCircle size={15} className="animate-spin" /> Reading a sample of cards…
          </div>
        ) : models.length === 0 ? (
          <p className="text-sm text-[var(--faint)]">No cards in this pool to sample.</p>
        ) : (
          <div className="space-y-3">
            {models.map((entry) => {
              const previews = entry.sample.map((card) => cardToStudyCard(card, entry.mapping));
              const usable = previews.filter(Boolean).length;
              return (
                <div key={entry.modelName} className="kl-panel-soft p-4 sm:p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--text)]">{entry.modelName}</span>
                      <span className="kl-chip">{entry.fields.length} fields</span>
                      <span className={`kl-chip ${usable > 0 ? 'kl-chip-good' : 'kl-chip-bad'}`}>
                        {usable > 0 ? `${usable} of ${previews.length} samples typable` : 'Not typable yet'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="kl-btn kl-btn-ghost !px-2.5 !py-1.5 text-xs"
                      onClick={() => resetMapping(entry.modelName)}
                    >
                      <RotateCcw size={13} /> Reset to auto
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block">
                      <span className="kl-label">Prompt (must contain kanji)</span>
                      <select
                        className="kl-select !py-2.5 !text-sm"
                        value={entry.mapping.expression}
                        onChange={(event) => updateMapping(entry.modelName, { expression: event.target.value })}
                      >
                        {entry.fields.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="kl-label">Reading / furigana</span>
                      <select
                        className="kl-select !py-2.5 !text-sm"
                        value={entry.mapping.reading}
                        onChange={(event) => updateMapping(entry.modelName, { reading: event.target.value })}
                      >
                        <option value="">— None —</option>
                        {entry.fields.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="kl-label">Meaning (optional)</span>
                      <select
                        className="kl-select !py-2.5 !text-sm"
                        value={entry.mapping.meaning}
                        onChange={(event) => updateMapping(entry.modelName, { meaning: event.target.value })}
                      >
                        <option value="">— None —</option>
                        {entry.fields.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="mt-3 overflow-hidden rounded-xl border border-[var(--border)] bg-[rgba(5,10,9,0.28)]">
                    {entry.sample.map((card, index) => {
                      const preview = previews[index];
                      return (
                        <div
                          key={card.cardId}
                          className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm ${
                            index > 0 ? 'border-t border-[var(--border)]' : ''
                          }`}
                        >
                          {preview ? (
                            <>
                              <span className="font-jp text-lg font-semibold text-[#fff9ef]">{preview.prompt}</span>
                              <span className="text-[var(--faint)]" aria-hidden="true">
                                →
                              </span>
                              <span className="font-jp-sans font-semibold text-[var(--mint)]">
                                {preview.accepted.join(' / ')}
                              </span>
                              {preview.meaning && (
                                <span className="min-w-0 truncate text-xs text-[var(--muted)]">{preview.meaning}</span>
                              )}
                            </>
                          ) : (
                            <span className="text-xs text-[var(--accent-strong)]">
                              Skipped: needs a kanji prompt plus a valid reading (kana-only words are not typable).
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
