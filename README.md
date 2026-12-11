# VERSE by RAGIH — Prototype

A focused working prototype built to test the central hypothesis in the VERSE proposal:

> *Can VERSE make someone who struggles to stay committed to learning technology voluntarily return to learn again?*

## What’s inside

- **60-second mini quiz (`/quiz`)** — Age gate (teens 13+ and adults; under-13 gated cleanly), scenario questions, goal & experience profiling, animated path reveal (*The Builder*, *The Creative Technologist*, *The Guardian*, *The Pattern Seeker*).
- **Today Hub (`/verse`)** — Active mission hero, **Today’s Discovery** (interactive curiosity hook + mini challenge), gentle **Days with VERSE** tracker (no punishing streak loss), daily mission unlock schedule, and VERSE companion sidebar.
- **Realtime Voice + Chat Companion (`VerseCompanion`)** — Powered by the **OpenAI Realtime API over WebRTC** via single-use server-minted ephemeral client secrets (`/api/verse/live-token`), using OpenAI's `verse` voice. Supports full-duplex audio, barge-in interruption, live captions, and function calling (`get_learner_code`, `run_checks`, `reveal_next_hint`) so VERSE can inspect the learner's code and run checks while speaking.
- **5 Playable Missions (`/mission/[id]`)** — Custom sandboxed iframe runner + live reactive SVG/UI scenes:
  1. **Fix the Robot** (Variables — bring BOLT-7 back online)
  2. **Teach the Computer Something** (Conditions / `if-else`)
  3. **Build Your First Website** (HTML & CSS — live preview, saved as Project #1 on profile)
  4. **Break the Fake Login** (Security thinking & comparison — live attack log)
  5. **The Shortest Route** (Arrays & loops — Lagos delivery route map)
- **VERSE Memory (`/api/verse/memory`)** — Summarises sessions into short notes stored transparently on `/me`, fed back into future greetings (*"Yesterday you were…"*).
- **Creator Profile (`/me`)** — Tangible stats (Projects Built, Missions Completed, Skills Demonstrated, Days with VERSE), live HTML project showcase + download, transparent memory controls, and tester mode.
- **Validation Insights (`/insights`)** — Tracks funnel conversion, voice usage, and Day 1 / Day 7 retention from `data/events.jsonl`.

## Run it locally

1. Copy `.env.example` to `.env.local` and paste your OpenAI API key:
   ```powershell
   Copy-Item .env.example .env.local
   ```
2. Install dependencies and start the dev server:
   ```powershell
   npm.cmd install
   npm.cmd run dev
   ```
3. Open `http://localhost:3000`.

> **Note on realtime voice:** Microphone access requires `http://localhost:3000` (or HTTPS). Opening over a LAN IP like `http://10.x.x.x:3000` is treated as insecure by browsers and blocks `getUserMedia`. Use `http://localhost:3000` on your machine.

## Credits

- **Mood Interaction Rive animation** (`public/rive/mood-interaction.riv`): by `ardraawork` on Rive Marketplace, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
