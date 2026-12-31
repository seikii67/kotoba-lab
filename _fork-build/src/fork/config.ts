import { RETRY_DELAY_LIMITS, loadFullPrefs, updatePrefs, type SavedPrefs } from '../lib/storage';
import {
  FONT_IDS,
  ROW_LIMITS,
  SIZE_LIMITS,
  SOUND_IDS,
  THEME_IDS,
  WORDS_PER_ROW_AUTO,
  formatRem,
  getAppearance,
  onAppearanceChange,
  playKeySound,
  resetAppearance,
  updateAppearance,
  wordsPerRowLabel,
  type AppearanceSettings,
} from './appearance';
import { clamp, esc, icon, type ViewHandle } from './helpers';

type SizeKey = 'main' | 'sub' | 'meaning';

interface OptionGroup {
  label: string;
  options: { value: string; label: string }[];
}

const THEME_GROUPS: OptionGroup[] = [
  {
    label: 'Dark Themes',
    options: [
      { value: 'dark-slate', label: 'Dark Slate (Default)' },
      { value: 'void', label: 'Void (True Black / OLED)' },
      { value: 'carbon', label: 'Carbon (High Contrast)' },
      { value: 'cyberpunk', label: 'Cyberpunk Neon' },
      { value: 'serika', label: 'Serika Dark' },
      { value: 'dracula', label: 'Dracula' },
      { value: 'nord', label: 'Nord' },
      { value: 'tokyo-night', label: 'Tokyo Night' },
      { value: 'gruvbox', label: 'Gruvbox Dark' },
      { value: 'rose-pine', label: 'Rosé Pine' },
      { value: 'monokai', label: 'Monokai Pro' },
      { value: 'one-dark', label: 'One Dark' },
      { value: 'everforest', label: 'Everforest' },
    ],
  },
  {
    label: 'Light Themes',
    options: [
      { value: 'manga-print', label: 'Manga Print (Faded)' },
      { value: 'solarized-light', label: 'Solarized Light' },
      { value: 'github-light', label: 'GitHub Light' },
    ],
  },
];

const FONT_GROUPS: OptionGroup[] = [
  {
    label: 'Standard Styles',
    options: [
      { value: 'font-modern', label: 'Modern Gothic (Default)' },
      { value: 'font-noto', label: 'Noto Sans (Ultra Clean)' },
      { value: 'font-serif', label: 'Traditional Mincho (Kaisei)' },
      { value: 'font-hina', label: 'Delicate Mincho (Hina)' },
    ],
  },
  {
    label: 'Handwriting & Pop',
    options: [
      { value: 'font-brush', label: 'Calligraphy Brush (Yuji)' },
      { value: 'font-yomogi', label: 'Thin Handwriting (Yomogi)' },
      { value: 'font-hachi', label: '80s Gyaru Pop (Hachi Maru)' },
      { value: 'font-mochiy', label: 'Comic Pop Art (Mochiy)' },
      { value: 'font-rounded', label: 'Rounded Pop (Zen Maru)' },
    ],
  },
  {
    label: 'Experimental & Retro',
    options: [
      { value: 'font-pixel', label: 'Retro 8-Bit (DotGothic)' },
      { value: 'font-carved', label: 'Wood Carved (Chokokutai)' },
      { value: 'font-bomb', label: 'Bubble Graffiti (Cherry Bomb)' },
      { value: 'font-zoo', label: 'Abstract Grill (Zen Tokyo Zoo)' },
    ],
  },
];

const SOUND_GROUPS: OptionGroup[] = [
  {
    label: 'Keyboards',
    options: [
      { value: 'click', label: 'Click' },
      { value: 'thock', label: 'Thock (Creams)' },
      { value: 'typewriter', label: 'Typewriter' },
      { value: 'pop', label: 'Pop' },
    ],
  },
  {
    label: 'Game',
    options: [
      { value: 'beep', label: 'Beep' },
      { value: 'osu', label: 'Osu' },
      { value: 'hitmarker', label: 'Hitmarker' },
    ],
  },
  {
    label: 'Tones',
    options: [
      { value: 'sine', label: 'Sine' },
      { value: 'triangle', label: 'Triangle' },
      { value: 'square', label: 'Square' },
      { value: 'sawtooth', label: 'Sawtooth' },
    ],
  },
  {
    label: 'Melodic',
    options: [
      { value: 'pentatonic', label: 'Pentatonic' },
      { value: 'wholetone', label: 'Whole Tone' },
    ],
  },
];

const SIZE_ROWS: {
  key: SizeKey;
  id: string;
  label: string;
  hint: string;
  limits: { min: number; max: number; step: number };
}[] = [
  {
    key: 'main',
    id: 'size-main',
    label: 'Main expression (kanji prompt)',
    hint: 'The big word on word cards. Sentence cards keep a responsive sentence prompt instead.',
    limits: SIZE_LIMITS.main,
  },
  {
    key: 'sub',
    id: 'size-sub',
    label: 'Reading & input',
    hint: 'The revealed reading, the typing input, and the sentence reading line.',
    limits: SIZE_LIMITS.sub,
  },
  {
    key: 'meaning',
    id: 'size-meaning',
    label: 'Definition',
    hint: 'The meaning line shown after a hint, miss, or correct answer.',
    limits: SIZE_LIMITS.meaning,
  },
];

function optionGroups(groups: OptionGroup[], selected: string): string {
  return groups
    .map(
      (group) =>
        `<optgroup label="${esc(group.label)}">${group.options
          .map(
            (option) =>
              `<option value="${esc(option.value)}"${option.value === selected ? ' selected' : ''}>${esc(option.label)}</option>`,
          )
          .join('')}</optgroup>`,
    )
    .join('');
}

function percent(value: number, min: number, max: number): string {
  const ratio = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return `${Math.round(ratio * 10) / 10}%`;
}

function retryValue(): number {
  return clamp(loadFullPrefs().retryDelayMin, RETRY_DELAY_LIMITS.min, RETRY_DELAY_LIMITS.max);
}

export function mountConfig(root: HTMLElement): ViewHandle {
  let destroyed = false;
  let ignoreNotify = false;
  let prefs: SavedPrefs = loadFullPrefs();
  let appearance: AppearanceSettings = getAppearance();

  const unsubscribe = onAppearanceChange((settings) => {
    if (destroyed || ignoreNotify) return;
    appearance = settings;
    render();
  });

  function render(): void {
    if (destroyed) return;
    prefs = loadFullPrefs();
    appearance = getAppearance();

    const sizeHTML = SIZE_ROWS.map((row) => {
      const value = row.key === 'main' ? appearance.mainFontSize : row.key === 'sub' ? appearance.subFontSize : appearance.meaningFontSize;
      const text = formatRem(value, row.key);
      return `<div class="kl-config-slider-block" data-slider-block="${row.key}">
        <div class="kl-slider-head">
          <label for="${row.id}" class="kl-config-control-label">${esc(row.label)}</label>
          <output for="${row.id}" class="kl-slider-value kl-tabular" data-slider-output="${row.key}" aria-live="polite">${esc(text)}</output>
        </div>
        <input id="${row.id}" type="range" class="kl-slider kl-config-slider" data-slider="size" data-size-key="${row.key}" min="${row.limits.min}" max="${row.limits.max}" step="${row.limits.step}" value="${value}" style="--pct: ${percent(value, row.limits.min, row.limits.max)}" aria-valuetext="${esc(text)}" />
        <p class="kl-hint">${esc(row.hint)}</p>
      </div>`;
    }).join('');

    const retry = prefs.retryDelayMin;
    const retryText = `${retry} min`;
    const rows = appearance.rowCount;
    const rowsText = String(rows);

    const wordSpacingButtons = `<button type="button" class="kl-seg-btn${!appearance.tightSpacing ? ' is-active' : ''}" data-action="spacing-normal" aria-pressed="${!appearance.tightSpacing}">normal</button>
      <button type="button" class="kl-seg-btn${appearance.tightSpacing ? ' is-active' : ''}" data-action="spacing-tight" aria-pressed="${appearance.tightSpacing}">no spaces</button>`;

    const liveInputButtons = `<button type="button" class="kl-seg-btn${!appearance.inputBoxHidden ? ' is-active' : ''}" data-action="input-show" aria-pressed="${!appearance.inputBoxHidden}">show</button>
      <button type="button" class="kl-seg-btn${appearance.inputBoxHidden ? ' is-active' : ''}" data-action="input-hide" aria-pressed="${appearance.inputBoxHidden}">hide</button>`;

    const soundButtons = `<button type="button" class="kl-seg-btn${appearance.soundOn ? ' is-active' : ''}" data-action="sound-on" aria-pressed="${appearance.soundOn}">${icon('volume', 14)} On</button>
      <button type="button" class="kl-seg-btn${!appearance.soundOn ? ' is-active' : ''}" data-action="sound-off" aria-pressed="${!appearance.soundOn}">${icon('volumeOff', 14)} Off</button>`;

    const autoplayButtons = `<button type="button" class="kl-seg-btn${prefs.autoPlayAudio ? ' is-active' : ''}" data-action="autoplay-on" aria-pressed="${prefs.autoPlayAudio}">On</button>
      <button type="button" class="kl-seg-btn${!prefs.autoPlayAudio ? ' is-active' : ''}" data-action="autoplay-off" aria-pressed="${!prefs.autoPlayAudio}">Off</button>`;

    root.innerHTML = `<div class="kl-view kl-config-view">
      <div class="kl-shell kl-view-shell">
        <header class="kl-view-header kl-config-header">
          <p class="kl-view-eyebrow">Config</p>
          <h1 class="kl-view-title">Typing settings</h1>
          <p class="kl-view-lead">Saved in this browser and applied to every session.</p>
        </header>

        <div class="kl-config-grid">
          <div class="kl-config-main">
            <section class="kl-panel kl-config-panel" aria-label="Typing card text sizes">
              <div class="kl-config-panel-head">
                <div>
                  <h2 class="kl-config-panel-title">Typing card text</h2>
                  <p class="kl-hint kl-config-panel-sub">Only the typing card changes; menus and lists stay at normal size.</p>
                </div>
                <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="reset">${icon('rotateCcw', 12)} Reset to defaults</button>
              </div>
              <div class="kl-config-sliders">${sizeHTML}</div>
            </section>

            <section class="kl-panel kl-config-panel" aria-label="Timing and appearance">
              <h2 class="kl-config-panel-title">Session &amp; appearance</h2>
              <div class="kl-config-rows">
                <label for="retry-delay" class="kl-label kl-config-label">Retry delay</label>
                <div class="kl-config-field">
                  <div class="kl-slider-head">
                    <span class="kl-config-inline-note">Missed or hint-used words return after</span>
                    <output for="retry-delay" class="kl-slider-value kl-tabular" data-slider-output="retry" aria-live="polite">${esc(retryText)}</output>
                  </div>
                  <input id="retry-delay" type="range" class="kl-slider kl-config-slider" data-slider="retry" min="${RETRY_DELAY_LIMITS.min}" max="${RETRY_DELAY_LIMITS.max}" step="${RETRY_DELAY_LIMITS.step}" value="${retry}" style="--pct: ${percent(retry, RETRY_DELAY_LIMITS.min, RETRY_DELAY_LIMITS.max)}" aria-valuetext="${esc(retryText)}" />
                  <p class="kl-hint">Words you miss or use a hint on come back after this delay and repeat until typed correctly. Once new cards run out, pending retries return early so the session never stalls.</p>
                </div>

                <span id="autoplay-label" class="kl-label kl-config-label">Autoplay audio</span>
                <div class="kl-config-field">
                  <div class="kl-seg kl-config-seg" role="group" aria-labelledby="autoplay-label">${autoplayButtons}</div>
                  <p class="kl-hint">Play card audio automatically when a card appears, including when a missed word comes back. Alt+P replays it.</p>
                </div>

                <label for="theme-select" class="kl-label kl-config-label">Color theme</label>
                <div class="kl-config-field">
                  <select id="theme-select" class="kl-select kl-config-select" data-change="theme">${optionGroups(THEME_GROUPS, appearance.theme)}</select>
                </div>

                <label for="font-select" class="kl-label kl-config-label">Japanese font</label>
                <div class="kl-config-field">
                  <select id="font-select" class="kl-select kl-config-select" data-change="font">${optionGroups(FONT_GROUPS, appearance.font)}</select>
                </div>

                <span id="spacing-label" class="kl-label kl-config-label">Word spacing</span>
                <div class="kl-config-field">
                  <div class="kl-seg kl-config-seg" role="group" aria-labelledby="spacing-label">${wordSpacingButtons}</div>
                </div>

                <label for="row-count" class="kl-label kl-config-label">Visible rows</label>
                <div class="kl-config-field">
                  <div class="kl-slider-head">
                    <span class="kl-config-inline-note">Rows of words shown around the active card</span>
                    <output for="row-count" class="kl-slider-value kl-tabular" data-slider-output="rows" aria-live="polite">${rowsText}</output>
                  </div>
                  <input id="row-count" type="range" class="kl-slider kl-config-slider" data-slider="rows" min="${ROW_LIMITS.min}" max="${ROW_LIMITS.max}" step="1" value="${rows}" style="--pct: ${percent(rows, ROW_LIMITS.min, ROW_LIMITS.max)}" aria-valuetext="${rows} row${rows === 1 ? '' : 's'}" />
                </div>

                <label for="words-per-row" class="kl-label kl-config-label">Words per row</label>
                <div class="kl-config-field">
                  <select id="words-per-row" class="kl-select kl-config-select" data-change="words-per-row">
                    <option value="${WORDS_PER_ROW_AUTO}"${appearance.wordsPerRow === WORDS_PER_ROW_AUTO ? ' selected' : ''}>Auto (${wordsPerRowLabel(WORDS_PER_ROW_AUTO)})</option>
                    ${Array.from({ length: 10 }, (_, index) => index + 1)
                      .map(
                        (value) =>
                          `<option value="${value}"${appearance.wordsPerRow === String(value) ? ' selected' : ''}>${value} per row</option>`,
                      )
                      .join('')}
                  </select>
                </div>

                <span id="live-input-label" class="kl-label kl-config-label">Live input box</span>
                <div class="kl-config-field">
                  <div class="kl-seg kl-config-seg" role="group" aria-labelledby="live-input-label">${liveInputButtons}</div>
                </div>

                <span id="sound-label" class="kl-label kl-config-label">Keystroke sound</span>
                <div class="kl-config-field">
                  <div class="kl-config-sound-row">
                    <div class="kl-seg kl-config-seg" role="group" aria-label="Keystroke sound on or off">${soundButtons}</div>
                    <select id="sound-select" class="kl-select kl-config-select kl-config-sound-select" data-change="sound" aria-label="Keystroke sound">${optionGroups(SOUND_GROUPS, appearance.sound)}</select>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <aside class="kl-config-aside">
            <section class="kl-panel kl-config-panel kl-config-preview" aria-label="Typing card preview">
              <h2 class="kl-config-panel-title">Preview</h2>
              <div class="kl-config-preview-stage">
                <p class="kl-prompt kl-config-preview-prompt ${esc(appearance.font)}">成績</p>
                <p class="kl-typing-reading kl-config-preview-reading font-jp-sans">せいせき</p>
                <p class="kl-meaning kl-config-preview-meaning">grades; academic record</p>
              </div>
              <p class="kl-hint kl-config-preview-note">Sizes are shown live on the card. Sentence mode keeps a responsive sentence prompt and uses the reading and definition sizes for its reading, input and meaning.</p>
            </section>
          </aside>
        </div>
      </div>
    </div>`;

    bind();
  }

  function bind(): void {
    root.querySelectorAll<HTMLElement>('[data-action]').forEach((element) => {
      element.addEventListener('click', () => handleAction(element.dataset.action || ''));
    });
    root.querySelectorAll<HTMLSelectElement>('select[data-change]').forEach((select) => {
      select.addEventListener('change', () => handleSelect(select.dataset.change || '', select.value));
    });
    root.querySelectorAll<HTMLInputElement>('input[data-slider]').forEach((input) => {
      input.addEventListener('input', () => handleSlider(input));
    });
  }

  function handleAction(action: string): void {
    switch (action) {
      case 'reset':
        ignoreNotify = true;
        resetAppearance();
        ignoreNotify = false;
        prefs = updatePrefs({ retryDelayMin: RETRY_DELAY_LIMITS.default, autoPlayAudio: true });
        appearance = getAppearance();
        render();
        break;
      case 'spacing-normal':
        setAppearance({ tightSpacing: false });
        break;
      case 'spacing-tight':
        setAppearance({ tightSpacing: true });
        break;
      case 'input-show':
        setAppearance({ inputBoxHidden: false });
        break;
      case 'input-hide':
        setAppearance({ inputBoxHidden: true });
        break;
      case 'sound-on':
        setAppearance({ soundOn: true });
        playKeySound();
        break;
      case 'sound-off':
        setAppearance({ soundOn: false });
        break;
      case 'autoplay-on':
        prefs = updatePrefs({ autoPlayAudio: true });
        render();
        break;
      case 'autoplay-off':
        prefs = updatePrefs({ autoPlayAudio: false });
        render();
        break;
      default:
        break;
    }
  }

  function setAppearance(patch: Partial<AppearanceSettings>): void {
    ignoreNotify = true;
    appearance = updateAppearance(patch);
    ignoreNotify = false;
    render();
  }

  function handleSelect(change: string, value: string): void {
    if (change === 'theme') {
      if (!(THEME_IDS as readonly string[]).includes(value)) return;
      setAppearance({ theme: value });
    } else if (change === 'font') {
      if (!(FONT_IDS as readonly string[]).includes(value)) return;
      setAppearance({ font: value });
    } else if (change === 'sound') {
      if (!(SOUND_IDS as readonly string[]).includes(value)) return;
      ignoreNotify = true;
      appearance = updateAppearance({ sound: value, soundOn: true });
      ignoreNotify = false;
      render();
      playKeySound();
    } else if (change === 'words-per-row') {
      setAppearance({ wordsPerRow: value });
    }
  }

  function updateSliderUI(slider: HTMLInputElement, outputText: string, value: number, min: number, max: number, ariaText: string): void {
    const output = root.querySelector<HTMLOutputElement>(`[data-slider-output="${slider.dataset.slider === 'size' ? slider.dataset.sizeKey : slider.dataset.slider}"]`);
    if (output) output.textContent = outputText;
    slider.style.setProperty('--pct', percent(value, min, max));
    slider.setAttribute('aria-valuetext', ariaText);
  }

  function handleSlider(slider: HTMLInputElement): void {
    const kind = slider.dataset.slider;
    const value = Number(slider.value);
    if (kind === 'size') {
      const key = slider.dataset.sizeKey as SizeKey;
      const limits = key === 'main' ? SIZE_LIMITS.main : key === 'sub' ? SIZE_LIMITS.sub : SIZE_LIMITS.meaning;
      const next = clamp(value, limits.min, limits.max);
      ignoreNotify = true;
      appearance = updateAppearance(
        key === 'main' ? { mainFontSize: next } : key === 'sub' ? { subFontSize: next } : { meaningFontSize: next },
      );
      ignoreNotify = false;
      const text = formatRem(next, key);
      updateSliderUI(slider, text, next, limits.min, limits.max, text);
    } else if (kind === 'retry') {
      const next = clamp(Math.round(value), RETRY_DELAY_LIMITS.min, RETRY_DELAY_LIMITS.max);
      prefs = updatePrefs({ retryDelayMin: next });
      updateSliderUI(slider, `${next} min`, next, RETRY_DELAY_LIMITS.min, RETRY_DELAY_LIMITS.max, `${next} minutes`);
    } else if (kind === 'rows') {
      const next = clamp(Math.round(value), ROW_LIMITS.min, ROW_LIMITS.max);
      ignoreNotify = true;
      appearance = updateAppearance({ rowCount: next });
      ignoreNotify = false;
      updateSliderUI(slider, String(next), next, ROW_LIMITS.min, ROW_LIMITS.max, `${next} row${next === 1 ? '' : 's'}`);
    }
  }

  render();

  return {
    destroy() {
      destroyed = true;
      unsubscribe();
      root.innerHTML = '';
    },
  };
}
