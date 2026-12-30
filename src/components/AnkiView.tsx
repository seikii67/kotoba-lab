import { useCallback, useEffect, useRef, useState } from 'react';
import { LoaderCircle, RefreshCw, RotateCcw } from 'lucide-react';
import type {
  AnkiCardInfo,
  Backend,
  CardKind,
  CardSource,
  ConnectionStatus,
  FieldMapping,
  MappingsMap,
} from '../types';
import { getDeckSource } from '../lib/anki';
import { getAllStats } from '../lib/db';
import { isSteady, isWeak } from '../lib/grade';
import {
  cardToSentenceStudyCard,
  cardToStudyCard,
  fieldNamesFromCards,
  inferMapping,
  inferSentenceMapping,
  mappingKey,
  validateSavedMapping,
} from '../lib/mapping';
import { pickEvenly } from '../lib/session';
import {
  loadFullPrefs,
  loadSavedMappings,
  saveMapping,
  updatePrefs,
} from '../lib/storage';
import { MOCK_DECK_NAME } from '../data/mockDeck';
import SentenceSample from './SentenceSample';

interface Props {
  onOpenMistakes: () => void;
}

interface ModelMapping {
  modelName: string;
  fields: string[];
  mapping: FieldMapping;
  sample: AnkiCardInfo[];
}

interface DeskStats {
  total: number;
  weak: number;
  steady: number;
}

const SOURCES: { value: CardSource; label: string }[] = [
  { value: 'whole', label: 'Whole deck' },
  { value: 'due-today', label: 'Due today' },
  { value: 'due-tomorrow', label: 'Due tomorrow' },
];

const CARD_TYPES: { value: CardKind; label: string }[] = [
  { value: 'word', label: 'Word' },
  { value: 'sentence', label: 'Sentence' },
];

const CARD_TYPE_HINTS: Record<CardKind, string> = {
  word: 'Type the reading of each vocabulary word on its own.',
  sentence:
    'Type the reading of the whole sentence. The word you are learning stays highlighted; furigana comes from the deck or is derived automatically.',
};

const SAMPLE_SIZE = 48;

export default function AnkiView({ onOpenMistakes }: Props) {
  const [initial] = useState(() => loadFullPrefs());
  const mappingsRef = useRef<MappingsMap>(loadSavedMappings());
  const savedDeckRef = useRef(initial.deckName);

  const [backend, setBackend] = useState<Backend>(initial.backend);
  const [connection, setConnection] = useState<ConnectionStatus>(
    initial.backend === 'mock' ? 'online' : 'checking',
  );
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [decks, setDecks] = useState<string[]>([]);
  const [deckName, setDeckName] = useState(initial.backend === 'mock' ? MOCK_DECK_NAME : initial.deckName);
  const [source, setSource] = useState<CardSource>(initial.source);
  const [cardType, setCardType] = useState<CardKind>(initial.cardType);

  const [counts, setCounts] = useState<Partial<Record<CardSource, number>> | null>(null);
  const [poolLoading, setPoolLoading] = useState(false);
  const [models, setModels] = useState<ModelMapping[]>([]);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);

  const [desk, setDesk] = useState<DeskStats | null>(null);

  /* ---------- Connection + deck list ---------- */

  useEffect(() => {
    let cancelled = false;
    setSampleError(null);

    if (backend === 'mock') {
      setConnection('online');
      setConnectionError(null);
      setDecks([MOCK_DECK_NAME]);
      setDeckName(MOCK_DECK_NAME);
      setCounts(null);
      setModels([]);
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
        const saved = savedDeckRef.current;
        const preferred =
          saved && list.includes(saved)
            ? saved
            : list.includes('Mining')
              ? 'Mining'
              : (list.find((name) => name !== 'Default') ?? list[0] ?? '');
        setDeckName(preferred);
        if (preferred && preferred !== saved) {
          savedDeckRef.current = preferred;
          updatePrefs({ deckName: preferred });
        }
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
    if (!deckReady) {
      setCounts(null);
      setModels([]);
      setPoolLoading(false);
      setSampleLoading(false);
      return;
    }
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
          let mapping = validated ?? inferMapping(group, fields);
          if (!mapping.sentence) {
            // Older saved word-only mappings still need sentence roles inferred.
            const sentenceGuess = inferSentenceMapping(group, fields);
            if (sentenceGuess.sentence) mapping = { ...mapping, ...sentenceGuess };
          }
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

  /* ---------- Preference changes ---------- */

  function changeBackend(next: Backend) {
    if (next === backend) return;
    updatePrefs({ backend: next });
    setBackend(next);
    if (next === 'anki') {
      setConnection('checking');
      setConnectionError(null);
      setDeckName(savedDeckRef.current);
    } else {
      setConnection('online');
      setConnectionError(null);
      setDeckName(MOCK_DECK_NAME);
    }
  }

  function changeDeck(next: string) {
    setDeckName(next);
    if (backend === 'anki') {
      savedDeckRef.current = next;
      updatePrefs({ deckName: next });
    }
  }

  function changeSource(next: CardSource) {
    setSource(next);
    updatePrefs({ source: next });
  }

  function changeCardType(next: CardKind) {
    setCardType(next);
    updatePrefs({ cardType: next });
  }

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

  const ankiOffline = backend === 'anki' && connection === 'offline';
  const labelCell = 'kl-label sm:mb-0 sm:pt-2';
  const hint = 'mt-2 text-xs leading-relaxed text-[var(--faint)]';

  return (
    <div className="kl-shell pb-16 pt-8 sm:pt-10">
      <header className="mb-8 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--faint)]">Anki</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Deck &amp; fields</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
          Connect AnkiConnect, choose the deck and card type, and check the field mapping your sessions use.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section className="kl-panel p-5 sm:p-7" aria-label="Anki connection and deck">
          <h2 className="mb-6 text-base font-semibold">Connection</h2>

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
                  onClick={() => changeBackend('anki')}
                >
                  Anki collection
                </button>
                <button
                  type="button"
                  className="kl-seg-btn"
                  aria-pressed={backend === 'mock'}
                  onClick={() => changeBackend('mock')}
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
                  127.0.0.1:8765 directly, with a local proxy fallback.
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
                  <button type="button" className="kl-btn" onClick={() => changeBackend('mock')}>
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
                    onChange={(event) => changeDeck(event.target.value)}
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
                          onClick={() => changeSource(entry.value)}
                        >
                          {entry.label}
                          <span className="kl-seg-count">
                            {poolLoading || value === undefined ? '…' : value}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className={hint}>
                    Counts are unsuspended cards in the deck. Field mapping previews sample from this pool.
                  </p>
                </div>

                {/* Card type */}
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
                        aria-pressed={cardType === entry.value}
                        onClick={() => changeCardType(entry.value)}
                      >
                        {entry.label}
                      </button>
                    ))}
                  </div>
                  <p className={hint}>{CARD_TYPE_HINTS[cardType]}</p>
                </div>
              </>
            )}
          </div>

          {!ankiOffline && deckReady && counts && counts[source] === 0 && (
            <p className="mt-5 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--muted)]">
              Nothing in this pool right now. Pick another pool or deck.
            </p>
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

          <section className="kl-panel p-5" aria-label="Typing settings">
            <h2 className="text-base font-semibold">Next step</h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
              Card text sizes, retry delay, font, theme and sounds live in the CONFIG tab. Pick your session pool,
              order and card count in the TYPE tab.
            </p>
          </section>
        </aside>
      </div>

      {/* Field mapping */}
      <section className="kl-panel mt-5 p-5 sm:p-7" aria-label="Field mapping">
        <h2 className="text-base font-semibold">Field mapping</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
          {cardType === 'sentence'
            ? 'Sentence mode maps the sentence, its furigana or reading, a translation, and the target word to highlight. If a card has no furigana, it is derived automatically.'
            : 'Kotoba Lab guesses the prompt, reading and meaning fields for each note type.'}{' '}
          Check the previews; edits are saved in this browser.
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
                const wordPreviews = entry.sample.map((card) => cardToStudyCard(card, entry.mapping));
                const sentencePreviews = entry.sample.map((card) => cardToSentenceStudyCard(card, entry.mapping));
                const previews = cardType === 'sentence' ? sentencePreviews : wordPreviews;
                const usable = previews.filter(Boolean).length;
                const fieldOptions = entry.fields.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ));
                return (
                  <div
                    key={entry.modelName}
                    className="border-t border-[var(--line)] py-5 first:border-t-0 first:pt-0 last:pb-0"
                  >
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

                    {cardType === 'sentence' ? (
                      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="block">
                          <span className="kl-label">Sentence (Japanese)</span>
                          <select
                            className="kl-select"
                            value={entry.mapping.sentence ?? ''}
                            onChange={(event) =>
                              updateMapping(entry.modelName, {
                                sentence: event.target.value || undefined,
                              })
                            }
                          >
                            <option value="">None — not typable</option>
                            {fieldOptions}
                          </select>
                        </label>
                        <label className="block">
                          <span className="kl-label">Sentence furigana / reading</span>
                          <select
                            className="kl-select"
                            value={entry.mapping.sentenceReading ?? ''}
                            onChange={(event) =>
                              updateMapping(entry.modelName, {
                                sentenceReading: event.target.value || undefined,
                              })
                            }
                          >
                            <option value="">None — derive automatically</option>
                            {fieldOptions}
                          </select>
                        </label>
                        <label className="block">
                          <span className="kl-label">Sentence meaning</span>
                          <select
                            className="kl-select"
                            value={entry.mapping.sentenceMeaning ?? ''}
                            onChange={(event) =>
                              updateMapping(entry.modelName, {
                                sentenceMeaning: event.target.value || undefined,
                              })
                            }
                          >
                            <option value="">None — use word meaning</option>
                            {fieldOptions}
                          </select>
                        </label>
                        <label className="block">
                          <span className="kl-label">Highlight word</span>
                          <select
                            className="kl-select"
                            value={entry.mapping.sentenceTarget ?? ''}
                            onChange={(event) =>
                              updateMapping(entry.modelName, {
                                sentenceTarget: event.target.value || undefined,
                              })
                            }
                          >
                            <option value="">None</option>
                            {fieldOptions}
                          </select>
                        </label>
                      </div>
                    ) : (
                      <div className="mt-3 grid gap-3 sm:grid-cols-3">
                        <label className="block">
                          <span className="kl-label">Prompt (kanji)</span>
                          <select
                            className="kl-select"
                            value={entry.mapping.expression}
                            onChange={(event) => updateMapping(entry.modelName, { expression: event.target.value })}
                          >
                            {fieldOptions}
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
                            {fieldOptions}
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
                            {fieldOptions}
                          </select>
                        </label>
                      </div>
                    )}

                    <div className="mt-3 space-y-2 border-t border-[var(--line)] pt-3">
                      {entry.sample.map((card, index) => {
                        if (cardType === 'sentence') {
                          return <SentenceSample key={card.cardId} card={card} mapping={entry.mapping} />;
                        }
                        const preview = wordPreviews[index];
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
