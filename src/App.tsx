import { useCallback, useState } from 'react';
import { BookMarked, GraduationCap, Keyboard } from 'lucide-react';
import type { CardOutcome, SessionConfig, SessionReport, StudyCard } from './types';
import { getDeckSource } from './lib/anki';
import { getAllStats } from './lib/db';
import { buildSessionCards } from './lib/session';
import SetupView from './components/SetupView';
import TypingView from './components/TypingView';
import RatingView from './components/RatingView';
import SummaryView from './components/SummaryView';
import MistakesView from './components/MistakesView';

type View = 'setup' | 'typing' | 'rating' | 'summary' | 'mistakes';

export default function App() {
  const [view, setView] = useState<View>('setup');
  const [config, setConfig] = useState<SessionConfig | null>(null);
  const [cards, setCards] = useState<StudyCard[]>([]);
  const [outcomes, setOutcomes] = useState<CardOutcome[]>([]);
  const [report, setReport] = useState<SessionReport | null>(null);
  const [building, setBuilding] = useState(false);

  const startSession = useCallback(async (nextConfig: SessionConfig): Promise<string | null> => {
    setBuilding(true);
    try {
      const stats = await getAllStats().catch(() => []);
      const source = getDeckSource(nextConfig.backend);
      const built = await buildSessionCards(source, nextConfig, stats);
      if (built.length === 0) {
        return 'No typable kanji cards in this pool. A card needs a kanji prompt and a reading or furigana field that parses as kana. Try another pool, check the field mapping, or pick the whole deck.';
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
  const activeNav: 'desk' | 'mistakes' | null = view === 'mistakes' ? 'mistakes' : inSession ? null : 'desk';

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-[var(--border)] bg-[rgba(9,16,14,0.55)] backdrop-blur-md">
        <div className="kl-shell flex h-16 items-center justify-between gap-4">
          <button
            type="button"
            className="flex items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            onClick={inSession ? undefined : goDesk}
            disabled={inSession}
            aria-label="Kotoba Lab"
          >
            <span className="font-jp flex h-9 w-9 items-center justify-center rounded-xl border border-[rgba(240,182,125,0.35)] bg-[rgba(240,182,125,0.12)] text-lg font-semibold text-[var(--accent-strong)]">
              言
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-[var(--text)]">Kotoba Lab</span>
              <span className="hidden text-[11px] text-[var(--faint)] sm:block">Reading practice for your Anki decks</span>
            </span>
          </button>

          {inSession && config ? (
            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden max-w-[14rem] truncate text-xs text-[var(--muted)] sm:inline">
                {config.deckName}
              </span>
              <span className={`kl-chip shrink-0 ${config.mode === 'review' ? 'kl-chip-warn' : 'kl-chip-info'}`}>
                {config.mode === 'review' ? <GraduationCap size={12} /> : <Keyboard size={12} />}
                {config.mode === 'review' ? 'Review' : 'Practice'}
              </span>
            </div>
          ) : (
            <nav className="flex items-center gap-1.5" aria-label="Main">
              <button
                type="button"
                className={`kl-btn !px-3 !py-2 text-xs ${activeNav === 'desk' ? 'kl-btn-primary' : 'kl-btn-ghost'}`}
                aria-current={activeNav === 'desk' ? 'page' : undefined}
                onClick={goDesk}
              >
                Study desk
              </button>
              <button
                type="button"
                className={`kl-btn !px-3 !py-2 text-xs ${activeNav === 'mistakes' ? 'kl-btn-primary' : 'kl-btn-ghost'}`}
                aria-current={activeNav === 'mistakes' ? 'page' : undefined}
                onClick={() => setView('mistakes')}
              >
                <BookMarked size={14} />
                Mistake book
              </button>
            </nav>
          )}
        </div>
      </header>

      <main className="flex-1">
        {view === 'setup' && <SetupView onStart={startSession} onOpenMistakes={() => setView('mistakes')} building={building} />}

        {view === 'typing' && config && (
          <TypingView
            key={cards[0]?.cardId ?? 'session'}
            cards={cards}
            mode={config.mode}
            onComplete={handleTypingComplete}
            onExit={goDesk}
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

        {view === 'mistakes' && <MistakesView onBack={goDesk} onStart={goDesk} />}
      </main>

      <footer className="kl-shell pb-6 pt-2 text-center text-[11px] leading-relaxed text-[var(--faint)]">
        Kotoba Lab runs on your machine. Anki schedules only change when you confirm a review.
      </footer>
    </div>
  );
}
