export const JP_FONTS = [
  {
    id: 'zen-maru-gothic',
    label: 'Zen Maru Gothic',
    stack: '"Zen Maru Gothic", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif',
  },
  {
    id: 'noto-sans-jp',
    label: 'Noto Sans JP',
    stack: '"Noto Sans JP", "Yu Gothic UI", "Hiragino Sans", sans-serif',
  },
  {
    id: 'noto-serif-jp',
    label: 'Noto Serif JP',
    stack: '"Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", serif',
  },
  {
    id: 'm-plus-rounded-1c',
    label: 'M PLUS Rounded 1c',
    stack: '"M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif',
  },
  {
    id: 'klee-one',
    label: 'Klee One',
    stack: '"Klee One", "Yu Mincho", "Hiragino Mincho ProN", serif',
  },
  {
    id: 'shippori-mincho',
    label: 'Shippori Mincho',
    stack: '"Shippori Mincho", "Yu Mincho", "Hiragino Mincho ProN", serif',
  },
  {
    id: 'yu-gothic',
    label: 'Yu Gothic UI (Windows)',
    stack: '"Yu Gothic UI", "Yu Gothic", "Hiragino Sans", sans-serif',
  },
  {
    id: 'yu-mincho',
    label: 'Yu Mincho (Windows)',
    stack: '"Yu Mincho", "YuMincho", "Hiragino Mincho ProN", serif',
  },
] as const;

export type JpFontId = (typeof JP_FONTS)[number]['id'];

export const DEFAULT_JP_FONT: JpFontId = 'zen-maru-gothic';

export function isJpFontId(value: unknown): value is JpFontId {
  return typeof value === 'string' && JP_FONTS.some((font) => font.id === value);
}

export function resolveJpFont(id: string | undefined): (typeof JP_FONTS)[number] {
  return JP_FONTS.find((font) => font.id === id) ?? JP_FONTS[0];
}

/** Apply the chosen Japanese font stack globally through the CSS variable. */
export function applyJapaneseFont(id: string | undefined): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--font-jp-family', resolveJpFont(id).stack);
}

/** Typing-card text sizes in rem; the rest of the interface always keeps the normal 16px root. */
export interface TextSizes {
  /** Main expression (kanji prompt) size. */
  prompt: number;
  /** Reading line and typing input size. */
  reading: number;
  /** Definition (meaning) size. */
  meaning: number;
}

export const TEXT_SIZE_LIMITS = {
  prompt: { min: 1.5, max: 8, step: 0.25, default: 3.75 },
  reading: { min: 1, max: 4, step: 0.25, default: 2 },
  meaning: { min: 0.75, max: 2.25, step: 0.25, default: 1 },
} as const;

export type TextSizeKey = keyof typeof TEXT_SIZE_LIMITS;

export const DEFAULT_TEXT_SIZES: TextSizes = {
  prompt: TEXT_SIZE_LIMITS.prompt.default,
  reading: TEXT_SIZE_LIMITS.reading.default,
  meaning: TEXT_SIZE_LIMITS.meaning.default,
};

export function isTextSize(key: TextSizeKey, value: unknown): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return false;
  const { min, max } = TEXT_SIZE_LIMITS[key];
  return value >= min && value <= max;
}

export function resolveTextSizes(sizes: Partial<TextSizes> | undefined): TextSizes {
  return {
    prompt: isTextSize('prompt', sizes?.prompt) ? (sizes!.prompt as number) : DEFAULT_TEXT_SIZES.prompt,
    reading: isTextSize('reading', sizes?.reading) ? (sizes!.reading as number) : DEFAULT_TEXT_SIZES.reading,
    meaning: isTextSize('meaning', sizes?.meaning) ? (sizes!.meaning as number) : DEFAULT_TEXT_SIZES.meaning,
  };
}

/** Apply the typing text sizes as CSS variables so only the typing cards change. */
export function applyTextSizes(sizes: Partial<TextSizes> | undefined): TextSizes {
  const resolved = resolveTextSizes(sizes);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.style.setProperty('--prompt-size', `${resolved.prompt}rem`);
    root.style.setProperty('--reading-size', `${resolved.reading}rem`);
    root.style.setProperty('--meaning-size', `${resolved.meaning}rem`);
  }
  return resolved;
}
