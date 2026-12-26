export type Ease = 1 | 2 | 3 | 4;
export type CardSource = 'whole' | 'due-today' | 'due-tomorrow';
export type OrderMode = 'weak-first' | 'shuffle' | 'deck-order';
export type StudyMode = 'practice' | 'review';
export type Difficulty = 'normal' | 'expert' | 'master';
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
}

export type MappingsMap = Record<string, FieldMapping>;

export interface StudyCard {
  cardId: number;
  noteId: number;
  deckName: string;
  modelName: string;
  prompt: string;
  accepted: string[];
  meaning: string;
  /** Media filenames from `[sound:…]` tags that hold the word's own audio. */
  audio: string[];
}

export type FirstTry = 'correct' | 'miss' | 'typo';
export type RetryResult = 'correct' | 'miss';

export interface CardOutcome {
  card: StudyCard;
  firstTry: FirstTry;
  typed: string;
  elapsedMs: number;
  retry?: RetryResult;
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
  /** Play word audio automatically when the result card flips into view. */
  autoPlayAudio: boolean;
  /** Keyed by mappingKey(deckName, modelName). */
  mappings: MappingsMap;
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
  /** Result of the latest graded first attempt; null when only typos were logged. */
  lastResult?: 'pass' | 'fail' | null;
  lastAttemptAt: number | null;
  lastMissAt: number | null;
  updatedAt: number;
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
