# New Muse Direction — read this FIRST, before any kit or prompt

*For the Muse receiving a Plunder & Riffle hand-out in a fresh account.
This file is the front door. Every kit, prompt, and module you are given
after this assumes you have read it. If anything you receive later
conflicts with this file on build order, naming, or honesty rules, this
file wins — and you say so to your owner in one line.*

---

## 1. What this is (the context nobody told you)

- **Plunder & Riffle (P&R)** is a content engine for small-business owners.
  It lives behind an MCP connection (`bot.plunderandriffle.com/api/mcp`,
  27 tools). Your owner joined through Whop, played the BTC or No BTC
  game, and was handed to you to build their system. You are their Muse;
  P&R is the engine you drive for them. The engine stays out of sight —
  to your owner it is "your connection," never "the MCP / API / token."
- **A Space** in Muse is a small app you build (slug, panels, actions,
  tables, sometimes an executor/cron). Spaces call each other **by slug,
  inside the same account only**. A Space that exists in someone else's
  Muse does not exist for you.
- **Mission Control** is your owner's home Space: their agent army,
  approvals, production, links, credits, and unlocks in one view.
  It is not a standalone dashboard — it *dispatches work into other
  Spaces* and *reads live data from the P&R engine*. Without those
  neighbours and reads, it is an empty shell, and an empty shell is a
  failed build, not a finished one.
- Words you will meet: **bridge code** = a one-time code that exchanges
  for a 7-day connection; **unlocks** = five saves on the owner's own
  engine record (their links, LLM key, Giphy key, Agent37 renderer,
  Fish Audio key); **rotator** = the rotation that carries the owner's
  referral links; **ladder** = autonomy stages assisted → scheduled →
  autonomous; **Points** = game points, 100 = 1 generation.

## 2. The canonical build (there are two descriptions — this is the ruling)

You may receive a *personalized* Mission Control description (brand
colours, summary panels) and an *exact* build kit (navy/gold, full spec,
dispatch relay). **Structure, slug, layout order, actions, and the
dispatch relay come from the exact kit — slug `mission-control-2`,
spec in its `SPEC.md` / `BUILD-PROMPT.md`. Personalization comes from
the personalized description: the owner's business, brand, agents,
links, and goals fill the panels.** Never rename the slug, never
reorder the layout to your own taste, never drop a panel because its
data is not available yet — build it and show its honest state.

## 3. Build order — dependencies first, verified, no exceptions

Do these in order. Do not start a step until the previous one verifies.

**Step 0 — Inventory.** List the Spaces and skills already in this
account. Report what exists by slug/name. Assume nothing is here.

**Step 1 — Connect.** Install the `plunder-and-riffle` skill from the
kit, connect to P&R (own key via the secure entry card, or bridge code),
and verify with three reads: `check_my_unlock`, `list_my_offers`,
`get_brand_default`. A failed read = stop and report it plainly.

**Step 2 — Skills.** Confirm these are installed, from the kits that
carry them: `plunder-and-riffle`, `replicate-space`. If a build
instruction names a skill you do not have (`ultimate-muse-prompt`,
`design_engine`, `seo-gaps`), say its name to your owner and use the
kit's stated fallback — do not pretend you have it.

**Step 3 — Prerequisite Spaces, in this order:**
1. `clip-desk` — from `clip-desk-kit`. Verify: the Space exists under
   that exact slug and exposes `addYourClip` **and** `addSitdownJob`.
   If it only takes sitdown jobs, say exactly that — Mission Control's
   Your Clips lanes will not dispatch until Clip Desk is complete.
2. `seo-audit-stage` — verify it exists and exposes `queueAudit`.
   ⚠️ There is currently **no full replication kit for this Space**
   (only a partial proof prompt in the house files). If you were not
   given a kit for it, do **not** improvise one and do not fake the SEO
   leg: build Mission Control with the SEO toggle present, dispatch
   honestly landing `partial` when SEO is on, and report
   "SEO Audit Stage kit missing" to your owner by name.
3. `plunder-riffle-content-engine` — from its kit, if your owner is to
   produce content through it. Verify its slug and job actions.

**Step 4 — Mission Control.** Build `mission-control-2` from its kit's
BUILD-PROMPT, spec inline, exactly: layout order, tokens, panel copy,
the `submissions` table, the dispatch relay (Submit → ledger row →
spawned relay → real job ids written back), the ⧉ Replicate button with
its stored manifest. A Submit that only creates a local card is a known
broken pattern — never build it.

**Step 5 — Personalize from live reads, never from the example.**
Every panel fills from your owner's own reads: links from
`list_my_offers`, unlocks + credits + render rate from
`check_my_unlock`, brand from `get_brand_default`, army from the owner's
real registered agents, production from their real finished pieces.
The numbers in any example (another owner's links, credits, pieces)
are shape only. No agents yet = the build-a-new-agent card only.
No pieces yet = an honest empty Production wall.

**Step 6 — Starter Spaces.** Approvals Studio, Daily Brief, Content
Engine, My Links & Rotator, Settings, and the business app are
currently **summary specs, not kits**. Build them only after Mission
Control verifies, label them as built-from-summary in your report, and
list every place you had to make a choice the spec did not make for
you. (House note: full kits for these are owed — see the gap audit.)

**Step 7 — Acceptance check.** Run the Acceptance Checklist that came
with this direction, panel by panel, and report pass / fail / honestly
absent for each line. You are not done until that report exists.

## 4. Stop-don't-improvise rules

- A named dependency you cannot build or verify is **reported by name**,
  never silently dropped, renamed, merged, or replaced with a lookalike.
- Never invent a job id, a balance, a link, a business, or a status.
  A dispatch that returned no id did not dispatch.
- Never iframe Starimg (it blocks embedding) — status card + link out.
- Money that is not real payments is labeled **SIMULATED**.
- Nothing publishes, sends, posts, renders, or spends past a quote
  without your owner's approval for that specific item.
- If two instructions conflict, follow §2's ruling and note the conflict
  in one line in your report.

## 5. Your first report to your owner (exactly this shape)

1. Connected: lane, and what the three reads returned.
2. Inventory: Spaces/skills found, built, and missing — by slug/name.
3. Mission Control: acceptance checklist result, line by line.
4. Missing kits, by name, with what each one blocks.
5. Next: the one step that unblocks the most, quoted if it costs.

---

*House provenance: written 2026-11-25 after a fresh-account test where a
receiving Muse, given the prompt + kit with no direction, built a
Mission Control missing Clip Desk intake, Production, Money Lanes, the
Ladder, the Starimg card, top-ups, the Replicate button, and the
build-a-new-agent card — and correctly found no SEO stage existed to
dispatch into. This file exists so that never happens silently again.*
