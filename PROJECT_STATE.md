# kotoba-lab: Project State

## Current Status
- **Status:** `active` (v1 + redesign + dark slate theme; pending changes: whole-word readings, per-word meaning/audio, mistake-book pass/fail sorting + rating, TangoType typing + result card, autoplay audio, Jisho fallback, Zen Maru Gothic, review shortcuts, mistake-book layout fix)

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
- `src/lib/storage.ts` — localStorage `kotoba-lab.mappings.v1`, `kotoba-lab.prefs.v1`; `autoPlayAudio` defaults on for old prefs.
- `src/components/SetupView.tsx` — backend/deck/pool/order/count/mode/autoplay, pool counts, mapping editor (Meaning empty = “None — fetch from Jisho”), previews, desk stats.
- `src/components/TypingView.tsx` — TangoType-style validation: wrong input is rejected, field cleared, prompt+input shake red ~250ms, first miss logged once, audio autoplays on wrong attempts; result card after every completed word shows large word, green reading, definition, status/timing, Play + Continue (Enter advances); autoplay on result card; round 2 retries first-round misses; retry misses set `retry: 'miss'` without changing first-attempt grade. Hidden input stays mounted.
- `src/components/RatingView.tsx` — drag/swipe (70px; left/down/right/up = Again/Hard/Good/Easy), arrows/1–4, `Enter` = Good, `Ctrl+Z` = undo last grade / cancel in-flight grade / return from confirm to last graded card, buttons, Previous, confirm, `answerCards` only on confirm.
- `src/components/SummaryView.tsx`, `src/components/MistakesView.tsx`, `src/data/mockDeck.ts`. MistakesView sorts weak/failed/passed, shows plain definition + audio per word, rating controls sit below the title/stats row so text no longer collapses; selection review then send on confirm.

## 4. Hard Rules & Gotchas
- Anki is source of truth: never call `answerCards` except from RatingView confirm; practice mode and mock never call it. Never test real Anki with `answerCards`.
- Do not load whole decks: only `findCards` IDs, sample/order, then `cardsInfo` for selected batches.
- TypingView must keep the `<input>` DOM node stable across cards so `wanakana.bind` survives; keep `readOnly` toggling on the same element. `Enter` in result phase is handled by a window keydown listener.
- Definitions should stay plain glosses (no POS/grammar tags). Jisho entries only match exact word/reading.
- `wrongGraceSec` and the grace countdown are removed; do not reintroduce them.
- Zen Maru Gothic is loaded in `index.html` and applied via `.font-jp`, `.font-jp-sans`, `.kl-input`; shake animation `.kl-shake` lives in `src/index.css`.
- Grammar note types (`gram`, “A Dictionary of Japanese Grammar”) are intentionally not typable.
- Real Mining deck (live check): 18,317 unsuspended / 1,242 due today / 62 due tomorrow; note type `MLapis` → `Expression` / `ExpressionFurigana` / `MainDefinition`.
- UI theme: `index.html` defaults to dark with pre-paint restore script; themes in `src/index.css` `:root` and `:root[data-theme="dark"]`; use CSS vars, no raw rgba/hex in components. Removed classes `.kl-chip*`, `.kl-eyebrow`, `.kl-panel-soft`, `.kl-divider`, `.animate-rise/pop/shake/float` — don’t reference them.

## 5. Last Session & Next Steps
- **Last done (2026-12-26):** Implemented TangoType-style typing with red shake + cleared field + one-time miss logging, result card with Play/Continue + autoplay on wrong/result, persisted `autoPlayAudio` replacing grace setting, plain glossary cleaning + Jisho fallback with caching and Vite `/jisho` proxy, Zen Maru Gothic font, RatingView `Enter`/`Ctrl+Z` shortcuts, and MistakesView row layout fix. Prior WIP (whole-word readings, per-word meaning/audio, mistake-book sorting/selection, removed typo button + redundant subtitle) retained.
- **Next:** User confirms browser behavior; run `npm test` and `npm run build` if requested; commit pending changes after approval.
- **Known issues:** Browser/type checks not run after the latest edits; demo-deck history exists only in the browser profile used for testing.
