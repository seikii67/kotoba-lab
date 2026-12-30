import { useCallback, useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { CardKind, CardOutcome, SessionConfig, StudyCard } from './types';
import { getDeckSource } from './lib/anki';
import { playWordAudio } from './lib/audio';
import { getAllStats } from './lib/db';
import { applyJapaneseFont, applyTextSizes } from './lib/fonts';
import { appendDailyLog, loadFullPrefs, loadSavedMappings } from './lib/storage';
import { buildSessionCards, filterDrillCardsForBackend } from './lib/session';
import TypeView from './components/TypeView';
import AnkiView from './components/AnkiView';
import ConfigView from './components/ConfigView';
import TypingView from './components/TypingView';
import SummaryView from './components/SummaryView';
import MistakesView from './components/MistakesView';

type View = 'type' | 'anki' | 'config' | 'mistakes' | 'typing' | 'summary';
type Theme = 'dark' | 'light';

const THEME_KEY = 'kotoba-lab.theme.v1';

const TABS: { view: Exclude<View, 'typing' | 'summary'>; label: string }[] = [
  { view: 'type', label: 'Type' },
  { view: 'anki', label: 'Anki' },
  { view: 'config', label: 'Config' },
  { view: 'mistakes', label: 'Mistakes' },
];

export default function App() {
  const [view, setView] = useState<View>('type');
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Theme still applies for this session if storage is unavailable.
    }
  }, [theme]);

  useEffect(() => {
    const prefs = loadFullPrefs();
    applyJapaneseFont(prefs.jpFont);
    applyTextSizes({ prompt: prefs.promptSize, reading: prefs.readingSize, meaning: prefs.meaningSize });
  }, []);

  const [config, setConfig] = useState<SessionConfig | null>(null);
  const [cards, setCards] = useState<StudyCard[]>([]);
  const [outcomes, setOutcomes] = useState<CardOutcome[]>([]);
  const [building, setBuilding] = useState(false);

  const playAudio = useCallback(
    async (files: string[], fallbackText?: string) => {
      if (!config) return;
      await playWordAudio(config.backend, files, fallbackText);
    },
    [config],
  );

  const startSession = useCallback(async (nextConfig: SessionConfig): Promise<string | null> => {
    setBuilding(true);
    try {
      const stats = await getAllStats().catch(() => []);
      const source = getDeckSource(nextConfig.backend);
      const built = await buildSessionCards(source, nextConfig, stats);
      if (built.length === 0) {
        return nextConfig.cardType === 'sentence'
          ? 'No typable sentences in this pool. Check the sentence field in Field mapping, try another pool, or pick the whole deck.'
          : 'No typable kanji cards in this pool. A card needs a kanji prompt and a reading or furigana field that parses as kana. Try another pool, check the field mapping, or pick the whole deck.';
      }
      setConfig(nextConfig);
      setCards(built);
      setOutcomes([]);
      setView('typing');
      return null;
    } catch (cause) {
      return cause instanceof Error ? cause.message : 'Could not build a session. Check Anki and try again.';
    } finally {
      setBuilding(false);
    }
  }, []);

  const startDrill = useCallback(
    async (drillCards: { cardId: number; kind: CardKind }[]): Promise<string | null> => {
      if (drillCards.length === 0) return 'No cards in the current filter.';
      const prefs = loadFullPrefs();
      const backend = prefs.backend;
      const usableCards = filterDrillCardsForBackend(backend, drillCards);
      if (usableCards.length === 0) {
        return backend === 'anki'
          ? 'No real Anki cards in this filter. Demo-deck rows stay in the book — switch the backend to Demo deck to drill them.'
          : 'No cards in the current filter.';
      }
      const drillCardKinds: Record<number, CardKind> = {};
      for (const entry of usableCards) drillCardKinds[entry.cardId] = entry.kind;
      const firstKind = usableCards[0]?.kind ?? 'word';
      const drillConfig: SessionConfig = {
        backend,
        deckName: prefs.deckName,
        source: prefs.source,
        order: prefs.order,
        count: usableCards.length,
        mode: 'review',
        difficulty: 'normal',
        cardType: firstKind,
        soundEnabled: prefs.soundEnabled,
        soundProfile: prefs.soundProfile,
        autoRevealAfter: 0,
        autoNextDelayMs: 0,
        autoPlayAudio: prefs.autoPlayAudio,
        retryDelayMs: prefs.retryDelayMin * 60_000,
        drillCardIds: usableCards.map((entry) => entry.cardId),
        drillCardKinds,
        mappings: loadSavedMappings(),
      };
      return startSession(drillConfig);
    },
    [startSession],
  );

  const handleTypingComplete = useCallback(
    (nextOutcomes: CardOutcome[]) => {
      if (!config) return;
      const cleanOutcomes = nextOutcomes.filter((outcome) => outcome.firstTry === 'correct');
      const avgCleanMs =
        cleanOutcomes.length > 0
          ? cleanOutcomes.reduce((sum, outcome) => sum + outcome.elapsedMs, 0) / cleanOutcomes.length
          : 0;
      appendDailyLog({
        at: Date.now(),
        deckName: config.deckName,
        total: nextOutcomes.length,
        clean: cleanOutcomes.length,
        misses: nextOutcomes.filter((outcome) => outcome.firstTry === 'miss').length,
        typos: 0,
        avgCleanMs,
      });
      setOutcomes(nextOutcomes);
      setView('summary');
    },
    [config],
  );

  const goDesk = useCallback(() => {
    setView('type');
    setOutcomes([]);
  }, []);

  const inSession = view === 'typing';
  const activeTab: View = view === 'summary' ? 'type' : view;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--bg)]">
        <div className="kl-shell flex h-14 items-center justify-between gap-3">
          <button
            type="button"
            className="flex shrink-0 items-center gap-2.5 rounded-lg text-left"
            onClick={inSession ? undefined : () => setView('type')}
            disabled={inSession}
            aria-label="Kotoba Lab — type"
          >
            <span className="font-jp-sans flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--text)] text-base font-semibold text-[var(--bg)]">
              言
            </span>
            <span className="hidden text-sm font-semibold tracking-tight sm:inline">Kotoba Lab</span>
          </button>

          <div className="flex min-w-0 items-center gap-2">
            {inSession && config ? (
              <p className="flex min-w-0 items-center gap-2 text-sm text-[var(--muted)]">
                <span className="truncate">{config.deckName}</span>
                <span aria-hidden="true" className="text-[var(--faint)]">
                  ·
                </span>
                <span className="shrink-0 font-medium text-[var(--text)]">
                  {config.mode === 'review' ? 'Review' : 'Practice'}
                </span>
              </p>
            ) : (
              <nav className="flex items-center gap-0.5 sm:gap-1" aria-label="Main">
                {TABS.map((tab) => (
                  <button
                    key={tab.view}
                    type="button"
                    className="kl-nav-btn kl-tab"
                    aria-current={activeTab === tab.view ? 'page' : undefined}
                    onClick={() => setView(tab.view)}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>
            )}
            <button
              type="button"
              className="kl-nav-btn flex shrink-0 items-center justify-center"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="flex-1">
        {view === 'type' && (
          <TypeView
            onStart={startSession}
            onOpenAnki={() => setView('anki')}
            onOpenMistakes={() => setView('mistakes')}
            onOpenConfig={() => setView('config')}
            building={building}
          />
        )}

        {view === 'anki' && <AnkiView onOpenMistakes={() => setView('mistakes')} />}

        {view === 'config' && <ConfigView theme={theme} onThemeChange={setTheme} />}

        {view === 'typing' && config && (
          <TypingView
            key={cards[0]?.cardId ?? 'session'}
            cards={cards}
            config={config}
            onComplete={handleTypingComplete}
            onExit={goDesk}
            playAudio={playAudio}
          />
        )}

        {view === 'summary' && config && (
          <SummaryView
            config={config}
            outcomes={outcomes}
            onNewSession={goDesk}
            onOpenMistakes={() => setView('mistakes')}
          />
        )}

        {view === 'mistakes' && <MistakesView onStart={goDesk} onDrill={startDrill} />}
      </main>

      <footer className="kl-shell py-5 text-center text-xs text-[var(--faint)]">
        Runs on this machine. Anki schedules change only when you confirm a review.
      </footer>
    </div>
  );
}
