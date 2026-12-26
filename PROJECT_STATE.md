# kotoba-lab: Project State

## Current Status
- **Status:** `active` (v1 implemented, tested and committed)

## 1. Goal & Stack
- **Goal:** Localhost desktop study app: TangoType-style Anki reading practice (type reading → retry misses) with mistake-aware weak-first ordering and optional swipe ratings sent back to Anki only after explicit confirmation.
- **Stack:** Vite 8 + React 19 + TypeScript 7 + Tailwind v4 (`@tailwindcss/vite`); `wanakana` (romaji→kana), `dexie` (IndexedDB stats), `lucide-react`; Vitest for unit tests. No backend server of its own.

## 2. Run / Build / Deploy
- `npm run dev` → http://127.0.0.1:5173 (Vite proxies `/anki` → `http://127.0.0.1:8765`, strips Origin/Referer; also configured for `preview` on 4173).
- `npm test` → Vitest (29 tests: text/session/mapping/grade).
- `npm run build` → `tsc -b && vite build` → `dist/`.
- Requires Anki desktop open with AnkiConnect; otherwise the setup screen offers Retry or Demo deck.

## 3. Architecture / Key Files
- `src/App.tsx` — view state machine: setup → typing → (practice: summary | review: rating) → summary; mistakes view.
- `src/types.ts` — shared types (`DeckSource`, `StudyCard`, `SessionConfig`, `StatRecord`, `SessionReport`, …).
- `src/lib/text.ts` — `stripHtml`, `meaningPreview`, `extractReadings` (plain kana/katakana/romaji + Yomitan furigana `成績[せいせき]` + alternatives), `normalizeAnswer` (Wanakana toHiragana), `compareKana`.
- `src/lib/mapping.ts` — per-note-type inference: expression from known names, reading only from name hints (reading/furigana/kana/…) or bracketed furigana fields, meaning from `MainDefinition`/`Meaning`/`Back`/…; `cardToStudyCard` requires kanji prompt + plausible reading (≥ 0.6× prompt length) and skips kana-only cards; `mappingKey(deck, model) = deck␟model`.
- `src/lib/anki.ts` — `realDeckSource`: `findCards` (query: `deck:"X" -is:suspended` [+ `is:due` | `prop:due=1`]), `cardsInfo` in 100-card chunks, `answerCards`; `buildAnkiQuery`. `getDeckSource('mock')` for demo.
- `src/lib/session.ts` — `shuffle`, `pickEvenly`, `orderCandidates` (weak-first = weak by score then shuffled rest; never pulls outside pool), `buildSessionCards` (batch fetch ≤ 60, dedupe by noteId, skip untypable, stop at count), `sortStatsForBook`.
- `src/lib/grade.ts` — `applyAttempt` (stat fold; typo touches only typoCount), `isSteady` (3 clean streak across ≥2 local dates), `isWeak` (misses>0 && attempts>0 && !steady), `weaknessScore`, `suggestEase` (miss→1, typo→3, slow→2, clean→3; Easy never suggested), `recallThresholdMs = max(3000, len×750)`.
- `src/lib/db.ts` — Dexie DB `kotoba-lab`, table `stats` keyed by `cardId`.
- `src/lib/storage.ts` — localStorage `kotoba-lab.mappings.v1`, `kotoba-lab.prefs.v1`.
- `src/components/SetupView.tsx` — backend/deck/pool/order/count/mode, pool counts, mapping editor + previews, desk stats.
- `src/components/TypingView.tsx` — uncontrolled input bound with `wanakana.bind`; correct exact match auto-advances; pure-kana dead prefix auto-fails; Enter checks; wrong panel (reading, kana diff, meaning, Continue / I knew it — typo `T`); round 2 retries misses only (retry result does not change suggested grade).
- `src/components/RatingView.tsx` — pointer drag/swipe (threshold 70px; left/down/right/up = Again/Hard/Good/Easy), arrow keys/1–4, buttons, Previous, confirm screen, `answerCards` on confirm, Finish without sending, Back to rating.
- `src/components/SummaryView.tsx`, `src/components/MistakesView.tsx`, `src/data/mockDeck.ts` (18 typable + 1 kana-only, due groups 11/4/4).

## 4. Hard Rules & Gotchas
- Anki is source of truth: never call `answerCards` except from RatingView confirm; practice mode and mock never call it. Never test real Anki with `answerCards`.
- Do not load whole decks: only `findCards` IDs, sample/order, then `cardsInfo` for selected batches.
- TypingView must keep the `<input>` DOM node stable across cards (animation key lives on the prompt wrapper only, never the panel) so `wanakana.bind` survives; keep `readOnly` toggling on the same element.
- Grammar note types (e.g. deck `gram`, "A Dictionary of Japanese Grammar") are intentionally not typable: `Grammar Point` kana is not a reading; mapping shows reading "— None —" and Start shows an error alert.
- Real Mining deck (live check): 18,317 unsuspended / 1,242 due today / 62 due tomorrow; note type `MLapis` → `Expression` / `ExpressionFurigana` / `MainDefinition` (ExpressionReading is empty).
- UI copy and theme: dark warm study desk palette in `src/index.css`; mobile-first responsive up to 1366px desktop layout.

## 5. Last Session & Next Steps
- **Last done (2026-12-26):** Built the full app; verified 29 unit tests + production build; browser-tested demo deck full review flow (romaji typing, auto-check, wrong + diff, typo escape, retry round, drag/swipe + keys + buttons + Previous, confirm list, demo send), zero-miss "Finish without sending" path, mock practice mode (no rating, 4-card pool), mistake book (sorting, weak/steady/typo stats, search), live Anki read-only setup (counts, MLapis mapping, practice session on Mining with 主張/朝食, Exit confirm) and grammar deck rejected as not typable. Fixed Wanakana binding loss (remount key) and grammar mis-mapping; added favicon.
- **Next:** User tries it at http://127.0.0.1:5173 with their own Anki; no follow-ups planned for v1.
- **Known issues:** None known. Demo-deck typing history exists only in the browser profile used for testing (IndexedDB `kotoba-lab`); real Anki schedules were not modified during testing.
