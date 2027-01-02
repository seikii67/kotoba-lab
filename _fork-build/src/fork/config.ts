import {
  MISTAKE_THRESHOLD_LIMITS,
  loadFullPrefs,
  updatePrefs,
  type SavedPrefs,
} from '../lib/storage';
import {
  FONT_GROUPS,
  FONT_IDS,
  ROW_LIMITS,
  SIZE_LIMITS,
  SOUND_GROUPS,
  SOUND_IDS,
  THEME_GROUPS,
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
  type OptionGroup,
} from './appearance';
import { mountConfigPreview, type ConfigPreviewHandle } from './configPreview';
import { clamp, esc, icon, type ViewHandle } from './helpers';

type SizeKey = 'main' | 'sub' | 'meaning';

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
    label: 'Main expression',
    hint: 'Big kanji prompt on each card.',
    limits: SIZE_LIMITS.main,
  },
  {
    key: 'sub',
    id: 'size-sub',
    label: 'Reading & input',
    hint: 'Romaji under each word and the typing input.',
    limits: SIZE_LIMITS.sub,
  },
  {
    key: 'meaning',
    id: 'size-meaning',
    label: 'Definition',
    hint: 'Meaning shown on the active word.',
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

export function mountConfig(root: HTMLElement): ViewHandle {
  let destroyed = false;
  let ignoreNotify = false;
  let prefs: SavedPrefs = loadFullPrefs();
  let appearance: AppearanceSettings = getAppearance();
  let preview: ConfigPreviewHandle | null = null;

  const unsubscribe = onAppearanceChange((settings) => {
    if (destroyed || ignoreNotify) return;
    appearance = settings;
    syncAppearanceUI();
    preview?.update(appearance);
  });

  function syncAppearanceUI(): void {
    const a = appearance;
    for (const row of SIZE_ROWS) {
      const slider = root.querySelector<HTMLInputElement>(
        `input[data-slider="size"][data-size-key="${row.key}"]`,
      );
      if (!slider) continue;
      const value =
        row.key === 'main' ? a.mainFontSize : row.key === 'sub' ? a.subFontSize : a.meaningFontSize;
      slider.value = String(value);
      const text = formatRem(value, row.key);
      updateSliderUI(slider, text, value, row.limits.min, row.limits.max, text);
    }

    const rowsSlider = root.querySelector<HTMLInputElement>('input[data-slider="rows"]');
    if (rowsSlider) {
      rowsSlider.value = String(a.rowCount);
      updateSliderUI(
        rowsSlider,
        String(a.rowCount),
        a.rowCount,
        ROW_LIMITS.min,
        ROW_LIMITS.max,
        `${a.rowCount} row${a.rowCount === 1 ? '' : 's'}`,
      );
    }

    const themeSelect = root.querySelector<HTMLSelectElement>('select[data-change="theme"]');
    if (themeSelect) themeSelect.value = a.theme;
    const fontSelect = root.querySelector<HTMLSelectElement>('select[data-change="font"]');
    if (fontSelect) fontSelect.value = a.font;
    const soundSelect = root.querySelector<HTMLSelectElement>('select[data-change="sound"]');
    if (soundSelect) soundSelect.value = a.sound;
    const wordsSelect = root.querySelector<HTMLSelectElement>('select[data-change="words-per-row"]');
    if (wordsSelect) wordsSelect.value = a.wordsPerRow;

    const buttonStates: Record<string, boolean> = {
      'spacing-normal': !a.tightSpacing,
      'spacing-tight': a.tightSpacing,
      'input-show': !a.inputBoxHidden,
      'input-hide': a.inputBoxHidden,
      'sound-on': a.soundOn,
      'sound-off': !a.soundOn,
      'reveal-on': a.failOnReveal,
      'reveal-off': !a.failOnReveal,
      'autoplay-on': a.autoplayAudio,
      'autoplay-off': !a.autoplayAudio,
    };
    root.querySelectorAll<HTMLElement>('[data-action]').forEach((button) => {
      const action = button.dataset.action || '';
      if (!(action in buttonStates)) return;
      const active = buttonStates[action] as boolean;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function render(): void {
    if (destroyed) return;
    preview?.destroy();
    preview = null;
    prefs = loadFullPrefs();
    appearance = getAppearance();

    const sizeHTML = SIZE_ROWS.map((row) => {
      const value = row.key === 'main' ? appearance.mainFontSize : row.key === 'sub' ? appearance.subFontSize : appearance.meaningFontSize;
      const text = formatRem(value, row.key);
      return `<div class="kl-row">
        <label for="${row.id}" class="kl-row-label">${esc(row.label)}</label>
        <div class="kl-row-body">
          <div class="kl-slider-line">
            <input id="${row.id}" type="range" class="kl-slider kl-config-slider" data-slider="size" data-size-key="${row.key}" min="${row.limits.min}" max="${row.limits.max}" step="${row.limits.step}" value="${value}" style="--pct: ${percent(value, row.limits.min, row.limits.max)}" aria-valuetext="${esc(text)}" />
            <output for="${row.id}" class="kl-slider-value kl-tabular" data-slider-output="${row.key}" aria-live="polite">${esc(text)}</output>
          </div>
          <p class="kl-hint">${esc(row.hint)}</p>
        </div>
      </div>`;
    }).join('');

    const threshold = prefs.mistakeThreshold;
    const thresholdOff = threshold === null;
    const thresholdValue = thresholdOff ? '' : String(threshold);
    const thresholdHint = thresholdOff
      ? 'Mistake Book is off: no words are collected. Untick None or enter a number to enable.'
      : 'Cumulative misses before a word joins the Mistake Book. Each wrong key adds 1; misses never reset.';
    const rows = appearance.rowCount;
    const rowsText = String(rows);

    const wordSpacingButtons = `<button type="button" class="kl-seg-btn${!appearance.tightSpacing ? ' is-active' : ''}" data-action="spacing-normal" aria-pressed="${!appearance.tightSpacing}">Normal</button>
      <button type="button" class="kl-seg-btn${appearance.tightSpacing ? ' is-active' : ''}" data-action="spacing-tight" aria-pressed="${appearance.tightSpacing}">No spaces</button>`;

    const liveInputButtons = `<button type="button" class="kl-seg-btn${!appearance.inputBoxHidden ? ' is-active' : ''}" data-action="input-show" aria-pressed="${!appearance.inputBoxHidden}">Show</button>
      <button type="button" class="kl-seg-btn${appearance.inputBoxHidden ? ' is-active' : ''}" data-action="input-hide" aria-pressed="${appearance.inputBoxHidden}">Hide</button>`;

    const soundButtons = `<button type="button" class="kl-seg-btn${appearance.soundOn ? ' is-active' : ''}" data-action="sound-on" aria-pressed="${appearance.soundOn}">${icon('volume', 14)} On</button>
      <button type="button" class="kl-seg-btn${!appearance.soundOn ? ' is-active' : ''}" data-action="sound-off" aria-pressed="${!appearance.soundOn}">${icon('volumeOff', 14)} Off</button>`;

    const revealButtons = `<button type="button" class="kl-seg-btn${appearance.failOnReveal ? ' is-active' : ''}" data-action="reveal-on" aria-pressed="${appearance.failOnReveal}">On</button>
      <button type="button" class="kl-seg-btn${!appearance.failOnReveal ? ' is-active' : ''}" data-action="reveal-off" aria-pressed="${!appearance.failOnReveal}">Off</button>`;

    const autoplayButtons = `<button type="button" class="kl-seg-btn${appearance.autoplayAudio ? ' is-active' : ''}" data-action="autoplay-on" aria-pressed="${appearance.autoplayAudio}">On</button>
      <button type="button" class="kl-seg-btn${!appearance.autoplayAudio ? ' is-active' : ''}" data-action="autoplay-off" aria-pressed="${!appearance.autoplayAudio}">Off</button>`;

    root.innerHTML = `<div class="kl-view kl-config-view">
      <div class="kl-shell kl-view-shell">
        <header class="kl-view-header kl-config-header">
          <p class="kl-view-eyebrow">Config</p>
          <h1 class="kl-view-title">Typing settings</h1>
          <p class="kl-view-lead">Saved in this browser and applied to the live typing board.</p>
        </header>

        <div class="kl-config-grid">
          <div class="kl-config-main">
            <div class="kl-config-col">
              <section class="kl-panel kl-config-panel" aria-label="Typing card text">
                <div class="kl-config-panel-head">
                  <div>
                    <h2 class="kl-config-panel-title">Typing card text</h2>
                    <p class="kl-hint kl-config-panel-sub">Changes the typing card only; menus and lists stay normal.</p>
                  </div>
                  <button type="button" class="kl-btn kl-btn-ghost kl-btn-xs" data-action="reset">${icon('rotateCcw', 12)} Reset to defaults</button>
                </div>
                <div class="kl-config-rows">${sizeHTML}</div>
              </section>

              <section class="kl-panel kl-config-panel" aria-label="Appearance">
                <h2 class="kl-config-panel-title">Appearance</h2>
                <div class="kl-config-rows">
                  <div class="kl-row">
                    <label for="theme-select" class="kl-row-label">Color theme</label>
                    <div class="kl-row-body">
                      <select id="theme-select" class="kl-select kl-config-select" data-change="theme">${optionGroups(THEME_GROUPS, appearance.theme)}</select>
                    </div>
                  </div>

                  <div class="kl-row">
                    <label for="font-select" class="kl-row-label">Japanese font</label>
                    <div class="kl-row-body">
                      <select id="font-select" class="kl-select kl-config-select" data-change="font">${optionGroups(FONT_GROUPS, appearance.font)}</select>
                    </div>
                  </div>

                  <div class="kl-row">
                    <span id="spacing-label" class="kl-row-label">Word spacing</span>
                    <div class="kl-row-body">
                      <div class="kl-seg kl-config-seg" role="group" aria-labelledby="spacing-label">${wordSpacingButtons}</div>
                    </div>
                  </div>

                  <div class="kl-row">
                    <label for="row-count" class="kl-row-label">Visible rows</label>
                    <div class="kl-row-body">
                      <div class="kl-slider-line">
                        <input id="row-count" type="range" class="kl-slider kl-config-slider" data-slider="rows" min="${ROW_LIMITS.min}" max="${ROW_LIMITS.max}" step="1" value="${rows}" style="--pct: ${percent(rows, ROW_LIMITS.min, ROW_LIMITS.max)}" aria-valuetext="${rows} row${rows === 1 ? '' : 's'}" />
                        <output for="row-count" class="kl-slider-value kl-tabular" data-slider-output="rows" aria-live="polite">${rowsText}</output>
                      </div>
                      <p class="kl-hint">Rows shown around the active word.</p>
                    </div>
                  </div>

                  <div class="kl-row">
                    <label for="words-per-row" class="kl-row-label">Words per row</label>
                    <div class="kl-row-body">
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
                  </div>

                  <div class="kl-row">
                    <span id="live-input-label" class="kl-row-label">Live input box</span>
                    <div class="kl-row-body">
                      <div class="kl-seg kl-config-seg" role="group" aria-labelledby="live-input-label">${liveInputButtons}</div>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            <div class="kl-config-col">
              <section class="kl-panel kl-config-panel" aria-label="Session and feedback">
                <h2 class="kl-config-panel-title">Session &amp; feedback</h2>
                <div class="kl-config-rows">
                  <div class="kl-row">
                    <label for="mistake-threshold" class="kl-row-label">Mistake Book threshold</label>
                    <div class="kl-row-body">
                      <div class="kl-threshold-controls">
                        <input id="mistake-threshold" type="number" class="kl-number-input kl-tabular" data-number="threshold" min="${MISTAKE_THRESHOLD_LIMITS.min}" step="${MISTAKE_THRESHOLD_LIMITS.step}" inputmode="numeric" placeholder="Off" value="${esc(thresholdValue)}"${thresholdOff ? ' disabled' : ''} aria-describedby="mistake-threshold-hint" />
                        <label class="kl-check-row"><input type="checkbox" data-check="threshold-off"${thresholdOff ? ' checked' : ''} /><span>None (off)</span></label>
                      </div>
                      <p id="mistake-threshold-hint" class="kl-hint">${esc(thresholdHint)}</p>
                    </div>
                  </div>

                  <div class="kl-row">
                    <span id="sound-label" class="kl-row-label">Keystroke sound</span>
                    <div class="kl-row-body">
                      <div class="kl-config-sound-row">
                        <div class="kl-seg kl-config-seg" role="group" aria-label="Keystroke sound on or off">${soundButtons}</div>
                        <select id="sound-select" class="kl-select kl-config-select kl-config-sound-select" data-change="sound" aria-label="Keystroke sound">${optionGroups(SOUND_GROUPS, appearance.sound)}</select>
                      </div>
                      <p class="kl-hint">Short local tone per key; nothing is downloaded.</p>
                    </div>
                  </div>

                  <div class="kl-row">
                    <span id="fail-on-reveal-label" class="kl-row-label">Fail on reveal</span>
                    <div class="kl-row-body">
                      <div class="kl-seg kl-config-seg" role="group" aria-labelledby="fail-on-reveal-label">${revealButtons}</div>
                      <p class="kl-hint">Tab or Shift reveals count as 1 miss and keep the word. Also in TYPE → Session.</p>
                    </div>
                  </div>

                  <div class="kl-row">
                    <span id="autoplay-audio-label" class="kl-row-label">Autoplay audio on correct word</span>
                    <div class="kl-row-body">
                      <div class="kl-seg kl-config-seg" role="group" aria-labelledby="autoplay-audio-label">${autoplayButtons}</div>
                      <p class="kl-hint">Plays the word's card audio when you complete it; Alt+P always plays. Also in TYPE → Session.</p>
                    </div>
                  </div>
                </div>
              </section>
            </div>
            <section class="kl-panel kl-config-panel kl-config-preview" aria-label="Typing card board preview">
              <div class="kl-config-panel-head">
                <div>
                  <h2 class="kl-config-panel-title">Preview</h2>
                  <p class="kl-hint kl-config-preview-note">Live board preview with your settings. Typing here is never saved.</p>
                </div>
              </div>
              <div class="kl-config-preview-stage" data-config-preview></div>
            </section>
          </div>
        </div>
      </div>
    </div>`;

    bind();
    const previewHost = root.querySelector<HTMLElement>('[data-config-preview]');
    if (previewHost) preview = mountConfigPreview(previewHost, appearance);
  }

  function bind(): void {
    root.querySelectorAll<HTMLElement>('[data-action]').forEach((element) => {
      element.addEventListener('click', () =>
        handleAction(element.dataset.action || '', element.dataset.value || ''),
      );
    });
    root.querySelectorAll<HTMLSelectElement>('select[data-change]').forEach((select) => {
      select.addEventListener('change', () => handleSelect(select.dataset.change || '', select.value));
    });
    root.querySelectorAll<HTMLInputElement>('input[data-slider]').forEach((input) => {
      input.addEventListener('input', () => handleSlider(input));
    });
    const thresholdInput = root.querySelector<HTMLInputElement>('input[data-number="threshold"]');
    if (thresholdInput) {
      thresholdInput.addEventListener('change', () => commitThresholdInput(thresholdInput));
      thresholdInput.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        commitThresholdInput(thresholdInput);
      });
    }
    const thresholdOffInput = root.querySelector<HTMLInputElement>('input[data-check="threshold-off"]');
    if (thresholdOffInput) {
      thresholdOffInput.addEventListener('change', () => {
        const nextThreshold = thresholdOffInput.checked ? null : MISTAKE_THRESHOLD_LIMITS.default;
        if (prefs.mistakeThreshold === nextThreshold) return;
        prefs = updatePrefs({ mistakeThreshold: nextThreshold });
        render();
      });
    }
  }

  function commitThresholdInput(input: HTMLInputElement): void {
    const raw = input.value.trim();
    const parsed = raw === '' ? NaN : Number(raw);
    if (Number.isSafeInteger(parsed) && parsed >= MISTAKE_THRESHOLD_LIMITS.min) {
      if (prefs.mistakeThreshold === parsed) return;
      prefs = updatePrefs({ mistakeThreshold: parsed });
      render();
      return;
    }
    input.value = prefs.mistakeThreshold === null ? '' : String(prefs.mistakeThreshold);
  }

  function handleAction(action: string, value = ''): void {
    switch (action) {
      case 'reset':
        ignoreNotify = true;
        resetAppearance();
        ignoreNotify = false;
        prefs = updatePrefs({ mistakeThreshold: MISTAKE_THRESHOLD_LIMITS.default });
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
      case 'reveal-on':
        setAppearance({ failOnReveal: true });
        break;
      case 'reveal-off':
        setAppearance({ failOnReveal: false });
        break;
      case 'autoplay-on':
        setAppearance({ autoplayAudio: true });
        break;
      case 'autoplay-off':
        setAppearance({ autoplayAudio: false });
        break;
      default:
        break;
    }
  }

  function setAppearance(patch: Partial<AppearanceSettings>): void {
    ignoreNotify = true;
    appearance = updateAppearance(patch);
    ignoreNotify = false;
    syncAppearanceUI();
    preview?.update(appearance);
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
      setAppearance({ sound: value, soundOn: true });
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
      preview?.update(appearance);
    } else if (kind === 'rows') {
      const next = clamp(Math.round(value), ROW_LIMITS.min, ROW_LIMITS.max);
      ignoreNotify = true;
      appearance = updateAppearance({ rowCount: next });
      ignoreNotify = false;
      updateSliderUI(slider, String(next), next, ROW_LIMITS.min, ROW_LIMITS.max, `${next} row${next === 1 ? '' : 's'}`);
      preview?.update(appearance);
    }
  }

  render();

  return {
    destroy() {
      destroyed = true;
      preview?.destroy();
      preview = null;
      unsubscribe();
      root.innerHTML = '';
    },
  };
}
