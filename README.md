# Kotoba Lab

A local static fork of [TangoType](https://github.com/SakusenCoffee/tangotype) for typing your own Anki decks. Type the reading of a word or the whole sentence, get a second chance at what you missed, then confirm once to send Good to Anki for the first-try correct cards. Audio never plays on its own; local profiles keep separate history and heatmaps in this browser.

Runs only on this machine at `http://localhost:4173`. Nothing is deployed or synced.

## Requirements

- Node.js 20+ (for the local static server; the app itself is plain HTML/CSS/JS).
- Optional: Anki desktop with [AnkiConnect](https://ankiweb.net/shared/info/2055492159) installed and running (it listens on `127.0.0.1:8765`). Without Anki, choose the **Demo deck**.

## Run

```powershell
npm start
```

Open <http://localhost:4173>. `PORT` overrides the port (`$env:PORT=4174; npm start`).

`scripts/serve.mjs` serves the repo root and does two extra jobs:

- `POST /anki` forwards the JSON request to AnkiConnect at `http://127.0.0.1:8765`. AnkiConnect's default CORS allowlist only accepts `http://localhost`, so a direct browser call from `http://localhost:4173` is blocked. The proxy only accepts same-origin JSON posts from the app (it requires the `X-Kotoba-Client: 1` header).
- `/kuromoji-dict/raw/<file>` maps to `kuromoji-dict/<file>.bin`, which is the path Kuroshiro's Kuromoji analyzer asks for.

## Rebuild `app.js`

`app.js` is committed, so running the app needs no install. Only rebuild after editing `_fork-build/src/`:

```powershell
npm install
npm run build    # rolldown _fork-build/src/main.ts -o app.js -f iife -p browser
node --check app.js
```

The bundle is a readable IIFE with `wanakana` included. `style.css` is a single merged stylesheet (TangoType base + Kotoba Lab `.kl-*` views); edit it directly.

## What it does

- **TYPE** – choose Anki collection or demo deck, card pool (whole deck / due today / due tomorrow), difficulty (Normal / Expert / Master), mode (Practice / Review), card type (Word / Sentence), order (weak first / shuffle / deck order), count (10/25/50/100), then Start.
- **Typing** – romaji or kana input with smart conversion. Difficulty sets how wrong keys behave: **Normal** keeps wrong keys red and editable (Backspace removes them, card stays open); **Expert** clears what you typed on the card so you start it again; **Master** ends the card on one wrong key and brings it back later in the session. A missed card is marked "Need to review" and requeued after the configured retry delay (pending retries return early once new cards run out). **Tab** reveals the reading only; **Shift** pressed alone reveals the meaning only; either hint marks the card for review and you still type the answer. **Enter/Space** continue after an answer, **Esc** or Exit asks before leaving. Audio never plays automatically while typing; only the speaker button or **Alt+P** plays it.
- **Summary** – "Need to review" and "First-try correct" lists with timings. In Review mode with a real Anki backend, "Send Good to Anki" opens a second confirmation before `answerCards` is called, and only for first-try correct cards. Demo sessions simulate the send; Practice never sends.
- **ANKI** – switch card source, pick a deck, reload decks/cards, and check Word or Sentence field mappings with live previews. Missing furigana is derived automatically with Kuroshiro/Kuromoji.
- **MISTAKES** – local mistake book: search, filter, sort, per-card Good/Again verdicts, bulk selection, a rating window that sends only after explicit confirmation, and a "Grade cards" drill session. Demo-deck rows are excluded while the real Anki backend is active.
- **PROGRESS** – 53-week activity heatmap with month labels and hover tooltips, stats (cards typed, first-try %, sessions, active days, streak, average clean time) and recent sessions, all per profile.
- **CONFIG** – text sizes (main expression, reading/input, definition), retry delay, 16 color themes, 13 Japanese fonts, word spacing, visible rows, words per row, live input box, keystroke sounds, and Reset to defaults. Saved per browser.
- **Theme picker** – the palette button in the top bar (desktop) and the footer theme button open an on-screen swatch picker. The same themes are in CONFIG and Ctrl+K.
- **Profiles** – the top-right profile chip opens "Your progress": sign in with a name to keep a separate history, heatmap and mistake book per person. Guest keeps the default local history. Everything stays in this browser.
- **Search (Ctrl+K)** – jump to pages or change theme, difficulty, card type, pool, order, mode, count, font and timing from the keyboard. Arrow keys move, Enter applies, Esc closes.

## Anki write safety

- `answerCards` is called only after an explicit confirmation in the Summary view (Review mode, real backend) or the explicit send in the Mistakes rating window.
- The demo deck never calls AnkiConnect. Practice mode never calls `answerCards`.
- Do not test the real Anki backend with `answerCards` unless you mean to change its schedule.

## Data

Everything is stored in this browser's `localStorage`:

- `kotoba-lab.prefs.v1` – TYPE preferences (including `difficulty`)
- `kotoba-lab.mappings.v1` – saved field mappings
- `kotoba-lab.profiles.v1` – local profiles and the active profile id
- `kotoba-lab.stats.v1` – Guest mistake book records (keyed by Anki card ID)
- `kotoba-lab.archived.v1` – Guest archived records
- `kotoba-lab.daily.v1` – Guest daily session log (last 370 days)
- `kotoba-lab.<profileId>.stats.v1` (and `.archived.v1` / `.daily.v1`) – the same history for other local profiles
- `anki_type_*` – CONFIG appearance and timing settings

No accounts, no passwords, no server-side storage, no analytics.

## Project layout

```
index.html            shell: top nav (TYPE / ANKI / MISTAKES / PROGRESS / CONFIG),
                      search trigger, theme button, profile chip, footer theme button,
                      and <main id="main">
style.css             merged stylesheet
app.js                generated bundle; do not edit by hand
_fork-build/src/      TypeScript source for app.js
  main.ts             view lifecycle, nav, session / drill / summary wiring
  fork/               Kotoba Lab views and UI: type, typing, summary, anki, mistakes,
                      config, appearance, themePicker, profile, progress, palette,
                      smart input, helpers
  lib/                AnkiConnect client, session builder, mapping, text / furigana,
                      grading, storage, audio, typing queue
  data/mockDeck.ts    demo deck (word + sentence cards)
scripts/serve.mjs     local static server, /anki proxy, kuromoji dict path mapping
kanji-yomi.json       kanji → reading table
favicon.svg
vendor/               kuromoji.js, kuroshiro.min.js, kuroshiro-analyzer-kuromoji.min.js
kuromoji-dict/        Kuromoji dictionary .bin files
```

## Credits

- Forked from [SakusenCoffee/tangotype](https://github.com/SakusenCoffee/tangotype) (the upstream package metadata declares ISC; the repository ships no `LICENSE` file). Its layout, styling, vendored scripts and dictionary files are reused here.
- The Kotoba Lab mistake book, config, hints, summary and Anki flow were rebuilt from Kotoba Lab's earlier version.
- Wanakana (bundled into `app.js`) is MIT-licensed; see the headers in `vendor/` for the vendored libraries.
