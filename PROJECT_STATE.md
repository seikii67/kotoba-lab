# kotoba-lab: Project State

## Current Status
- **Status:** `active` (v1 + dark slate theme + TangoType typing options + sentence typing mode with auto furigana + mistake-book Good/Again buttons)

## 1. Goal & Stack
- **Goal:** Localhost desktop study app: TangoType/typingdouzo-style Anki reading practice (word or whole-sentence typing → retry misses) with mistake-aware weak-first ordering and optional swipe ratings sent back to Anki only after explicit confirmation.
- **Stack:** Vite 8 + React 19 + TypeScript 7 + Tailwind v4 (`@tailwindcss/vite`); `wanakana` (romaji→kana), `dexie` (IndexedDB stats), `lucide-react`, `kuroshiro` + `kuroshiro-analyzer-kuromoji` (auto furigana); Vitest for unit tests. No backend server of its own.

## 2. Run / Build / Deploy
- `npm run dev` → http://127.0.0.1:5173 (Vite proxies `/anki` → `http://127.0.0.1:8765`, `/jisho` → `https://jisho.org`; same proxies on `preview` at 4173).
- `npm test` → Vitest (text/session/mapping/grade/sentence). `pretest` copies kuromoji dict files.
- `npm run build` → `tsc -b && vite build` → `dist/`. `node scripts/copy-kuromoji-dict.mjs` copies gzip dict bytes to `public/kuromoji-dict/*.dat.gz.bin` (predev/prebuild/postinstall).
- Requires Anki desktop open with AnkiConnect; otherwise the setup screen offers Retry or Demo deck. Missing definitions are fetched from Jisho through `/jisho/api/v1/search/words` and cached in `localStorage` (`kotoba-lab.definitions.v1`).

## 3. Architecture / Key Files
- `src/App.tsx` — view state machine: setup → typing → (practice: summary | review: rating) → summary; mistakes view; theme state (`dark` default | `light`), persisted under `kotoba-lab.theme.v1`.
- `src/types.ts` — shared types (`DeckSource`, `StudyCard` with `kind: 'word' | 'sentence'`, `sentence?: SentenceData`, `target?`; `SessionConfig` with `cardType`, `sentence`, `soundEnabled`, `difficulty`, `autoPlayAudio`; `FieldMapping` with optional `sentence`, `sentenceReading`, `sentenceMeaning`, `sentenceTarget`; `FuriganaSegment`, `StatRecord`, `SessionReport`).
- `src/lib/text.ts` — `stripHtml`, `extractGlossary`, `meaningPreview`, `extractReadings`, `normalizeAnswer`, `compareKana`.
- `src/lib/sentence.ts` — `parseFurigana` (`<ruby>/<rt>/<rp>`, Yomitan brackets, `<b>` target marks), `markTarget`, `normalizeSentenceAnswer` (`foldKana`: NFKC + strip punctuation + wanakana `convertLongVowelMark:false`), `isKanaSentence`, `completeReadingFromSegments`, `deriveFurigana` (dynamic import Kuroshiro, dict path `/kuromoji-dict/raw/`).
- `src/lib/mapping.ts` — per-note-type inference incl. sentence fields; `inferSentenceMapping`, `cardToSentenceStudyCard`, `cardToStudyCard` (word mode skips kana-only cards); `mappingKey(deck, model) = deck␟model`.
- `src/lib/session.ts` — `shuffle`, `pickEvenly`, `orderCandidates`, `buildSessionCards` (word + sentence session branches), `enrichSentenceCard`, `sortStatsForBook`.
- `src/lib/sounds.ts` — Web Audio synthesized cues; `SOUND_PROFILES` per difficulty (`normal` Soft sine, `expert` Digital triangle/square, `master` Chime); `playSoundCue(difficulty, 'key'|'wrong'|'correct', enabled)`.
- `src/lib/dictionary.ts`, `audio.ts`, `grade.ts`, `db.ts`, `storage.ts` (prefs include `cardType`, `sentence`, `difficulty`, `soundEnabled`, `autoPlayAudio`, `jpFont`), `fonts.ts`.
- `src/components/SetupView.tsx` — Card source, deck/pool/order/count/mode, always-visible **Typing options** (Card type, Difficulty with per-mode sound profile hint, Typing sounds, Autoplay audio, Japanese font picker + sample), mapping editor with sentence fields (Sentence, furigana/reading, meaning, target) and `SentenceSample` previews, desk stats.
- `src/components/SentenceText.tsx` / `SentenceSample.tsx` — render ruby/furigana and `<mark class="kl-target">`; async furigana derivation for previews.
- `src/components/TypingView.tsx` — word + sentence typing. Wrong attempt sets `revealed` and shows Reading/How to type/Definition; result card shows How to type, sentence reading/meaning; difficulty `normal` keeps wrong text red/editable, `expert` clears and retypes, `master` fails on one wrong key; sounds on key/wrong/correct; Enter flips/submits, correct auto-advance 1.8s; hidden input stays mounted.
- `src/components/MistakesView.tsx` — sorting (needs work/failed/passed), selects with green `.kl-btn-good` / red `.kl-btn-again` buttons (replaced old `Pass →`/`Fail →` text), confirm before `answerCards`.
- `src/components/RatingView.tsx`, `SummaryView.tsx`, `src/data/mockDeck.ts`, `src/index.css` (theme vars incl. `--good-solid`/`--good-ink`, `--bad-solid`/`--bad-ink`, `.kl-sentence`, `.kl-target`, `.kl-reveal`, `.kl-btn-good`, `.kl-btn-again`).

## 4. Hard Rules & Gotchas
- Anki is source of truth: never call `answerCards` except from RatingView confirm; practice mode and mock never call it. Never test real Anki with `answerCards`.
- Do not load whole decks: only `findCards` IDs, sample/order, then `cardsInfo` for selected batches.
- TypingView must keep the `<input>` DOM node stable across cards so `wanakana.bind` survives; keep `readOnly` toggling on the same element. `Enter` in result phase is handled by a window keydown listener.
- Definitions stay plain glosses; Jisho entries match exact word/reading.
- `wrongGraceSec`/grace countdown removed; do not reintroduce.
- Kuroshiro dict: gzip files are served as `/kuromoji-dict/*.gz.bin`; Vite plugin `rawKuromojiDict` maps `/kuromoji-dict/raw/<f>` → `.bin` for dev+preview so no `Content-Encoding: gzip` is added (kuromoji gunzips itself). `kuromoji` resolved to `node_modules/kuromoji/build/kuromoji.js`; `server.watch.ignored` covers `public/kuromoji-dict/**`; `public/kuromoji-dict` is gitignored.
- `foldKana` keeps `ー` (`convertLongVowelMark:false`); default wanakana turns コーヒー into こうひい.
- Word mode still skips kana-only cards; sentence mode accepts `gram` deck sentences (inline ruby + target + English meaning) and MLapis sentences (auto furigana + target).
- UI theme: `index.html` applies dark before paint; themes in `src/index.css` `:root` / `:root[data-theme="dark"]`; use CSS vars, no raw hex in components.

## 5. Last Session & Next Steps
- **Last done (2026-12-26):** Added per-difficulty sound profiles, wrong-answer reveal (definition/reading/how to type), always-visible Typing options + Japanese font picker, Good/Again mistake-book buttons, and sentence-typing mode (field mapping, previews, Kuroshiro auto furigana, target highlight). Verified: `npm test` 56 passed, `npm run build` clean, preview serves `/kuromoji-dict/raw/` correctly; browser checks passed for demo deck, live Mining/MLapis and gram previews, sentence session flow, and mistake-book button styling.
- **Next:** User confirmation of the new features in their own browser.
- **Known issues:** None known.
