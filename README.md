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

The bundle is a minified IIFE with `wanakana` included (~208 kB). `style.css` is a single merged stylesheet (TangoType base + Mekuri `.kl-*` views + `.tt-*` live board); edit it directly.

## Deploy

The live site is a Workers static-assets Worker (`mekuri`) serving the repo root:

```powershell
npm run build
node --check app.js
npm run deploy    # npx --yes wrangler deploy
```

- `wrangler.toml` – assets-only Worker config (`name = "mekuri"`, `[assets] directory = "."`).
- `.assetsignore` – keeps dev files (`.git`, `node_modules`, `_fork-build`, `scripts`, package files, docs, wrangler config) out of the upload.
- `_redirects` – maps `/kuromoji-dict/raw/<name>` to `/kuromoji-dict/<name>.bin` with a 200 rewrite.
- `_redirects`, `README.md`, `PROJECT_STATE.md`, `package*.json` and `node_modules` are not served publicly. The deployed static site has no `/anki` proxy, so it calls AnkiConnect at `http://127.0.0.1:8765` directly (allow the site origin in Anki when prompted or in `webCorsOriginList`), or use the Demo deck / `npm start` locally.

## What it does

- **TYPE** – the home screen is the live typing board, TangoType style. The slim header has `Deck pool` / `Mistake pool N` tabs, Reload, a closed-by-default **Session** popover (pool/order/count/type/difficulty/mistake-threshold controls and shortcuts), and a visible **End test** button. The Session popover picks the pool (whole deck / due today / due tomorrow), how many (10 / 25 / 50 / 100 / **Max** — every usable card in the pool), order (weak first / shuffle / deck order), card type (Word / Sentence), difficulty (Normal / Expert / Master) and the Mistake threshold (1–10 chips, `None`, or a custom value above 10). **Shuffle** always reshuffles the full pool, and clicking Shuffle again while it is active starts a fresh shuffled session. `Mistake pool N` loads the Mistake Book words straight onto the board. Reload fetches fresh cards from Anki and starts a fresh session; everything else reuses the browser cache. The board is linear, borderless text rows (no tile boxes), vertically centered in the space between the header and footer, and compact like Monkeytype: 6 columns on desktop and 3 on narrow screens, with the active word in full `--text`, upcoming words and romaji clearly dimmed, and correctly completed words a dimmer green (Mistake Book words stay red in every state). Each word keeps a tiny history line for its miss tally, updated live after attempts and restores.
- **Typing** – type the romaji reading (or kana) of the active word; smart conversion handles kana and particles (っ + ch is typed `cch`: `密着` → `micchaku`, `らっち` → `racchi`, `こっち` → `kocchi`). Every wrong key adds exactly 1 miss and shows the wrong character red; what happens next depends on difficulty:
  - **Normal** (default) – the wrong key does not clear progress. The wrong character stays red in the input, Backspace removes it, and you keep typing the word. On sentence cards the offending key is dropped and your earlier prefix is restored.
  - **Expert** – a wrong key clears the whole input, shakes/locks the same word briefly, and you retype it from the start. The test continues.
  - **Master** – the first wrong key ends the test immediately as failed (`Test failed` / `Failed on a wrong key`) and opens a stats summary of what was typed so far.

  A **correct word** turns a dimmer green in place while the next word lights up, then moves on; when the row fills, the top row is removed, the rows shift up and a new row appears at the bottom. Once every loaded word has been cleared correctly once, the cycle is complete (toast `CYCLE n COMPLETE`), cleared marks reset and the next cycle begins automatically. **Shift** toggles meanings for all words on and off; clicking a word toggles that word's meaning on its own. The first typed key enters **focus mode** (the board chrome hides; **Esc**, the `Show UI ESC` pill, or moving the mouse brings it back). **Tab** toggles the romaji readings, the footer shows `WORDS TYPED n / LOADED Nw / CYCLE c`, and **Ctrl+Enter** ends the test and opens the summary. Sentence cards type the whole kana reading; punctuation is ignored. Wrong-word shake and correct-word fade still play when the system asks for reduced motion.
- **Session restore** – typing progress is saved continuously per profile, so switching pages or refreshing the browser returns to the same session, cursor, partial word, meanings and counts. It is cleared when you press **Ctrl+Enter**, press **Reload**, re-click **Shuffle**, or change pool/order/count/type/backend/deck/mistake filter. Mistake Book threshold and difficulty changes apply immediately without resetting progress; after the summary, "Back to typing" starts a fresh session. If a saved Mistake Book session snapshot no longer matches the current threshold (or the threshold is `None`), the snapshot is cleared and the empty/off state is shown instead.
- **Mistakes** – every wrong key adds 1 miss. Misses are cumulative and never reset. Difficulty (Normal / Expert / Master) controls wrong-key recovery and Master-only failure; old unversioned prefs' `difficulty` value is ignored and loads as Normal.
- **Summary** – a stats-only screen after Ctrl+Enter: words typed, clean clears, cards touched, wrong keys, full cycles, time, plus "Missed first" and "Clean first" lists. On a Master failure the heading reads "Test failed", explains that one wrong key ended the test, and keeps the stats recorded so far. Nothing is sent to Anki. Buttons go back to typing or open the Mistake Book.
- **Card cache** – deck pools, card info and selected card IDs are saved in IndexedDB (`kotoba-lab-cache`). Page reloads and switching pool/count reuse the cache with no AnkiConnect calls (Shuffle still reshuffles the full cached pool). Only the **Reload** button clears the cache and fetches fresh data from Anki.
- **Mistake Book** – a word joins the Book once its cumulative misses reach the **Mistake threshold** (1–10 chips and a `None` option in Session, plus a custom number above 10; Config has a number input with a None checkbox; default 3). With `None`, no words join the Book, the Mistake pool count is 0, and both the TYPE pool and MISTAKES page show an off state with links to turn it back on. Each wrong key adds 1 miss. The TYPE chip row shows the live count and loads the book words into the board, where Book words are red; the MISTAKES page lists every tracked word in the Book with search, All / Words / Sentences filters, misses, attempts, clean streak, last miss, a Jisho link and a play-audio button. "Review Mistake Book in typing board" jumps back to TYPE with the Book pool active.
- **ANKI** – switch between Anki collection and the Demo deck, pick a deck, see pool counts (whole deck / due today / due tomorrow), and check Word or Sentence field mappings with live previews. Missing furigana is derived automatically with Kuroshiro/Kuromoji.
- **PROGRESS** – 53-week activity heatmap counting **words typed per day** (correct clears, including repeats; older log rows without `wordsTyped` fall back to unique cards) with month labels and hover tooltips, Rollup cards (Tracked / Need work / Steady), stats (words typed, first-try %, sessions, active days, streak, average clean time) and recent sessions, all per profile.
- **CONFIG** – reachable from Search (Ctrl+K → Config): card text sizes (main expression, reading/input, definition), difficulty (Normal / Expert / Master with inline hints; applies live to the next key), Mistake Book threshold (number input, no upper cap, plus `None (off)` checkbox), 16 color themes, 12 Japanese fonts (default Noto Sans JP), word spacing, visible rows, words per row, live input box, keystroke sound, and Reset to defaults. Saved per browser.
- **Theme picker** – the top **Theme** button (palette icon + label, icon-only on narrow screens) and the footer theme button both open the same on-screen swatch picker; choosing a theme updates both triggers. The same themes are in CONFIG and Ctrl+K.
- **Profiles** – the top-right profile chip opens "Your progress": continue with Google or use a local name to keep a separate history, heatmap and Mistake Book per person. Guest keeps the default local history. **Google sign-in** uses Google Identity Services with the app's public OAuth Client ID in the `<meta name="google-oauth-client-id">` tag in `index.html` (authorized JavaScript origins: `https://mekuri.uogh.workers.dev` and `http://localhost:4173` in Google Cloud project `Mekuri`). The modal shows the Google button and creates a local profile labeled with the Google account; progress stays in this browser and is not synced to the cloud. The OAuth app is in Testing mode with the owner added as a test user; add test users or publish the app in Google Cloud Console for other Google accounts.

Navigation is consolidated to four views (`Type`, `Anki`, `Mistakes`, `Progress`), a Search trigger, a Theme button and the Profile chip; on narrow screens (≤700px) the header uses two rows with view, Search and Profile labels visible, and the Theme button becomes icon-only.

- **Accessibility & mobile** – WCAG AA contrast in all 16 themes: active word uses full `--text`, future words/romaji use accessible `color-mix` dims, completed words use accessible `color-mix` greens instead of opacity, Mistake Book words stay red (Manga Print `--accent-red` tuned to `#892c27`), and the focus-mode Show UI pill keeps full text contrast. Includes a skip link to the typing board, visible focus rings, focus-trapped Profile and theme popovers (Esc returns focus; theme swatches also take arrow/Home/End keys), labelled progress heatmap, reduced-motion support, short view/popover/word-colour transitions (trimmed under reduced motion), and safe-area layout with 16px inputs on touch screens. Only the default Japanese font loads with the page; the other 11 load when selected.
- **Search (Ctrl+K)** – jump to pages or change theme, card type, pool, order, count (including Max), Mistake Book threshold, font and spacing, and run reset commands (appearance, difficulty, Mistake Book threshold, all settings) from the keyboard. Arrow keys move, Enter applies, Esc closes.

## Anki write safety

- Mekuri is **read-only** toward Anki. It only calls AnkiConnect reads: `version`, `deckNames`, `findCards`, `cardsToNotes`, `notesInfo`, `retrieveMediaFile`.
- `answerCards` is not called anywhere in the app, and there is no "send Good/Again" button in typing, Summary or Mistakes.
- The demo deck never calls AnkiConnect.

## Data

Everything is stored in this browser's `localStorage` and IndexedDB:

- `kotoba-lab.prefs.v1` – board preferences (`version: 2`, `backend`, `deckName`, `source`, `order`, `count` where `0` = Max, `cardType`, `mistakeThreshold` where `null` = None and custom values have no upper cap, `difficulty` = `normal` / `expert` / `master`). Legacy `mode` / `retryDelayMin` keys are ignored; `difficulty` is only honored from `version: 2` prefs so old saved settings load as Normal.
- `kotoba-lab.mappings.v1` – saved field mappings
- `kotoba-lab.profiles.v1` – local profiles and the active profile id (Google-linked profiles store `googleSub`, `email`, `picture` locally)
- IndexedDB `kotoba-lab-cache` (`pools`, `cards`, `selections`) – cached Anki deck pools, card info and loaded selections; cleared only by the Reload button
- `kotoba-lab.session.v1.<profileId>` + IndexedDB `kotoba-lab-session` (`cards`, `meta`) – the active typing session snapshot for each profile (cards stored once per session, progress metadata saved on every change, with an IndexedDB meta fallback if localStorage is unavailable). Cleared by Ctrl+Enter, Reload, Shuffle re-click, or changing the pool/order/count/type/backend/deck/mistake filter
- `kotoba-lab.stats.v1` – Guest typing history and Mistake Book records (keyed by Anki card ID)
- `kotoba-lab.daily.v1` – Guest daily session log (last 370 days), including `wordsTyped` (correct clears, repeats included)
- `kotoba-lab.<profileId>.stats.v1` (and `.daily.v1` / `.archived.v1`) – the same history for other local profiles
- `anki_type_*` – CONFIG appearance settings (theme, font, sizes, spacing, rows, words per row, input box, sound)

No passwords, no server-side storage, no analytics. Google sign-in only opens a local profile; it does not upload your progress.

## Project layout

```
index.html            shell: top nav (Type / Anki / Mistakes / Progress), search trigger,
                      theme button, profile chip, footer theme button, and <main id="main">
style.css             merged stylesheet (TangoType base + .kl-* views + .tt-* live board
                      + linear/compact board and vertical-centering overrides)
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
  data/mockDeck.ts    demo deck (21 words with sentences)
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
