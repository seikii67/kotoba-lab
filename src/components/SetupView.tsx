import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, LoaderCircle, RefreshCw, RotateCcw } from 'lucide-react';
import type {
  AnkiCardInfo,
  Backend,
  CardSource,
  ConnectionStatus,
  Difficulty,
  FieldMapping,
  MappingsMap,
  OrderMode,
  SessionConfig,
  StudyMode,
} from '../types';
import { getDeckSource } from '../lib/anki';
import { getAllStats } from '../lib/db';
import { applyJapaneseFont, DEFAULT_JP_FONT, JP_FONTS, isJpFontId, type JpFontId } from '../lib/fonts';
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

const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'expert', label: 'Expert' },
  { value: 'master', label: 'Master' },
];

const DIFFICULTY_HINTS: Record<Difficulty, string> = {
  normal:
    'Classic typing. A wrong key turns the input red and shakes; fix it with backspace or keep going before the word finishes.',
  expert: 'A wrong key or wrong submit clears the input — retype the word from the start.',
  master: 'One wrong key fails the card immediately and sends it to the retry round.',
};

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
  const [difficulty, setDifficulty] = useState<Difficulty>(prefsRef.current.difficulty ?? 'normal');
  const [autoPlayAudio, setAutoPlayAudio] = useState<boolean>(prefsRef.current.autoPlayAudio ?? true);
  const [jpFont, setJpFont] = useState<JpFontId>(
    isJpFontId(prefsRef.current.jpFont) ? prefsRef.current.jpFont : DEFAULT_JP_FONT,
  );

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
    const prefs = { backend, deckName, source, order, count, mode, difficulty, autoPlayAudio, jpFont };
    // Do not overwrite a saved real deck name with the mock deck name.
    if (backend === 'mock' && prefsRef.current.deckName) prefs.deckName = prefsRef.current.deckName;
    savePrefs(prefs);
  }, [backend, deckName, source, order, count, mode, difficulty, autoPlayAudio, jpFont]);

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
    const config: SessionConfig = {
      backend,
      deckName,
      source,
      order,
      count,
      mode,
      difficulty,
      autoPlayAudio,
      mappings,
    };
    const error = await onStart(config);
    if (error) setStartError(error);
  }

  const sourceHint = useMemo(() => {
    if (order === 'weak-first') {
      return 'Weak-first only reorders cards inside the pool you chose. Weak cards outside it stay out.';
    }
    if (order === 'shuffle') return 'Shuffle ignores your local history and mixes the chosen pool.';
    return 'Deck order follows the order Anki returns for this search.';
  }, [order]);

  const ankiOffline = backend === 'anki' && connection === 'offline';
  const labelCell = 'kl-label sm:mb-0 sm:pt-2';
  const hint = 'mt-2 text-xs leading-relaxed text-[var(--faint)]';

  return (
    <div className="kl-shell pb-16 pt-8 sm:pt-10">
      <header className="mb-8 max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Study desk</h1>
      </header>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section className="kl-panel p-5 sm:p-7" aria-label="Build a session">
          <h2 className="mb-6 text-base font-semibold">New session</h2>

          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
            {/* Card source */}
            <span id="backend-label" className={labelCell}>
              Card source
            </span>
            <div>
              <div className="kl-seg" role="group" aria-labelledby="backend-label">
                <button
                  type="button"
                  className="kl-seg-btn"
                  aria-pressed={backend === 'anki'}
                  onClick={() => setBackend('anki')}
                >
                  Anki collection
                </button>
                <button
                  type="button"
                  className="kl-seg-btn"
                  aria-pressed={backend === 'mock'}
                  onClick={() => setBackend('mock')}
                >
                  Demo deck
                </button>
              </div>
              <p className="mt-2 text-xs text-[var(--faint)]" role="status">
                {backend === 'mock' && 'Demo deck — nothing leaves this browser.'}
                {backend === 'anki' && connection === 'checking' && (
                  <span className="inline-flex items-center gap-1.5">
                    <LoaderCircle size={12} className="animate-spin" /> Looking for Anki on 127.0.0.1:8765…
                  </span>
                )}
                {backend === 'anki' && connection === 'online' && 'Connected to AnkiConnect.'}
                {backend === 'anki' && connection === 'offline' && 'Not connected.'}
              </p>
            </div>

            {ankiOffline ? (
              <div className="kl-alert sm:col-span-2" role="alert">
                <p className="font-semibold">Anki is not answering</p>
                <p className="mt-0.5">
                  Open the Anki desktop app with AnkiConnect installed, then retry. Kotoba Lab reaches it at
                  127.0.0.1:8765 through its local proxy.
                </p>
                {connectionError && <p className="mt-1 text-xs opacity-80">{connectionError}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="kl-btn kl-btn-primary"
                    onClick={() => setReloadToken((value) => value + 1)}
                  >
                    <RefreshCw size={14} /> Retry connection
                  </button>
                  <button type="button" className="kl-btn" onClick={() => setBackend('mock')}>
                    Try the demo deck
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Deck */}
                <label htmlFor="deck-select" className={labelCell}>
                  Deck
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="deck-select"
                    className="kl-select min-w-0 flex-1"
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
                  <button
                    type="button"
                    className="kl-btn shrink-0 px-2.5!"
                    aria-label="Reload decks and cards"
                    title="Reload decks and cards"
                    onClick={() => setReloadToken((value) => value + 1)}
                  >
                    <RefreshCw size={15} className={connection === 'checking' ? 'animate-spin' : ''} />
                  </button>
                </div>

                {/* Pool */}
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
                          aria-pressed={source === entry.value}
                          onClick={() => setSource(entry.value)}
                        >
                          {entry.label}
                          <span className="kl-seg-count">
                            {poolLoading || value === undefined ? '…' : value}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className={hint}>Counts are unsuspended cards in the deck.</p>
                </div>

                {/* Order */}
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
                        aria-pressed={order === entry.value}
                        onClick={() => setOrder(entry.value)}
                      >
                        {entry.label}
                      </button>
                    ))}
                  </div>
                  <p className={hint}>{sourceHint}</p>
                </div>

                {/* Count */}
                <span id="count-label" className={labelCell}>
                  How many cards
                </span>
                <div className="kl-seg w-full sm:w-auto sm:justify-self-start" role="group" aria-labelledby="count-label">
                  {COUNTS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      className="kl-seg-btn flex-1 tabular-nums sm:flex-none"
                      aria-pressed={count === value}
                      onClick={() => setCount(value)}
                    >
                      {value}
                    </button>
                  ))}
                </div>

                {/* Mode */}
                <span id="mode-label" className={labelCell}>
                  Mode
                </span>
                <div>
                  <div className="kl-seg w-full sm:w-auto" role="group" aria-labelledby="mode-label">
                    <button
                      type="button"
                      className="kl-seg-btn flex-1 sm:flex-none"
                      aria-pressed={mode === 'practice'}
                      onClick={() => setMode('practice')}
                    >
                      Practice
                    </button>
                    <button
                      type="button"
                      className="kl-seg-btn flex-1 sm:flex-none"
                      aria-pressed={mode === 'review'}
                      onClick={() => setMode('review')}
                    >
                      Review
                    </button>
                  </div>
                  <p className={hint}>
                    {mode === 'review'
                      ? 'Rate each card after typing, then send the grades to Anki once you confirm.'
                      : 'Type only. No rating screen, and nothing is sent to Anki.'}
                  </p>
                </div>

                {/* Difficulty */}
                <span id="difficulty-label" className={labelCell}>
                  Difficulty
                </span>
                <div>
                  <div
                    className="kl-seg w-full sm:w-auto sm:justify-self-start"
                    role="group"
                    aria-labelledby="difficulty-label"
                  >
                    {DIFFICULTIES.map((entry) => (
                      <button
                        key={entry.value}
                        type="button"
                        className="kl-seg-btn flex-1 sm:flex-none"
                        aria-pressed={difficulty === entry.value}
                        onClick={() => setDifficulty(entry.value)}
                      >
                        {entry.label}
                      </button>
                    ))}
                  </div>
                  <p className={hint}>{DIFFICULTY_HINTS[difficulty]}</p>
                </div>

                {/* Autoplay audio */}
                <span id="autoplay-label" className={labelCell}>
                  Autoplay audio
                </span>
                <div>
                  <div className="kl-seg w-full sm:w-auto sm:justify-self-start" role="group" aria-labelledby="autoplay-label">
                    <button
                      type="button"
                      className="kl-seg-btn flex-1 sm:flex-none"
                      aria-pressed={autoPlayAudio}
                      onClick={() => setAutoPlayAudio(true)}
                    >
                      On
                    </button>
                    <button
                      type="button"
                      className="kl-seg-btn flex-1 sm:flex-none"
                      aria-pressed={!autoPlayAudio}
                      onClick={() => setAutoPlayAudio(false)}
                    >
                      Off
                    </button>
                  </div>
                  <p className={hint}>
                    Play word audio automatically when the result card flips into view.
                  </p>
                </div>

                {/* Japanese font */}
                <label htmlFor="jp-font-select" className={labelCell}>
                  Japanese font
                </label>
                <div>
                  <select
                    id="jp-font-select"
                    className="kl-select sm:max-w-xs"
                    value={jpFont}
                    onChange={(event) => {
                      const next = event.target.value;
                      if (!isJpFontId(next)) return;
                      setJpFont(next);
                      applyJapaneseFont(next);
                    }}
                  >
                    {JP_FONTS.map((font) => (
                      <option key={font.id} value={font.id}>
                        {font.label}
                      </option>
                    ))}
                  </select>
                  <p className="font-jp mt-2 text-base font-semibold">日本語の字形 — あいうえお 漢字</p>
                </div>
              </>
            )}
          </div>

          {!ankiOffline && (
            <>
              {poolCount === 0 && (
                <p className="mt-5 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--muted)]">
                  Nothing in this pool right now. Pick another pool or deck.
                </p>
              )}

              {startError && (
                <p className="kl-alert mt-5" role="alert">
                  {startError}
                </p>
              )}

              <div className="mt-6 flex flex-col gap-3 border-t border-[var(--line)] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-[var(--faint)]">
                  {mode === 'review'
                    ? 'Nothing reaches Anki until you finish rating and confirm.'
                    : 'Practice ends after typing, with no ratings to send.'}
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
                      Start {mode} · {effectiveCount} card{effectiveCount === 1 ? '' : 's'}
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </section>

        <aside className="flex flex-col gap-5">
          <section className="kl-panel p-5" aria-label="Your local progress">
            <h2 className="text-base font-semibold">Your desk</h2>
            <div className="mt-4 grid grid-cols-3 gap-3">
              <div>
                <p className="text-2xl font-semibold tabular-nums">{desk ? desk.total : '—'}</p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">Tracked</p>
              </div>
              <div>
                <p className="text-2xl font-semibold tabular-nums">{desk ? desk.weak : '—'}</p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">Need work</p>
              </div>
              <div>
                <p className="text-2xl font-semibold tabular-nums">{desk ? desk.steady : '—'}</p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">Steady</p>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-[var(--faint)]">
              History stays in this browser, keyed by Anki card ID.
            </p>
            <button type="button" className="kl-btn mt-4 w-full" onClick={onOpenMistakes}>
              Open mistake book
            </button>
          </section>
        </aside>
      </div>

      {/* Field mapping */}
      <section className="kl-panel mt-5 p-5 sm:p-7" aria-label="Field mapping">
        <h2 className="text-base font-semibold">Field mapping</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
          Kotoba Lab guesses the prompt, reading and meaning fields for each note type. Check the previews; edits
          are saved in this browser.
        </p>

        <div className="mt-5">
          {!deckReady ? (
            <p className="text-sm text-[var(--faint)]">Connect Anki or switch to the demo deck to inspect fields.</p>
          ) : sampleError ? (
            <p className="kl-alert" role="alert">
              {sampleError}
            </p>
          ) : sampleLoading || poolLoading ? (
            <p className="flex items-center gap-2 text-sm text-[var(--muted)]">
              <LoaderCircle size={14} className="animate-spin" /> Reading a sample of cards…
            </p>
          ) : models.length === 0 ? (
            <p className="text-sm text-[var(--faint)]">No cards in this pool to sample.</p>
          ) : (
            <div>
              {models.map((entry) => {
                const previews = entry.sample.map((card) => cardToStudyCard(card, entry.mapping));
                const usable = previews.filter(Boolean).length;
                return (
                  <div key={entry.modelName} className="border-t border-[var(--line)] py-5 first:border-t-0 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5">
                        <h3 className="text-sm font-semibold">{entry.modelName}</h3>
                        <span className="text-xs text-[var(--faint)]">
                          {entry.fields.length} fields ·{' '}
                          {usable > 0 ? `${usable} of ${previews.length} samples typable` : 'not typable yet'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="kl-btn kl-btn-ghost px-2! py-1! text-xs"
                        onClick={() => resetMapping(entry.modelName)}
                      >
                        <RotateCcw size={12} /> Reset to auto
                      </button>
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      <label className="block">
                        <span className="kl-label">Prompt (kanji)</span>
                        <select
                          className="kl-select"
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
                          className="kl-select"
                          value={entry.mapping.reading}
                          onChange={(event) => updateMapping(entry.modelName, { reading: event.target.value })}
                        >
                          <option value="">None</option>
                          {entry.fields.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="kl-label">Meaning</span>
                        <select
                          className="kl-select"
                          value={entry.mapping.meaning}
                          onChange={(event) => updateMapping(entry.modelName, { meaning: event.target.value })}
                        >
                          <option value="">None — fetch from Jisho</option>
                          {entry.fields.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="mt-3 space-y-1.5 border-t border-[var(--line)] pt-3">
                      {entry.sample.map((card, index) => {
                        const preview = previews[index];
                        if (!preview) {
                          return (
                            <p key={card.cardId} className="text-xs text-[var(--warn)]">
                              Skipped: needs a kanji prompt and a reading that parses as kana.
                            </p>
                          );
                        }
                        return (
                          <div key={card.cardId} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                            <span className="font-jp text-lg font-semibold">{preview.prompt}</span>
                            <span className="text-[var(--faint)]" aria-hidden="true">
                              →
                            </span>
                            <span className="font-jp-sans font-semibold text-[var(--good)]">
                              {preview.accepted.join(' / ')}
                            </span>
                            {preview.meaning && (
                              <span className="min-w-0 truncate text-xs text-[var(--muted)]">{preview.meaning}</span>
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
        </div>
      </section>
    </div>
  );
}
