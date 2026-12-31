import type { CardKind, CardOutcome, SessionConfig, StudyCard } from './types';
import { getDeckSource } from './lib/anki';
import { playWordAudio } from './lib/audio';
import { getAllStats } from './lib/db';
import { buildSessionCards, filterDrillCardsForBackend } from './lib/session';
import { appendDailyLog, loadFullPrefs, loadSavedMappings, onProfileChange } from './lib/storage';
import { MOCK_DECK_NAME } from './data/mockDeck';
import { applyAppearance } from './fork/appearance';
import { byId, errorMessage, type AppContext, type AppTab, type AppView, type ViewHandle } from './fork/helpers';
import { mountAnki } from './fork/anki';
import { mountConfig } from './fork/config';
import { mountMistakes } from './fork/mistakes';
import { initPalette } from './fork/palette';
import { initProfileUI } from './fork/profile';
import { mountProgress } from './fork/progress';
import { mountSummary } from './fork/summary';
import { initThemePicker } from './fork/themePicker';
import { mountType, setTypeBuilding } from './fork/type';
import { mountTyping } from './fork/typing';

type MainTab = AppTab;

const TABS: MainTab[] = ['type', 'anki', 'mistakes', 'progress', 'config'];

let main: HTMLElement;
let brandButton: HTMLButtonElement | null = null;
let navButtons: HTMLButtonElement[] = [];
let paletteTrigger: HTMLButtonElement | null = null;
let themeButton: HTMLButtonElement | null = null;
let profileButton: HTMLButtonElement | null = null;
let footerThemeButton: HTMLButtonElement | null = null;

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
  const activeTab: MainTab = view === 'summary' ? 'type' : view === 'typing' ? 'type' : view;

  for (const button of navButtons) {
    const active = button.dataset.nav === activeTab && !inSession;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
    button.disabled = inSession;
  }
  if (brandButton) brandButton.disabled = inSession;
  if (paletteTrigger) paletteTrigger.disabled = inSession;
  if (themeButton) themeButton.disabled = inSession;
  if (profileButton) profileButton.disabled = inSession;
  if (footerThemeButton) footerThemeButton.disabled = inSession;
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
  } else if (view === 'progress') {
    currentHandle = mountProgress(main, context);
  } else if (view === 'config') {
    currentHandle = mountConfig(main);
  } else {
    currentHandle = mountType(main, context);
  }
}

/** Re-render the current non-session view in place (keeps scroll position). */
function refreshCurrentView(): void {
  if (view === 'typing' || view === 'summary') return;
  destroyCurrentView();
  renderCurrentView();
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

function isMainTab(value: string | undefined): value is MainTab {
  return value !== undefined && (TABS as string[]).includes(value);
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
    difficulty: prefs.difficulty,
    cardType: firstKind,
    soundEnabled: false,
    soundProfile: 'auto',
    autoRevealAfter: 0,
    autoNextDelayMs: 0,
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
  paletteTrigger = document.querySelector<HTMLButtonElement>('#palette-trigger');
  themeButton = document.querySelector<HTMLButtonElement>('#theme-btn');
  profileButton = document.querySelector<HTMLButtonElement>('#profile-btn');
  footerThemeButton = document.querySelector<HTMLButtonElement>('#footer-theme-btn');

  initThemePicker();
  initProfileUI();
  initPalette({ go, refresh: refreshCurrentView });

  brandButton?.addEventListener('click', () => {
    if (view === 'typing') return;
    go('type');
  });
  for (const button of navButtons) {
    button.addEventListener('click', () => {
      if (view === 'typing') return;
      const target = button.dataset.nav;
      if (isMainTab(target)) go(target);
    });
  }

  onProfileChange(() => {
    if (view === 'type' || view === 'anki' || view === 'mistakes' || view === 'progress') refreshCurrentView();
  });

  view = 'type';
  updateChrome();
  renderCurrentView();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
