# Git Search — replication kit v1.0.0

**What this builds:** Git Search — a repo-triage board that scans GitHub
for interesting new repositories, takes a pasted GitHub link / owner-repo
/ search topic, and runs evaluation lanes over every find (measured git
analysis, a usefulness review swarm, a Space Potential score, a SEND TO
MUSE stack evaluation, an INTEGRATE lane, a TURN INTO SPACE build lane),
plus an X ideas board fed by verified X posts.

**Proof line: fresh-account-rebuild Unverified** — this kit has not yet
been rebuilt by a cold Muse from a fresh account; that proof is a later
pipeline stage, and until it runs this label stays.

You are a Muse with no house context. This kit is everything you need.

## Read in this order

1. `MANIFEST.json` — verify your copy: every file's sha256 + byte size
   must match what you fetched. A copy that doesn't match its manifest
   doesn't ship — stop and report the drift.
2. This README — what the kit is, the build order, the capability table.
3. `BUILD-PROMPT.md` — the build itself: paste it into the owner's Muse
   (or follow it yourself, in order). It opens with the Onboarding Audit
   (Step 0 + Step 1; canonical text in `ONBOARDING-AUDIT.md`).
4. `SPEC.md` — surfaces, lanes, rubrics. `contracts/ACTIONS.md` — all 59
   published action shapes. `contracts/lanes/` — the worker mission texts.
5. `KEYS.md` — the keys the build needs, by name and route only.
6. `source/` + `sql/` — the buildable source and migrations 0001–0014.
7. `fixtures/` — the verification fixtures the build is proven against.

## Build order (cold Muse)

1. **Verify the kit** against `MANIFEST.json`.
2. **Skills audit + install** (BUILD-PROMPT Step 0): the bundled skills
   in `skills/` go in first, each verified discoverable before anything
   is built. A core skill that won't load is a STOP.
3. **Keys walkthrough** (Step 1, `KEYS.md`): connected-first, secure
   entry only, one key at a time, `skip` always allowed. End with the
   setup report and wait for the owner's go.
4. **Build the Space** (Step 2): schema from `sql/`, source from
   `source/`, lanes per `SPEC.md` + `contracts/`.
5. **Executor** (Step 3): every queue action spawns its worker in the
   same call; create the ONE daily-scan cron in the owner's environment.
6. **Replicate button** (Step 4): panel renders only from the stored
   manifest; Give to Muse points at the kit's git repo + kit page.
7. **Verify** (Step 5): one live proof per lane, fixtures first, then
   the setup report.

## Muse vs Super Muse — what works where

Every row traces to the kit audit of the live Space (59 actions,
2026-12-03). The plain column promises **nothing hosted**.

| Works with plain Muse (the member's own Muse, unconnected) | Requires Super Muse (connected) |
|---|---|
| Paste-a-link git analysis: `submitRepoQuery` → measured facts + SEND / HOLD / SKIP / NOT_FOUND verdict on the card — the first win, in one sitting | The hosted Git Search Space itself on the Plunder & Riffle shelf — the house copy, driven by Whop entitlement |
| Free-text repo search (top matches added, each auto-queued for analysis) | Hosted runs of the Space through the gateway, spending the member's credits (1 credit per action) when they use the house copy instead of their own rebuild |
| Fresh scan, on demand and on the owner's own daily cron | Gift invites for this Space |
| X search + post verification (the owner's own Grok plan + FxTwitter reads) | The member's Affiliate Manager record (offers, links, attribution) |
| All evaluation lanes — git analysis, MAKE IT USEFUL swarm, Space Potential, SEND TO MUSE, INTEGRATE, TURN INTO SPACE, the X idea lanes, SEND GIT SEARCH dispatch: they run as the member's own Muse doing the work through their own connectors, with results written back to their own Space copy | — |
| The auto-analyse pipeline + winners-only board on their own copy | — |
| The Replicate lane: their copy assembles its own kit | — |

First win: **paste a GitHub link → a measured git-analysis verdict on
the card** — plain lane, free, before any payment or connection.

## The on-ramp (after the first win — never before)

Once the first win has landed, the graduation is offered **once**: get
your **bridge code** (your inviter's prompt, or /bridge-code) →
**connect** → **save your keys via secure entry (BYOK)**. That unlocks
the Super Muse column above. It is never a gate on the plain lane
above, never asked for before the first win, and silence is not
acceptance — an unanswered offer rests.

## Distribution lane

**Lane 1** — this kit rebuilds the house Git Search Space; an unchanged
copy is sold through the house shelf via the seller's affiliate link
(a genuine rebuild the seller turns into their own product is Lane 2,
sold on their own Whop).

## What's in here

| Path | What it is |
|---|---|
| `README.md` | This file — the cold-Muse front door |
| `VERSION` | `1.0.0` — the buildable-standard kit (the instructions-only predecessor was never versioned as a kit) |
| `MANIFEST.json` | sha256 + byte size for every content file, generated from disk and re-verified against disk |
| `BUILD-PROMPT.md` | The paste-ready build prompt: Onboarding Audit (Step 0+1), skills-first, keys, build, one verification per lane, approval rules, setup report |
| `ONBOARDING-AUDIT.md` | The canonical Onboarding Audit text the BUILD-PROMPT's Step 0 + Step 1 run |
| `SPEC.md` | Surfaces, lanes, lane rules, rubrics — distilled from the Space's data plan |
| `KEYS.md` | The 4-row key checklist: names, purposes, routes, verification calls — never a value |
| `source/` | The Space's buildable source: `space.json`, `package.json` + lockfile, tsconfigs, `client/` (src + build files), `server/src/` (actions, schema, replication). No database, no node_modules, no build output |
| `sql/` | Drizzle migrations 0001–0014 verbatim (+ the migration journal) — structure only, no owner data |
| `contracts/ACTIONS.md` | All 59 published actions: name, kind (read / write / queue-dispatch / complete), request + response shapes, description — refreshed from the live source |
| `contracts/lanes/` | The spawned-task mission texts: REVIEWER (+ reviewer brief), SEND-TO-MUSE-LANE, SPACE-POTENTIAL-LANE, X-SEARCH-LANE, REPLICATE-LANE. The Agent37 instance host + reviewer session id in REVIEWER.md are redacted to placeholders — house instance identifiers never travel |
| `fixtures/` | Verify fixtures (public facts only): `repo-query-otari.json` (a real repo + its measured-facts shape), `repo-not-found.json` (the 404 / NOT_FOUND shape), `x-post-verified.json` (one verified X post shape) |
| `skills/` | Loadable skill folders, armed from the beginning — see below |
| `screenshots/` | `SCREENSHOTS-PENDING.md` only — real captures are taken by the Replicate lane at kit-assembly time; none are fabricated for this kit |
| `INERT-TEST.md` | The static inert-without-key proof pass over this kit: what was checked, what doors exist, and that each stops for the builder's own keys |

### Skills bundled (`skills/`)

- **Core:** `fxtwitter_post_reader` (SKILL.md + skill.yaml) ·
  `grok_x_search` (SKILL.md + skill.yaml) · `replicate-space`
  (SKILL.md + skill.yaml; the Space's manifest names it `replicate_space`)
- **Framework:** `ninety-nine-nine` (SKILL.md only — **the source folder
  carries no skill.yaml; none was invented**)
- **Supporting:** `gpt-researcher` (SKILL.md only — no skill.yaml in
  source) · `design-engine` (SKILL.md only — no skill.yaml in source) ·
  `taste-finish-gate` (SKILL.md + skill.yaml; only those two files are
  bundled — the source folder's `scripts/` and `proof/` are not part of
  the loadable skill folder)

Excluded by decision: `git-agent` (the house skill that assembles kit
repos) is a house creator skill, not a runtime dependency of this Space
— a recipient who wants to re-kit their copy uses the kit's own
Replicate lane.

## Why this kit is safe to hand over

The kit is **inert without the builder's own keys**: the Space source
holds no keys and runs no inference; every lane's work happens through
the builder's own Muse and connectors, and every door that could
connect to the Plunder & Riffle engine, spend, or read a member record
stops for the builder's own bridge key / entitlement (see
`INERT-TEST.md`). The boards build **empty** — no owner rows, verdicts,
or history travel; structure + clearly public fixtures only. If a
secret ever appears in this kit, that is a defect: stop and report it,
never work around it.

## Rules that never bend

- Nothing publishes, sends, or spends without the owner's explicit
  approval for that specific item.
- Measured facts only; a check that cannot be made is "unavailable",
  never guessed. Money in Space Potential is labelled SIMULATED until
  real payments exist.
- Keys by name and route only — values move only through secure entry.
- This kit is canonical at its pinned version; a content change is a
  version bump, never a silent edit.

## Known gaps (labelled, not hidden)

- **Screenshots: pending** — see `screenshots/SCREENSHOTS-PENDING.md`.
- **Fresh-account rebuild: Unverified** — see the proof line above.
- The shipped source's Replicate write-back still enforces the older
  here.now kit-URL rule; the current delivery model (git repo + kit
  page) and the update a rebuild makes are stated in `SPEC.md`
  (§Replicate) and BUILD-PROMPT Step 4.
- The house Space's two house crons (daily scan, useful-executor
  finisher) are currently disabled in the house environment, so the
  house board's last scan date is 2026-12-01; the kit's own build
  creates the daily-scan cron fresh in the recipient's environment —
  the Space works on demand either way.
