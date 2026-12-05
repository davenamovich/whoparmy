# Song Studio — Replication Kit

**Kit version 1.0.0 · Assembled 2026-12-05 from the live Space (audit read-backs same day)**

This kit rebuilds the **Song Studio** Space (the Space itself is named
**Truth Bomb Studio**) in your own Muse, on your own account: a focused
song studio where you give Ralph — the creative chat partner inside the
Space — a topic, he drafts the lyrics with you in a two-way chat, and one
tap on **Generate** renders a real, playable song.

One line on what it does, in the buyer's words: **describe a song, talk
it into shape with Ralph, tap once, hear it.**

## What's in the kit

| File | What it is |
|---|---|
| `BUILD-PROMPT.md` | The paste-ready build prompt for the receiving Muse. Opens with the Onboarding Audit (Step 0 + 1), then the build steps, one verification per lane, approval rules, and the closing setup report. |
| `ONBOARDING-AUDIT.md` | The canonical audit text, verbatim (also embedded at the top of BUILD-PROMPT). |
| `KEYS.md` | The keys checklist — names, purposes, where you get your own, and the exact verification call for each. Names and routes only; a kit never carries a key value. |
| `SCHEMA.md` | The data model (structure only — no owner's rows travel) and the engine's job record. |
| `catalog.json` | The Space's narrowed catalog, read back from the live Space: 6 content types and 12 styles, each style with its full generation profile (caption, BPM, key, vocalist, guidance). This is the Space's public seed data. |
| `EXECUTOR.md` | The executor definitions — a kit without its executors is a dead Space whose buttons queue jobs nothing drains. Includes the backstop cron body, the on-demand dispatch pattern, and the render-engine contract. |
| `skills/` | The skills the build needs, packaged as loadable folders (`SKILL.md` + `skill.yaml`). |
| `screenshots/` | Real captures of the free front door, with captions. Space-view captures are pending — see the note in `screenshots/README.md`. |

## How a song actually gets made (the honest engine story)

The Space itself holds **no keys and runs no generation**. It queues
jobs; executors outside the Space do the work and write results back:

1. **Chat** — your message is stored with a `chat_reply` job; an agent
   task answers as Ralph with the full thread plus a snapshot of your
   song, and can edit the draft (title / topic / lyrics / style) when
   you ask it to.
2. **Render** — your Generate tap snapshots the song's full generation
   profile into a `render` job. An executor submits it to the **Song
   Studio engine**: a job queue with a public API
   (`POST /api/jobs` → poll `GET /api/jobs/<id>` → audio at
   `GET /api/audio/<id>`). The engine's executor resolves each job to a
   GPU lane — **your own GPU lane if you've connected one, then the
   house lane, then a free batch GPU lane** — renders the song, verifies
   the audio file, and the result writes back into your Space as a
   playable song.

What that means for a rebuild, stated exactly as it works today:

- **Connected to Plunder & Riffle (the bridge):** renders run on the
  house engine lanes through your connection. This is the lane the
  house Space itself runs on, verified end to end on 2026-12-05.
- **Your own engine:** the engine is a contract, not a house secret —
  `EXECUTOR.md` specifies the queue, the API, the lane order, and the
  per-member lane registration, so your Muse can stand the same engine
  up on your own GPU accounts (see KEYS.md rows 2–3). **Unverified as a
  buyer-completed path:** the house runs this engine daily; no outside
  buyer has yet stood up their own copy. It is labeled Unverified here,
  not presented as ready.
- **The free batch lane is a fallback, not a promise:** its queue can
  take hours, and in the house executor songs over 60 seconds never
  fall back to it. Your copy inherits the same rule.

## What works with plain Muse vs what requires Super Muse

Two different things share the name Muse. This table is filled from
the audit of this Space — every row traces to a real action or step.

| Works with plain Muse (no connection) | Requires Super Muse (connected) |
|---|---|
| **Your first song, free** — the public Song Studio front door makes a real song from a topic and a style, no account, no connection. This is the first win, and it happens before any payment. | **The hosted Song Studio Space in your shell** — the Space appears from your spaces list, driven by your purchase entitlement. |
| **Drafting with your own Muse** — use this kit's `catalog.json` locally: pick a content type and style, draft lyrics with your Muse, shape the song before you ever render it. | **Chat with Ralph inside the Space** — the per-song thread, his draft edits, and the live reply loop all run against the hosted Space's records. |
| **Rebuilding the Space** — your Muse builds your copy from `BUILD-PROMPT.md` in your own environment. | **Generate inside the Space** — the render runs on the hosted engine lanes (the queue + executor + GPU lane order above); the finished song writes back into the Space and plays there. |
| | **Your song library on your record** — songs, threads, and render history saved in the Space under your account. |
| | **Your own GPU lane** — connect your own GPU account during onboarding and your renders run on your own credit instead of the shared lanes (registration flow in `EXECUTOR.md`). |

Nothing in the plain column promises a hosted capability. If a row
above ever reads that way, the kit is wrong — flag it before building.

## The on-ramp (after the first win — never before)

Heard your first song? That's the graduation moment, and it's the only
moment this is offered:

1. **Get your bridge code** — from whoever invited you, or at
   `/bridge-code`.
2. **Connect** — your Muse creates the connection once; the code is
   shown once and the connection is yours until you revoke it.
3. **Save your keys via secure entry (BYOK)** — only when you want
   your own usage on your own accounts; keys go in through the secure
   entry page, never in chat, never in a file.

One offer, at the graduation moment. It is never a gate on the free
first song, and silence is not acceptance — an unanswered offer rests.

## Distribution lane

**This kit is Lane 2.** Rebuild the Space as your own product — your
copy, your changes, your offer — and it is genuinely yours to sell on
your own store. The unchanged house Space sells only on the house
shelf, through your affiliate link (Lane 1); an unchanged copy listed
on an outside store creates no entitlement on the house record.

## Proof state (2026-12-05, stated plainly)

- The house Space's primary flow was run and read back end to end on
  2026-12-05: create → Ralph chat (his draft edit applied) → Generate →
  engine render finished → the finished song read back **in the Space**
  as `ready` with a playable audio URL (verified audio: 30.000s MP3).
- One latency defect, named: when the on-demand render task doesn't
  finish the write-back itself, the song's in-Space status catches up
  on the backstop executor's 30-minute cadence. The render is fast;
  the news can be slow. A rebuild inherits this unless it tightens the
  write-back loop.
- **Fresh-account state: unproven.** No outside buyer has yet gone
  checkout → entitlement → first song on a new account for this Space.
  The step that closes it is the fresh-account test in the pipeline's
  test protocol, run once the store product exists.
- Space-view screenshots are pending (see `screenshots/README.md`).
