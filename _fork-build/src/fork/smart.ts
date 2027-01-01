import * as wanakana from 'wanakana';
import { toRomaji } from '../lib/romaji';
import type { StudyCard } from '../types';

/** A StudyCard reshaped into the fields the TangoType smart-typing core expects. */
export type WordObj = StudyCard & {
  kanji: string;
  reading: string;
  romaji: string;
};

const wordObjCache = new WeakMap<StudyCard, WordObj>();

export function normalizeRomaji(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .trim();
}

/** Build (and cache) the TangoType-shaped word for a StudyCard. */
export function wordForCard(card: StudyCard): WordObj {
  const cached = wordObjCache.get(card);
  if (cached) return cached;
  const reading = card.accepted[0] ?? '';
  let romaji = '';
  try {
    romaji = normalizeRomaji(toRomaji(reading));
  } catch {
    romaji = '';
  }
  const word = {
    ...card,
    kanji: card.prompt,
    reading,
    romaji,
    meaning: card.meaning,
  } as WordObj;
  wordObjCache.set(card, word);
  return word;
}

export function isKanji(ch: string): boolean {
  return /[\u4e00-\u9faf\u3400-\u4dbf]/.test(ch);
}

export function isHiragana(ch: string): boolean {
  return /[\u3040-\u309f]/.test(ch);
}

export function isKatakana(ch: string): boolean {
  return /[\u30a0-\u30ff]/.test(ch);
}

const SMALL_KANA = /[\u3083\u3085\u3087\u3041\u3043\u3045\u3047\u3049\u308e\u30e3\u30e5\u30e7\u30a1\u30a3\u30a5\u30a7\u30a9\u30ee]/;
const SOKUON_KANA = /[\u3063\u30c3]/;

/** Katakana → hiragana so either script matches the other. */
export function toHiraganaKey(ch: string): string {
  return ch.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export function isKanaKey(ch: string): boolean {
  return ch.length === 1 && (isHiragana(ch) || isKatakana(ch));
}

export function stripOkurigana(text: string): string {
  let seenKanji = false;
  let out = '';
  for (const ch of String(text)) {
    if (isKanji(ch)) {
      seenKanji = true;
      out += ch;
      continue;
    }
    if (seenKanji && (isHiragana(ch) || isKatakana(ch))) continue;
    out += ch;
  }
  return out || String(text);
}

/** The fork keeps the full kanji surface; display modes of TangoType are not exposed. */
const kanjiDisplay: string = 'normal';

export function kanaSpelling(word: Pick<WordObj, 'reading' | 'romaji' | 'kanji'>): string {
  if (word.reading) return toHiraganaKey(word.reading);
  try {
    return wanakana.toKana(word.romaji || '');
  } catch {
    return word.kanji;
  }
}

export function displayTextFor(word: Pick<WordObj, 'kanji' | 'reading' | 'romaji'>): string {
  if (!word || !word.kanji) return '';
  if (kanjiDisplay === 'kana') return kanaSpelling(word) || word.kanji;
  if (kanjiDisplay === 'okurigana') return stripOkurigana(word.kanji);
  return word.kanji;
}

export function isWrittenInKana(word: Pick<WordObj, 'kanji'>): boolean {
  const glyphs = [...(word.kanji || '')];
  return glyphs.length > 0 && glyphs.every((g) => isHiragana(g) || isKatakana(g));
}

interface SurfaceRun {
  type: 'kanji' | 'kana';
  text: string;
  okurigana?: boolean;
}

export function surfaceRuns(text: string): SurfaceRun[] {
  const runs: SurfaceRun[] = [];
  for (const ch of String(text)) {
    const type: 'kanji' | 'kana' = isKanji(ch) || ch === '々' ? 'kanji' : 'kana';
    const last = runs[runs.length - 1];
    if (last && last.type === type) last.text += ch;
    else runs.push({ type, text: ch });
  }
  return runs;
}

/** Both surface and reading are folded to hiragana before this is called. */
export function readingWithoutOkurigana(surface: string, reading: string): string | null {
  const runs = surfaceRuns(surface);
  let seenKanji = false;
  runs.forEach((run) => {
    if (run.type === 'kanji') seenKanji = true;
    else run.okurigana = seenKanji;
  });

  const walk = (i: number, at: number, kept: string): string | null => {
    if (i === runs.length) return at === reading.length ? kept : null;
    const run = runs[i];
    if (run.type !== 'kanji') {
      if (!reading.startsWith(run.text, at)) return null;
      return walk(i + 1, at + run.text.length, run.okurigana ? kept : kept + run.text);
    }
    const next = runs[i + 1];
    if (!next) return walk(i + 1, reading.length, kept + reading.slice(at));
    for (
      let found = reading.indexOf(next.text, at + 1);
      found >= 0;
      found = reading.indexOf(next.text, found + 1)
    ) {
      const done = walk(i + 1, found, kept + reading.slice(at, found));
      if (done !== null) return done;
    }
    return null;
  };
  return walk(0, 0, '');
}

export interface KanaUnit {
  kana: string;
  romaji: string;
}

const typedRomajiCache = new WeakMap<WordObj, string>();
const kanaUnitCache = new WeakMap<WordObj, { romaji: string; units: KanaUnit[] | null }>();

/** The romaji a word is typed as. The fork keeps the stored spelling unless an okurigana mode is set. */
export function typedRomajiFor(word: WordObj): string {
  if (!word || !word.romaji) return '';
  if (kanjiDisplay !== 'okurigana') return word.romaji;
  if (typedRomajiCache.has(word)) return typedRomajiCache.get(word) as string;

  let required = word.romaji;
  if (stripOkurigana(word.kanji) !== word.kanji) {
    try {
      const kept = readingWithoutOkurigana(toHiraganaKey(word.kanji), kanaSpelling(word));
      const letters = kept ? normalizeRomaji(toRomaji(kept)) : '';
      if (letters) required = letters;
    } catch (err) {
      console.error('Could not take the okurigana out of a reading:', err);
    }
  }
  typedRomajiCache.set(word, required);
  return required;
}

export function kanaUnitsFor(word: WordObj): KanaUnit[] | null {
  const required = typedRomajiFor(word);
  const cached = kanaUnitCache.get(word);
  if (cached && cached.romaji === required) return cached.units;

  let units: KanaUnit[] | null = null;
  try {
    const glyphs = [...word.kanji];
    const kana =
      glyphs.length && glyphs.every((g) => isHiragana(g) || isKatakana(g)) ? word.kanji : wanakana.toKana(required);
    const chars = [...toHiraganaKey(kana)];
    const built: KanaUnit[] = [];
    let i = 0;
    while (i < chars.length) {
      let unit = chars[i++];
      if (SOKUON_KANA.test(unit) && i < chars.length) unit += chars[i++];
      while (i < chars.length && SMALL_KANA.test(chars[i])) unit += chars[i++];
      built.push({ kana: unit, romaji: normalizeRomaji(toRomaji(unit)) });
    }
    if (built.length && built.map((u) => u.romaji).join('') === required) units = built;
  } catch (err) {
    console.error('Could not derive kana units:', err);
  }

  kanaUnitCache.set(word, { romaji: required, units });
  return units;
}

interface RomajiAlternate {
  letters: string;
  onlyKana?: RegExp;
}

export const ROMAJI_ALTERNATES: Record<string, RomajiAlternate[]> = {
  shi: [{ letters: 'si' }],
  sha: [{ letters: 'sya' }],
  shu: [{ letters: 'syu' }],
  sho: [{ letters: 'syo' }],
  chi: [{ letters: 'ti' }],
  tsu: [{ letters: 'tu' }],
  cha: [{ letters: 'tya' }],
  chu: [{ letters: 'tyu' }],
  cho: [{ letters: 'tyo' }],
  fu: [{ letters: 'hu' }],
  ji: [{ letters: 'zi' }, { letters: 'di', onlyKana: /[ぢヂ]/ }],
  ja: [{ letters: 'zya' }, { letters: 'jya' }],
  ju: [{ letters: 'zyu' }, { letters: 'jyu' }],
  jo: [{ letters: 'zyo' }, { letters: 'jyo' }],
  zu: [{ letters: 'du', onlyKana: /[づヅ]/ }],
};

export const LONGEST_ALTERNATE_KEY = Math.max(...Object.keys(ROMAJI_ALTERNATES).map((key) => key.length));

export function kanaUnitsByRomajiStart(word: WordObj): Map<number, KanaUnit> | null {
  const units = kanaUnitsFor(word);
  if (!units) return null;
  const byStart = new Map<number, KanaUnit>();
  let at = 0;
  units.forEach((unit) => {
    byStart.set(at, unit);
    at += unit.romaji.length;
  });
  return byStart;
}

let kanjiYomi: Record<string, string[]> | null = null;
let kanjiYomiPending: Promise<Record<string, string[]>> | null = null;

export function loadKanjiYomi(): Promise<Record<string, string[]>> {
  if (kanjiYomi) return Promise.resolve(kanjiYomi);
  if (kanjiYomiPending) return kanjiYomiPending;
  kanjiYomiPending = fetch('/kanji-yomi.json')
    .then((res) => (res.ok ? res.json() : {}))
    .then((data: Record<string, string[]>) => {
      kanjiYomi = data || {};
      return kanjiYomi;
    })
    .catch(() => {
      kanjiYomi = {};
      return kanjiYomi;
    });
  return kanjiYomiPending;
}

export function standaloneKanjiSpellings(word: WordObj): string[] {
  if (!kanjiYomi) return [];
  const shown = displayTextFor(word);
  if ([...shown].length !== 1 || !isKanji(shown)) return [];
  const readings = kanjiYomi[shown];
  if (!readings || !Array.isArray(readings)) return [];

  const spellings = new Set<string>();
  readings.forEach((kana) => {
    let letters = '';
    try {
      letters = normalizeRomaji(toRomaji(kana));
    } catch {
      letters = '';
    }
    if (letters && letters !== typedRomajiFor(word)) spellings.add(letters);
  });
  return [...spellings];
}

export interface RomajiAlternateResult {
  start: number;
  canonical: string;
  attempt: string;
  complete: boolean;
}

export function findRomajiAlternate(
  word: WordObj,
  cursor: number,
  pending: string | null,
  keyTyped: string,
): RomajiAlternateResult | null {
  const romaji = typedRomajiFor(word);

  const wholeWord = cursor === 0 || pending !== null ? standaloneKanjiSpellings(word) : [];
  if (wholeWord.length) {
    const attempt = (pending !== null ? pending : '') + keyTyped;
    let partialHere: RomajiAlternateResult | null = null;
    for (const spelling of wholeWord) {
      if (spelling === attempt) return { start: 0, canonical: romaji, attempt, complete: true };
      if (!partialHere && spelling.startsWith(attempt)) {
        partialHere = { start: 0, canonical: romaji, attempt, complete: false };
      }
    }
    if (partialHere) return partialHere;
  }

  let unitsByStart: Map<number, KanaUnit> | null | undefined;
  const kanaAt = (start: number): string | null => {
    if (unitsByStart === undefined) unitsByStart = kanaUnitsByRomajiStart(word);
    const unit = unitsByStart && unitsByStart.get(start);
    return unit ? unit.kana : null;
  };

  const tries =
    pending !== null
      ? [{ start: cursor, attempt: pending + keyTyped }]
      : Array.from({ length: LONGEST_ALTERNATE_KEY }, (_, back) => ({
          start: cursor - back,
          attempt: romaji.slice(cursor - back, cursor) + keyTyped,
        })).filter((t) => t.start >= 0);

  let partial: RomajiAlternateResult | null = null;
  for (const { start, attempt } of tries) {
    for (const [canonical, alternates] of Object.entries(ROMAJI_ALTERNATES)) {
      if (!romaji.startsWith(canonical, start)) continue;
      for (const alternate of alternates) {
        if (alternate.onlyKana && isWrittenInKana(word)) {
          const kana = kanaAt(start);
          if (!kana || !alternate.onlyKana.test(kana)) continue;
        }
        if (alternate.letters === attempt) {
          return { start, canonical, attempt, complete: true };
        }
        if (!partial && alternate.letters.startsWith(attempt)) {
          partial = { start, canonical, attempt, complete: false };
        }
      }
    }
  }
  return partial;
}

export interface WordDisplayState {
  /** Accepted characters followed by any trailing wrong characters. */
  typed: string[];
  romaji: string;
  done: boolean;
  /** How many characters at the end of `typed` are wrong-key characters. */
  wrong: number;
}

export interface WordTypingCallbacks {
  onKeySound?: () => void;
  onDisplayChange?: () => void;
  onUserActive?: () => void;
  onMistake?: (typed: string) => void;
  onComplete?: (canonical: string) => void;
  /** Normal mode: wrong keys stay in the input (red) and Backspace removes them. */
  keepMistakes?: boolean;
}

/**
 * TangoType's word-typing state machine, wrapped around one active word.
 * Accepts romaji (with alternates like si/ti/tu/hu/zi/du and standalone-kanji readings)
 * as well as kana keys, with the same Backspace rules as the original.
 */
export class WordTypingSession {
  readonly word: WordObj;
  readonly canonical: string;
  private callbacks: WordTypingCallbacks;
  private keepMistakes: boolean;
  private typedInput: string[] = [];
  private wrongInput: string[] = [];
  private kanaPartial = '';
  private romajiAlt = '';
  private done = false;

  constructor(word: WordObj, callbacks: WordTypingCallbacks = {}) {
    this.word = word;
    this.callbacks = callbacks;
    this.keepMistakes = Boolean(callbacks.keepMistakes);
    this.canonical = typedRomajiFor(word);
  }

  getState(): WordDisplayState {
    return {
      typed: [...this.typedInput, ...this.wrongInput],
      romaji: this.canonical,
      done: this.done,
      wrong: this.wrongInput.length,
    };
  }

  getTypedDisplay(): string {
    return this.typedInput.join('') + this.wrongInput.join('');
  }

  /** Restore an accepted romaji prefix without firing callbacks or touching stats. */
  restoreTyped(prefix: string): void {
    if (this.done) return;
    const canonical = [...this.canonical];
    const input = [...String(prefix || '').toLowerCase()];
    let count = 0;
    while (count < input.length && count < canonical.length && input[count] === canonical[count]) {
      count += 1;
    }
    if (count >= canonical.length && canonical.length > 0) count = canonical.length - 1;
    this.typedInput = canonical.slice(0, count);
    this.wrongInput = [];
    this.kanaPartial = '';
    this.romajiAlt = '';
  }

  handleKey(key: string): void {
    if (this.done) return;
    this.callbacks.onKeySound?.();

    const currentWord = this.word;
    const currentRomaji = this.canonical;
    const keyChar = isKanaKey(key) ? toHiraganaKey(key) : key.toLowerCase();

    if (key === 'Backspace') {
      if (this.wrongInput.length > 0) {
        this.wrongInput.pop();
        this.callbacks.onDisplayChange?.();
      } else if (this.kanaPartial) {
        this.kanaPartial = this.kanaPartial.slice(0, -1);
        this.callbacks.onDisplayChange?.();
      } else if (this.romajiAlt) {
        this.romajiAlt = this.romajiAlt.slice(0, -1);
        this.callbacks.onDisplayChange?.();
      } else if (this.typedInput.length > 0) {
        this.typedInput.pop();
        this.callbacks.onDisplayChange?.();
      }
      return;
    }

    if (key.length !== 1) return;
    this.callbacks.onUserActive?.();

    if (this.keepMistakes && this.wrongInput.length > 0) {
      // Wrong characters stay at the end of the input until Backspace removes them.
      const displayed = this.typedInput.join('') + this.wrongInput.join('') + keyChar;
      this.wrongInput.push(keyChar);
      this.callbacks.onMistake?.(displayed);
      this.callbacks.onDisplayChange?.();
      return;
    }

    const acceptKeypress = (letters: string[]): void => {
      letters.forEach((ch) => this.typedInput.push(ch));
      if (this.typedInput.length === currentRomaji.length) {
        this.done = true;
        this.typedInput = [];
        this.wrongInput = [];
        this.kanaPartial = '';
        this.romajiAlt = '';
        this.callbacks.onComplete?.(currentRomaji);
      }
    };

    const registerMistake = (): void => {
      const displayed =
        this.typedInput.join('') +
        this.wrongInput.join('') +
        this.kanaPartial +
        this.romajiAlt +
        keyChar;
      if (this.keepMistakes) {
        this.wrongInput.push(keyChar);
        this.kanaPartial = '';
        this.romajiAlt = '';
        this.callbacks.onMistake?.(displayed);
        return;
      }
      this.typedInput = [];
      this.wrongInput = [];
      this.kanaPartial = '';
      this.romajiAlt = '';
      this.callbacks.onMistake?.(displayed);
    };

    if (isKanaKey(key)) {
      if (this.romajiAlt) {
        registerMistake();
        this.callbacks.onDisplayChange?.();
        return;
      }

      const units = kanaUnitsFor(currentWord);
      let unit: KanaUnit | null = null;
      let unitStart = 0;
      for (const u of units || []) {
        if (this.typedInput.length < unitStart + u.romaji.length) {
          unit = u;
          break;
        }
        unitStart += u.romaji.length;
      }

      if (!unit || toHiraganaKey(key) !== unit.kana[this.kanaPartial.length]) {
        registerMistake();
      } else {
        this.kanaPartial += toHiraganaKey(key);
        if (this.kanaPartial.length === unit.kana.length) {
          this.kanaPartial = '';
          const upToUnitEnd = currentRomaji.slice(0, unitStart + unit.romaji.length);
          this.typedInput = [];
          acceptKeypress([...upToUnitEnd]);
        }
      }
      if (!this.done) this.callbacks.onDisplayChange?.();
      return;
    }

    const keyTyped = key.toLowerCase();
    const expectedChar = currentRomaji[this.typedInput.length];

    if (this.kanaPartial) {
      registerMistake();
    } else if (!this.romajiAlt && keyTyped === expectedChar) {
      acceptKeypress([keyTyped]);
    } else {
      const alt = findRomajiAlternate(currentWord, this.typedInput.length, this.romajiAlt || null, keyTyped);
      if (!alt) {
        registerMistake();
      } else if (alt.complete) {
        this.romajiAlt = '';
        this.typedInput = [...currentRomaji.slice(0, alt.start)];
        acceptKeypress([...currentRomaji.slice(alt.start, alt.start + alt.canonical.length)]);
      } else {
        this.romajiAlt = alt.attempt;
        this.typedInput = [...currentRomaji.slice(0, alt.start)];
      }
    }

    if (!this.done) this.callbacks.onDisplayChange?.();
  }
}
