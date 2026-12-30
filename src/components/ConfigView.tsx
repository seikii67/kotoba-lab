import { useState } from 'react';
import type { CSSProperties } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  applyJapaneseFont,
  applyTextSizes,
  DEFAULT_TEXT_SIZES,
  isJpFontId,
  isTextSize,
  JP_FONTS,
  TEXT_SIZE_LIMITS,
  type TextSizeKey,
} from '../lib/fonts';
import {
  isSoundProfileId,
  previewSoundProfile,
  resolveSoundProfile,
  SOUND_PROFILE_GROUPS,
} from '../lib/sounds';
import {
  loadFullPrefs,
  RETRY_DELAY_LIMITS,
  updatePrefs,
  type SavedPrefs,
} from '../lib/storage';

interface Props {
  theme: 'dark' | 'light';
  onThemeChange: (theme: 'dark' | 'light') => void;
}

const SIZE_ROWS: { key: TextSizeKey; id: string; label: string; hint: string }[] = [
  {
    key: 'prompt',
    id: 'size-prompt',
    label: 'Main expression (kanji prompt)',
    hint: 'The big word on word cards. Sentence cards keep a responsive sentence prompt instead.',
  },
  {
    key: 'reading',
    id: 'size-reading',
    label: 'Reading & input',
    hint: 'The revealed reading, the typing input, and the sentence reading line.',
  },
  {
    key: 'meaning',
    id: 'size-meaning',
    label: 'Definition',
    hint: 'The meaning line shown after a hint, miss, or correct answer.',
  },
];

function formatRem(value: number): string {
  return `${Number(value.toFixed(2))}rem`;
}

function sliderStyle(value: number, min: number, max: number): CSSProperties & { '--pct': string } {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return { '--pct': `${Math.round(pct * 10) / 10}%` };
}

function sizeValue(prefs: SavedPrefs, key: TextSizeKey): number {
  if (key === 'prompt') return prefs.promptSize;
  if (key === 'reading') return prefs.readingSize;
  return prefs.meaningSize;
}

export default function ConfigView({ theme, onThemeChange }: Props) {
  const [prefs, setPrefs] = useState<SavedPrefs>(() => loadFullPrefs());

  function setSize(key: TextSizeKey, value: number) {
    if (!isTextSize(key, value)) return;
    let next: SavedPrefs;
    if (key === 'prompt') next = updatePrefs({ promptSize: value });
    else if (key === 'reading') next = updatePrefs({ readingSize: value });
    else next = updatePrefs({ meaningSize: value });
    setPrefs(next);
    applyTextSizes({ prompt: next.promptSize, reading: next.readingSize, meaning: next.meaningSize });
  }

  function resetSizes() {
    const next = updatePrefs({
      promptSize: DEFAULT_TEXT_SIZES.prompt,
      readingSize: DEFAULT_TEXT_SIZES.reading,
      meaningSize: DEFAULT_TEXT_SIZES.meaning,
    });
    setPrefs(next);
    applyTextSizes({ prompt: next.promptSize, reading: next.readingSize, meaning: next.meaningSize });
  }

  function setRetryDelay(value: number) {
    if (!Number.isInteger(value) || value < RETRY_DELAY_LIMITS.min || value > RETRY_DELAY_LIMITS.max) return;
    setPrefs(updatePrefs({ retryDelayMin: value }));
  }

  function changeFont(value: string) {
    if (!isJpFontId(value)) return;
    const next = updatePrefs({ jpFont: value });
    setPrefs(next);
    applyJapaneseFont(next.jpFont);
  }

  function setSoundEnabled(enabled: boolean) {
    setPrefs(updatePrefs({ soundEnabled: enabled }));
  }

  function changeSoundProfile(value: string) {
    if (!isSoundProfileId(value)) return;
    const next = updatePrefs({ soundProfile: value });
    setPrefs(next);
    if (next.soundEnabled) previewSoundProfile(value, 'normal');
  }

  function setAutoPlay(enabled: boolean) {
    setPrefs(updatePrefs({ autoPlayAudio: enabled }));
  }

  const activeSoundProfile = resolveSoundProfile(prefs.soundProfile, 'normal');
  const autoSoundLabel = resolveSoundProfile('auto', 'normal').label;
  const labelCell = 'kl-label sm:mb-0 sm:pt-2';
  const hint = 'mt-2 text-xs leading-relaxed text-[var(--faint)]';

  return (
    <div className="kl-shell pb-16 pt-8 sm:pt-10">
      <header className="mb-8 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--faint)]">Config</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Typing settings</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
          Saved in this browser and applied to every session.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex flex-col gap-5">
          <section className="kl-panel p-5 sm:p-7" aria-label="Typing card text sizes">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
              <div>
                <h2 className="text-base font-semibold">Typing card text</h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--faint)]">
                  Only the typing card changes; menus and lists stay at normal size.
                </p>
              </div>
              <button
                type="button"
                className="kl-btn kl-btn-ghost px-2! py-1! text-xs"
                onClick={resetSizes}
              >
                <RotateCcw size={12} /> Reset to defaults
              </button>
            </div>

            <div className="mt-6 space-y-6">
              {SIZE_ROWS.map((row) => {
                const limits = TEXT_SIZE_LIMITS[row.key];
                const value = sizeValue(prefs, row.key);
                return (
                  <div key={row.key}>
                    <div className="flex items-baseline justify-between gap-3">
                      <label htmlFor={row.id} className="text-sm font-medium">
                        {row.label}
                      </label>
                      <output
                        htmlFor={row.id}
                        className="text-sm font-semibold tabular-nums text-[var(--accent)]"
                        aria-live="polite"
                      >
                        {formatRem(value)}
                      </output>
                    </div>
                    <input
                      id={row.id}
                      type="range"
                      className="kl-slider mt-2"
                      min={limits.min}
                      max={limits.max}
                      step={limits.step}
                      value={value}
                      style={sliderStyle(value, limits.min, limits.max)}
                      aria-valuetext={formatRem(value)}
                      onChange={(event) => setSize(row.key, Number(event.target.value))}
                    />
                    <p className="mt-1 text-xs leading-relaxed text-[var(--faint)]">{row.hint}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="kl-panel p-5 sm:p-7" aria-label="Timing and appearance">
            <h2 className="mb-6 text-base font-semibold">Session &amp; appearance</h2>

            <div className="grid gap-x-6 gap-y-5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
              {/* Retry delay */}
              <label htmlFor="retry-delay" className={labelCell}>
                Retry delay
              </label>
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs text-[var(--muted)]">Missed or hint-used words return after</span>
                  <output
                    htmlFor="retry-delay"
                    className="shrink-0 text-sm font-semibold tabular-nums text-[var(--accent)]"
                    aria-live="polite"
                  >
                    {prefs.retryDelayMin} min
                  </output>
                </div>
                <input
                  id="retry-delay"
                  type="range"
                  className="kl-slider mt-2"
                  min={RETRY_DELAY_LIMITS.min}
                  max={RETRY_DELAY_LIMITS.max}
                  step={RETRY_DELAY_LIMITS.step}
                  value={prefs.retryDelayMin}
                  style={sliderStyle(prefs.retryDelayMin, RETRY_DELAY_LIMITS.min, RETRY_DELAY_LIMITS.max)}
                  aria-valuetext={`${prefs.retryDelayMin} minutes`}
                  onChange={(event) => setRetryDelay(Number(event.target.value))}
                />
                <p className={hint}>
                  Words you miss or use a hint on come back after this delay and repeat until typed correctly. Once
                  new cards run out, pending retries return early so the session never stalls.
                </p>
              </div>

              {/* Japanese font */}
              <label htmlFor="jp-font-select" className={labelCell}>
                Japanese font
              </label>
              <div>
                <select
                  id="jp-font-select"
                  className="kl-select sm:max-w-xs"
                  value={prefs.jpFont}
                  onChange={(event) => changeFont(event.target.value)}
                >
                  {JP_FONTS.map((font) => (
                    <option key={font.id} value={font.id}>
                      {font.label}
                    </option>
                  ))}
                </select>
                <p className="font-jp mt-2 text-base font-semibold">日本語の字形 — あいうえお 漢字</p>
              </div>

              {/* Theme */}
              <span id="theme-label" className={labelCell}>
                Theme
              </span>
              <div>
                <div className="kl-seg w-full sm:w-auto sm:justify-self-start" role="group" aria-labelledby="theme-label">
                  <button
                    type="button"
                    className="kl-seg-btn flex-1 sm:flex-none"
                    aria-pressed={theme === 'dark'}
                    onClick={() => onThemeChange('dark')}
                  >
                    Dark
                  </button>
                  <button
                    type="button"
                    className="kl-seg-btn flex-1 sm:flex-none"
                    aria-pressed={theme === 'light'}
                    onClick={() => onThemeChange('light')}
                  >
                    Light
                  </button>
                </div>
                <p className={hint}>The same toggle also sits in the header.</p>
              </div>

              {/* Typing sounds */}
              <span id="sounds-label" className={labelCell}>
                Typing sounds
              </span>
              <div>
                <div
                  className="kl-seg w-full sm:w-auto sm:justify-self-start"
                  role="group"
                  aria-labelledby="sounds-label"
                >
                  <button
                    type="button"
                    className="kl-seg-btn flex-1 sm:flex-none"
                    aria-pressed={prefs.soundEnabled}
                    onClick={() => setSoundEnabled(true)}
                  >
                    On
                  </button>
                  <button
                    type="button"
                    className="kl-seg-btn flex-1 sm:flex-none"
                    aria-pressed={!prefs.soundEnabled}
                    onClick={() => setSoundEnabled(false)}
                  >
                    Off
                  </button>
                </div>
                <label htmlFor="sound-profile-select" className="mt-3 block text-xs font-medium text-[var(--muted)]">
                  Sound profile
                </label>
                <select
                  id="sound-profile-select"
                  className="kl-select mt-1.5 sm:max-w-xs"
                  value={prefs.soundProfile}
                  onChange={(event) => changeSoundProfile(event.target.value)}
                >
                  <option value="auto">Auto ({autoSoundLabel})</option>
                  {SOUND_PROFILE_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.profiles.map((profile) => (
                        <option key={profile.id} value={profile.id}>
                          {profile.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <p className={hint}>
                  {prefs.soundEnabled
                    ? `Synthesized key, miss and correct cues. Current profile: ${activeSoundProfile.label} — ${activeSoundProfile.description}${
                        prefs.soundProfile === 'auto' ? ` (auto: ${autoSoundLabel})` : ''
                      }.`
                    : 'No typing cues. Word audio still plays when a card appears if Autoplay is on, or with Alt+P.'}
                </p>
              </div>

              {/* Autoplay audio */}
              <span id="autoplay-label" className={labelCell}>
                Autoplay audio
              </span>
              <div>
                <div
                  className="kl-seg w-full sm:w-auto sm:justify-self-start"
                  role="group"
                  aria-labelledby="autoplay-label"
                >
                  <button
                    type="button"
                    className="kl-seg-btn flex-1 sm:flex-none"
                    aria-pressed={prefs.autoPlayAudio}
                    onClick={() => setAutoPlay(true)}
                  >
                    On
                  </button>
                  <button
                    type="button"
                    className="kl-seg-btn flex-1 sm:flex-none"
                    aria-pressed={!prefs.autoPlayAudio}
                    onClick={() => setAutoPlay(false)}
                  >
                    Off
                  </button>
                </div>
                <p className={hint}>
                  Play card audio automatically when a card appears, including when a missed word comes back. Alt+P
                  replays it.
                </p>
              </div>
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <section className="kl-panel p-5" aria-label="Typing card preview">
            <h2 className="text-base font-semibold">Preview</h2>
            <div className="mt-4 rounded-[12px] border border-[var(--line)] bg-[var(--bg)] px-4 py-7 text-center">
              <p className="kl-prompt font-jp break-words font-semibold tracking-tight">成績</p>
              <p className="kl-typing-reading font-jp-sans mt-3 break-words font-semibold tracking-wide text-[var(--good)]">
                せいせき
              </p>
              <p className="kl-meaning mx-auto mt-2 max-w-xs break-words leading-relaxed text-[var(--muted)]">
                grades; academic record
              </p>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[var(--faint)]">
              Sizes are shown live on the card. Sentence mode keeps a responsive sentence prompt and uses the
              reading and definition sizes for its reading, input and meaning.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
