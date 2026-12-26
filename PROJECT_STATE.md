# kotoba-lab: Project State

## Current Status
- **Status:** `active` (v1 + flat paper redesign implemented, tested and committed)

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
- UI copy and theme: flat warm "paper" light theme in `src/index.css` (`--bg: #f4f1e9`, `--surface: #fffdf8`, ink text `#211f1a`, vermilion accent `#b0431c`, hairline borders, `.kl-panel` = border + radius, no gradients/shadows/blur); mobile-first responsive up to 1366px desktop layout.
- CSS classes `.kl-chip*`, `.kl-eyebrow`, `.kl-panel-soft`, `.kl-divider`, `.animate-rise/pop/shake/float` were removed in the redesign; don't reference them.

## 5. Last Session & Next Steps
- **Last done (2026-12-26):** Redesigned UI to flat paper theme (light palette, hairline panels, plain segmented controls, divided lists, compact "Study desk" settings grid + "Your desk" stats panel, plain text nav, one-line footer); removed glow/gradient/chip/eyebrow/float slop. Verified 29 unit tests + production build; browser-tested demo deck full review flow (romaji typing, miss + diff, typo `T`, retry round, drag/swipe with overflow-clip fix, keys/buttons, Previous, confirm list, demo send, summary), mock practice mode (4 cards, no rating), mistake book, and viewport widths 566px/1366px with zero console errors.
- **Next:** User tries it at http://127.0.0.1:5173 with their own Anki; no follow-ups planned.
- **Known issues:** None known. Demo-deck typing history exists only in the browser profile used for testing (IndexedDB `kotoba-lab`); real Anki schedules were not modified during testing.
