# kotoba-lab: Project State

## Current Status
- **Status:** `active` (v1 + dark slate theme + TangoType typing options + sentence typing mode with auto furigana + mistake-book Good/Again buttons + long-vowel answer acceptance + card audio cutting + 13 sound profiles)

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
- `src/types.ts` — shared types (`DeckSource`, `StudyCard` with `kind: 'word' | 'sentence'`, `sentence?: SentenceData`, `target?`; `SessionConfig` with `cardType`, `sentence`, `soundEnabled`, `soundProfile`, `difficulty`, `autoPlayAudio`; `SoundProfileId`; `FieldMapping` with optional `sentence`, `sentenceReading`, `sentenceMeaning`, `sentenceTarget`; `FuriganaSegment`, `StatRecord`, `SessionReport`).
- `src/lib/text.ts` — `stripHtml`, `extractGlossary`, `meaningPreview`, `extractReadings`, `normalizeAnswer`, `compareKana`.
- `src/lib/sentence.ts` — `parseFurigana` (`<ruby>/<rt>/<rp>`, Yomitan brackets, `<b>` target marks), `markTarget`, `normalizeSentenceAnswer` (NFKC + wanakana `convertLongVowelMark:false` first so romaji `-` after a vowel becomes `ー`, then punctuation stripped), `expandLongVowels`/`sentenceAcceptedKeys` (readings with `ー` also accept standard IME long-vowel kana by previous row: あ段→あ, い段→い, う段→う, え段→い/え, お段→う/お, capped at 32 variants; readings without `ー` stay exact), `isKanaSentence`, `completeReadingFromSegments`, `deriveFurigana` (dynamic import Kuroshiro, dict path `/kuromoji-dict/raw/`).
- `src/lib/mapping.ts` — per-note-type inference incl. sentence fields; `inferSentenceMapping`, `cardToSentenceStudyCard`, `cardToStudyCard` (word mode skips kana-only cards); `mappingKey(deck, model) = deck␟model`.
- `src/lib/session.ts` — `shuffle`, `pickEvenly`, `orderCandidates`, `buildSessionCards` (word + sentence session branches), `enrichSentenceCard`, `sortStatsForBook`.
- `src/lib/sounds.ts` — Web Audio synthesized cues; `SOUND_PROFILE_GROUPS` picker registry (Click: Click; Keyboards: Thock (Creams), Typewriter, Pop; Game: Beep, Osu, Hitmarker; Tones: Sine, Triangle, Square, Sawtooth; Melodic: Pentatonic, Whole Tone), plus `auto` resolving to `AUTO_PROFILES` per difficulty (Soft/Digital/Chime). Voices mix oscillators, filtered-noise bursts, pitch sweeps, and key-cycled melodic notes; `playSoundCue(profileId, difficulty, cue, enabled)`, `previewSoundProfile(profileId, difficulty)`, `isSoundProfileId`.
- `src/lib/audio.ts` — shared `HTMLAudioElement` + speech fallback, `playWordAudio`, `stopWordAudio` (pause/reset media, cancel speech, bumps a generation counter so stale async `getMediaUrl`/`playMedia`/`speakFallback` cannot start). Called on card change, advance, exit, unmount, mistake-book playback.
- `src/lib/dictionary.ts`, `grade.ts`, `db.ts`, `storage.ts` (prefs include `cardType`, `sentence`, `difficulty`, `soundEnabled`, `soundProfile`, `autoPlayAudio`, `jpFont`; `soundProfile` defaults to `auto`), `fonts.ts`.
- `src/components/SetupView.tsx` — Card source, deck/pool/order/count/mode, always-visible **Typing options** (Card type, Difficulty strictness only, Typing sounds, grouped Sound profile picker with live preview on change, Autoplay audio, Japanese font picker + sample), mapping editor with sentence fields (Sentence, furigana/reading, meaning, target) and `SentenceSample` previews, desk stats.
- `src/components/SentenceText.tsx` / `SentenceSample.tsx` — render ruby/furigana and `<mark class="kl-target">`; async furigana derivation for previews.
- `src/components/TypingView.tsx` — word + sentence typing. Wrong keys while editing never reveal the answer; answer appears only on Enter/flip or when the card fails (result card shows reading, definition, How to type); difficulty `normal` keeps wrong text red/editable, `expert` clears and retypes, `master` fails on one wrong key; sounds on key/wrong/correct; Enter or Tab flips/submits (Shift+Tab left for focus traversal), correct auto-advance 1.8s; hidden input stays mounted.
- `src/components/MistakesView.tsx` — sorting (needs work/failed/passed), selects with green `.kl-btn-good` / red `.kl-btn-again` buttons (replaced old `Pass →`/`Fail →` text), confirm before `answerCards`.
- `src/components/RatingView.tsx`, `SummaryView.tsx`, `src/data/mockDeck.ts`, `src/index.css` (theme vars incl. `--good-solid`/`--good-ink`, `--bad-solid`/`--bad-ink`, `.kl-sentence`, `.kl-target`, `.kl-reveal`, `.kl-btn-good`, `.kl-btn-again`).

## 4. Hard Rules & Gotchas
- Anki is source of truth: never call `answerCards` except from RatingView confirm; practice mode and mock never call it. Never test real Anki with `answerCards`.
- Do not load whole decks: only `findCards` IDs, sample/order, then `cardsInfo` for selected batches.
- TypingView must keep the `<input>` DOM node stable across cards so `wanakana.bind` survives; keep `readOnly` toggling on the same element. `Enter` in result phase is handled by a window keydown listener.
- Definitions stay plain glosses; Jisho entries match exact word/reading.
- `wrongGraceSec`/grace countdown removed; do not reintroduce.
- Kuroshiro dict: gzip files are served as `/kuromoji-dict/*.gz.bin`; Vite plugin `rawKuromojiDict` maps `/kuromoji-dict/raw/<f>` → `.bin` for dev+preview so no `Content-Encoding: gzip` is added (kuromoji gunzips itself). `kuromoji` resolved to `node_modules/kuromoji/build/kuromoji.js`; `server.watch.ignored` covers `public/kuromoji-dict/**`; `public/kuromoji-dict` is gitignored.
- `foldKana` keeps `ー` (`convertLongVowelMark:false`); default wanakana turns コーヒー into こうひい. Sentence normalization converts kana before stripping punctuation; long-vowel variants are derived only from readings containing `ー`, so `おもう` still rejects `おもー`/`omoo` and `いいえ` rejects `いーえ`.
- TypingView live prefix/pending checks use the whole `card.accepted` list so long-vowel variants (`じゅうす`) are not flagged wrong en route to completion.
- Word mode still skips kana-only cards; sentence mode accepts `gram` deck sentences (inline ruby + target + English meaning) and MLapis sentences (auto furigana + target).
- UI theme: `index.html` applies dark before paint; themes in `src/index.css` `:root` / `:root[data-theme="dark"]`; use CSS vars, no raw hex in components.

## 5. Last Session & Next Steps
- **Last done (2026-12-26):** Added long-vowel sentence acceptance (`bokunoju-sunondemoiiyo`, `bokunojuusunondemoiiyo`, `juusu`, `ぼくのじゅうすのんでもいいよ` all accepted for `ぼくのじゅーすのんでもいいよ`), `stopWordAudio` cutting prior card audio on card change/advance/exit/unmount with stale-async guard, 13 selectable sound profiles grouped in Click/Keyboards/Game/Tones/Melodic with preview + persisted `soundProfile` (auto stays difficulty-linked Soft/Digital/Chime). Verified: `npm test` 71 passed (incl. long-vowel false-positive tests and audio stop/stale tests), `npm run build` clean; browser smoke passed on demo sentence session (wrong reveal, correct submit, Play audio → Continue, next card loaded) with no console errors, and grouped sound picker persisted + updated hint.
- **Follow-up fix:** TypingView no longer reveals the answer panel on a wrong keystroke while the input is still editable; reveal happens only on Enter/flip or an immediate fail (master), verified in browser and tests/build still green.
- **Next:** User confirmation of the new features in their own browser.
- **Known issues:** None known.
