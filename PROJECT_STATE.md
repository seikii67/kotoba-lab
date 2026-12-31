# `kotoba-lab`: Project State

## Current Status
- **Status:** `active` — local TangoType fork, v0.3.0, browser-verified on `http://localhost:4173`; committed locally on branch `tangotype-fork` (not deployed, not pushed). `main` at `3e8ecff` is the old React app backup.

## 1. Goal & Stack
- **Goal:** Local static fork of `SakusenCoffee/tangotype` for typing Anki decks: TYPE / ANKI / MISTAKES / PROGRESS / CONFIG plus typing and summary. Smart romaji/kana input, Normal/Expert/Master difficulty, Tab/Shift hints, requeue, confirm-to-send Good summary, mistake book + archive, local profiles, progress heatmap, Ctrl+K palette, on-screen theme picker, CONFIG sliders, AnkiConnect + demo deck. No audio auto-play. No deploy targets.
- **Stack:** Plain HTML/CSS + vanilla TypeScript DOM modules bundled by rolldown 1.6 into a readable IIFE `app.js` (~318 kB; only runtime dep `wanakana`, bundled). No React / Vite / Tailwind / Cloudflare. Static server `scripts/serve.mjs` (Node 20+, no npm deps). All state in `localStorage`.

## 2. Run / Build / Deploy
- **Run:** `npm start` (or `node scripts/serve.mjs`) → `http://localhost:4173` (host `127.0.0.1`, `PORT` env override).
- **Build:** from the Kotoba Lab root, `npm install` then `npm run build` (`rolldown _fork-build/src/main.ts -o app.js -f iife -p browser`); verify `node --check app.js`. `app.js` is committed, so running needs no install.
- **Deploy:** none. Do not deploy, push, or touch `https://kotoba.uogh.workers.dev/` (old live site, untouched).
- **Real Anki:** Anki desktop open with AnkiConnect on `127.0.0.1:8765`. `scripts/serve.mjs` forwards `POST /anki` → `http://127.0.0.1:8765` (same-origin only: requires `X-Kotoba-Client: 1` + JSON; 403 otherwise; 502 with `{result:null,error}` if Anki is closed).

## 3. Architecture / Key Files
- `index.html` — shell: `.top-navbar` with brand, `[data-nav="type|anki|mistakes|progress|config"]`, `#palette-trigger` (Ctrl K), `#theme-btn`, `#profile-btn` (chip `[data-profile-initial]` / `[data-profile-name]`), footer `#footer-theme-btn`, `main#main.kl-main`, vendor scripts, `app.js`.
- `_fork-build/src/main.ts` — `applyAppearance()`; views `'type' | 'anki' | 'mistakes' | 'progress' | 'config' | 'typing' | 'summary'`; `showView` destroys previous `ViewHandle`, mounts next, resets scroll, updates nav + `body.typing-focus`; per-view snapshot/count caches avoid tab flicker; `startSession` / `startDrill`; daily log on completion.
- `fork/type.ts` — TYPE launcher: pool counts, token/seq guards, `Building session…`, difficulty segmented control + description, mode, card type, order, count; offline recovery (Retry / Demo / Open ANKI).
- `fork/typing.ts` — typing grid + feedback (wrong 1600 / hinted 900 / correct 320 ms); difficulty: `normal` keeps wrong keys red and editable (Backspace edits, card stays), `expert` clears typed input on wrong key, `master` ends the card on wrong key (answer shown, tile `review`, requeues); document/window keydown; audio only via `#typing-play-btn` or Alt+P.
- `fork/summary.ts` — Need-to-review / First-try lists; send area `#summary-send-area` idle → confirm → sending → done; `answerCards` only on explicit confirm for first-try correct cards in review mode with real Anki; practice/demo never send (demo simulates).
- `fork/anki.ts` — backend switch, deck picker, reload, counts, Word/Sentence field mapping previews; furigana via Kuroshiro/Kuromoji (`dictPath: '/kuromoji-dict/raw/'`).
- `fork/mistakes.ts` — search/filter/sort; row checkboxes (`checked`) separate from verdicts (`rating.verdicts`); Good/Again open rating modal; send calls `answerCards` only on explicit confirm; bulk Mark Good/Again, clear, `Grade cards (N)` drill, archive; results wrapper `#mistakes-results.kl-mistakes-results` (flex gap).
- `fork/config.ts` — sliders live update, discrete controls re-render, Reset defaults; no autoplay toggle.
- `fork/appearance.ts` — 16 themes (`dark-slate` default), 13 fonts, sounds, size/row limits; `anki_type_*` keys; `applyAppearance` sets `<html data-theme>`, `body.tight-spacing`, CSS vars.
- `fork/themePicker.ts` — theme popover from `#theme-btn` / `#footer-theme-btn`: swatch grid with `.kl-swatch-preview[data-theme]`, fixed placement (opens above footer), syncs with CONFIG + palette.
- `fork/profile.ts` — "Your progress" modal: Guest + local profiles; sign in with a name (case-insensitive, reuses existing), switch rows; current view re-renders on switch.
- `fork/progress.ts` — 53-week Sunday-start heatmap with non-overlapping month labels (first partial month replaced by the next month when within 2 columns; no future month labels), scrolls to latest week on narrow screens, tooltip + aria-label (singular/plural), 6 stat cards, recent sessions, empty state.
- `fork/palette.ts` — Ctrl+K command palette: pages, themes, difficulty, card type, pool, order, mode, count, font, word spacing, profiles; combobox/listbox ARIA, arrow wrap, hover + click, empty state, Esc/backdrop close returns focus.
- `fork/smart.ts` — wanakana `WordTypingSession`, `wordForCard`, hints/display helpers; `kanji-yomi.json`.
- `fork/helpers.ts` — `esc`, `errorMessage`, `clamp`, `icon(name,size,extraClass)` / `spinner`, `byId`, `setHTML`, `ViewHandle`, `AppContext`, `AppView`.
- `lib/anki.ts` — AnkiConnect JSON-RPC (v6): on http(s) posts to same-origin `/anki` proxy with `X-Kotoba-Client: 1`; read calls `version`, `deckNames`, `findCards`, `cardsToNotes`, `notesInfo`, `retrieveMediaFile`; write call `answerCards` only.
- `lib/storage.ts` — `kotoba-lab.prefs.v1` (`backend`, `deckName`, `source`, `order`, `count`, `mode`, `cardType`, `difficulty`, `retryDelayMin`; defaults anki / '' / due-today / weak-first / 10 / review / word / normal / 5); `kotoba-lab.profiles.v1` (`{activeId, profiles}` with built-in `guest` + `p-*`); Guest keeps original keys, other profiles use `kotoba-lab.<id>.stats.v1` / `.archived.v1` / `.daily.v1`; `kotoba-lab.daily.v1` 370-day cutoff. `lib/db.ts`: stats/archive keyed by card ID.
- `lib/session.ts`, `mapping.ts`, `sentence.ts`, `text.ts`, `grade.ts`, `typingQueue.ts`, `audio.ts`, `jisho.ts` — session building, mapping, furigana, grading, queue, audio, dictionary links.
- `style.css` — merged stylesheet (~193 kB): TangoType base + Kotoba Lab `.kl-*` base + restyled flat MonkeyType-style shell + new component CSS (theme popover, palette, profile modal, progress, themed scrollbars) + responsive rules (≤700 hides `#theme-btn`, palette text/kbd, profile name, tab labels; ≤520 2-col stats/3-col theme grid; ≤380 hides logo text).
- `scripts/serve.mjs` — local static server + `/anki` proxy + kuromoji dict path mapping.

## 4. Hard Rules & Gotchas
- **Anki writes:** never call `answerCards` except behind explicit confirmation (Summary review + real Anki, or Mistakes rating modal send). Practice and demo never touch AnkiConnect. **Never test real Anki with `answerCards`.** Do not click Mistakes Good/Again during tests.
- **No audio auto-play:** only the speaker button (`#typing-play-btn`) / **Alt+P** plays audio.
- **Localhost only:** no deploy, no push, never touch `https://kotoba.uogh.workers.dev/`.
- Demo deck (`data/mockDeck.ts`, `MOCK_DECK_NAME = 'Demo Deck · JLPT N3 Starter'`): 21 cards, due-today 11, due-tomorrow 6. `effectiveDeck()` returns `MOCK_DECK_NAME` for mock backend.
- After editing `_fork-build/src/**`, rebuild `app.js` + run `node --check app.js` from the project root; never hand-edit `app.js`.
- Real-browser test quirks: real Ctrl+K is captured by Chrome (use synthetic `keydown` on `document`/input); typing can be driven with synthetic `window` `keydown` events; `browse_click` coordinates are offset under mobile emulation (use JS `.click()` for mobile checks); `browse_click` on a large backdrop hits its center (use explicit coordinates).
- Leave Chrome test localStorage clean: Guest only, prefs anki / Mining / due-today / weak-first / 10 / review / word / normal / 5, theme `dark-slate`, no test profiles or history.
- Google Fonts are fetched from the network (fallback fonts if offline).

## 5. Last Session & Next Steps
- **Last done (2026-12-31):** v0.3.0 batch — removed audio auto-play; removed tab flicker (view caches + removed `.kl-view` animation); added Normal/Expert/Master difficulty (saved in prefs, palette + TYPE + typing/summary); on-screen theme picker popover (nav + footer); flat MonkeyType-style UI; local profiles + PROGRESS heatmap; Ctrl+K settings palette. Browser-verified on `http://localhost:4173`: theme picker (open via nav/footer, apply `github-light`/`dark-slate`, sync with footer/active swatch/CONFIG select, palette Enter `nord`), palette (75 options, arrows + wrap, hover/click, empty `zzzz` state, Esc/backdrop focus return, Enter commands), profiles (empty alert, create `Seki`, case-insensitive reuse, switch Guest/Seki, Esc/backdrop), typing flows in Practice with real Anki read-only (Normal wrong key red + Backspace + retry cleared; Expert wrong clears input; Master wrong ends card, answer shown, advances after ~1.6 s, tile review; no `<audio>` elements; no `answerCards`), Summary stats + daily log, PROGRESS stats/heatmap/tooltip/recent session + empty states, MISTAKES spacing fix (13.6 px gaps), ANKI/CONFIG load, zero console errors, mobile 390×844 + 320×568 (no horizontal overflow on all views, palette/modal fit, heatmap auto-scrolled to latest, logo text hidden ≤380). Test localStorage cleaned afterward (Guest only, no test profiles/history, prefs normal/review, theme dark-slate).
- **Next:** Seki tries the upgraded UI at `http://localhost:4173` (Ctrl+K, theme button, profile chip, difficulty modes, Progress tab). No deploy.
- **Known issues:** Google Fonts need network. Real Anki send path (Summary confirm / Mistakes send) is not exercised in tests by design.
