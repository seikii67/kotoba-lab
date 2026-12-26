import { useCallback, useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { CardOutcome, SessionConfig, SessionReport, StudyCard } from './types';
import { getDeckSource } from './lib/anki';
import { playWordAudio } from './lib/audio';
import { getAllStats } from './lib/db';
import { applyJapaneseFont } from './lib/fonts';
import { loadPrefs } from './lib/storage';
import { buildSessionCards } from './lib/session';
import SetupView from './components/SetupView';
import TypingView from './components/TypingView';
import RatingView from './components/RatingView';
import SummaryView from './components/SummaryView';
import MistakesView from './components/MistakesView';

type View = 'setup' | 'typing' | 'rating' | 'summary' | 'mistakes';
type Theme = 'dark' | 'light';

const THEME_KEY = 'kotoba-lab.theme.v1';

export default function App() {
  const [view, setView] = useState<View>('setup');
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
    applyJapaneseFont(loadPrefs().jpFont);
  }, []);

  const [config, setConfig] = useState<SessionConfig | null>(null);
  const [cards, setCards] = useState<StudyCard[]>([]);
  const [outcomes, setOutcomes] = useState<CardOutcome[]>([]);
  const [report, setReport] = useState<SessionReport | null>(null);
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
      setReport(null);
      setView('typing');
      return null;
    } catch (cause) {
      return cause instanceof Error ? cause.message : 'Could not build a session. Check Anki and try again.';
    } finally {
      setBuilding(false);
    }
  }, []);

  const handleTypingComplete = useCallback(
    (nextOutcomes: CardOutcome[]) => {
      if (!config) return;
      setOutcomes(nextOutcomes);
      if (config.mode === 'practice') {
        setReport({ outcomes: nextOutcomes, ratings: {}, send: null });
        setView('summary');
      } else {
        setView('rating');
      }
    },
    [config],
  );

  const handleRatingComplete = useCallback((nextReport: SessionReport) => {
    setReport(nextReport);
    setView('summary');
  }, []);

  const goDesk = useCallback(() => {
    setView('setup');
    setReport(null);
    setOutcomes([]);
  }, []);

  const inSession = view === 'typing' || view === 'rating';

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--bg)]">
        <div className="kl-shell flex h-14 items-center justify-between gap-4">
          <button
            type="button"
            className="flex items-center gap-2.5 rounded-lg text-left"
            onClick={inSession ? undefined : goDesk}
            disabled={inSession}
            aria-label="Kotoba Lab — study desk"
          >
            <span className="font-jp-sans flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--text)] text-base font-semibold text-[var(--bg)]">
              言
            </span>
            <span className="text-sm font-semibold tracking-tight">Kotoba Lab</span>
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
              <nav className="flex items-center gap-1" aria-label="Main">
                <button
                  type="button"
                  className="kl-nav-btn"
                  aria-current={view === 'mistakes' ? undefined : 'page'}
                  onClick={goDesk}
                >
                  Study
                </button>
                <button
                  type="button"
                  className="kl-nav-btn"
                  aria-current={view === 'mistakes' ? 'page' : undefined}
                  onClick={() => setView('mistakes')}
                >
                  Mistakes
                </button>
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
        {view === 'setup' && <SetupView onStart={startSession} onOpenMistakes={() => setView('mistakes')} building={building} />}

        {view === 'typing' && config && (
          <TypingView
            key={cards[0]?.cardId ?? 'session'}
            cards={cards}
            mode={config.mode}
            difficulty={config.difficulty}
            soundEnabled={config.soundEnabled}
            soundProfile={config.soundProfile}
            autoRevealAfter={config.autoRevealAfter}
            autoNextDelayMs={config.autoNextDelayMs}
            autoPlayAudio={config.autoPlayAudio}
            onComplete={handleTypingComplete}
            onExit={goDesk}
            playAudio={(files: string[], fallbackText?: string) => playAudio(files, fallbackText)}
          />
        )}

        {view === 'rating' && config && (
          <RatingView config={config} outcomes={outcomes} onComplete={handleRatingComplete} onExit={goDesk} />
        )}

        {view === 'summary' && config && report && (
          <SummaryView
            config={config}
            report={report}
            onNewSession={goDesk}
            onOpenMistakes={() => setView('mistakes')}
          />
        )}

        {view === 'mistakes' && <MistakesView onStart={goDesk} />}
      </main>

      <footer className="kl-shell py-5 text-center text-xs text-[var(--faint)]">
        Runs on this machine. Anki schedules change only when you confirm a review.
      </footer>
    </div>
  );
}
