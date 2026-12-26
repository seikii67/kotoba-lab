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
