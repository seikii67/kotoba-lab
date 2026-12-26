# Kotoba Lab

**Use the app:** https://kotoba.uogh.workers.dev/

Kotoba Lab is a Japanese typing trainer that turns Anki vocabulary and sentence cards into reading practice. Type the reading, retry your misses once, then rate each card and send grades back to Anki only after you confirm.

No install and no account. Open the link, keep the tab, and choose **Demo deck** to try it without Anki.

## How it works

1. Pick **Anki collection** or **Demo deck**.
2. Choose a deck, card pool, order, session size and mode.
3. Type the reading for each card. Misses come back once in a retry round.
4. In **Review** mode, rate each card, check the confirmation list, then send grades to Anki.
5. Revisit weak cards in the **Mistake book**.

## Features

### Study desk / session builder
- **Card sources:** live Anki collection through AnkiConnect, or the built-in demo deck (18 typable cards plus a kana-only skip sample).
- **Deck picker** with unsuspended card counts.
- **Card pool:** whole deck, due today, or due tomorrow.
- **Order:** weak first, shuffle, or deck order. Weak-first only reorders cards inside the chosen pool.
- **Session size:** 10, 25, 50, or 100 cards.
- **Mode:** Practice (type and check, no Anki writes) or Review (rate and optionally send grades).
- **Card type:** Word (read one vocabulary word) or Sentence (type the reading of a sentence card).
- **Difficulty:** Normal, Expert, or Master typing strictness.
- **Auto reveal:** off, or after 1, 2, 3, 5, or 10 wrong tries.
- **Auto next card:** off, or advance automatically 1, 2, 3, or 5 seconds after a result.
- **Autoplay audio:** play Anki word/sentence audio when the result card appears.
- **Typing sounds:** on/off plus profiles: Auto, Click, Thock (Creams), Typewriter, Pop, Beep, Osu, Hitmarker, Sine, Triangle, Square, Sawtooth, Pentatonic, Whole Tone.
- **Japanese font:** Zen Maru Gothic, Noto Sans JP, Noto Serif JP, M PLUS Rounded 1c, Klee One, Shippori Mincho, Yu Gothic UI, Yu Mincho.
- **Text size:** 90%, 100%, 110%, 120%.
- **Saved desk stats:** tracked cards, cards that need work, steady cards.
- **Field mapping preview** for every note type before starting.

### Typing practice
- Shows a kanji or word prompt and accepts romaji or kana; Wanakana converts romaji to kana as you type.
- Correct answers advance automatically.
- Misses reveal the reading, a character diff, and the meaning.
- Missed cards return once in a second-round retry.
- **Typo escape** (`Alt+T` or the **I knew it — typo** button) excludes a typo from misses and the retry round.
- Forgiving **Normal** difficulty marks a wrong key red without rejecting it immediately; stricter modes enforce accurate input.
- Sentence cards render furigana and split text into readable segments.
- Per-key, miss, and correct sound cues.
- Word/sentence audio playback from Anki media.
- Auto reveal and auto next settings apply to every session and stay saved in the browser.
- Undo the last result with `Ctrl+Z`.
- Exit asks for confirmation before discarding a session.

### Field mapping
- Automatically guesses which Anki fields hold the **prompt**, **reading/furigana**, and **meaning** for each note type.
- Handles common note types such as `MLapis` (`Expression`, `ExpressionFurigana`, `MainDefinition`) as well as sentence fields.
- Shows live sample previews beside each mapping.
- Meaning can be mapped to a field or set to **None — fetch from Jisho**.
- Mapping edits are saved per note type in the browser; reset to auto is one click.
- Kana-only prompts and note types with no usable reading field are skipped instead of guessed.
- Fetches cards in sample batches (`findCards` → pick → `cardsInfo`) instead of loading an entire deck.

### Review and grading
- Suggested grade uses the first attempt only:
  - miss → **Again**
  - slow correct → **Hard**
  - clean correct → **Good**
  - typo-marked → **Good**
  - **Easy** is manual only.
- Rate with swipe/drag or keys: left/right/up/down arrows, `1`–`4`, or on-screen buttons.
- `Space` accepts the suggested grade and advances; `Enter` grades Good; `T` reclassifies the current card as a typo.
- Undo the previous grade with `Ctrl+Z`.
- Every grade is listed on a confirmation screen before anything is sent.
- **Send to Anki** calls `answerCards` only from the confirmation button in Review mode on an Anki deck.
- Practice mode and the demo deck never write to Anki; demo ratings are saved in the browser instead.
- Failed Anki writes are reported clearly and can be retried from a new session.

### Mistake book
- Tracks local typing history per card in IndexedDB.
- **Weak / steady rules:** a card stays weak after a miss until it has three clean first tries across at least two local dates.
- Typos are counted separately and do not build or break streaks.
- Search by word, reading, meaning, or deck.
- Filter by All, Words, or Sentences.
- Sort by Needs work first, Failed first, or Passed first.
- Shows last-attempt verdict and result status.
- **Grade cards (N)** starts a review session for the current filtered and searched set.
- Select individual cards or **Select all filtered**.
- Bulk actions: mark checked cards passed (Good) or failed (Again), send ratings to Anki, or archive them.
- Archive removes rows from active tracking while keeping them restorable; archived cards have their own list and toggle.
- Open any card on Jisho in a new tab and play its audio.
- Quick keys: `/` search, `J`/`K` next/previous row, `G`/`A` mark Good/Again, `P` play audio, `Ctrl+Enter` send selected ratings, `Esc` close/clear/leave.
- Refresh history reloads the latest local records.

### Dictionary and audio
- **Jisho lookups** for meanings when a mapping has no meaning field, plus direct Jisho links for tracked cards.
- Jisho requests go through `/jisho`, proxied at the Cloudflare edge, so they work whenever the site is up.
- Audio is pulled from Anki media and played in the browser.

### Session summary
- First-try recall percentage.
- Clean first-try count, misses, and typos.
- Average clean typing time, highlighted when it beats your 7-day average.
- List of cards missed on the first try with what you typed and whether the retry was correct.
- Clear send-status messages for Anki, partial failures, skipped sends, and demo saves.

### Interface
- Dark slate and light paper themes, saved per browser.
- Keyboard shortcut cheat sheet on typing screens (F1).
- Live connection status for AnkiConnect.
- Responsive layout for desktop and phone.
- Switching between Study and Mistakes views keeps your local history intact.

## Anki sync availability

Anki collection mode talks to the owner's desktop AnkiConnect through `/anki`.

- It works only while the owner's PC, preview server, tunnel, and Anki are running.
- If Anki is closed or the tunnel is down, Anki mode shows an unavailable message; the **Demo deck** and Jisho lookups still work.
- While Anki mode is connected, anyone with the link who chooses **Anki collection** can read the collection, and Review → confirm can change card scheduling. Use **Practice** or **Demo deck** if you do not want to affect the owner's Anki collection.

## Your data and privacy

- No accounts, no sign-up, no server-side profile, no analytics.
- Mistake history and archived cards live in this browser's IndexedDB (`kotoba-lab`).
- Settings, field mappings, theme, and preferences live in this browser's `localStorage`.
- Each browser and device has its own separate progress; nothing syncs between visitors.
- Anki remains the scheduler and source of truth: the app reads cards, and only writes grades after you confirm in Review mode.

## Keyboard shortcuts

| Screen | Keys | Action |
| --- | --- | --- |
| Study desk | `Ctrl+Enter` | Start with current settings |
| Typing | `Enter` / `Tab` / `Space` | Flip the card and reveal the answer |
| Typing | `Alt+T` | Mark this attempt as a typo |
| Typing | `Alt+P` | Play card audio |
| Typing | `Alt+Shift+P` | Stop audio |
| Typing | `Alt+M` | Mute/unmute typing cues |
| Typing | `Ctrl+Z` | Undo the last result |
| Typing | `P` | Play audio on the result card |
| Typing | `Enter` | Continue from the result card |
| Typing | `Esc` | Exit the session (asks first) |
| Rating | `1`–`4` / arrows | Again / Hard / Good / Easy |
| Rating | `Space` | Accept suggested grade |
| Rating | `Enter` | Grade Good |
| Rating | `T` | Reclassify as typo |
| Rating | `Ctrl+Z` | Undo last grade |
| Confirmation | `Ctrl+Enter` | Send ratings to Anki |
| Confirmation | `Alt+Enter` | Finish without sending |
| Confirmation | `Ctrl+Z` | Reopen the last card |
| Summary | `Enter` | Repeat this session |
| Summary | `M` | Open mistake book |
| Mistake book | `/` | Focus search |
| Mistake book | `J` / `K` | Next / previous row |
| Mistake book | `G` / `A` | Mark Good / Again |
| Mistake book | `P` | Play audio for active row |
| Mistake book | `Ctrl+Enter` | Send selected ratings |
