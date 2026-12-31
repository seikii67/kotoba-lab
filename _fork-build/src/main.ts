import type { CardKind, CardOutcome, SessionConfig, StudyCard } from './types';
import { getDeckSource } from './lib/anki';
import { playWordAudio } from './lib/audio';
import { getAllStats } from './lib/db';
import { buildSessionCards, filterDrillCardsForBackend } from './lib/session';
import { appendDailyLog, loadFullPrefs, loadSavedMappings } from './lib/storage';
import { MOCK_DECK_NAME } from './data/mockDeck';
import { applyAppearance } from './fork/appearance';
import { byId, errorMessage, type AppContext, type AppView, type ViewHandle } from './fork/helpers';
import { mountAnki } from './fork/anki';
import { mountConfig } from './fork/config';
import { mountMistakes } from './fork/mistakes';
import { mountSummary } from './fork/summary';
import { mountType, setTypeBuilding } from './fork/type';
import { mountTyping } from './fork/typing';

type MainTab = 'type' | 'anki' | 'mistakes' | 'config';

let main: HTMLElement;
let brandButton: HTMLButtonElement | null = null;
let navButtons: HTMLButtonElement[] = [];

let view: AppView = 'type';
let currentHandle: ViewHandle | null = null;
let currentConfig: SessionConfig | null = null;
let currentCards: StudyCard[] = [];
let currentOutcomes: CardOutcome[] = [];

const context: AppContext = {
  go: (next) => go(next),
  startSession: (config) => startSession(config),
  startDrill: (cards) => startDrill(cards),
  playAudio: (files, fallbackText) => playAudio(files, fallbackText),
};

function playAudio(files: string[], fallbackText?: string): Promise<void> {
  if (!currentConfig) return Promise.resolve();
  return playWordAudio(currentConfig.backend, files, fallbackText);
}

function destroyCurrentView(): void {
  if (currentHandle?.destroy) {
    try {
      currentHandle.destroy();
    } catch (error) {
      console.error('View cleanup failed', error);
    }
  }
  currentHandle = null;
  main.innerHTML = '';
}

function updateChrome(): void {
  const inSession = view === 'typing';
  document.body.classList.toggle('typing-focus', inSession);
  const activeTab: MainTab = view === 'summary' ? 'type' : view;

  for (const button of navButtons) {
    const active = button.dataset.nav === activeTab && !inSession;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
    button.disabled = inSession;
  }
  if (brandButton) brandButton.disabled = inSession;
}

function renderCurrentView(): void {
  currentHandle = null;

  if (view === 'typing') {
    if (!currentConfig) {
      view = 'type';
      updateChrome();
      currentHandle = mountType(main, context);
      return;
    }
    const config = currentConfig;
    currentHandle = mountTyping(main, {
      cards: currentCards,
      config,
      playAudio,
      onComplete: handleTypingComplete,
      onExit: goDesk,
    });
    return;
  }

  if (view === 'summary') {
    if (!currentConfig) {
      view = 'type';
      updateChrome();
      currentHandle = mountType(main, context);
      return;
    }
    currentHandle = mountSummary(main, {
      config: currentConfig,
      outcomes: currentOutcomes,
      onNewSession: goDesk,
      onOpenMistakes: () => go('mistakes'),
    });
    return;
  }

  if (view === 'anki') {
    currentHandle = mountAnki(main, context);
  } else if (view === 'mistakes') {
    currentHandle = mountMistakes(main, context);
  } else if (view === 'config') {
    currentHandle = mountConfig(main);
  } else {
    currentHandle = mountType(main, context);
  }
}

function showView(next: AppView): void {
  destroyCurrentView();
  view = next;
  window.scrollTo(0, 0);
  updateChrome();
  renderCurrentView();
}

function go(next: MainTab): void {
  if (view === 'typing') return;
  showView(next);
}

function goDesk(): void {
  currentOutcomes = [];
  showView('type');
}

async function startSession(nextConfig: SessionConfig): Promise<string | null> {
  setTypeBuilding(true);
  try {
    const stats = await getAllStats().catch(() => []);
    const source = getDeckSource(nextConfig.backend);
    const built = await buildSessionCards(source, nextConfig, stats);
    if (built.length === 0) {
      return nextConfig.cardType === 'sentence'
        ? 'No typable sentences in this pool. Check the sentence field in Field mapping, try another pool, or pick the whole deck.'
        : 'No typable kanji cards in this pool. A card needs a kanji prompt and a reading or furigana field that parses as kana. Try another pool, check the field mapping, or pick the whole deck.';
    }
    currentConfig = nextConfig;
    currentCards = built;
    currentOutcomes = [];
    showView('typing');
    return null;
  } catch (cause) {
    return errorMessage(cause, 'Could not build a session. Check Anki and try again.');
  } finally {
    setTypeBuilding(false);
  }
}

async function startDrill(drillCards: { cardId: number; kind: CardKind }[]): Promise<string | null> {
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
    deckName: backend === 'mock' ? MOCK_DECK_NAME : prefs.deckName,
    source: prefs.source,
    order: prefs.order,
    count: usableCards.length,
    mode: 'review',
    difficulty: 'normal',
    cardType: firstKind,
    soundEnabled: false,
    soundProfile: 'auto',
    autoRevealAfter: 0,
    autoNextDelayMs: 0,
    autoPlayAudio: prefs.autoPlayAudio,
    retryDelayMs: prefs.retryDelayMin * 60_000,
    drillCardIds: usableCards.map((entry) => entry.cardId),
    drillCardKinds,
    mappings: loadSavedMappings(),
  };
  return startSession(drillConfig);
}

function handleTypingComplete(nextOutcomes: CardOutcome[]): void {
  if (!currentConfig) return;
  const cleanOutcomes = nextOutcomes.filter((outcome) => outcome.firstTry === 'correct');
  const avgCleanMs =
    cleanOutcomes.length > 0
      ? cleanOutcomes.reduce((sum, outcome) => sum + outcome.elapsedMs, 0) / cleanOutcomes.length
      : 0;
  appendDailyLog({
    at: Date.now(),
    deckName: currentConfig.deckName,
    total: nextOutcomes.length,
    clean: cleanOutcomes.length,
    misses: nextOutcomes.filter((outcome) => outcome.firstTry === 'miss').length,
    typos: 0,
    avgCleanMs,
  });
  currentOutcomes = nextOutcomes;
  showView('summary');
}

function init(): void {
  applyAppearance();
  main = byId<HTMLElement>(document, 'main');
  brandButton = document.querySelector<HTMLButtonElement>('[data-brand]');
  navButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-nav]'));

  brandButton?.addEventListener('click', () => {
    if (view === 'typing') return;
    go('type');
  });
  for (const button of navButtons) {
    button.addEventListener('click', () => {
      if (view === 'typing') return;
      const target = button.dataset.nav;
      if (target === 'type' || target === 'anki' || target === 'mistakes' || target === 'config') go(target);
    });
  }

  view = 'type';
  updateChrome();
  renderCurrentView();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
