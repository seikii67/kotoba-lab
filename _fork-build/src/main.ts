import type { SessionConfig, SessionSummaryData } from './types';
import { appendDailyLog, onProfileChange } from './lib/storage';
import { applyAppearance } from './fork/appearance';
import { byId, initHelpTips, type AppContext, type AppTab, type AppView, type ViewHandle } from './fork/helpers';
import { mountAnki } from './fork/anki';
import { mountConfig } from './fork/config';
import { mountMistakes } from './fork/mistakes';
import { initPalette } from './fork/palette';
import { initProfileUI } from './fork/profile';
import { mountProgress } from './fork/progress';
import { mountSummary } from './fork/summary';
import { initThemePicker } from './fork/themePicker';
import { mountType } from './fork/type';

type MainTab = AppTab;

const TABS: MainTab[] = ['type', 'anki', 'mistakes', 'progress', 'config'];

let main: HTMLElement;
let brandButton: HTMLButtonElement | null = null;
let navButtons: HTMLButtonElement[] = [];
let paletteTrigger: HTMLButtonElement | null = null;
let profileButton: HTMLButtonElement | null = null;
let footerThemeButton: HTMLButtonElement | null = null;

let view: AppView = 'type';
let currentHandle: ViewHandle | null = null;
let summaryRecord: { config: SessionConfig; summary: SessionSummaryData } | null = null;

const context: AppContext = {
  go: (next) => go(next),
  finishSession: (summary, config) => handleSessionFinish(summary, config),
};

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
  const activeTab: MainTab = view === 'summary' ? 'type' : view;
  for (const button of navButtons) {
    const active = button.dataset.nav === activeTab;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
}

function animateViewEntry(): void {
  const child = main.firstElementChild;
  if (!(child instanceof HTMLElement)) return;
  child.classList.remove('animate-in');
  void child.offsetWidth;
  child.classList.add('animate-in');
}

function renderCurrentView(): void {
  currentHandle = null;

  if (view === 'summary') {
    if (!summaryRecord) {
      view = 'type';
      updateChrome();
    } else {
      const record = summaryRecord;
      currentHandle = mountSummary(main, {
        summary: record.summary,
        config: record.config,
        onBackToTyping: () => showView('type'),
        onOpenMistakes: () => go('mistakes'),
      });
      return;
    }
  }

  if (view === 'anki') {
    currentHandle = mountAnki(main);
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

/** Re-render the current non-board view in place (keeps scroll position). */
function refreshCurrentView(): void {
  if (view === 'type' || view === 'summary') return;
  destroyCurrentView();
  renderCurrentView();
}

function showView(next: AppView): void {
  destroyCurrentView();
  view = next;
  window.scrollTo(0, 0);
  updateChrome();
  renderCurrentView();
  animateViewEntry();
}

function go(next: MainTab): void {
  if (view === 'type' && next === 'type') return;
  showView(next);
}

function isMainTab(value: string | undefined): value is MainTab {
  return value !== undefined && (TABS as string[]).includes(value);
}

function handleSessionFinish(summary: SessionSummaryData, config: SessionConfig): void {
  if (summary.wordsTyped > 0) {
    const cleanOutcomes = summary.outcomes.filter((outcome) => outcome.firstTry === 'correct');
    const avgCleanMs =
      cleanOutcomes.length > 0
        ? cleanOutcomes.reduce((sum, outcome) => sum + outcome.elapsedMs, 0) / cleanOutcomes.length
        : 0;
    appendDailyLog({
      at: Date.now(),
      deckName: config.mistakeBook ? 'Mistake Book' : config.deckName,
      wordsTyped: summary.wordsTyped,
      total: summary.unique,
      clean: summary.clean,
      misses: summary.misses,
      typos: 0,
      avgCleanMs,
    });
  }
  summaryRecord = { config, summary };
  showView('summary');
}

function init(): void {
  applyAppearance();
  main = byId<HTMLElement>(document, 'main');
  brandButton = document.querySelector<HTMLButtonElement>('[data-brand]');
  navButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-nav]'));
  paletteTrigger = document.querySelector<HTMLButtonElement>('#palette-trigger');
  profileButton = document.querySelector<HTMLButtonElement>('#profile-btn');
  footerThemeButton = document.querySelector<HTMLButtonElement>('#footer-theme-btn');

  initHelpTips();
  initThemePicker();
  initProfileUI();
  initPalette({ go, refresh: refreshCurrentView });

  brandButton?.addEventListener('click', () => {
    go('type');
  });
  for (const button of navButtons) {
    button.addEventListener('click', () => {
      const target = button.dataset.nav;
      if (isMainTab(target)) go(target);
    });
  }

  onProfileChange(() => {
    if (view === 'type' || view === 'summary') showView('type');
    else refreshCurrentView();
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
