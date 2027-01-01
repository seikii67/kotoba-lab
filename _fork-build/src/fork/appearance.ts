import { clamp } from './helpers';

export interface AppearanceSettings {
  theme: string;
  font: string;
  mainFontSize: number;
  subFontSize: number;
  meaningFontSize: number;
  tightSpacing: boolean;
  rowCount: number;
  wordsPerRow: string;
  inputBoxHidden: boolean;
  sound: string;
  soundOn: boolean;
  /** Revealing reading (Tab) or meanings (Shift) counts as a miss and keeps the card active. */
  failOnReveal: boolean;
  /** Play the active word's audio automatically after a correct answer. */
  autoplayAudio: boolean;
}

export const THEME_IDS = [
  'dark-slate',
  'void',
  'carbon',
  'cyberpunk',
  'serika',
  'dracula',
  'nord',
  'tokyo-night',
  'gruvbox',
  'rose-pine',
  'monokai',
  'one-dark',
  'everforest',
  'manga-print',
  'solarized-light',
  'github-light',
] as const;

export const FONT_IDS = [
  'font-modern',
  'font-serif',
  'font-hina',
  'font-brush',
  'font-yomogi',
  'font-hachi',
  'font-mochiy',
  'font-rounded',
  'font-pixel',
  'font-carved',
  'font-bomb',
  'font-zoo',
] as const;

export const SOUND_IDS = [
  'click',
  'thock',
  'typewriter',
  'pop',
  'beep',
  'osu',
  'hitmarker',
  'sine',
  'triangle',
  'square',
  'sawtooth',
  'pentatonic',
  'wholetone',
] as const;

export interface OptionGroup {
  label: string;
  options: { value: string; label: string }[];
}

export const THEME_GROUPS: OptionGroup[] = [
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

export const FONT_GROUPS: OptionGroup[] = [
  {
    label: 'Standard Styles',
    options: [
      { value: 'font-modern', label: 'Noto Sans JP (Default)' },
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

export const SOUND_GROUPS: OptionGroup[] = [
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

const THEME_SHORT_NAMES: Record<string, string> = {
  'dark-slate': 'Dark Slate',
  void: 'Void',
  carbon: 'Carbon',
  cyberpunk: 'Cyberpunk',
  serika: 'Serika',
  dracula: 'Dracula',
  nord: 'Nord',
  'tokyo-night': 'Tokyo Night',
  gruvbox: 'Gruvbox',
  'rose-pine': 'Rosé Pine',
  monokai: 'Monokai',
  'one-dark': 'One Dark',
  everforest: 'Everforest',
  'manga-print': 'Manga Print',
  'solarized-light': 'Solarized Light',
  'github-light': 'GitHub Light',
};

/** Short display name for a theme id (footer, swatches, search). */
export function themeName(id: string): string {
  return THEME_SHORT_NAMES[id] ?? id;
}

export const SIZE_LIMITS = {
  main: { min: 1.2, max: 4.0, step: 0.1, default: 2.2 },
  sub: { min: 0.6, max: 2.0, step: 0.05, default: 0.9 },
  meaning: { min: 0.5, max: 2.0, step: 0.05, default: 0.85 },
} as const;

export const ROW_LIMITS = { min: 1, max: 5, default: 3 } as const;
export const WORDS_PER_ROW_AUTO = 'auto';

export const APPEARANCE_DEFAULTS: AppearanceSettings = {
  theme: 'dark-slate',
  font: 'font-modern',
  mainFontSize: SIZE_LIMITS.main.default,
  subFontSize: SIZE_LIMITS.sub.default,
  meaningFontSize: SIZE_LIMITS.meaning.default,
  tightSpacing: false,
  rowCount: ROW_LIMITS.default,
  wordsPerRow: WORDS_PER_ROW_AUTO,
  inputBoxHidden: false,
  sound: 'click',
  soundOn: false,
  failOnReveal: false,
  autoplayAudio: false,
};

const KEYS = {
  mainFontSize: 'anki_type_main_font_size',
  subFontSize: 'anki_type_sub_font_size',
  meaningFontSize: 'anki_type_meaning_font_size',
  tightSpacing: 'anki_type_tight_spacing',
  rowCount: 'anki_type_row_count',
  wordsPerRow: 'anki_type_words_per_row',
  inputBoxHidden: 'anki_type_hide_box',
  theme: 'anki_type_theme',
  font: 'anki_type_font',
  sound: 'anki_type_sound',
  soundOn: 'anki_type_sound_on',
  failOnReveal: 'anki_type_fail_on_reveal',
  autoplayAudio: 'anki_type_autoplay_audio',
} as const;

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be full or disabled; the in-memory setting still applies.
  }
}

function removeRaw(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function readNumber(key: string, fallback: number, min: number, max: number): number {
  const raw = readRaw(key);
  if (raw === null || raw === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return clamp(parsed, min, max);
}

function readWordsPerRow(): string {
  const raw = readRaw(KEYS.wordsPerRow);
  if (!raw || raw === WORDS_PER_ROW_AUTO) return WORDS_PER_ROW_AUTO;
  const parsed = parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return WORDS_PER_ROW_AUTO;
  return String(clamp(parsed, 1, 10));
}

export function loadAppearance(): AppearanceSettings {
  const theme = readRaw(KEYS.theme);
  const font = readRaw(KEYS.font);
  const sound = readRaw(KEYS.sound);
  const rowRaw = parseInt(readRaw(KEYS.rowCount) ?? '', 10);
  return {
    theme: theme && (THEME_IDS as readonly string[]).includes(theme) ? theme : APPEARANCE_DEFAULTS.theme,
    font: font && (FONT_IDS as readonly string[]).includes(font) ? font : APPEARANCE_DEFAULTS.font,
    mainFontSize: readNumber(KEYS.mainFontSize, SIZE_LIMITS.main.default, SIZE_LIMITS.main.min, SIZE_LIMITS.main.max),
    subFontSize: readNumber(KEYS.subFontSize, SIZE_LIMITS.sub.default, SIZE_LIMITS.sub.min, SIZE_LIMITS.sub.max),
    meaningFontSize: readNumber(
      KEYS.meaningFontSize,
      SIZE_LIMITS.meaning.default,
      SIZE_LIMITS.meaning.min,
      SIZE_LIMITS.meaning.max,
    ),
    tightSpacing: readRaw(KEYS.tightSpacing) === 'true',
    rowCount: Number.isFinite(rowRaw) ? clamp(rowRaw, ROW_LIMITS.min, ROW_LIMITS.max) : ROW_LIMITS.default,
    wordsPerRow: readWordsPerRow(),
    inputBoxHidden: readRaw(KEYS.inputBoxHidden) === 'true',
    sound: sound && (SOUND_IDS as readonly string[]).includes(sound) ? sound : APPEARANCE_DEFAULTS.sound,
    soundOn: readRaw(KEYS.soundOn) === 'true',
    failOnReveal: readRaw(KEYS.failOnReveal) === 'true',
    autoplayAudio: readRaw(KEYS.autoplayAudio) === 'true',
  };
}

let current: AppearanceSettings = loadAppearance();
const listeners = new Set<(settings: AppearanceSettings) => void>();

export function getAppearance(): AppearanceSettings {
  return { ...current };
}

export function onAppearanceChange(listener: (settings: AppearanceSettings) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(): void {
  const snapshot = getAppearance();
  listeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch (error) {
      console.error('Appearance listener failed', error);
    }
  });
}

// Google Fonts stylesheets for the non-default Japanese fonts. The default face
// (Noto Sans JP) loads with the page; the others load only when selected.
const FONT_STYLESHEETS: Record<string, string> = {
  'font-serif': 'Kaisei+Tokumin:wght@700',
  'font-hina': 'Hina+Mincho',
  'font-brush': 'Yuji+Syuku',
  'font-yomogi': 'Yomogi',
  'font-hachi': 'Hachi+Maru+Pop',
  'font-mochiy': 'Mochiy+Pop+One',
  'font-rounded': 'Zen+Maru+Gothic:wght@700',
  'font-pixel': 'DotGothic16',
  'font-carved': 'Chokokutai',
  'font-bomb': 'Cherry+Bomb+One',
  'font-zoo': 'Zen+Tokyo+Zoo',
};

function ensureFontLoaded(font: string): void {
  const family = FONT_STYLESHEETS[font];
  if (!family || typeof document === 'undefined') return;
  const id = `font-css-${font}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${family}&display=swap`;
  document.head.appendChild(link);
}

/** Apply theme, spacing and font size variables to the document. */
export function applyAppearance(settings: AppearanceSettings = current): void {
  ensureFontLoaded(settings.font);
  document.documentElement.setAttribute('data-theme', settings.theme);
  document.body.classList.toggle('tight-spacing', settings.tightSpacing);
  const root = document.documentElement.style;
  root.setProperty('--kanji-font-size', `${settings.mainFontSize}rem`);
  root.setProperty('--sub-font-size', `${settings.subFontSize}rem`);
  root.setProperty('--meaning-font-size', `${settings.meaningFontSize}rem`);
}

function validateAppearance(next: AppearanceSettings): AppearanceSettings {
  return {
    theme: (THEME_IDS as readonly string[]).includes(next.theme) ? next.theme : APPEARANCE_DEFAULTS.theme,
    font: (FONT_IDS as readonly string[]).includes(next.font) ? next.font : APPEARANCE_DEFAULTS.font,
    mainFontSize: clamp(next.mainFontSize, SIZE_LIMITS.main.min, SIZE_LIMITS.main.max),
    subFontSize: clamp(next.subFontSize, SIZE_LIMITS.sub.min, SIZE_LIMITS.sub.max),
    meaningFontSize: clamp(next.meaningFontSize, SIZE_LIMITS.meaning.min, SIZE_LIMITS.meaning.max),
    tightSpacing: Boolean(next.tightSpacing),
    rowCount: clamp(Math.round(next.rowCount), ROW_LIMITS.min, ROW_LIMITS.max),
    wordsPerRow:
      next.wordsPerRow === WORDS_PER_ROW_AUTO || !next.wordsPerRow
        ? WORDS_PER_ROW_AUTO
        : String(clamp(parseInt(next.wordsPerRow, 10) || 1, 1, 10)),
    inputBoxHidden: Boolean(next.inputBoxHidden),
    sound: (SOUND_IDS as readonly string[]).includes(next.sound) ? next.sound : APPEARANCE_DEFAULTS.sound,
    soundOn: Boolean(next.soundOn),
    failOnReveal: Boolean(next.failOnReveal),
    autoplayAudio: Boolean(next.autoplayAudio),
  };
}

function persistAppearance(settings: AppearanceSettings): void {
  writeRaw(KEYS.theme, settings.theme);
  writeRaw(KEYS.font, settings.font);
  writeRaw(KEYS.mainFontSize, String(settings.mainFontSize));
  writeRaw(KEYS.subFontSize, String(settings.subFontSize));
  writeRaw(KEYS.meaningFontSize, String(settings.meaningFontSize));
  writeRaw(KEYS.tightSpacing, String(settings.tightSpacing));
  writeRaw(KEYS.rowCount, String(settings.rowCount));
  writeRaw(KEYS.wordsPerRow, settings.wordsPerRow);
  writeRaw(KEYS.inputBoxHidden, String(settings.inputBoxHidden));
  writeRaw(KEYS.sound, settings.sound);
  writeRaw(KEYS.soundOn, String(settings.soundOn));
  writeRaw(KEYS.failOnReveal, String(settings.failOnReveal));
  writeRaw(KEYS.autoplayAudio, String(settings.autoplayAudio));
}

export function updateAppearance(patch: Partial<AppearanceSettings>): AppearanceSettings {
  const next = validateAppearance({ ...current, ...patch });
  current = next;
  persistAppearance(next);
  applyAppearance(next);
  notify();
  return getAppearance();
}

export function resetAppearance(): AppearanceSettings {
  Object.values(KEYS).forEach(removeRaw);
  current = { ...APPEARANCE_DEFAULTS };
  persistAppearance(current);
  applyAppearance(current);
  notify();
  return getAppearance();
}

export function formatRem(value: number, kind: 'main' | 'sub' | 'meaning'): string {
  if (kind === 'main') return `${value.toFixed(1)}rem`;
  const text = Number.isInteger(value) ? value.toFixed(1) : String(Number(value.toFixed(2)));
  return `${text}rem`;
}

export function wordsPerRowLabel(value: string): string {
  return value === WORDS_PER_ROW_AUTO ? 'fits' : value;
}

/* ----------------------------------------------------------------------------
 * Keystroke sound — oscillators and noise, no audio files.
 * ------------------------------------------------------------------------- */

let audioCtx: AudioContext | null = null;
let soundBus: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let scaleStep = 0;

function ensureAudio(): AudioContext | null {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    return audioCtx;
  }
  const Ctor =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  audioCtx = new Ctor();
  soundBus = audioCtx.createGain();
  soundBus.gain.value = 0.55;
  soundBus.connect(audioCtx.destination);

  const frames = Math.floor(audioCtx.sampleRate * 0.3);
  noiseBuffer = audioCtx.createBuffer(1, frames, audioCtx.sampleRate);
  const channel = noiseBuffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) channel[i] = Math.random() * 2 - 1;
  return audioCtx;
}

interface ToneOptions {
  type?: OscillatorType;
  freq?: number;
  glideTo?: number | null;
  peak?: number;
  attack?: number;
  decay?: number;
  delay?: number;
}

function playTone({
  type = 'sine',
  freq = 440,
  glideTo = null,
  peak = 0.2,
  attack = 0.001,
  decay = 0.05,
  delay = 0,
}: ToneOptions = {}): void {
  if (!audioCtx || !soundBus) return;
  const at = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, at + decay);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  osc.connect(gain).connect(soundBus);
  osc.start(at);
  osc.stop(at + attack + decay + 0.02);
}

interface NoiseOptions {
  type?: BiquadFilterType;
  freq?: number;
  q?: number;
  peak?: number;
  decay?: number;
  delay?: number;
}

function playNoise({
  type = 'bandpass',
  freq = 2000,
  q = 1,
  peak = 0.2,
  decay = 0.03,
  delay = 0,
}: NoiseOptions = {}): void {
  if (!audioCtx || !soundBus || !noiseBuffer) return;
  const at = audioCtx.currentTime + delay;
  const src = audioCtx.createBufferSource();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();
  src.buffer = noiseBuffer;
  const offset = Math.random() * Math.max(0, noiseBuffer.duration - decay - 0.01);
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  gain.gain.setValueAtTime(peak, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  src.connect(filter).connect(gain).connect(soundBus);
  src.start(at, Math.max(0, offset));
  src.stop(at + decay + 0.02);
}

function playScaleNote(steps: number[], type: OscillatorType, decay: number): void {
  const note = steps[scaleStep % steps.length];
  const octave = Math.floor(scaleStep / steps.length) % 2;
  scaleStep = (scaleStep + 1) % (steps.length * 2);
  playTone({ type, freq: 261.63 * Math.pow(2, (note + octave * 12) / 12), peak: 0.16, decay });
}

const KEY_SOUNDS: Record<string, () => void> = {
  click: () => {
    playNoise({ freq: 2600, q: 0.7, peak: 0.3, decay: 0.016 });
    playTone({ type: 'triangle', freq: 340, glideTo: 170, peak: 0.1, decay: 0.03 });
  },
  thock: () => {
    playNoise({ type: 'lowpass', freq: 900, q: 0.9, peak: 0.34, decay: 0.05 });
    playTone({ type: 'sine', freq: 165, glideTo: 90, peak: 0.22, decay: 0.07 });
  },
  typewriter: () => {
    playNoise({ freq: 3200, q: 0.9, peak: 0.26, decay: 0.014 });
    playTone({ type: 'square', freq: 220, glideTo: 120, peak: 0.09, decay: 0.04 });
    playNoise({ type: 'lowpass', freq: 700, peak: 0.14, decay: 0.03, delay: 0.055 });
  },
  pop: () => {
    playTone({ type: 'sine', freq: 720, glideTo: 190, peak: 0.26, decay: 0.07 });
  },
  beep: () => {
    playTone({ type: 'square', freq: 920, peak: 0.1, decay: 0.045 });
  },
  osu: () => {
    playTone({ type: 'sine', freq: 540, glideTo: 430, peak: 0.24, decay: 0.06 });
    playTone({ type: 'sine', freq: 1080, peak: 0.07, decay: 0.035 });
  },
  hitmarker: () => {
    playNoise({ type: 'highpass', freq: 3400, peak: 0.24, decay: 0.012 });
    playNoise({ type: 'highpass', freq: 4200, peak: 0.14, decay: 0.01, delay: 0.045 });
  },
  sine: () => playTone({ type: 'sine', freq: 520, peak: 0.22, decay: 0.045 }),
  triangle: () => playTone({ type: 'triangle', freq: 520, peak: 0.18, decay: 0.045 }),
  square: () => playTone({ type: 'square', freq: 520, peak: 0.09, decay: 0.04 }),
  sawtooth: () => playTone({ type: 'sawtooth', freq: 520, peak: 0.09, decay: 0.04 }),
  pentatonic: () => playScaleNote([0, 2, 4, 7, 9], 'sine', 0.16),
  wholetone: () => playScaleNote([0, 2, 4, 6, 8, 10], 'triangle', 0.14),
};

/** Play the selected keystroke sound when sound is switched on. */
export function playKeySound(): void {
  if (!current.soundOn) return;
  const voice = KEY_SOUNDS[current.sound] || KEY_SOUNDS.click;
  try {
    if (!ensureAudio()) {
      current = { ...current, soundOn: false };
      writeRaw(KEYS.soundOn, 'false');
      notify();
      return;
    }
    voice();
  } catch (error) {
    console.warn('Keystroke sound unavailable:', error);
    current = { ...current, soundOn: false };
    writeRaw(KEYS.soundOn, 'false');
    notify();
  }
}
