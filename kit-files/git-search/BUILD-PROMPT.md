# BUILD-PROMPT — Git Search (replication kit v1.0.0)

Paste this whole prompt into your own Muse. It rebuilds the **Git Search**
Space in your account, on your keys, with none of the original owner's data.
This prompt was refreshed 2026-12-03 against the live Space: **59 published
actions** (the previous kit listed 31), migrations 0001–0014, and the lanes
added since — INTEGRATE INTO STACK, the auto-analyse pipeline, SEND GIT
SEARCH dispatch, and the X idea lanes. The full action contracts are in
`contracts/ACTIONS.md`; the spec is `SPEC.md`; the buildable source is in
`source/`; the SQL is in `sql/`.

---

You are building a copy of the **Git Search** Space for me, in my Muse
account, on my own keys. Git Search is a repo-triage board: it scans GitHub
for interesting new repositories, lets me paste a GitHub link / owner-repo /
search topic, and runs a stack of evaluation lanes over every find — measured
git analysis, a usefulness review swarm, a Space Potential score, a SEND TO
MUSE stack evaluation, an INTEGRATE lane, and a TURN INTO SPACE build lane —
plus an X (Twitter) ideas board fed by Grok X search with every post verified
before it lands.

## Ground rules (read first, they bind the whole build)

1. **Queue + write-back architecture.** The Space itself holds NO keys and
   runs NO inference. Every lane works the same way: a Space action records
   a request row and immediately spawns a worker task (you, Muse, acting
   through my connectors); the worker does the real work outside the Space
   and writes the result back through a `complete…` action. A Space whose
   buttons queue jobs nothing drains is a dead Space — every queue action
   MUST spawn its worker in the same step, and the daily scan cron in
   Step 4 must be created in the same build.
2. **Nothing publishes, sends, or spends without my approval for that
   specific item.** Queueing an evaluation is my tap for that evaluation.
   Building a Space from a project (TURN INTO SPACE) and integrating a
   project (INTEGRATE) happen only on my tap on that project. Nothing in
   this system posts, emails, or buys anything on its own.
3. **Measured facts only.** Repo facts come from the GitHub API and repo
   contents — never estimated, never invented. A check that cannot be made
   is recorded as "unavailable", not guessed. Money figures in Space
   Potential are labelled SIMULATED until real payments exist; unknown
   terms are marked Unverified.
4. **Keys enter only through secure entry.** When a key is needed, show me
   the secure entry page; I paste it there. Never ask me to paste a key in
   chat, never write a key value into a file, a Space, or this prompt.
5. **No private data travels.** Build the schema and empty boards only.
   The original owner's projects, ideas, verdicts, and history are not
   part of this kit.

## Step 0 — Skills audit (need vs have)

*(Canonical Onboarding Audit, Step 0 — the full text ships in this kit as
`ONBOARDING-AUDIT.md` and binds this build.)*

1. Read this kit's skills list: core (the Space cannot run without them)
   and supporting (better with them; each carries a named fallback).
2. Check what is already here: search the skill catalog for each named
   skill and check the local skills library. A skill counts as HAVE only
   when it is discoverable by name — "probably installed" is not a state.
3. Show me ONE short table before installing anything: Skill | Role
   (core / supporting) | Status (Have ✓ / Missing — bundled in kit /
   Missing — fallback: …).
4. Install the missing bundled skills from this kit's `skills/` folders,
   then re-verify each is discoverable. A core skill that is still not
   discoverable after install is a STOP: report it, do not build around it.
5. A missing supporting skill never blocks: record which fallback will run.

**Core (the Space cannot run without them):**
- `fxtwitter_post_reader` — reads/verifies a public X post's text, author,
  counts and media via the FxTwitter/vxTwitter public APIs (oEmbed
  fallback). The X Ideas lane verifies every found post through it before
  the post lands on the board. *(Bundled: `skills/fxtwitter_post_reader/`.)*
- `grok_x_search` — finds X posts by topic/keyword using the Grok Build
  CLI's `x_search`, then hands chosen posts to the FxTwitter method. Needs
  my own paid Grok plan and login. *(Bundled: `skills/grok_x_search/`.)*
- `replicate-space` (manifest name `replicate_space`) — assembles this
  Space's own replication kit so my copy can itself be replicated.
  *(Bundled: `skills/replicate-space/`.)*

**Framework (armed from the beginning):**
- `ninety-nine-nine` — the 99.9 Framework: certainty before creation.
  *(Bundled: `skills/ninety-nine-nine/` — SKILL.md only; the source folder
  carries no skill.yaml.)*

**Supporting (better with them; fallback named for each):**
- `gpt-researcher` — deep-research pass a SEND TO MUSE evaluation may
  call when a repo needs more than its README/API facts. Fallback:
  evaluations run on GitHub API facts + README + tree alone and say so.
  *(Bundled: `skills/gpt-researcher/` — SKILL.md only, no skill.yaml.)*
- `design-engine` + `taste-finish-gate` — the design contract and finish
  gate for the board UI. Fallback: build the board with the platform's
  standard Space components in the same layout (header, query intake, two
  boards, lane buttons per card, one obvious next tap, no wall of text).
  *(Bundled: `skills/design-engine/` — SKILL.md only, no skill.yaml;
  `skills/taste-finish-gate/` — SKILL.md + skill.yaml.)*

## Step 1 — Keys walkthrough (need vs have, one at a time)

*(Canonical Onboarding Audit, Step 1 — see `ONBOARDING-AUDIT.md` and the
kit's `KEYS.md`.)*

For each row of the KEYS checklist, in required-first order: check first,
ask second (already connected + verified = mark Connected ✓ and move on —
never re-ask for a key I already have); one Learn-first line on what the
key unlocks in THIS Space before any ask; required-or-optional said out
loud; where I get my own (from the KEYS row — never a search guess, never
the original owner's key); **secure entry only** (before the first key
ask, say once, plainly: where keys are stored, that read-back only ever
shows saved-or-not, and that I can delete a key anytime); run the row's
named verification call (pass = Connected ✓; fail = suspect your side
first, fix and retry once, still failing = mark Unverified with the real
error and continue); `skip` is always a complete answer, recorded as
Skipped with its lanes visibly off, never nagged again.

| Service | Required? | Verify by |
|---|---|---|
| GitHub (OAuth / gh login) | **Required** | Repo search returns results |
| xAI (Grok) API key + paid Grok plan/login | Optional — X Ideas lane only | One Grok chat completion / one x_search returns |
| Starimg (AI STAR) account key | Optional | One chat completion returns |
| Agent37 API key | Optional — own reviewer instance only | Instance list returns |

Also connect the **Vercel Board CLI** (the usefulness swarm posts its lens
reviews there): `vercel` CLI logged in via its device flow, board access
confirmed with a read before the lane is enabled. It is a login, not a
key — if I don't want the swarm lane, the board still works with the
swarm buttons disabled.

**Setup report (ends onboarding, gates the build):** before Step 2
starts, give me the report and wait for my go — Skills: have / installed
now / missing-with-fallback · Keys: connected + verified / skipped /
unverified-with-reason · Lanes that will be off · anything Unverified,
labelled as such.

## Step 2 — Build the Space (slug: `git-search`, name: "Git Search")

Build from this kit, in this order: `sql/` migrations 0001–0014 (schema —
structure only) → `source/` (the Space's buildable source: `space.json`,
client, server actions/schema/replication) → the surfaces and lanes in
`SPEC.md`, with every action in `contracts/ACTIONS.md` published with the
shapes given there. Where the kit source and this prompt ever disagree,
the source in `source/` is canonical and the disagreement goes in the
setup report.

**Surfaces:** header (stats, Fresh Scan, ⤴ Send to Muse dispatch,
⧉ Replicate) · query intake · Projects board (winners-only default) ·
X Ideas board · Stack Wins view · Space Candidates view · Integrated
view — per `SPEC.md`.

**Lane rules the workers must follow** (full mission texts:
`contracts/lanes/`):
- *Fresh scan*: GitHub search on the daily criteria (new/trending repos
  with real substance), dedupe against existing repo + date, write back
  inserted/skipped counts.
- *Git analysis*: existence first — a repo or owner that 404s is
  NOT_FOUND, final, no retry loop. Otherwise measure the facts from the
  API; verdict SEND / HOLD / SKIP from the measured facts.
- *MAKE IT USEFUL*: three read-only lens reviews (practical fit, deploy
  & upkeep, risks & alternatives), synthesized into one verdict, QA'd
  against the GitHub API facts before write-back.
- *Space Potential*: score 0–100 from the four subscores in `SPEC.md`;
  verdict bands 75+ SPACE_CANDIDATE, 55+ SPACE_IDEA, 35+ WATCH, else
  NOT_A_SPACE.
- *SEND TO MUSE*: what the repo actually is (measured), a mandatory
  overlap map against my existing skills/connectors/banked rules
  (duplicates | extends | conflicts | covers), exactly one verdict, the
  concrete value if taken, and cost/risk. For BUILD SKILL / EXTEND SKILL
  include a skill draft seed.
- *INTEGRATE*: performs the mode the SEND TO MUSE verdict implies (or
  the mode I pick) — steal patterns / bank rules / draft skill / extend
  skill / adopt brief / trial scaffold — and writes back what actually
  landed. Drafts only where the mode says drafts; nothing publishes.
- *TURN INTO SPACE*: only on my tap on that project; builds the Space
  from the project's Space Potential evaluation, passes the live AI
  verification gate, and writes back its name/slug/link.
- *X search*: Grok `x_search` on the topic, every found post verified via
  `fxtwitter_post_reader` before `addXIdeas`; unverifiable posts are
  dropped, not guessed at. X ideas carry the same SEND TO MUSE / CREATE
  A SPACE / SEND TO BOARD / INTEGRATE lanes as projects.
- *Auto-analyse*: inserts auto-queue git analysis; SEND/HOLD analyses
  auto-queue the stack eval; `autoAnalyzeBoard` drains the backlog in
  capped batches. INTEGRATE is never auto-chained.
- *SEND GIT SEARCH*: the header dispatch sends a chosen set (shortlist /
  Space Candidates / Stack Wins / whole board, dismissed excluded, cap
  25) to Muse or Joe with the board context snapshotted; an empty set
  fails honestly.

## Step 3 — Executor definitions (so the copy is not dead)

- Every queue action spawns its worker task immediately (the pattern
  above) — there is no standing executor cron for the lanes, and none
  may be promised in its place.
- Create ONE cron in my environment: **daily fresh scan** — once a day
  it invokes `requestFreshScan` on this Space so the board never goes
  stale; if a scan is already queued/running the action returns that
  request instead of duplicating.
- The kit lane uses the same spawn pattern: `queueReplicationKit` spawns
  the assembly task; no separate kit cron.

## Step 4 — The Replicate button (so my copy can be shared onward)

- Header top-right: **⧉ Replicate** button opening a panel that renders
  ONLY from the stored `replication_manifest` (this Space's skills
  core/supporting, its key rows by name, actions, schema summary, crons,
  executor note, privateDataExcluded: true). If no manifest exists, the
  panel says "Replication kit being prepared" and queues a manifest
  build — it never guesses skills or keys.
- Panel actions: **Copy Build Prompt** (copies this prompt) and a
  **Give to Muse** action that points at this Space's **git repo and
  its plunderandriffle.com kit page** — the repo is the versioned source
  of truth and the kit page is the link a receiving Muse acts on.
  Never a "Download Kit" button, never a direct zip link, never a
  here.now kit link (that model is retired for kits).
- `queueReplicationKit` records a kit job AND spawns the assembly task;
  the assembler (running the `replicate-space` skill) assembles the kit
  to the layout of this kit, captures REAL screenshots first (home,
  Projects board, X Ideas board, a result view — no private data), and
  writes back via `completeReplicationKit`. A rebuild on the current
  delivery model records the kit's repo/kit-page URL there and updates
  the source's older here.now-only URL enforcement to match — and says
  so in its setup report.

## Step 5 — Verification (one live proof per lane, then report)

Before you call this done, prove each lane once and show me the evidence
(the kit's `fixtures/` carry the first three checks):

1. Fresh Scan returns inserted/skipped counts and new cards appear.
2. Pasting a real GitHub URL creates its project and its git analysis
   completes with measured facts (`fixtures/repo-query-otari.json`);
   pasting a nonexistent repo returns NOT_FOUND
   (`fixtures/repo-not-found.json`).
3. A free-text query adds matching projects, each with an analysis queued.
4. MAKE IT USEFUL, Space Potential, and SEND TO MUSE each complete on
   one project with their verdicts written back (SEND TO MUSE includes
   its overlap map); INTEGRATE completes on one project and names its
   artifacts.
5. X search with a topic adds verified ideas only
   (`fixtures/x-post-verified.json` is the verified shape).
6. The daily scan cron exists and names this Space.
7. The Replicate panel renders from the stored manifest and Copy Build
   Prompt copies this prompt; a queued kit job round-trips through
   `queueReplicationKit` + `completeReplicationKit`.

Then give me a short setup report: what was built, which keys are
connected and verified, which lanes are proven, and anything still
Unverified. Nothing in this build publishes, sends, or spends on my
behalf — if a step seems to need that, stop and ask me.
