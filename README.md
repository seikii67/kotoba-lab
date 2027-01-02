# Mekuri

A static fork of [TangoType](https://github.com/SakusenCoffee/tangotype) that turns your Anki decks into a live typing board. Open it and start typing right away: rows of words shift up as you clear them, a wrong key shakes the word and keeps it active, and once every loaded word has been cleared the next cycle starts on its own. Press **Shift** to toggle meanings on and off, and the UI hides itself while you type (move the mouse to bring it back). Your typing progress stays put across tab switches and page refreshes until you press **Ctrl+Enter**. Words that collect enough wrong keys move into a threshold-based **Mistake Book**. Mekuri only reads from Anki — it never changes your cards or schedule. Loaded cards are cached in the browser, so reloads start instantly until you press Reload. Local profiles keep separate history and heatmaps in this browser.

**Repo:** <https://github.com/seikii67/mekuri> · **Live site:** <https://mekuri.uogh.workers.dev/> (Cloudflare Workers static assets, deployed from the repo root).

Run locally at `http://localhost:4173` to use the AnkiConnect proxy. On the live static site, AnkiConnect is called directly at `http://127.0.0.1:8765`; Anki may ask you to allow the site origin once, or use the Demo deck. Local profiles and progress stay in each browser.

## Requirements

- Node.js 20+ (for the local static server; the app itself is plain HTML/CSS/JS).
- Optional: Anki desktop with [AnkiConnect](https://ankiweb.net/shared/info/2055492159) installed and running (it listens on `127.0.0.1:8765`). Without Anki, choose the **Demo deck**.

## Run

```powershell
npm start
```

Open <http://localhost:4173>. `PORT` overrides the port (`$env:PORT=4174; npm start`).

`scripts/serve.mjs` serves the repo root and does two extra jobs:

- `POST /anki` forwards the JSON request to AnkiConnect at `http://127.0.0.1:8765`. AnkiConnect's default CORS allowlist only accepts `http://localhost`, so the local server avoids the browser block. The proxy only accepts same-origin JSON posts from the app (it requires the `X-Kotoba-Client: 1` header). If `/anki` is missing (static deployment), the app falls back to calling `http://127.0.0.1:8765` directly, asks AnkiConnect for permission when it gets a 403, and retries once. If permission is denied or unavailable, allow the site origin in AnkiConnect's `webCorsOriginList` config or use `npm start` locally.
- `/kuromoji-dict/raw/<file>` maps to `kuromoji-dict/<file>.bin`, which is the path Kuroshiro's Kuromoji analyzer asks for.

## Rebuild `app.js`

`app.js` is committed, so running the app needs no install. Only rebuild after editing `_fork-build/src/`:

```powershell
npm install
npm run build    # rolldown _fork-build/src/main.ts -o app.js -f iife -p browser -m
node --check app.js
```

The bundle is a minified IIFE with `wanakana` included (~186 kB). `style.css` is a single merged stylesheet (TangoType base + Mekuri `.kl-*` views + `.tt-*` live board); edit it directly.

## Deploy

The live site is a Workers static-assets Worker (`mekuri`) serving the repo root:

```powershell
npm run build
node --check app.js
npm run deploy    # npx --yes wrangler deploy
```

- `wrangler.toml` – assets-only Worker config (`name = "mekuri"`, `[assets] directory = "."`).
- `.assetsignore` – keeps dev and private files (`.git`, `.githooks`, `.impeccable`, `.env*`, `.dev.vars*`, `AGENTS.md`, `node_modules`, `_fork-build`, `scripts`, package files, docs, wrangler config) out of the upload.
- **Auto-deploy on push** – `.githooks/pre-push` runs `npm run deploy` before pushing `main` when `git config core.hooksPath .githooks` is set (done in this clone) and Wrangler is logged in on that machine. For deploys from any push or machine, connect the repo in Cloudflare Workers Builds: branch `main`, build command `npm run build`, deploy command `npx wrangler deploy`.
- `_redirects` – maps `/kuromoji-dict/raw/<name>` to `/kuromoji-dict/<name>.bin` with a 200 rewrite.
- `_redirects`, `README.md`, `PROJECT_STATE.md`, `package*.json` and `node_modules` are not served publicly. The deployed static site has no `/anki` proxy, so it calls AnkiConnect at `http://127.0.0.1:8765` directly (allow the site origin in Anki when prompted or in `webCorsOriginList`), or use the Demo deck / `npm start` locally.

## What it does

- **TYPE** – the home screen is the live typing board, TangoType style. The slim header has `Deck pool` / `Mistake pool N` tabs, Reload, a closed-by-default **Session** popover (pool/order/count/mistake-threshold and **Audio & reveal** controls, shortcuts, plus an **All settings** link to Config), and a visible **End test** button. The Session popover picks the pool (whole deck / due today / due tomorrow), how many (10 / 25 / 50 / 100 / **Max** — every usable card in the pool), order (weak first / shuffle / deck order), and the Mistake threshold (`None` or a `Custom` whole number from 1 up). It also toggles **Autoplay audio** and **Fail on reveal** without leaving TYPE. **Shuffle** always reshuffles the full pool, and clicking Shuffle again while it is active starts a fresh shuffled session. `Mistake pool N` loads the Mistake Book words straight onto the board. Reload fetches fresh cards from Anki and starts a fresh session; everything else reuses the browser cache. The board is linear, borderless text rows (no tile boxes), vertically centered in the space between the header and footer, and compact like Monkeytype: 6 columns on desktop and 3 on narrow screens. The active word uses plain full `--text` with no glow; every unfinished word and romaji stays uniformly dim gray, while completed words light up green (`--good`) on the word and romaji (both on TYPE and in CONFIG Preview). The active word's romaji flows per key: typed characters are bright and bold, the next character is accent-colored with a 2px underline, and the rest stay dim (both on TYPE and in CONFIG Preview). The one red accent is the tiny miss tally under each word, which is red (`--bad`), ticks up when a wrong key adds a miss, and is updated live after attempts and restores. Dense Type column settings shrink long words, romaji and meanings with container-query caps so they do not stack one character per line. Clicking any control inside the Session popover keeps it open.
- **Typing** – type the romaji reading (or kana) of the active word; its romaji flows per key (typed bright/bold, next character accent with a 2px underline, remaining dim) and smart conversion handles kana and particles (っ + ch is typed `cch`: `密着` → `micchaku`, `らっち` → `racchi`, `こっち` → `kocchi`). Every wrong key adds exactly 1 miss: the word shakes and locks briefly, the input clears, and you retype the same word from the start. The test continues; there is no automatic fail state.

  A **correct word** lights up green while the next word takes full `--text`, then moves on; when the row fills, the top row is removed, the rows shift up and a new row appears at the bottom. Once every loaded word has been cleared correctly once, the cycle is complete (toast `CYCLE n COMPLETE`), cleared marks reset and the next cycle begins automatically. **Shift** toggles meanings for all words on and off; clicking a word toggles that word's meaning on its own. The first typed key enters **focus mode** (the board chrome hides; **Esc**, the `Show UI ESC` pill, or moving the mouse brings it back). **Tab** toggles the romaji readings, **Alt+P** plays the active word's audio (Anki card media first, browser Japanese speech as fallback), the footer shows `WORDS TYPED n / LOADED Nw / CYCLE c`, and **Ctrl+Enter** ends the test and opens the summary. With **Fail on reveal** on (TYPE Session → Audio & reveal, or CONFIG), showing romaji with Tab or meanings with Shift adds 1 miss and retries the same word; with **Autoplay audio** on, finishing a word correctly plays its audio. Both toggles stay in sync between TYPE Session and CONFIG. Feedback motion is quick and purposeful: the smooth wrong-word shake (~320 ms, horizontal sine decay) and miss-tally tick (190 ms) play on state changes only, view entry fades (180 ms) only when switching pages, and the Session popover opens from its top-right corner. With reduced motion on, the wrong-word shake still plays (so wrong-key feedback stays visible), while the other feedback switches to instant color changes.
- **Session restore** – typing progress is saved continuously per profile, so switching pages or refreshing the browser returns to the same session, cursor, partial word, meanings and counts. It is cleared when you press **Ctrl+Enter**, press **Reload**, re-click **Shuffle**, or change pool/order/count/backend/deck/mistake filter. Mistake Book threshold changes apply immediately without resetting progress; after the summary, "Back to typing" starts a fresh session. If a saved Mistake Book session snapshot no longer matches the current threshold (or the threshold is `None`), the snapshot is cleared and the empty/off state is shown instead.
- **Mistakes** – every wrong key adds 1 miss. Misses are cumulative and never reset.
- **Summary** – a stats-only screen after Ctrl+Enter: words typed, clean clears, cards touched, wrong keys, full cycles, time, plus "Missed first" and "Clean first" lists. Nothing is sent to Anki. Buttons go back to typing or open the Mistake Book.
- **Card cache** – deck pools, card info and selected card IDs are saved in IndexedDB (`kotoba-lab-cache`). Page reloads and switching pool/count reuse the cache with no AnkiConnect calls (Shuffle still reshuffles the full cached pool). Only the **Reload** button clears the cache and fetches fresh data from Anki.
- **Mistake Book** – a word joins the Book once its cumulative misses reach the **Mistake threshold** (`None` or a `Custom` whole number from 1 up in Session; Config has a number input with a None checkbox; default 3). With `None`, no words join the Book, the Mistake pool count is 0, and both the TYPE pool and MISTAKES page show an off state with links to turn it back on. Each wrong key adds 1 miss. The TYPE chip row shows the live count and loads the book words into the board, where Book words share the same plain active-bright / non-active-dim hierarchy as every other word (only the miss tally is red); the MISTAKES page uses a compact left-aligned header with Tracked / In Book / Usable stat chips and refresh, a search + Review toolbar, a single count line, clean rows with compact labeled stats and a solid red miss badge, plus a Jisho link and play-audio button. "Review Mistake Book in typing board" jumps back to TYPE with the Book pool active.
- **ANKI** – switch between Anki collection and the Demo deck, pick a deck, see pool counts (whole deck / due today / due tomorrow), and check the expression, reading and meaning field mappings with live word previews. Missing furigana is derived automatically with Kuroshiro/Kuromoji. The Connection card spans the full width now that the Next step card is gone.
- **PROGRESS** – 53-week activity heatmap counting **words typed per day** (correct clears, including repeats; older log rows without `wordsTyped` fall back to unique cards) with month labels and hover tooltips, Rollup cards (Tracked / Need work / Steady), stats (words typed, first-try %, sessions, active days, streak, average clean time) and recent sessions, all per profile.
- **CONFIG** – reachable from Search (Ctrl+K → Config) or TYPE Session → **All settings**: card text sizes (main expression, reading/input, definition), Mistake Book threshold (compact number input with hidden native spinners, no upper cap, plus `None (off)` checkbox aligned beside it), 12 Japanese fonts (default Noto Sans JP), visible rows, words per row, live input box, keystroke sound, Fail on reveal, Autoplay audio on correct word, and Reset to defaults. Saved per browser. The Color theme and Word spacing rows live outside Config now: theme stays in the footer picker and Ctrl+K, word spacing stays Normal. The page uses a compact left-aligned header, three side-by-side settings cards on desktop (Typing card text, Appearance, Session & feedback), help hints behind an info icon that reveals text on hover, keyboard focus or tap, and the Preview full-width underneath with tighter tiles and input. Below the settings sits a full-width TangoType-style **Preview** board using the 18 sample words, current rows × words per row, font, sizes and theme. You can type in it like the real board: correct keys advance, wrong keys shake and retry after ~450 ms, Backspace edits, and clicking a non-active word toggles its meaning (the active word always shows its meaning). Appearance changes update the Preview in place without resetting your typing or focus; Preview typing never saves history, snapshots or cache and is ignored while a Config control or modal has focus.
- **Theme picker** – the footer theme button opens the on-screen swatch picker; the top nav has no Theme button. The same themes are in Ctrl+K (Config no longer has a Color theme row).
- **Profiles** – the top-right profile chip opens "Your progress": continue with Google or use a local name to keep a separate history, heatmap and Mistake Book per person. Guest keeps the default local history. **Google sign-in** uses Google Identity Services with the app's public OAuth Client ID in the `<meta name="google-oauth-client-id">` tag in `index.html` (authorized JavaScript origins: `https://mekuri.uogh.workers.dev` and `http://localhost:4173` in Google Cloud project `Mekuri`). The modal shows the Google button and creates a local profile labeled with the Google account; the profile avatar shows the Google photo and falls back to the profile initial if the photo cannot load. Progress stays in this browser and is not synced to the cloud. The OAuth app is in Testing mode with the owner added as a test user; add test users or publish the app in Google Cloud Console for other Google accounts.

Navigation is consolidated to four views (`Type`, `Anki`, `Mistakes`, `Progress`), a Search trigger and the Profile chip; on narrow screens (≤700px) the header uses two rows with view, Search and Profile labels visible.

- **Accessibility & mobile** – WCAG AA contrast in all 16 themes: the active word uses plain full `--text` with no glow, its untyped romaji stays dim while typed/current characters highlight (typed bright/bold, next character accent with a 2px underline), and every unfinished word and romaji (future, wrong or Mistake Book) stays uniformly dim gray via accessible `color-mix` (75% words / 90% secondary text), while completed words use the theme's green `--good`; the miss tally is the only red board text (`--bad`). The focus-mode Show UI pill keeps full text contrast. Includes a skip link to the typing board, visible focus rings, focus-trapped Profile and theme popovers (Esc returns focus; theme swatches also take arrow/Home/End keys), labelled progress heatmap, reusable help tooltips that reveal on hover, keyboard focus or tap (Esc, outside click, scroll and resize close them; each trigger also has an accessible description), reduced-motion support (wrong-word shake still plays; other feedback becomes instant state changes and decorative motion is trimmed), short view/popover/word-colour transitions, and safe-area layout with 16px inputs on touch screens. Only the default Japanese font loads with the page; the other 11 load when selected.
- **Layout robustness** – long profile names, emails, deck names, statistics and summary entries wrap instead of overflowing; the Mistakes stats collapse to two columns on narrow screens; the summary keeps its padding and wraps its rows; dense Type column settings (7–10 columns) cap word, romaji and meaning sizes with container-query units. A compact pass slims the desktop navbar/footer and tightens spacing across TYPE, Summary, Config, Anki, Progress, Mistake Book, Profile, the Ctrl+K palette and the theme picker while keeping mobile touch sizes. The TYPE Session button keeps an auto width so its label never overlaps the Reload icon.
- **UI polish** – concentric radii on nested surfaces (segmented controls 11px outer / 7px buttons, TYPE tabs 12px outer / 8px tabs, theme swatches 12px outer / 8px previews), selection and active states drawn with borders (TYPE tab active ring is a real 1px border), 2px less padding on the icon side of buttons and the TYPE Session toggle, all inline icons rendered with `vector-effect: non-scaling-stroke` so stroke weight stays 2px, 1px inset image outlines on profile photos (`oklch(1 0 0 / 0.1)` dark, `oklch(0 0 0 / 0.1)` light), hover styling only under `@media (hover: hover)`, and `overscroll-behavior: contain` on every scrollable modal, menu, popover, card grid and heatmap strip.
- **Search (Ctrl+K)** – jump to pages or change theme, card type, pool, order, count (including Max), Mistake Book threshold, font and spacing, and run reset commands (appearance, Mistake Book threshold, all settings) from the keyboard. Arrow keys move, Enter applies, Esc closes.

## Anki write safety

- Mekuri is **read-only** toward Anki. It only calls AnkiConnect reads: `version`, `deckNames`, `findCards`, `cardsToNotes`, `notesInfo`, `retrieveMediaFile`.
- `answerCards` is not called anywhere in the app, and there is no "send Good/Again" button in typing, Summary or Mistakes.
- The demo deck never calls AnkiConnect.

## Data

Everything is stored in this browser's `localStorage` and IndexedDB:

- `kotoba-lab.prefs.v1` – board preferences (`backend`, `deckName`, `source`, `order`, `count` where `0` = Max, `mistakeThreshold` where `null` = None and custom values have no upper cap). Legacy `mode` / `retryDelayMin` / `difficulty` / `cardType` and sentence-mode mapping/snapshot fields are ignored or stripped on load.
- `kotoba-lab.mappings.v1` – saved field mappings
- `kotoba-lab.profiles.v1` – local profiles and the active profile id (Google-linked profiles store `googleSub`, `email`, `picture` locally)
- IndexedDB `kotoba-lab-cache` (`pools`, `cards`, `selections`) – cached Anki deck pools, card info and loaded selections; cleared only by the Reload button
- `kotoba-lab.session.v1.<profileId>` + IndexedDB `kotoba-lab-session` (`cards`, `meta`) – the active typing session snapshot for each profile (cards stored once per session, progress metadata saved on every change, with an IndexedDB meta fallback if localStorage is unavailable). Cleared by Ctrl+Enter, Reload, Shuffle re-click, or changing the pool/order/count/backend/deck/mistake filter
- `kotoba-lab.stats.v1` – Guest typing history and Mistake Book records (keyed by Anki card ID)
- `kotoba-lab.daily.v1` – Guest daily session log (last 370 days), including `wordsTyped` (correct clears, repeats included)
- `kotoba-lab.<profileId>.stats.v1` (and `.daily.v1` / `.archived.v1`) – the same history for other local profiles
- `anki_type_*` – CONFIG appearance and typing settings (theme, font, sizes, spacing, rows, words per row, input box, sound, `fail_on_reveal`, `autoplay_audio`)

No passwords, no server-side storage, no analytics. Google sign-in only opens a local profile; it does not upload your progress.

## Project layout

```
index.html            shell: top nav (Type / Anki / Mistakes / Progress), search trigger,
                      profile chip, footer theme button, and <main id="main">
style.css             merged stylesheet (TangoType base + .kl-* views + .tt-* live board
                      + linear/compact board, vertical centering and reduced-motion trims)
app.js                generated bundle; do not edit by hand
_fork-build/src/      TypeScript source for app.js
  main.ts             view lifecycle, nav, session finish / summary wiring
  fork/               Mekuri views and UI: type (board shell), sessionFlow (pool keys,
                      snapshot restore + fresh session flow), typing (live board logic),
                      boardTiles (board markup, tile DOM + layout), summary, anki, mistakes,
                      config, appearance, themePicker, profile, progress, palette, smart
                      input, helpers
  lib/                AnkiConnect client (read-only), IndexedDB card cache, session builder,
                      session snapshot store, romaji helper, CycleQueue, grading +
                      Mistake Book rules, storage, mapping, text / furigana, audio,
                      dictionary links
  data/mockDeck.ts    demo deck (21 word-only cards)
scripts/serve.mjs     local static server, /anki proxy, kuromoji dict path mapping
wrangler.toml         Cloudflare Worker config (static assets from repo root)
.assetsignore         files excluded from the Worker upload
_redirects            Worker rewrite for /kuromoji-dict/raw/* → *.bin
kanji-yomi.json       kanji → reading table
favicon.svg           app icon: two turning cards (ink rounded square, coral card over cream card)
favicon.ico           16 + 32 fallback icon
apple-touch-icon.png  180×180 iOS home-screen icon (solid background)
icon-192.png, icon-512.png  Android / PWA icons
site.webmanifest      web app manifest (name, theme colour, icons)
vendor/               kuromoji.js, kuroshiro.min.js, kuroshiro-analyzer-kuromoji.min.js
kuromoji-dict/        Kuromoji dictionary .bin files
```

## Credits

- Forked from [SakusenCoffee/tangotype](https://github.com/SakusenCoffee/tangotype) (the upstream package metadata declares ISC; the repository ships no `LICENSE` file). Its layout, styling, vendored scripts and dictionary files are reused here.
- Wanakana (bundled into `app.js`) is MIT-licensed; see the headers in `vendor/` for the vendored libraries.
