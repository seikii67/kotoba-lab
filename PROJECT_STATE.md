# kotoba-lab: Project State

## Current Status
- **Status:** `active` — TangoType-style overhaul done and verified on localhost:4173 (not deployed). Live site at `https://kotoba.uogh.workers.dev/` is untouched.

## 1. Goal & Stack
- **Goal:** Local desktop study app in the spirit of TangoType: grid-based Anki typing sessions. Type the reading of a word (or whole sentence), Tab reveals reading, Shift alone reveals meaning, wrong keys reveal answer and requeue the card after a delay, and the end screen sends Good to Anki only for first-try correct cards after explicit confirmation.
- **Stack:** Vite 8 + React 19 + TypeScript 7 + Tailwind v4 (`@tailwindcss/vite`); `wanakana` (romaji→kana), `dexie` (IndexedDB stats), `lucide-react`, `kuroshiro` + `kuroshiro-analyzer-kuromoji` (auto furigana); Vitest for unit tests. No backend server of its own.

## 2. Run / Build / Deploy
- `npm run dev` → http://127.0.0.1:5173; `npm run preview` → http://localhost:4173 (Vite proxies `/anki` → `http://127.0.0.1:8765`, `/jisho` → `https://jisho.org` on both).
- `npm test` → Vitest. `npm run build` → `tsc -b && vite build` → `dist/`. `pretest`/`prebuild` copy kuromoji dict files.
- Requires Anki desktop open with AnkiConnect for the real deck; otherwise ANKI tab offers "Demo deck".
- **Do not deploy or push unless Seki asks.** Deploy is `npm run deploy` (Cloudflare Worker `kotoba` + assets); `https://kotoba.uogh.workers.dev` is already in AnkiConnect `webCorsOriginList` (`C:\Users\seiki\AppData\Roaming\Anki2\addons21\2055492159\meta.json`, backup `meta.json.bak-kotoba`).

## 3. Architecture / Key Files
- `src/App.tsx` — shell with tabs TYPE / ANKI / CONFIG / MISTAKES (Mistakes kept reachable as a tab). Views: `'type' | 'anki' | 'config' | 'mistakes' | 'typing' | 'summary'`; TYPE stays highlighted during typing/summary; nav hidden during typing where header shows deck + mode. Theme state (`dark` default | `light`, `kotoba-lab.theme.v1`). Mount effect applies `applyJapaneseFont` + `applyTextSizes`. `startDrill` builds a review drill from mistake-book rows (uses prefs `retryDelayMin * 60000`). `handleTypingComplete` appends daily log (`typos: 0`) and opens Summary.
- `src/components/TypeView.tsx` — TYPE launcher: deck status, card pool, order, count, mode (practice/review), card type (word/sentence), Start button, links to Anki/Config/Mistakes.
- `src/components/AnkiView.tsx` — ANKI tab: card source (Anki collection / Demo deck), deck select, reload, card pool, field mapping with previews (sentence furigana derived when missing). Persists backend/deck/source/cardType; never overwrites a saved real `deckName` while backend is mock (`savedDeckRef`).
- `src/components/ConfigView.tsx` — CONFIG tab: sliders for main expression (default 3.75rem), reading & input (2rem), definition (1rem), retry delay (1–15 min, default 5), Japanese font, theme, sounds + group/select, preview card with live `rem` labels. Reset to defaults.
- `src/components/TypingView.tsx` — props `{ cards, config, onComplete, onExit, playAudio? }`. Grid of cards (`.kl-card-grid`, states: pending / active / review / active-review / correct / review-cleared), big active prompt, continuous typing with auto-next (`{wrong:1600, hinted:900, correct:320}` ms). `Tab` = reading/furigana hint, `Shift` pressed alone = meaning hint, `Alt+P` = audio, `Enter`/`Space` = skip after answer, `Esc` = confirm exit. Either hint marks "Need to review". Wrong key immediately reveals reading + meaning, marks "Need to review", skips and requeues. Correct-on-retry shows "review cleared". When fresh queue empties, pending retries are pulled forward early ("Review · no new cards left"). Logs first attempts only via `recordFirstAttemptWithPrevious`.
- `src/lib/typingQueue.ts` (+ `typingQueue.test.ts`) — pure queue: `createTypingQueue`, `pullNextCard`, `scheduleRetry`; fresh cards first, then due retries, then early pull.
- `src/components/SummaryView.tsx` — props `{ config, outcomes, onNewSession, onOpenMistakes }`. Two lists: "Need to review" (missed or hint-used, badges `HINT USED` / `MISSED`, "You typed …", "Cleared on retry") and "First-try correct". Send flow (idle → confirm → sending → done) only when `mode === 'review'` and first-try list non-empty; real backend calls `getDeckSource('anki').answerCards(firstTry.map(o => ({card: o.card.cardId, ease: 3})))`; demo simulates. Practice shows "Anki was not touched."
- `src/components/MistakesView.tsx` — mistake book, sorting/filter/search, Grade cards (Good/Again) with confirm, drill button; unchanged API `{onStart, onDrill}`.
- `src/components/SentenceText.tsx`, `SentenceSample.tsx` — ruby/furigana and `<mark class="kl-target">` rendering; async furigana derivation for previews.
- `src/lib/fonts.ts` — Japanese font stack (`JP_FONTS`, default `zen-maru-gothic`), `TextSizes` (`prompt`, `reading`, `meaning`), `TEXT_SIZE_LIMITS`, `DEFAULT_TEXT_SIZES` (3.75 / 2 / 1), `applyTextSizes({ prompt, reading, meaning })` sets `--prompt-size` / `--reading-size` / `--meaning-size`.
- `src/lib/storage.ts` — prefs (`kotoba-lab.prefs.v1`): `backend`, `deckName`, `source`, `order`, `count`, `mode`, `difficulty`, `cardType`, `soundEnabled`, `soundProfile`, `jpFont`, `promptSize`, `readingSize`, `meaningSize`, `retryDelayMin`; `RETRY_DELAY_LIMITS` (1–15, default 5), `loadFullPrefs`, `updatePrefs`, `loadSavedMappings`, `appendDailyLog`. Old `fontScale` ignored.
- `src/types.ts` — `SessionConfig.retryDelayMs`, `CardOutcome.hinted`; `StudyCard` (`kind: 'word' | 'sentence'`, `sentence?`, `target?`), `CardOutcome`, `SessionReport`, etc.
- `src/lib/anki.ts` — `getDeckSource('anki' | 'mock')`. Real source calls AnkiConnect directly at `http://127.0.0.1:8765` first, falls back to `/anki` proxy. `cardsInfo` uses `cardsToNotes` + `notesInfo` (smaller payload); 20s client timeout; Worker `/anki` retries 3×.
- `src/lib/mapping.ts`, `session.ts`, `text.ts`, `sentence.ts`, `sounds.ts` (13 profiles + `auto`), `audio.ts` (`playWordAudio`/`stopWordAudio` with stale-async guard), `dictionary.ts` (Jisho exact match, cached), `grade.ts`, `db.ts`.
- `src/index.css` — theme vars (`:root` / `:root[data-theme="dark"]`), root text-size vars (`--prompt-size: 3.75rem`, `--reading-size: 2rem`, `--meaning-size: 1rem`, `--slider-fill`), `body` at normal 16px, `.kl-tab`, `.kl-slider` (blue fill via `--pct`), `.kl-prompt` / `.kl-sentence-prompt` / `.kl-typing-reading` / `.kl-meaning`, `.kl-card-grid*` / `.kl-card-tile` states, `.kl-input` uses `--reading-size`.
- `src/data/mockDeck.ts` — demo deck (21 cards incl. sentences) for offline testing.
- Leftovers: `src/lib/shortcuts.ts` and old `.kl-rating-*` CSS are unused; `SetupView.tsx` / `RatingView.tsx` deleted.

## 4. Hard Rules & Gotchas
- **Anki writes:** never call `answerCards` except behind explicit user confirmation in SummaryView (review mode, real backend) or MistakesView's existing grade-confirm flow. Practice mode and demo backend never touch Anki. Never test real Anki with `answerCards`.
- **Never call** `answerCards` automatically at session end — always the confirm step.
- **No global text scaling:** do not reintroduce `fontScale` or root `font-size` scaling; UI stays 16px and only typing-card text uses the three CSS vars. Sentence cards keep the responsive prompt (`--sentence` clamp) but use reading/meaning sliders.
- Do not load whole decks: `findCards` IDs → order/sample → `notesInfo` for selected batches only.
- `TypingView` keeps a stable `<input>` with `wanakana.bind`; reset effect runs on `attempt.seq`; global keydown handles `Tab`, `Shift` alone, `Enter`/`Space`, `Esc`, `Alt+P`. Don't break focus retention (`#reading-input` refocused on each new card).
- Definitions stay plain glosses; Jisho entries match exact word/reading.
- Kuroshiro dict: `/kuromoji-dict/*.gz.bin`; Vite plugin `rawKuromojiDict` maps `/kuromoji-dict/raw/<f>`; `public/kuromoji-dict` is gitignored.
- Long vowels: `foldKana` keeps `ー`; sentence normalization accepts long-vowel variants only for readings containing `ー`; live prefix checks use full `card.accepted` list.
- UI theme: `index.html` applies dark before paint; use CSS vars, no raw hex in components.
- AnkiConnect CORS: `https://kotoba.uogh.workers.dev` in `meta.json` `webCorsOriginList`; config read per request, no Anki restart needed.
- Browser prefs in Chrome profile were restored to: dark, backend anki, deckName Mining, source due-today, order weak-first, count 10, mode review, cardType word, font zen-maru-gothic, sizes default, retryDelayMin 5.

## 5. Last Session & Next Steps
- **Last done (2026-12-30):** TangoType-style overhaul: new tabs/views, grid typing view with Tab/Shift hints, wrong-key reveal + requeue (default 5 min, early pull when fresh queue empties), Summary two-list end screen with confirm-to-send-Good, CONFIG sliders for prompt/reading/meaning/retry delay with live rem labels and 16px UI, AnkiView deck preservation on demo switch. Tests: 11 files, 91 passed (`typingQueue` added). `npm run build` clean. Browser-verified on `http://localhost:4173`: all tabs, real Anki Mining connection + mapping previews (no `answerCards`), demo review + practice sessions (Tab hint, Shift-alone hint, wrong key, requeue, early pull, summary badges, confirm/cancel/send simulation), CONFIG live vars/persistence/font/theme, mistake book entries, no console errors.
- **Next:** Seki tries the overhaul on localhost:4173; deploy (`npm run deploy`) only when Seki asks.
- **Known issues:** Direct AnkiConnect call falls back silently to `/anki` proxy if blocked; keep preview running for local proxy. Old live site still runs the previous build until deployed.
