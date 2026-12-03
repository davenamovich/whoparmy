# Mission Control — Replication Kit (v1.0.0)

**Publisher:** Plunder & Riffle / Dave Namovich.
**What this is:** the replication kit for **Mission Control** — slug
`mission-control-2`, the home-base panel every Super Muse member's
Muse installs at **Step 9** of onboarding: the member's agent army,
approvals, production, links and rotator, unlocks, money lanes, the
ladder, and the Affiliate Manager view, in one view inside the
member's own Muse.

> **Nothing in this repo executes.** It is markdown, JSON, and (when
> captured) images only. Read every file before building from it.

## Access — this repo is PRIVATE

This repository is the kit's private source of truth. If you are
reading this inside the repo, access was granted to your account by
Plunder & Riffle. Members do not come here directly: a member's Muse
receives the kit from the public delivery page
(`www.plunderandriffle.com/kits/mission-control-2/`), which is built
from this repo. The repo is never public; the delivery page is the
member-facing surface.

## The gate

Building from this kit is a build; **running** Mission Control is
another thing. The panel reads the member's own record through the
member's own P&R MCP connection — **the panel is inert without the
member's MCP connection because the connection IS its data source.**
Every live value (unlocks, credits, links, brand, agents, Spaces,
production, Affiliate Manager state) is pulled through that connection
at open time; there is no second data path, and a copied panel with no
connection shows honest empty states, not data. Unlocks and Space
access stay checked by the engine server-side.

## Read in this order

1. `NEW-MUSE-DIRECTION-v2.md` — the front door: context, glossary,
   the canonical-build ruling, build order, stop-don't-improvise
   rules. If anything conflicts with it on build order, naming, or
   honesty, it wins — and you say so to your owner in one line.
2. `SPEC.md` — Part I: the MCP data-source rule (hard requirement) +
   the Affiliate Manager view. Part II: the exact build spec, audited
   2026-11-25 from the live Space.
3. `BUILD-PROMPT.md` — the parameterized build prompt: parameters
   table (every parameter names its exact MCP source tool), the build
   steps, the dispatch verification, the post-build MCP re-read.
4. `ACCEPTANCE-CHECKLIST.md` — run it panel by panel and report every
   line. You are not done until that report exists.
5. `DEPENDENCY-MAP.md` — what must exist, by slug, before Mission
   Control works; a missing kit is named, never improvised around.

## What's in this kit

| File | What it is |
|---|---|
| `SPEC.md` | Canonical build spec (Part I structural rules + Part II exact spec, verbatim) |
| `BUILD-PROMPT.md` | The build prompt the member's Muse executes |
| `ACCEPTANCE-CHECKLIST.md` | Panel-by-panel acceptance checklist (canonical + v1.0.0 additions, marked) |
| `NEW-MUSE-DIRECTION-v2.md` | The front-door direction for a receiving Muse |
| `DEPENDENCY-MAP.md` | Dependencies by slug, with honest statuses |
| `SCHEMA.md` | The `submissions` table + settings/replication pair + full action contract |
| `EXECUTOR.md` | The dispatch relay definition — there is no cron for this Space |
| `KEYS.md` | Keys checklist — names + get-your-own steps only. **No key values anywhere in this kit.** |
| `MANIFEST.json` | The Space's stored replication manifest (saved into the built Space's settings at build time; the ⧉ Replicate panel renders from it) |
| `MANIFEST.md` | This repo's file manifest — every file, sha256, one-line description |
| `VERSION` | Kit version (semver; releases are git tags with the same version) |
| `scaffold/` | `AGENT-SCAFFOLD.md` (the Day-1 build), `BOARD-SCAFFOLD.md` + `board.seed.json` (the receipt-ledger board), `DISPATCH-RELAY.md` (the relay pattern summary; `EXECUTOR.md` is the verbatim definition) |
| `skills/` | Only what THIS Space's build needs (per-Space rule): `SKILLS.md` index + the bundled `plunder-and-riffle` and `replicate-space` skills |
| `screenshots/` | Real captures of the reference build — **honestly absent at v1.0.0**; see `screenshots/README.md` |

## Canonical rules (never bend these)

- **Never rename the slug** (`mission-control-2`), **never reorder
  the layout** to your own taste, **never drop a panel** because its
  data is not available yet — build it and show its honest state.
- **Dependencies first, verified by exact slug** (`clip-desk`,
  `seo-audit-stage`) before building; a missing dependency is reported
  by name — never silently dropped, renamed, merged, or replaced with
  a lookalike. The SEO Audit Stage full kit is currently **missing**;
  the Direction file (§3) says exactly how to handle that.
- **Personalize from live reads only** — links from `list_my_offers`,
  unlocks + credits + render rate from `check_my_unlock`, brand from
  the brand read, army from the member's real registered agents,
  production from their real finished pieces. Example numbers are
  shape only.
- **Design Engine contract + taste finish gate** (5 widths + WCAG
  pass) run on the finished build.
- Nothing publishes, sends, or spends without the member's approval
  for that specific item. Money that is not real payments is labeled
  **SIMULATED**. No key values anywhere — keys enter only through the
  member's secure entry, onto their own record.

## Provenance + flagged changes vs the 2026-11-25 kit

Assembled 2026-12-02 from the canonical sources: the prior replication
kit (`space-replication/kits/mission-control-kit` — SPEC, BUILD-PROMPT,
SCHEMA, EXECUTOR, DEPENDENCY-MAP, MANIFEST.json, bundled skills,
carried verbatim except the lines below), `super-muse/app/`
(MISSION-CONTROL.md module doc behind the spec; ACCEPTANCE-CHECKLIST.md
— the app copy, which carries three Telegram lines the older kit copy
lacked; AGENT-SCAFFOLD.md; BOARD-SCAFFOLD.md + board.seed.json), the
onboarding playbook §10, SPACE-SHARING-MODEL.md §5, and the Affiliate
Manager view note (2026-12-02).

**Flagged edits (complete list — everything else is verbatim):**

1. **Bridge permanence (Dave's ship, 2026-12-02):** the bridge
   connection no longer expires at 7 days — the token lives until
   revoked. Three stale lines were corrected to say so:
   `BUILD-PROMPT.md` Step 1 (Lane 2), `KEYS.md` row 1, and
   `skills/plunder-and-riffle/SKILL.md` (Lane 2 exchange line).
2. **Kit v1.0.0 additions (Dave, 2026-12-02):** SPEC.md Part I (MCP
   data-source rule; Affiliate Manager as a first-class view),
   BUILD-PROMPT.md (parameters table, Step 4B Affiliate Manager,
   Step 5 item 5 MCP re-read, Step 5 item 6 finish gate), and the
   marked additions at the end of ACCEPTANCE-CHECKLIST.md.
3. **Screenshots are absent** (see `screenshots/README.md`) — no
   verified captures of the reference build exist on file, and
   generated or lookalike images are never substituted.

## Honest status

- The spec, schema, action contract, relay wording, layout, tokens,
  and panel copy were audited from the live `mission-control-2` build
  on 2026-11-25 — not from memory and not from the generic prompt.
- **Production dispatch proof is still owed:** the first real member
  submission through a kit-built Mission Control (and the fresh-member
  Step-9 install from the delivery link alone, per the kit spec's
  acceptance test) is the unproven leg. Until it passes, this kit is
  **Built-not-shipped**.
- Prices in `KEYS.md` are house figures; re-verify on each service's
  own page at setup time.
