# SCHEMA — Song Studio (Truth Bomb Studio Space)

Structure only. The original owner's songs, chat threads, and job rows
are **private data and never travel** — a rebuild starts with empty
tables and the public seed catalog (`catalog.json`).

Field sets below are taken from the Space's own action read-backs on
2026-12-05 (`getStudio`, `getSong`, `getChatContext`).

## Song

One row per song. Created by `createSong` with the chosen style's full
generation profile snapshotted onto it at creation (changing the style
via `updateSong` re-snapshots).

| Field | Type | Notes |
|---|---|---|
| `id` | integer | Space-local id. |
| `title` | string | Draft title; Ralph's draft edits and direct edits both write here. |
| `topic` | string | The user's one-line topic. |
| `contentTypeId` / `contentTypeLabel` | string | One of the 6 catalog content types. |
| `styleId` / `styleLabel` | string | One of the 12 catalog styles. |
| `caption` | string | The style profile's generation caption, verbatim, snapshotted. |
| `bpm` | number | From the profile. |
| `keyscale` | string | e.g. `G Minor`. |
| `vocalist` | string | The profile's default vocalist (auto; no custom prompt field in this Space). |
| `vocalLanguage` | string | Profile value (`English`; instrumental styles render with structural stage-direction lyrics). |
| `guidanceScale` | number | Profile value. |
| `lyrics` | string (multiline) | Section-tagged draft lyrics (`[Verse]`, `[Chorus]`, …). |
| `durationSec` | number | 15 / 30 / 60 / 120 — 30 is the default. |
| `status` | enum | `draft` → `queued` → `rendering` → `ready` / `failed`. |
| `engineJobId` | string \| null | The engine's job id once submitted. |
| `audioUrl` | string \| null | The playable audio URL written back on ready. |
| `error` | string \| null | Plain-language failure reason when `failed`. |
| `createdAt` / `updatedAt` | ISO timestamps | |

## ChatMessage

The per-song Ralph thread. One thread per song — the chat is about
*that* song, and Ralph's context snapshot is that song's row.

| Field | Type | Notes |
|---|---|---|
| `id` | integer | |
| `songId` | integer | The song this thread belongs to. |
| `role` | enum | `user` / `ralph`. |
| `body` | string | Chat-tight plain text. |
| `createdAt` | ISO timestamp | |

`createSong` seeds the thread with Ralph's opener (which names the
song's type, style, BPM/key, duration, and vocalist, and asks for the
angle). `getChat` also returns `pendingReply` — true while a
`chat_reply` job for the song is queued or claimed.

## Job

The queue every executor drains. Jobs are claimed oldest-first,
optionally filtered by kind.

| Field | Type | Notes |
|---|---|---|
| `id` | integer | |
| `kind` | enum | `chat_reply` / `render`. |
| `songId` | integer | |
| `messageId` | integer \| null | Set on `chat_reply` jobs. |
| `status` | enum | `queued` → `claimed` → completed / failed (completion is recorded by the write-back actions, not a status write here). |
| `payload` | object | For `render`: the full generation snapshot (title, topic, contentTypeId, styleId, styleLabel, caption, bpm, keyscale, vocalist, vocalLanguage, guidanceScale, lyrics, durationSec) plus `engineJobId` once submitted. For `chat_reply`: the message reference the reply task needs. |
| `error` | string \| null | Plain reason on failure. |
| `createdAt` / `updatedAt` | ISO timestamps | |

## Actions (the Space's published surface — 14)

`getStudio` (catalog + all songs + stat counts) · `createSong` ·
`getSong` (song + thread + active job + pendingReply) · `updateSong` ·
`deleteSong` (song + its thread + its jobs) · `getChat` ·
`getChatContext` (thread + formatted song snapshot for a reply task) ·
`sendChatMessage` (stores message + `chat_reply` job, dispatches the
reply task in the same call) · `recordRalphReply` (stores the reply,
completes the job, applies the optional `draftPatch` — title / topic /
lyrics / style — only when the user asked for a change) ·
`generateSong` (the user's explicit tap only: snapshots the profile
into a `render` job, marks the song `queued`, dispatches submission) ·
`recordRenderSubmitted` (stores the engine job id, song → `rendering`) ·
`recordRenderResult` (song → `ready` with `audioUrl`, completes the
job) · `claimNextJob` (executor claim, kind-filtered) ·
`recordJobFailure` (plain reason; a failed render moves its song to
`failed` with the error shown; a failed chat job posts a short Ralph
fallback so the thread never hangs silently).

## Engine job record (outside the Space — the render engine's queue)

| Field | Notes |
|---|---|
| `id` | Engine job id (the Space stores it as `engineJobId`). |
| `title` / `style` / `lyrics` / `duration` | Submitted by the render executor. |
| `status` | `queued` → `dispatched` → `ready` / `failed`, with the lane shown once resolved. |
| `backend` | Which GPU lane rendered it, once known. |
| `audioBytes` | Size of the verified audio file on ready. |
| `audioUrl` | `/api/audio/<id>` on the engine's API host. |

## Seed data (public, ships in the kit)

`catalog.json` — 6 content types + 12 styles with full generation
profiles, read back from the live Space on 2026-12-05. Everything else
in a fresh copy starts empty.
