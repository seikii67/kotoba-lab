# Mekuri

## Rules & Commands
- **Run:** `npm start` (or `node scripts/serve.mjs`) → `http://localhost:4173`; real decks need Anki desktop + AnkiConnect on `127.0.0.1:8765` (Demo deck works without).
- **Build:** from the project root, `npm run build` then `node --check app.js` after every `_fork-build/src/**` edit; never hand-edit `app.js`.
- **Deploy:** `npm run deploy` (Cloudflare Worker `mekuri`, static assets).
- **Anki:** read-only. `answerCards` must never be added back or called; never test Anki writes.
- **Names:** user-facing brand is Mekuri; internal `kotoba-lab.*` storage keys, `X-Kotoba-Client` and `.kl-*` classes are intentionally kept.
- **Untracked:** never commit `.impeccable/` or `_fork-build/break-ui/`; never commit `.env` or Wrangler auth/token files.
- **Folder:** the repo lives in `Kotoba Lab/`; rename to `Mekuri/` is pending while the folder is locked.
