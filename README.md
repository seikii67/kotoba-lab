# Kotoba Lab

A localhost desktop study app that turns your own Anki cards into TangoType-style reading practice. Type the reading, get a second chance at the ones you missed, then optionally swipe a rating for each card and send those grades back to Anki after you confirm.

## Requirements

- Anki desktop with [AnkiConnect](https://ankiweb.net/shared/info/2055492159) installed and running (AnkiConnect listens on `127.0.0.1:8765`).
- Node.js 20+ (developed on the installed Vite 8 / TypeScript 7 / React 19 toolchain).

## Run

```powershell
npm install
npm run dev
```

Open http://127.0.0.1:5173. The dev server proxies `/anki` to `http://127.0.0.1:8765`, so AnkiConnect does not need any CORS configuration.

Pick **Demo deck** in the Card source switch to try the full flow without Anki.

Other scripts:

```powershell
npm test         # Vitest unit tests for parsing, mapping, grading, session building
npm run build    # tsc -b + vite build
npm run preview  # preview the production build on http://127.0.0.1:4173 (also proxies /anki)
```

## Run on a domain

The Vite dev and preview servers allow any Host header (`allowedHosts: true`), so a tunnel or custom domain works without touching the app. Run the production build behind a tunnel so `/anki` and `/jisho` keep working:

```powershell
npm run build
npm run preview    # serves dist/ on http://localhost:4173
```

**Instant public URL (no account, no domain):** Cloudflare Quick Tunnel.

```powershell
winget install --id Cloudflare.cloudflared
npm run tunnel
```

`npm run tunnel` starts the preview server if it is not already up, opens the quick tunnel, and prints a random `https://<words>.trycloudflare.com` URL. The URL changes every run.

**No domain?** Named tunnels need a zone (domain) in the Cloudflare account. Either register one in Cloudflare Registrar, or get a free subdomain from a provider that lets you set custom nameservers (for example DigitalPlat FreeDomain), add that subdomain as a site in Cloudflare, and point its nameservers at the pair Cloudflare assigns. Then the named-tunnel steps below work unchanged.

**Your own domain (Cloudflare):** add the domain to Cloudflare, then:

```powershell
cloudflared tunnel login
cloudflared tunnel create kotoba
cloudflared tunnel route dns kotoba kotoba.example.com
cloudflared tunnel run --url http://localhost:4173 kotoba
```

**Local-only name (no internet):** add `127.0.0.1 kotoba.lab` to `C:\Windows\System32\drivers\etc\hosts` (admin), then open `http://kotoba.lab:4173`. For phones on the same Wi-Fi: `npm run preview -- --host` and open `http://<pc-ip>:4173`.

**Stable `workers.dev` URL (this repo's Worker):** `wrangler.toml` deploys the built `dist/` as Workers Assets at **https://kotoba.uogh.workers.dev/**. The Worker also proxies `/jisho/*` straight to jisho.org at the edge, and forwards `/anki/*` to the quick tunnel currently recorded in `ANKI_UPSTREAM`.

```powershell
npx wrangler login              # once; or reuse the saved login
npm run deploy                  # builds, then deploys dist/ + worker/index.js as "kotoba"
npm run deploy:tunnel           # starts the tunnel, rewrites ANKI_UPSTREAM, rebuilds + deploys
```

`npm run deploy` runs `npm run build` first (predeploy hook), so it is the one command to push app updates live. Git push only updates the repo; it does not publish the site unless you add a CI workflow with a Cloudflare API token.

The static app and Jisho lookups work even when the tunnel is closed. Anki sync over the `workers.dev` URL needs the quick tunnel running and `ANKI_UPSTREAM` refreshed — `npm run deploy:tunnel` does both automatically. `npm run deploy` reuses the last tunnel URL written to `wrangler.toml`.

**Static host (Cloudflare Pages / Netlify / Vercel):** upload `dist/` and attach the domain in the dashboard. Static hosting has no `/anki` or `/jisho` proxy, so Anki sync, audio fetch and Jisho definition lookups only work through the tunnel/Worker/preview routes above; the demo deck and direct Jisho links still work.

While the tunnel is open, `/anki` also forwards to your local AnkiConnect whenever Anki is running — use Cloudflare Access on a named tunnel, or keep Anki closed when a link is shared.

## What it does

- **Session builder** – choose Anki or the demo deck, a deck, a card pool (whole deck / due today / due tomorrow), order (weak first / shuffle / deck order), count (10/25/50/100) and mode (Practice / Review).
  - Weak-first only reorders cards inside the chosen pool; weak cards outside the pool stay out.
  - Due today is `is:due` (review cards due), due tomorrow is `prop:due=1`; suspended cards are always excluded.
- **Typing** – shows a kanji prompt, you type the reading in romaji or kana (Wanakana converts as you type). Correct answers advance automatically. A miss reveals the reading, a character diff and the meaning. Misses come back once in a second round. If it was just a typo, **I knew it — typo** (`T`) excludes it from misses and from the retry round.
- **Field mapping** – inferred per note type from field names and sample content (e.g. `MLapis` → `Expression` / `ExpressionFurigana` / `MainDefinition`), shown with previews in setup, editable, and saved in `localStorage`. Kana-only prompts and note types without a usable reading field are skipped, not guessed. Cards are fetched in sample batches (`findCards` → pick → `cardsInfo`), never by loading the whole deck.
- **Swipe rating (Review mode)** – suggested grade from the first attempt only: miss → Again, slow correct → Hard, clean correct → Good, typo-marked → Good; Easy is manual only. Swipe/drag left, down, right, up or use arrow keys / 1–4 / buttons. A confirmation screen lists every grade before anything is sent.
- **Anki writes** – `answerCards` is only called from the confirmation button in Review mode. Practice mode and the demo deck never call it.
- **Mistake book** – local typing history. A card is *weak* after a miss until it has three clean first tries across at least two local dates (*steady*). Typos are counted separately and do not break or build streaks.
- **Theme** – dark slate by default (after TangoType), with the light paper theme one click away via the header toggle. Saved per browser in `localStorage`.

## Data and safety

- Anki stays the scheduler and source of truth. The app reads cards and, only in Review mode after explicit confirmation, calls `answerCards` with the chosen eases.
- Mistake history lives in IndexedDB (Dexie, database `kotoba-lab`), keyed by Anki card ID. Field mappings and UI preferences live in `localStorage`.
- Everything runs locally; there are no accounts, sync, or network calls other than AnkiConnect through the local proxy.

## Project layout

```
src/
  App.tsx                 view state machine + header
  components/
    SetupView.tsx         deck/source/order/count/mode, mapping editor, desk stats
    TypingView.tsx        round 1, wrong-answer panel, typo escape, retry round
    RatingView.tsx        swipe/keyboard/button rating, confirmation, answerCards
    SummaryView.tsx       session results and send status
    MistakesView.tsx      mistake book with search
  lib/
    anki.ts               AnkiConnect DeckSource + query builder
    mapping.ts            field inference, reading parsing, typability checks
    text.ts               HTML cleanup, furigana/reading extraction, kana compare
    grade.ts              stat updates, steady/weak rules, suggested ease
    session.ts            ordering, sampling, session building
    db.ts                 Dexie storage
    storage.ts            localStorage prefs and mappings
  data/mockDeck.ts        demo deck (18 typable cards + 1 kana-only card)
```
