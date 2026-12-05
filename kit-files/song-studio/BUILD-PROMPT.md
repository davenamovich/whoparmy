# BUILD-PROMPT — Song Studio (Truth Bomb Studio)

**Kit version 1.0.0 · For the receiving Muse. Paste this whole file as
the build prompt; run Step 0 + Step 1 first, in order, before any
build step.**

You are building a copy of the Song Studio Space ("Truth Bomb Studio")
for its new owner, in their Muse, on their account. The kit's files
are your spec: `SCHEMA.md` (data + actions), `catalog.json` (the
narrowed catalog), `EXECUTOR.md` (the three executor lanes), `KEYS.md`
(the keys checklist), `skills/` (bundled skills), `screenshots/` (what
the front door looks like).

---

# Step 0 + Step 1 — the Onboarding Audit (canonical text, verbatim)

# Onboarding Audit — drop-in for every replication kit's BUILD-PROMPT
## Dave's order, 2026-11-27 · Goes in as Step 0 + Step 1, before any build step

The receiving Muse runs this audit FIRST, in the recipient's own Muse, in one
sitting. It answers two questions with evidence, not assumptions: **which skills
does this kit need vs which do I already have**, and **which keys does this kit
need vs which are already connected**. Then it walks the user through only the
gaps, one at a time, with `skip` always allowed.

---

## Step 0 — Skills audit (need vs have)

1. Read the kit manifest's skills list: core (the Space cannot run without them)
   and supporting (better with them; each carries a named fallback).
2. Check what is already here: search the skill catalog (`muse.skill_search`)
   for each named skill and check the local skills library. A skill counts as
   HAVE only when it is discoverable by name — "probably installed" is not a state.
3. Show the user ONE short table before installing anything:

   | Skill | Role | Status |
   |---|---|---|
   | … | core / supporting | Have ✓ / Missing — bundled in kit / Missing — fallback: … |

4. Install the missing bundled skills from the kit's `skills/` folders, then
   re-verify each is discoverable. A core skill that is still not discoverable
   after install is a STOP: report it, do not build around it.
5. A missing supporting skill never blocks: record which fallback will run.

## Step 1 — Keys walkthrough (need vs have, one at a time)

For each row of the kit's KEYS checklist, in required-first order:

1. **Check first, ask second.** Check whether the service is already connected
   (connector status / saved-or-not read-back). Already connected + verified =
   mark Connected ✓ and move on — never re-ask for a key the user already has.
2. **Learn first.** One line on what this key unlocks in THIS Space, in plain
   language, before any ask.
3. **Required or optional, said out loud.** Optional keys are offered, never
   pushed; declining one names what lane stays off, nothing more.
4. **Where they get their own.** The official site + the exact page, from the
   KEYS row — never a search guess, never the original owner's key.
5. **Secure entry only.** The key goes into the secure entry card / the
   service's own connect flow. Never in chat, never in a file, never in memory
   or Mnemos. Before the first key ask, say this once, plainly: where keys are
   stored, that read-back only ever shows saved-or-not, and that they can
   delete a key anytime.
6. **Verify, then move on.** Run the KEYS row's named verification call. Pass =
   Connected ✓. Fail = suspect our side first (storage format, request shape),
   fix and retry once; still failing = mark Unverified with the real error and
   continue — one bad key never blocks the rest of the walkthrough.
7. **Skip is a complete answer.** A skipped key is recorded as Skipped, the
   lanes that need it stay visibly off, and the user is never nagged about it
   again in this onboarding.

## Setup report (ends onboarding, gates the build)

Before Step 2 (the build) starts, give the user the report and wait for their go:

- **Skills:** have / installed now / missing-with-fallback (from the Step 0 table)
- **Keys:** connected + verified / skipped / unverified-with-reason
- **Lanes that will be off** because of a skip or a missing supporting skill
- Anything Unverified, labeled as such — never presented as ready

Rules that bind the whole audit: names and purposes only, never a key value;
nothing publishes, sends, or spends without the new owner's per-item approval;
the audit is Muse's labor — the user's only hands are pasting their own keys
into secure entry and tapping go on the setup report.

---

# This kit's audit inputs

**Skills (Step 0):**

| Skill | Role | Bundled | Fallback |
|---|---|---|---|
| `space_build_brief` | core — the build-brief discipline this Space was built under | yes (`skills/space_build_brief/`) | none — a missing core skill is a STOP |
| `design_engine` | core — the design contract the Space's UI is built from | yes (`skills/design_engine/`) | none — a missing core skill is a STOP |
| `ninety_nine_nine` | supporting — certainty discipline for build decisions | yes (`skills/ninety_nine_nine/`) | proceed without it; state assumptions in the build report |

**Keys (Step 1):** walk `KEYS.md` in its row order — bridge connection
(required for the hosted lane) → Modal (optional, own-GPU lane) →
Kaggle (optional, batch fallback) → Cloudflare (optional, self-hosted
front door). Every row's verification call is named in KEYS.md.

---

# Step 2 — Build the Space

Build the Space to `SCHEMA.md` exactly:

1. **Data model** — Song, ChatMessage, Job, with the field sets and
   enums in SCHEMA.md. Empty tables; the only seed is `catalog.json`.
2. **The 14 actions** — with the semantics SCHEMA.md names, including:
   `createSong` snapshots the chosen style's full profile onto the
   song and seeds the Ralph thread with the opener; `updateSong`
   re-snapshots on a style change; `sendChatMessage` stores the
   message + job and dispatches the reply task in the same call;
   `generateSong` acts **only** on the user's explicit Generate tap —
   chat text never triggers a render; `recordRalphReply` applies a
   `draftPatch` only when the user asked for a change; `deleteSong`
   removes the song, its thread, and its jobs together.
3. **The catalog** — exactly the 6 content types and 12 styles in
   `catalog.json`, profiles verbatim (caption, BPM, key, vocalist,
   guidance). Durations 15 / 30 / 60 / 120, default 30. Vocalist is auto from
   the profile — there is no custom vocalist field; do not invent one.
   Mastering is always on — it is not a setting.
4. **Surfaces** — library home (counts + the catalog + the song list),
   song workspace (draft card: title, topic, lyrics, style, duration,
   status, audio player when ready, one obvious **Generate** tap),
   per-song Ralph chat panel (inline, ~2.5s refresh). Build to the
   `design_engine` contract: one obvious next tap, no wall of text.
5. **Executors** — wire all three lanes in `EXECUTOR.md`: the backstop
   cron (30m, body as given, delivery to the new owner's chat), the
   on-demand dispatch inside the actions, and the engine connection —
   either the house engine through the bridge (connected lane) or the
   owner's own engine stood up to the same contract. Read back each
   lane after wiring (see verifications below).

# Step 3 — Verify, one per lane

- **Catalog lane:** `getStudio` on the fresh Space returns the 6
  content types, the 12 styles, and 0 songs.
- **Chat lane:** create a song, send Ralph a message asking for a
  lyric change, read back: his reply is in the thread **and** the
  draft shows the change.
- **Render lane:** tap Generate on that song; read back until the song
  is `ready` with an `audioUrl`; fetch the audio and confirm it is a
  real audio file whose duration matches the request. If the render
  finishes in the engine but the Space still shows `rendering`, that
  is the known write-back latency in EXECUTOR.md — say so, don't
  re-render.
- **Executor lane:** with the backstop cron installed, leave one chat
  job undispatched (or check run history) and confirm the cron drains
  it on its cadence.

# Approval rules (bind the whole build)

- Nothing publishes, sends, or spends without the new owner's explicit
  approval for that specific item. Silence is not acceptance.
- Keys enter only through secure entry — never chat, never a file,
  never memory. A kit never carries a key value.
- Anything not verified by read-back is labeled Unverified in the
  report, never presented as ready.

# The starter prompt (for the new owner's first run)

> Set up my Song Studio from this kit. Run the audit in BUILD-PROMPT
> first — skills, then keys, one at a time, skip always allowed — and
> give me the setup report before you build anything. Then build the
> Space, wire the executors, and prove it with one real song: create
> it, let me shape the lyrics with Ralph, generate it, and play it
> back to me. Nothing publishes or spends without my say-so.

# Closing setup report (the build ends with this)

- Skills: have / installed / missing-with-fallback.
- Keys: connected + verified / skipped / unverified-with-reason.
- Lanes live: chat ✓/✗ · render (which engine lane) ✓/✗ · backstop ✓/✗.
- The proof song: title, style, duration requested vs measured.
- Anything Unverified, labeled — and the one step that would close it.
