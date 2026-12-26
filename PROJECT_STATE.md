# kotoba-lab: Project State

## Current Status
- **Status:** `active` (v1 + redesign + dark slate theme; pending changes: whole-word readings, per-word meaning/audio, mistake-book pass/fail sorting + rating, TangoType typing + result card + difficulty, autoplay on flip, Jisho fallback, Japanese font picker, review shortcuts, mistake-book layout fix)

## 1. Goal & Stack
- **Goal:** Localhost desktop study app: TangoType-style Anki reading practice (type reading → retry misses) with mistake-aware weak-first ordering and optional swipe ratings sent back to Anki only after explicit confirmation.
- **Stack:** Vite 8 + React 19 + TypeScript 7 + Tailwind v4 (`@tailwindcss/vite`); `wanakana` (romaji→kana), `dexie` (IndexedDB stats), `lucide-react`; Vitest for unit tests. No backend server of its own.

## 2. Run / Build / Deploy
- `npm run dev` → http://127.0.0.1:5173 (Vite proxies `/anki` → `http://127.0.0.1:8765`, `/jisho` → `https://jisho.org`; same proxies on `preview` at 4173).
- `npm test` → Vitest (text/session/mapping/grade).
- `npm run build` → `tsc -b && vite build` → `dist/`.
- Requires Anki desktop open with AnkiConnect; otherwise the setup screen offers Retry or Demo deck. Missing definitions are fetched from Jisho through `/jisho/api/v1/search/words` and cached in `localStorage` (`kotoba-lab.definitions.v1`).

## 3. Architecture / Key Files
- `src/App.tsx` — view state machine: setup → typing → (practice: summary | review: rating) → summary; mistakes view; theme state (`dark` default | `light`), persisted in `localStorage` under `kotoba-lab.theme.v1`; passes `autoPlayAudio` to TypingView.
- `src/types.ts` — shared types (`DeckSource`, `StudyCard`, `SessionConfig` with `autoPlayAudio` instead of `wrongGraceSec`, `StatRecord`, `SessionReport`, …).
- `src/lib/text.ts` — `stripHtml`, `extractGlossary` (Yomitan `<li>` glosses, POS/tag/attribution elements stripped), `meaningPreview` (plain glosses only), `extractReadings`, `normalizeAnswer`, `compareKana`.
- `src/lib/mapping.ts` — per-note-type inference; `cardToStudyCard` requires kanji prompt + plausible reading and skips kana-only cards; `mappingKey(deck, model) = deck␟model`.
- `src/lib/anki.ts` — `realDeckSource`: `findCards`, `cardsInfo` in 100-card chunks, `answerCards`; `getDeckSource('mock')` for demo.
- `src/lib/session.ts` — `shuffle`, `pickEvenly`, `orderCandidates`, `buildSessionCards` (enriches cards with `fillMissingMeanings`), `sortStatsForBook`.
- `src/lib/dictionary.ts` — Jisho lookup, exact word/reading match, plain `english_definitions` joined into short glosses, 1500-entry localStorage cache, `fillMissingMeanings` (5 workers).
- `src/lib/audio.ts` — shared `playWordAudio`: one reusable `HTMLAudioElement`, backend media URL first, then Japanese `speechSynthesis` fallback.
- `src/lib/grade.ts` — `applyAttempt`, `isSteady`, `isWeak`, `weaknessScore`, `suggestEase`, `recallThresholdMs`.
- `src/lib/db.ts` — Dexie DB `kotoba-lab`, table `stats` keyed by `cardId`.
- `src/lib/storage.ts` — localStorage `kotoba-lab.mappings.v1`, `kotoba-lab.prefs.v1`; `autoPlayAudio` defaults on; `difficulty` defaults `normal`; `jpFont` defaults `zen-maru-gothic`.
- `src/lib/fonts.ts` — `JP_FONTS` list (Zen Maru Gothic, Noto Sans JP, Noto Serif JP, M PLUS Rounded 1c, Klee One, Shippori Mincho, Yu Gothic UI, Yu Mincho), `applyJapaneseFont` sets `--font-jp-family` globally.
- `src/components/SetupView.tsx` — backend/deck/pool/order/count/mode/difficulty/autoplay/Japanese font picker, pool counts, mapping editor (Meaning empty = “None — fetch from Jisho”), previews, desk stats.
- `src/components/TypingView.tsx` — TangoType-style validation. Wrong attempts shake via Web Animations API + red highlight (works even under reduced motion), log the first miss once, and never play audio. `Enter` flips/submits the card to its result view; result card shows word, green reading, definition, status/timing, Play + Continue; autoplay runs only when the result card flips in. Correct result cards auto-advance after 1.8s (manual Enter/Continue cancels). Difficulty: `normal` keeps wrong text red and editable; `expert` clears the input and retypes from start; `master` fails the card immediately on one wrong key. Round 2 retries first-round misses; retry misses set `retry: 'miss'` without changing first-attempt grade. Hidden input stays mounted.
- `src/components/RatingView.tsx` — drag/swipe (70px; left/down/right/up = Again/Hard/Good/Easy), arrows/1–4, `Enter` = Good, `Ctrl+Z` = undo last grade / cancel in-flight grade / return from confirm to last graded card, buttons, Previous, confirm, `answerCards` only on confirm.
- `src/components/SummaryView.tsx`, `src/components/MistakesView.tsx`, `src/data/mockDeck.ts`. MistakesView sorts weak/failed/passed, shows plain definition + audio per word, rating controls sit below the title/stats row so text no longer collapses; selection review then send on confirm.

## 4. Hard Rules & Gotchas
- Anki is source of truth: never call `answerCards` except from RatingView confirm; practice mode and mock never call it. Never test real Anki with `answerCards`.
- Do not load whole decks: only `findCards` IDs, sample/order, then `cardsInfo` for selected batches.
- TypingView must keep the `<input>` DOM node stable across cards so `wanakana.bind` survives; keep `readOnly` toggling on the same element. `Enter` in result phase is handled by a window keydown listener.
- Definitions should stay plain glosses (no POS/grammar tags). Jisho entries only match exact word/reading.
- `wrongGraceSec` and the grace countdown are removed; do not reintroduce them.
- Zen Maru Gothic and the other Japanese fonts are loaded in `index.html`; `.font-jp`, `.font-jp-sans`, `.kl-input` all read `--font-jp-family`, set by `applyJapaneseFont`. Shake uses `.animate()` in TypingView (no `.kl-shake` CSS class); the skipped tab link/`.kl-skip` was removed.
- `Enter` in typing = flip/submit; `Enter` on result = continue; no Tab-to-skip handler or skip link.
- Grammar note types (`gram`, “A Dictionary of Japanese Grammar”) are intentionally not typable.
- Real Mining deck (live check): 18,317 unsuspended / 1,242 due today / 62 due tomorrow; note type `MLapis` → `Expression` / `ExpressionFurigana` / `MainDefinition`.
- UI theme: `index.html` defaults to dark with pre-paint restore script; themes in `src/index.css` `:root` and `:root[data-theme="dark"]`; use CSS vars, no raw rgba/hex in components. Removed classes `.kl-chip*`, `.kl-eyebrow`, `.kl-panel-soft`, `.kl-divider`, `.animate-rise/pop/shake/float` — don’t reference them.

## 5. Last Session & Next Steps
- **Last done (2026-12-26):** Implemented TangoType-style typing with red shake + first-miss logging, result card with Play/Continue, autoplay only on result-card flip, persisted `autoPlayAudio`, difficulty modes (`normal` / `expert` / `master`), correct-answer auto-advance, Japanese font picker, plain glossary cleaning + Jisho fallback with caching and Vite `/jisho` proxy, RatingView `Enter`/`Ctrl+Z` shortcuts, MistakesView row layout fix, and removed the Skip-to-content tab link. `Enter` flips the typing card and advances result cards.
- **Next:** User confirms browser behavior; run `npm test` and `npm run build` if requested; commit pending changes after approval.
- **Known issues:** Browser/type checks not run after the latest edits; demo-deck history exists only in the browser profile used for testing.
