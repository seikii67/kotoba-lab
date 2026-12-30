export type Ease = 1 | 2 | 3 | 4;
export type CardSource = 'whole' | 'due-today' | 'due-tomorrow';
export type OrderMode = 'weak-first' | 'shuffle' | 'deck-order';
export type StudyMode = 'practice' | 'review';
export type Difficulty = 'normal' | 'expert' | 'master';
export type SoundProfileId =
  | 'auto'
  | 'click'
  | 'thock'
  | 'typewriter'
  | 'pop'
  | 'beep'
  | 'osu'
  | 'hitmarker'
  | 'sine'
  | 'triangle'
  | 'square'
  | 'sawtooth'
  | 'pentatonic'
  | 'whole-tone';
export type CardKind = 'word' | 'sentence';
export type Backend = 'anki' | 'mock';
export type ConnectionStatus = 'checking' | 'online' | 'offline';

export interface FieldValue {
  value: string;
  order: number;
}

/** The subset of AnkiConnect's cardsInfo response this app uses. */
export interface AnkiCardInfo {
  cardId: number;
  noteId: number;
  deckName: string;
  modelName: string;
  fields: Record<string, FieldValue>;
  due?: number;
  queue?: number;
}

export interface FieldMapping {
  expression: string;
  reading: string;
  meaning: string;
  /** Sentence-mode fields. Optional so existing saved word mappings stay valid. */
  sentence?: string;
  sentenceReading?: string;
  sentenceMeaning?: string;
  sentenceTarget?: string;
}

export type MappingsMap = Record<string, FieldMapping>;

export interface FuriganaSegment {
  text: string;
  /** Kana reading when the segment carries furigana different from its text. */
  reading?: string;
  /** True for the card's target word inside a sentence. */
  target?: boolean;
}

export interface SentenceData {
  text: string;
  /** Full kana reading of the sentence (may be empty until furigana is derived). */
  reading: string;
  segments: FuriganaSegment[];
}

export interface StudyCard {
  /** Defaults to 'word' when absent (records from earlier versions). */
  kind?: CardKind;
  cardId: number;
  noteId: number;
  deckName: string;
  modelName: string;
  prompt: string;
  accepted: string[];
  meaning: string;
  /** Media filenames from `[sound:…]` tags that hold the word's own audio. */
  audio: string[];
  /** Present on sentence cards. */
  sentence?: SentenceData;
  /** The word being learned inside the sentence, when known. */
  target?: string;
}

export type FirstTry = 'correct' | 'miss' | 'typo';
export type RetryResult = 'correct' | 'miss';

export interface CardOutcome {
  card: StudyCard;
  firstTry: FirstTry;
  typed: string;
  elapsedMs: number;
  retry?: RetryResult;
  /** True when a reading or meaning hint was used on the first attempt. */
  hinted?: boolean;
}

export interface SessionConfig {
  backend: Backend;
  deckName: string;
  source: CardSource;
  order: OrderMode;
  count: number;
  mode: StudyMode;
  /** Typing strictness: normal keeps red input editable, expert resets, master fails on one wrong key. */
  difficulty: Difficulty;
  /** Word drilling or full-sentence typing. */
  cardType: CardKind;
  /** Synthesized typing cues (key / miss / correct). */
  soundEnabled: boolean;
  /** Picked sound profile; 'auto' follows difficulty (Soft / Digital / Chime). */
  soundProfile: SoundProfileId;
  /** Show the answer under the input after this many consecutive wrong tries; 0 disables. */
  autoRevealAfter: number;
  /** Milliseconds to wait on a result before moving on automatically; 0 disables. */
  autoNextDelayMs: number;
  /** Play word audio automatically when the result card flips into view. */
  autoPlayAudio: boolean;
  /** Start the rating screen already filled with suggested grades for confirmation. */
  ratingPrefill?: boolean;
  /** Play the card's audio as soon as it appears, before the answer is shown. */
  listenFirst?: boolean;
  /** How long missed or hint-used words wait before returning (default 5 minutes). */
  retryDelayMs?: number;
  /** When set, build the session from these exact card IDs (mistake-book drill). */
  drillCardIds?: number[];
  /** Per-card kind for a mixed mistake-book drill; falls back to cardType. */
  drillCardKinds?: Record<number, CardKind>;
  /** Keyed by mappingKey(deckName, modelName). */
  mappings: MappingsMap;
}

/** In-progress typing state saved so a refresh can resume at the current card. */
export interface TypingProgress {
  round: 1 | 2;
  index: number;
  retryCards: StudyCard[];
  outcomes: CardOutcome[];
}

/** In-progress rating state saved with the session snapshot. */
export interface RatingProgress {
  index: number;
  ratings: Partial<Record<number, Ease>>;
  phase: 'rate' | 'confirm';
  outcomes: CardOutcome[];
}

export interface SessionSnapshot {
  version: 1;
  savedAt: number;
  view: 'typing' | 'rating';
  config: SessionConfig;
  cards: StudyCard[];
  outcomes: CardOutcome[];
  typing?: TypingProgress;
  rating?: RatingProgress;
}

export interface PendingRating {
  id: string;
  card: number;
  ease: Ease;
  deckName: string;
  prompt: string;
  reading: string;
  createdAt: number;
}

export interface SessionLogEntry {
  at: number;
  deckName: string;
  total: number;
  clean: number;
  misses: number;
  typos: number;
  avgCleanMs: number;
}

export interface StatRecord {
  cardId: number;
  deckName: string;
  prompt: string;
  reading: string;
  meaning: string;
  attempts: number;
  misses: number;
  typoCount: number;
  totalMs: number;
  currentCleanStreak: number;
  lastCleanDates: string[];
  /** Word audio media filenames captured for the mistake book. */
  audio?: string[];
  /** Word vs full-sentence card; absent on rows saved before this field existed. */
  kind?: CardKind;
  /** Result of the latest graded first attempt; null when only typos were logged. */
  lastResult?: 'pass' | 'fail' | null;
  lastAttemptAt: number | null;
  lastMissAt: number | null;
  updatedAt: number;
}

/** A stat row already rated and moved out of the active mistake book. */
export interface ArchivedRecord extends StatRecord {
  verdict: 'pass' | 'fail';
  ease: Ease;
  archivedAt: number;
}

export interface SendSummary {
  attempted: number;
  succeeded: number;
  failed: number;
  demo: boolean;
  skipped: boolean;
}

export interface SessionReport {
  outcomes: CardOutcome[];
  ratings: Partial<Record<number, Ease>>;
  send: SendSummary | null;
}

export interface DeckSource {
  backend: Backend;
  listDecks(): Promise<string[]>;
  listCards(deck: string, source: CardSource): Promise<number[]>;
  cardsInfo(cardIds: number[]): Promise<AnkiCardInfo[]>;
  answerCards(ratings: { card: number; ease: Ease }[]): Promise<boolean[]>;
  /** Resolve an Anki media filename to a playable object URL, when the backend has media. */
  getMediaUrl?(filename: string): Promise<string | null>;
  /** Drop cached card-ID lists, e.g. before building a fresh session. */
  clearCache?(): void;
}
