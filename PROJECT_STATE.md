# `mekuri` (formerly `kotoba-lab`): Project State

## Status
- Active; latest local work: added a push-to-deploy git pre-push hook; prior batches fixed the TYPE Session/Reload overlap, removed the Anki Next step card, smoothed the wrong-word shake, compacted the whole UI, removed the checkmark and compacted Config/Mistake Book with help tooltips (2027-01-02).
- Live site: `https://mekuri.uogh.workers.dev/` (Cloudflare Worker `mekuri`, static assets, account `uogh`); auto-deploy hook verified on push `109d313`; Cloudflare dashboard Git integration not yet connected (needs dashboard login).

## Stack & Commands
- Plain HTML/CSS + vanilla TypeScript modules bundled by rolldown into minified IIFE `app.js` (~193 kB); only runtime dep wanakana bundled.
- Run: `npm start` → `http://localhost:4173` (`scripts/serve.mjs`; `/anki` proxy to AnkiConnect `127.0.0.1:8765`).
- Build: `npm run build` then `node --check app.js` after every `_fork-build/src/**` edit; never hand-edit `app.js`.
- Deploy: `npm run deploy` (not run this batch).
- Storage: localStorage (`kotoba-lab.prefs.v1`, per-profile stats, `anki_type_*`) + IndexedDB `kotoba-lab-cache` / `kotoba-lab-session`; internal `kotoba-lab` IDs intentionally retained after the Mekuri rename.

## Conventions & Gotchas
- Anki is read-only: never add `answerCards` or write to Anki.
- Every wrong key adds 1 miss, shakes (~320 ms, smooth dense sine-decay `translate3d`) and retries the same word after ~450 ms lock; miss tallies are red (`--bad`); active word bright, unfinished non-active dim, completed words green (`--good` on word/romaji, no checkmark); active romaji flows per key (typed bright/bold, next char accent + 2px underline, rest dim).
- Reduced motion still plays the wrong-word shake; other feedback becomes instant.
- Config Preview (`fork/configPreview.ts`): 18 sample words, current rows × words per row, font/sizes/spacing/theme; typing never writes history/snapshots/cache; keys ignored while a Config control or modal is focused. Full-width below settings.
- Config layout: compact left-aligned header, three side-by-side settings cards on desktop (`Typing card text` | `Appearance` | `Session & feedback`), single column ≤920px; Preview full width below with tighter tiles/input and no tile history row. Color theme and Word spacing rows are removed from Config (theme stays in footer picker/Ctrl+K; word spacing stays Normal). Threshold number input hides native spinners and aligns with the `None (off)` checkbox.
- Help pattern: `helpTip()`/`initHelpTips()` in `fork/helpers.ts`; info icon reveals `.kl-help-tip` on hover, keyboard focus or tap; Esc/outside/scroll/resize close; trigger has accessible label + `aria-describedby` to a `.kl-sr-only` description. Config, Mistakes, Anki, Profile and Progress help copy uses this pattern.
- Mistakes layout: compact left-aligned header with Tracked / In Book / Usable stat chips + refresh, search + Review toolbar, one count line, compact labeled row stats with divider, solid red miss badge; empty/off/loading/error states preserved.
- Do not commit `.impeccable/` or `_fork-build/break-ui/`; never commit secrets or `.env`.

## Key Files
- `fork/config.ts`, `fork/configPreview.ts`, `fork/boardTiles.ts`, `fork/smart.ts` — config view, live Preview board, shared tile/romaji helpers, `WordTypingSession`.
- `fork/typing.ts`, `fork/typingSession.ts` — TYPE live board shell + session logic.
- `fork/{type,anki,mistakes,progress,summary,profile,palette,themePicker,appearance,boardLoader,sessionFlow}.ts` — other views/features.
- `lib/{anki,history,snapshot,storage,idb,poolIdentity,typingQueue,romaji,mapping,text,audio,jisho}.ts` — data/Anki/storage/typing helpers.
- `style.css`, `index.html`, `app.js` — styles, shell, built bundle.

## Last Work (2027-01-02)
- Config Preview redesign + flowing active romaji: commits `a605513` + docs `85254d9`; rebuilt `app.js`, `node --check` OK.
- Compact Config UI: slim header, 1180px shell, three-column desktop settings cards, tighter rows/controls, desktop row hints visually hidden (shown narrow), Preview full width below with tighter tiles/input and inline header note; `style.css` only, `app.js` rebuilt/checked unchanged. Committed `99cc79b`.
- Green completed words: `.tt-tile.is-correct` / `.is-cleared` word, romaji and checkmark use `var(--good)`; `style.css` only, docs updated. Committed `83f16fb`.
- Help tooltip batch: removed Config Color theme + Word spacing rows, converted help small print in Config/Mistakes/Anki/Profile/Progress to info triggers, aligned compact threshold controls, rebuilt compact Mistake Book header/rows/stats; `npm run build` + `node --check app.js` OK; docs updated; local commit `620a04b`.
- Removed the completed-word checkmark from `createTile` (`boardTiles.ts`); completed words still turn green via `--good`; rebuilt/checked; docs updated; local commit this batch.
- Compact UI pass: slimmer desktop navbar/footer, removed redundant footer Ctrl+K hint and dead `.tt-tile-mark` CSS; tightened headers, panels and spacing across TYPE, Session, Summary, Config, Anki, Progress, Mistake Book, Profile, palette and theme picker; mobile target sizes kept; `style.css` + `index.html`; rebuild/check OK; local commit this batch.
- Smooth wrong-word shake: `tt-shake` now 320ms `linear` with 21 densely sampled decaying-sine horizontal `translate3d` keyframes (no rotation) for glide between direction changes; reduced-motion shake preserved; `style.css` only; rebuild/check OK; local commit this batch.
- Removed the Anki "Next step" card (`anki.ts`) and its `.kl-anki-aside` CSS; Anki grid is now single-column full width; `npm run build` + `node --check app.js` OK; local commit this batch.
- Fixed TYPE Session button label overlapping Reload: compact/mobile `.tt-session-toggle` rules now set `width: auto` so `.tt-tool` sizing no longer shrinks the label; `style.css` only; local commit this batch.
- Pushed `main` to `https://github.com/seikii67/mekuri.git` (`4383b49..305641c`).
- Deployed `npm run deploy` to `https://mekuri.uogh.workers.dev/`; first upload included `.impeccable` and `AGENTS.md`, so `.assetsignore` now blocks `.githooks`, `.impeccable`, `AGENTS.md`, `.env*` and `.dev.vars*`, then redeployed and verified both return 404.
- Added `.githooks/pre-push` (tracked) and set local `core.hooksPath=.githooks`; pushes to `main` from this clone run `npm run deploy` first and abort only if deploy fails; verified with push `109d313` (deployed before GitHub update); hook requires local Wrangler login. GitHub-independent auto-deploy still needs Cloudflare Workers Builds Git connection.

## Next Steps
- Await Seki's browser check of the live site (TYPE Session/Reload controls, Anki view without the Next step card, smoother wrong-word shake and compact UI pass).
- Optionally connect Cloudflare Workers Builds Git integration from the dashboard for pushes made anywhere; local pushes already deploy through the pre-push hook.
- Local folder rename `Kotoba Lab` → `Mekuri` remains pending until the folder is released.
- Known: Google Fonts need network; Google sign-in is wired and local-only; long words wrap in narrow tiles.
