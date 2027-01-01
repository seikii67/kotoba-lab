export type CardSource = 'whole' | 'due-today' | 'due-tomorrow';
export type OrderMode = 'weak-first' | 'shuffle' | 'deck-order';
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

export type FirstTry = 'correct' | 'miss';

export interface SessionConfig {
  backend: Backend;
  deckName: string;
  source: CardSource;
  order: OrderMode;
  /** How many cards to load. 0 means Max: every card in the selected pool. */
  count: number;
  /** Cumulative misses needed for a word to count as a mistake; null turns the Mistake Book off. */
  mistakeThreshold: number | null;
  /** True when the loaded pool is the Mistake Book itself. */
  mistakeBook?: boolean;
  /** When set, build the session from these exact card IDs (mistake-book review). */
  drillCardIds?: number[];
  /** Keyed by mappingKey(deckName, modelName). */
  mappings: MappingsMap;
}

/** One card's result inside a typing test. */
export interface SessionOutcome {
  card: StudyCard;
  /** 'correct' when the card was cleared without a wrong key this session. */
  firstTry: FirstTry;
  /** Time spent on the card up to its first attempt result, in ms. */
  elapsedMs: number;
  /** Wrong attempts on this card during this session. */
  misses: number;
}

export interface SessionSummaryData {
  /** Correct clears, including repeats across cycles. */
  wordsTyped: number;
  /** Wrong-key attempts across the whole test. */
  misses: number;
  /** Unique cards cleared without a single miss this session. */
  clean: number;
  /** Unique cards touched before ending the test. */
  unique: number;
  /** Cards loaded into the board. */
  loaded: number;
  /** Full passes through the loaded queue finished. */
  cycles: number;
  elapsedMs: number;
  /** Touched cards in loaded order. */
  outcomes: SessionOutcome[];
}

export interface SessionLogEntry {
  at: number;
  deckName: string;
  /** Correct clears, including repeats across cycles. */
  wordsTyped: number;
  /** Unique cards touched. */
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
  /** Result of the latest graded attempt; null when untouched. */
  lastResult?: 'pass' | 'fail' | null;
  lastAttemptAt: number | null;
  lastMissAt: number | null;
  updatedAt: number;
}

export interface DeckSource {
  backend: Backend;
  listDecks(): Promise<string[]>;
  listCards(deck: string, source: CardSource): Promise<number[]>;
  cardsInfo(cardIds: number[]): Promise<AnkiCardInfo[]>;
  /** Resolve an Anki media filename to a playable object URL, when the backend has media. */
  getMediaUrl?(filename: string): Promise<string | null>;
  /** Drop cached pool IDs, card data and selections (explicit Reload only). */
  clearCache?(): void | Promise<void>;
}
