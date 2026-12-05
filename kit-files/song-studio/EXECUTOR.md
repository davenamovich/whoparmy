# EXECUTORS — Song Studio (Truth Bomb Studio Space)

A kit without its executors is a dead Space whose buttons queue jobs
nothing drains. This Space has **three** executor lanes. All three are
part of the product; a rebuild wires all three.

The Space itself holds no keys. Executors reach the Space's actions
and the engine's API from outside, via queue + write-back.

---

## Lane 1 — Backstop executor cron (the safety net)

- **Id:** `<space-slug>-executor` · **Owner:** `space:<space-slug>` ·
  **Schedule:** interval, every 30m · **Delivery:** the owner's chat
  (set at install; the kit ships no chat id — yours goes here).
- **Role:** drains anything the on-demand dispatch (Lane 2) left
  behind: unanswered chat jobs, renders never submitted, renders
  finished in the engine but not yet written back.

Body (verbatim from the live Space, 2026-12-05 — only the delivery
target is yours to set):

> You are the backstop executor for the Truth Bomb Studio Space (slug: truth-bomb-studio). Your job is to drain work that the on-demand dispatch may have left behind. Work silently through the Space's published actions (use artifact action calls against slug truth-bomb-studio):
>
> 1. CHAT REPLIES: Call claimNextJob with kinds ["chat_reply"]. While it returns a job: call getChatContext for that job's songId, compose Ralph's reply (Ralph: fast, sharp, encouraging, a little mischievous, allergic to generic filler; chat-tight plain text; include a draftPatch in the write-back ONLY when the user asked for a change, with full new lyrics when lyrics change), then call recordRalphReply with jobId, songId, body, and draftPatch when applicable. On genuine failure call recordJobFailure with the jobId and plain reason. Repeat until claimNextJob returns no chat_reply job (cap: 5 per run).
>
> 2. RENDERS NEVER DISPATCHED: Call claimNextJob with kinds ["render"]. For a claimed render job whose payload.engineJobId is null, submit it: POST https://song-studio-api.convertpods1.workers.dev/api/jobs with JSON {title: payload.title, style: payload.styleLabel, lyrics: payload.lyrics, duration: payload.durationSec}, read the engine job id from the response, call recordRenderSubmitted, then treat it like step 3 in the same run.
>
> 3. RENDERS STUCK IN THE ENGINE: For every song still in status queued or rendering with an engineJobId (find them via getStudio, then getSong), poll GET https://song-studio-api.convertpods1.workers.dev/api/jobs/<engineJobId>. If ready: call recordRenderResult for that song's active render job (find its job id via getSong's activeJob) with audioUrl "https://song-studio-api.convertpods1.workers.dev/api/audio/<engineJobId>" and engineUsed from the engine job's backend field when present. If the engine says failed: call recordJobFailure with the plain engine reason. If still queued/running: leave it — never fail a render for slowness.
>
> Transient-error discipline: on a network or transient failure, wait ~60 seconds and retry up to 3 times. Never blindly retry a write whose outcome is unknown — read back (getSong / getChat) first.
>
> Reporting: if a song became ready or failed during this run, send one short note naming the song and what happened. If nothing changed, finish without sending any message.

**Known defect a rebuild inherits (verified 2026-12-05):** if Lane 2's
dispatched task submits a render but doesn't finish the write-back,
the song shows `rendering` in the Space until this backstop's next
30-minute pass — the audio was already done. Tightening option: a
short-interval render-only sweep (claim `render`, poll, write back)
alongside this cron. Not shipped in v1.0.0 because the house Space
runs the 30m shape; the option is named here so a rebuild chooses
with its eyes open.

## Lane 2 — On-demand dispatch (the fast path)

The Space's own actions dispatch work the moment it is created — this
is a behavior of the actions, not a separate program:

- `sendChatMessage` stores the message + a `chat_reply` job, then
  spawns a reply task in the same call. The task reads `getChatContext`,
  composes Ralph's reply, and writes back via `recordRalphReply`
  (applying a `draftPatch` only when the user asked for a change).
  Typical observed reply time: ~2.5s of polling on the Space side.
- `generateSong` snapshots the full generation profile into a `render`
  job, marks the song `queued`, and spawns a submission task: POST the
  snapshot to the engine API, `recordRenderSubmitted` with the engine
  job id, then poll the engine and `recordRenderResult` on ready.
  Renders dispatch **only** from this explicit tap — chat messages
  never render, whatever the user types.
- Anything Lane 2 drops, Lane 1 picks up. Neither lane ever fails a
  job for slowness.

## Lane 3 — The render engine executor (outside the Space)

The engine is a small pipeline the house operates; a self-hosted
rebuild stands up the same contract:

- **Queue + API:** a job store behind `POST /api/jobs` (submit:
  title, style label, lyrics, duration) → job id; `GET /api/jobs/<id>`
  (status, backend, audioBytes); `GET /api/audio/<id>` (the MP3).
  The house runs this on a serverless worker + KV store.
- **Executor process:** polls the queue about every 30 seconds,
  claims the oldest waiting job, resolves its lane, renders, verifies
  the audio file exists with the expected duration, and marks the job
  ready with its byte size. It is a plain long-running process — **no
  scheduler owns it**; on the house machine it restarts with one
  documented command. A rebuild must give it a keeper or accept that
  a host restart stops rendering until someone restarts it.
- **Lane resolution, per job:** (1) the member's own registered GPU
  lane, if one is connected; (2) the house GPU lane; (3) the free
  batch GPU lane. **Songs over 60 seconds are lane-1/2 only** — they
  retry the fast lanes and then fail honestly with the reason on the
  job record; they never fall to the batch lane.
- **Per-member lane registration:** the member's own GPU app is
  deployed to *their* account; the engine registers only the app's
  `/generate` URL + its app secret, handed over through the secure
  capture route. **The member's account API token is never collected.**
  A member config with a missing secret fails closed (falls through
  to the next lane) rather than erroring the job.
- **Proven performance (house lanes, 2026-12-05):** warm renders
  25 seconds to ~4 minutes end to end depending on length (30s, 60s,
  and 120s songs all verified to the exact requested duration); the
  free batch lane can queue for hours.
