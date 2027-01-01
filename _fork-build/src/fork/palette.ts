import type { CardKind, CardSource, OrderMode } from '../types';
import {
  COUNT_CHOICES,
  DIFFICULTY_CHOICES,
  MISTAKE_THRESHOLD_LIMITS,
  getProfilesState,
  loadFullPrefs,
  switchProfile,
  updatePrefs,
} from '../lib/storage';
import {
  FONT_GROUPS,
  SOUND_GROUPS,
  THEME_GROUPS,
  getAppearance,
  resetAppearance,
  themeName,
  updateAppearance,
  type OptionGroup,
} from './appearance';
import { esc, icon } from './helpers';
import { openProfileModal } from './profile';

export type PaletteTab = 'type' | 'anki' | 'mistakes' | 'progress' | 'config';

export interface PaletteOptions {
  go: (view: PaletteTab) => void;
  refresh: () => void;
}

interface Command {
  id: string;
  group: string;
  label: string;
  hint?: string;
  keywords?: string;
  active?: boolean;
  run: () => void;
}

interface FlatOption {
  value: string;
  label: string;
  group: string;
}

const GROUP_ORDER = [
  'Pages',
  'Theme',
  'Card type',
  'Difficulty',
  'Pool',
  'Order',
  'Count',
  'Font',
  'Sound',
  'Input box',
  'Spacing',
  'Reset',
  'Profile',
];

function flatOptions(groups: OptionGroup[]): FlatOption[] {
  return groups.flatMap((group) => group.options.map((option) => ({ ...option, group: group.label })));
}

function matches(command: Command, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const haystack = `${command.label} ${command.group} ${command.hint ?? ''} ${command.keywords ?? ''}`.toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

export function initPalette(options: PaletteOptions): void {
  const { go, refresh } = options;

  const overlay = document.createElement('div');
  overlay.className = 'kl-palette-backdrop';
  overlay.id = 'palette-overlay';
  overlay.hidden = true;
  overlay.innerHTML = `<div class="kl-palette" role="dialog" aria-modal="true" aria-label="Search settings and pages">
    <div class="kl-palette-search">
      ${icon('search', 16)}
      <input id="palette-input" class="kl-palette-input" type="text" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list" aria-label="Search settings, themes and pages" placeholder="Search settings, themes, pages…" autocomplete="off" autocapitalize="off" spellcheck="false" />
      <kbd class="kl-palette-esc">Esc</kbd>
    </div>
    <div class="kl-palette-list" id="palette-list" role="listbox" aria-label="Results"></div>
    <div class="kl-palette-foot" aria-hidden="true">
      <span><kbd class="kl-kbd">↑</kbd><kbd class="kl-kbd">↓</kbd> move</span>
      <span><kbd class="kl-kbd">Enter</kbd> select</span>
      <span><kbd class="kl-kbd">Esc</kbd> close</span>
    </div>
  </div>`;
  document.body.appendChild(overlay);

  const panel = overlay.querySelector<HTMLElement>('.kl-palette') as HTMLElement;
  const input = overlay.querySelector<HTMLInputElement>('#palette-input') as HTMLInputElement;
  const list = overlay.querySelector<HTMLElement>('#palette-list') as HTMLElement;
  const trigger = document.querySelector<HTMLButtonElement>('#palette-trigger');

  let visible: Command[] = [];
  let selectedIndex = 0;
  let opener: HTMLElement | null = null;

  function open(): void {
    if (!overlay.hidden) return;
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : trigger;
    input.value = '';
    overlay.hidden = false;
    document.body.classList.add('palette-open');
    renderList();
    window.setTimeout(() => {
      if (overlay.hidden) return;
      input.focus({ preventScroll: true });
    }, 0);
  }

  function close(returnFocus: boolean): void {
    if (overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove('palette-open');
    if (returnFocus) opener?.focus({ preventScroll: true });
    opener = null;
  }

  function buildCommands(): Command[] {
    const prefs = loadFullPrefs();
    const appearance = getAppearance();
    const profiles = getProfilesState();

    const pages: Command[] = [
      { id: 'page-type', group: 'Pages', label: 'Type', hint: 'Live typing board', keywords: 'home study start board', run: () => go('type') },
      { id: 'page-anki', group: 'Pages', label: 'Anki deck & fields', hint: 'Decks and mapping', keywords: 'deck connect collection mapping', run: () => go('anki') },
      { id: 'page-mistakes', group: 'Pages', label: 'Mistake book', hint: prefs.mistakeThreshold === null ? 'Mistake Book is off' : `Words at ${prefs.mistakeThreshold}+ misses`, keywords: 'review errors wrong threshold', run: () => go('mistakes') },
      { id: 'page-progress', group: 'Pages', label: 'Progress', hint: 'Heatmap and history', keywords: 'stats streak heatmap history', run: () => go('progress') },
      { id: 'page-config', group: 'Pages', label: 'Config', hint: 'Text, theme, difficulty and threshold', keywords: 'settings options appearance difficulty threshold', run: () => go('config') },
    ];

    const themes: Command[] = flatOptions(THEME_GROUPS).map((option) => ({
      id: `theme-${option.value}`,
      group: 'Theme',
      label: themeName(option.value),
      hint: option.group,
      keywords: `theme color colour ${option.label}`,
      active: appearance.theme === option.value,
      run: () => {
        updateAppearance({ theme: option.value });
        refresh();
      },
    }));

    const cardTypes: { value: CardKind; label: string; hint: string }[] = [
      { value: 'word', label: 'Word', hint: 'Type each vocabulary reading' },
      { value: 'sentence', label: 'Sentence', hint: 'Type the whole sentence reading' },
    ];
    const cardTypeCommands: Command[] = cardTypes.map((option) => ({
      id: `card-type-${option.value}`,
      group: 'Card type',
      label: option.label,
      hint: option.hint,
      keywords: 'card type kanji sentence vocab',
      active: prefs.cardType === option.value,
      run: () => {
        updatePrefs({ cardType: option.value });
        refresh();
      },
    }));

    const difficultyCommands: Command[] = DIFFICULTY_CHOICES.map((option) => ({
      id: `difficulty-${option.value}`,
      group: 'Difficulty',
      label: option.label,
      hint: option.hint,
      keywords: `difficulty mode normal expert master accuracy fail ${option.value}`,
      active: prefs.difficulty === option.value,
      run: () => {
        updatePrefs({ difficulty: option.value });
        refresh();
      },
    }));

    const pools: { value: CardSource; label: string }[] = [
      { value: 'whole', label: 'Whole deck' },
      { value: 'due-today', label: 'Due today' },
      { value: 'due-tomorrow', label: 'Due tomorrow' },
    ];
    const poolCommands: Command[] = pools.map((option) => ({
      id: `pool-${option.value}`,
      group: 'Pool',
      label: option.label,
      hint: 'Card pool',
      keywords: 'cards source due deck',
      active: prefs.source === option.value,
      run: () => {
        updatePrefs({ source: option.value });
        refresh();
      },
    }));

    const orders: { value: OrderMode; label: string }[] = [
      { value: 'weak-first', label: 'Weak first' },
      { value: 'shuffle', label: 'Shuffle' },
      { value: 'deck-order', label: 'Deck order' },
    ];
    const orderCommands: Command[] = orders.map((option) => ({
      id: `order-${option.value}`,
      group: 'Order',
      label: option.label,
      hint: 'Card order',
      keywords: 'sort order random',
      active: prefs.order === option.value,
      run: () => {
        updatePrefs({ order: option.value });
        refresh();
      },
    }));

    const countChoices = COUNT_CHOICES as readonly number[];
    const countCommands: Command[] = [
      ...countChoices.map((value) => ({
        id: `count-${value}`,
        group: 'Count',
        label: `${value} cards`,
        hint: 'How many cards to load',
        keywords: 'how many cards count size session',
        active: prefs.count === value,
        run: () => {
          updatePrefs({ count: value });
          refresh();
        },
      })),
      {
        id: 'count-max',
        group: 'Count',
        label: 'Max (all cards)',
        hint: 'Load the whole selected pool',
        keywords: 'how many cards count size max all whole pool',
        active: prefs.count === 0,
        run: () => {
          updatePrefs({ count: 0 });
          refresh();
        },
      },
    ];

    const fontCommands: Command[] = flatOptions(FONT_GROUPS).map((option) => ({
      id: `font-${option.value}`,
      group: 'Font',
      label: option.label,
      hint: option.group,
      keywords: `japanese font typeface ${option.value}`,
      active: appearance.font === option.value,
      run: () => {
        updateAppearance({ font: option.value });
        refresh();
      },
    }));

    const soundCommands: Command[] = [
      {
        id: 'sound-on',
        group: 'Sound',
        label: 'Sound on',
        hint: 'Keystroke sound',
        keywords: 'audio keystroke keys',
        active: appearance.soundOn,
        run: () => {
          updateAppearance({ soundOn: true });
          refresh();
        },
      },
      {
        id: 'sound-off',
        group: 'Sound',
        label: 'Sound off',
        hint: 'Keystroke sound',
        keywords: 'mute quiet audio keystroke keys',
        active: !appearance.soundOn,
        run: () => {
          updateAppearance({ soundOn: false });
          refresh();
        },
      },
      ...flatOptions(SOUND_GROUPS).map((option) => ({
        id: `sound-${option.value}`,
        group: 'Sound',
        label: option.label,
        hint: option.group,
        keywords: `sound tone keystroke ${option.value}`,
        active: appearance.soundOn && appearance.sound === option.value,
        run: () => {
          updateAppearance({ sound: option.value, soundOn: true });
          refresh();
        },
      })),
    ];

    const inputCommands: Command[] = [
      {
        id: 'input-show',
        group: 'Input box',
        label: 'Show live input box',
        hint: 'Typing card',
        keywords: 'live input box show visible',
        active: !appearance.inputBoxHidden,
        run: () => {
          updateAppearance({ inputBoxHidden: false });
          refresh();
        },
      },
      {
        id: 'input-hide',
        group: 'Input box',
        label: 'Hide live input box',
        hint: 'Typing card',
        keywords: 'live input box hide clean',
        active: appearance.inputBoxHidden,
        run: () => {
          updateAppearance({ inputBoxHidden: true });
          refresh();
        },
      },
    ];

    const spacingCommands: Command[] = [
      {
        id: 'spacing-normal',
        group: 'Spacing',
        label: 'Normal word spacing',
        hint: 'Word spacing',
        keywords: 'spaces gap layout',
        active: !appearance.tightSpacing,
        run: () => {
          updateAppearance({ tightSpacing: false });
          refresh();
        },
      },
      {
        id: 'spacing-tight',
        group: 'Spacing',
        label: 'No spaces between words',
        hint: 'Word spacing',
        keywords: 'tight spaces gap layout',
        active: appearance.tightSpacing,
        run: () => {
          updateAppearance({ tightSpacing: true });
          refresh();
        },
      },
    ];

    const resetCommands: Command[] = [
      {
        id: 'reset-appearance',
        group: 'Reset',
        label: 'Reset appearance to defaults',
        hint: 'Theme, font, sizes, spacing, sound',
        keywords: 'restore default appearance config',
        run: () => {
          resetAppearance();
          refresh();
        },
      },
      {
        id: 'reset-threshold',
        group: 'Reset',
        label: `Reset Mistake Book threshold (${MISTAKE_THRESHOLD_LIMITS.default} misses)`,
        hint: 'Mistake Book threshold',
        keywords: 'restore default threshold mistakes mistake book',
        run: () => {
          updatePrefs({ mistakeThreshold: MISTAKE_THRESHOLD_LIMITS.default });
          refresh();
        },
      },
      {
        id: 'reset-difficulty',
        group: 'Reset',
        label: 'Reset difficulty (Normal)',
        hint: 'Difficulty',
        keywords: 'restore default difficulty normal expert master',
        run: () => {
          updatePrefs({ difficulty: 'normal' });
          refresh();
        },
      },
      {
        id: 'reset-all',
        group: 'Reset',
        label: 'Reset all settings to defaults',
        hint: 'Appearance, difficulty and Mistake Book threshold',
        keywords: 'restore default everything config',
        run: () => {
          resetAppearance();
          updatePrefs({
            mistakeThreshold: MISTAKE_THRESHOLD_LIMITS.default,
            difficulty: 'normal',
          });
          refresh();
        },
      },
    ];

    const profileCommands: Command[] = [
      {
        id: 'profile-manage',
        group: 'Profile',
        label: 'Manage profiles…',
        hint: 'Sign in or switch',
        keywords: 'account user login sign in local',
        run: () => {
          openProfileModal();
        },
      },
    ];
    for (const profile of profiles.profiles) {
      const active = profile.id === profiles.activeId;
      profileCommands.push({
        id: `profile-${profile.id}`,
        group: 'Profile',
        label: active ? `${profile.name} (current)` : `Switch to ${profile.name}`,
        hint: profile.googleSub ? `Google account${profile.email ? ` · ${profile.email}` : ''}` : 'Local profile',
        keywords: 'account user profile switch sign in google',
        active,
        run: () => {
          if (!active) switchProfile(profile.id);
        },
      });
    }

    return [
      ...pages,
      ...themes,
      ...cardTypeCommands,
      ...difficultyCommands,
      ...poolCommands,
      ...orderCommands,
      ...countCommands,
      ...fontCommands,
      ...soundCommands,
      ...inputCommands,
      ...spacingCommands,
      ...resetCommands,
      ...profileCommands,
    ];
  }

  function renderList(): void {
    const terms = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    visible = buildCommands().filter((command) => matches(command, terms));
    selectedIndex = visible.length > 0 ? Math.min(Math.max(0, selectedIndex), visible.length - 1) : -1;

    if (visible.length === 0) {
      list.innerHTML = `<p class="kl-palette-empty" role="status">No settings match “${esc(input.value.trim())}”.</p>`;
      input.removeAttribute('aria-activedescendant');
      input.setAttribute('aria-expanded', 'false');
      return;
    }
    input.setAttribute('aria-expanded', 'true');

    const grouped = new Map<string, { command: Command; index: number }[]>();
    visible.forEach((command, index) => {
      const bucket = grouped.get(command.group);
      if (bucket) bucket.push({ command, index });
      else grouped.set(command.group, [{ command, index }]);
    });

    const groupNames = [...grouped.keys()].sort((a, b) => GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b));

    let groupCounter = 0;
    list.innerHTML = groupNames
      .map((groupName) => {
        const gid = `pal-group-${groupCounter++}`;
        const items = grouped.get(groupName)!;
        return `<div class="kl-palette-group" role="group" aria-labelledby="${gid}">
          <div class="kl-palette-group-label" id="${gid}" role="presentation">${esc(groupName)}</div>
          ${items
            .map(
              ({ command, index }) => `<div class="kl-palette-option" role="option" id="pal-opt-${index}" data-index="${index}" aria-selected="${index === selectedIndex}">
                <span class="kl-palette-option-label">${esc(command.label)}</span>
                <span class="kl-palette-option-meta">
                  ${command.hint ? `<span class="kl-palette-option-hint">${esc(command.hint)}</span>` : ''}
                  <span class="kl-palette-option-check" aria-hidden="true">${command.active ? icon('check', 14) : ''}</span>
                </span>
              </div>`,
            )
            .join('')}
        </div>`;
      })
      .join('');

    applySelection(false);
  }

  function applySelection(scroll: boolean): void {
    list.querySelectorAll<HTMLElement>('.kl-palette-option').forEach((element) => {
      const index = Number(element.dataset.index);
      const selected = index === selectedIndex;
      element.setAttribute('aria-selected', String(selected));
      element.classList.toggle('is-selected', selected);
      if (selected) {
        input.setAttribute('aria-activedescendant', element.id);
        if (scroll) element.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function move(delta: number): void {
    if (visible.length === 0) return;
    selectedIndex = (selectedIndex + delta + visible.length) % visible.length;
    applySelection(true);
  }

  function runSelected(): void {
    if (visible.length === 0 || selectedIndex < 0) return;
    const command = visible[selectedIndex];
    if (!command) return;
    close(false);
    command.run();
  }

  input.addEventListener('input', () => {
    selectedIndex = 0;
    renderList();
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      move(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      move(-1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      runSelected();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === 'Tab') {
      event.preventDefault();
    }
  });

  overlay.addEventListener('mousedown', (event) => {
    if (event.target === overlay) {
      event.preventDefault();
      close(true);
    }
  });

  list.addEventListener('mousemove', (event) => {
    const target = event.target as Element | null;
    const option = target?.closest<HTMLElement>('.kl-palette-option');
    if (!option) return;
    const index = Number(option.dataset.index);
    if (Number.isInteger(index) && index !== selectedIndex) {
      selectedIndex = index;
      applySelection(false);
    }
  });

  list.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    const option = target?.closest<HTMLElement>('.kl-palette-option');
    if (!option) return;
    const index = Number(option.dataset.index);
    if (!Number.isInteger(index)) return;
    selectedIndex = index;
    runSelected();
  });

  // Keep focus on the search box while clicking options or empty space.
  panel.addEventListener('mousedown', (event) => {
    const target = event.target as Element | null;
    if (target && target.closest('.kl-palette-option')) event.preventDefault();
  });

  trigger?.addEventListener('click', () => {
    if (overlay.hidden) open();
    else close(true);
  });

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || event.altKey) return;
      const profileModal = document.getElementById('profile-modal');
      if (profileModal && !profileModal.hidden) return;
      event.preventDefault();
      event.stopPropagation();
      if (overlay.hidden) open();
      else close(true);
    },
    true,
  );
}
