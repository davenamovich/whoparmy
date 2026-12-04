---
name: taste_finish_gate
description: Design new pages/screens with trade-specific taste, then pass a mechanized finish gate before handoff — no placeholder text, no invented details, no contrast or layout drift ships.
when_to_use: building a new page, guide, look page, or screen for a client or for us (pr-board guides, Whoparmy pages, artifact UIs, bridge pages); extracting a DESIGN.md from an existing site/codebase before redesign work; or producing design variants for a client pick
---

# Taste + Finish Gate

Distilled 2026-11-19 from Leonxlnx/taste-skill (MIT) and the DESIGN.md idea from nexu-io/open-design (Apache-2.0), via Board repo review R1 (~/workspace/vercel-board-swarm/repos/r1-design-eye.md). The upstream repos are NOT installed; this skill is our own distillation. Installing either upstream is Dave's separate call.

## Design Engine first (Dave, 2026-11-24)
Every build starts from the house Design Engine (`~/workspace/design-engine/`, skill `design_engine`): P&R master DESIGN.md for our pages/Spaces, the matching `trades/` sheet for client/Sniper sites, kit tokens + components + patterns only. This gate runs on the result. See `~/AGENTS.md` → "Design Engine — mandatory".

## Build with taste first
1. **Start from the trade, not from a blank canvas.** Before designing, name the business kind and pull its conventions: the palette family, type pairing, and hero layout that trade's best sites use. A plumber's page and a med spa's page should not share a skeleton.
2. **One signature detail.** Every design carries ONE memorable, specific detail drawn from the business itself (its name, its street, its craft). Generic polish is not taste.
3. **Real details only.** Every word, number, address, price, and name on the page must come from the client's real record (dossier, scan, their site). Invented street numbers, stock testimonials, and lorem-anything are defects, not filler.

## The finish gate (blocks handoff — Dave's "completion criteria beat schedule" as code)
Run a real-browser check of the ACTUAL rendered page at 5 widths (360 / 768 / 1024 / 1440 / 1920) and fail the handoff if any check fails:
- Placeholder text anywhere ("lorem", "coming soon", "TBD", template residue)
- Any detail not traceable to the client's record (invented numbers/names)
- Text contrast below WCAG AA on any element
- Column drift / overflow / clipped text at any width
- Broken or missing images
Fix and re-run until clean. A screenshot skim does not count as the gate.

## axe-core layer (ADOPTED 2026-11-28, Dave's tap)
Inside the real-browser gate run above, inject axe-core (WCAG A/AA tag set) on the rendered page at the primary width. Violations block handoff after the house verify-or-drop re-check against the rendered HTML; the incomplete bucket is listed in the gate report as **Not verified**, never silently passed. Axe is subordinate: it does not replace the WCAG checklist pass (it is silent on captions and cannot judge gradient/animated backgrounds — those stay with the checklist + rendered-pair measurement), and axe on raw HTML is nearly blind (trial control run: 0 violations) — rendered DOM only. Trial + runner: `~/workspace/trials-2026-11-28/axe-core/`.

## DESIGN.md per client
For repeat clients, keep a one-page DESIGN.md in their project folder: palette (hex), type pairing, hero pattern, signature detail, never-do list. New work for that client starts from its DESIGN.md, so the brand compounds instead of drifting. (OpenDesign's idea, kept as a file — no platform.)

## Extract DESIGN.md first (taken 2026-11-23 from google-labs-code/stitch-skills, TAKE-IDEAS)
Idea source: Stitch's `extract-design-md` skill — scan existing frontend source and emit a DESIGN.md — ported here WITHOUT the Stitch MCP (every Stitch skill is inert without Google's hosted service; this step runs on our own tools). Full analysis: ~/workspace/vercel-board-swarm/X-ANALYSIS-2124425514698125479.md.

When a client/project has an existing site or codebase but NO DESIGN.md, extraction is a standalone first step — it runs BEFORE any redesign, variant, or new page work:
1. **One input only:** the site URL *or* the codebase path. The agent populates everything else (no-typing rule).
2. **Scan mechanically, don't eyeball it:** run `scripts/extract_design.py <path>` over the frontend source (.css/.html/.tsx/.jsx/.js) — it frequency-ranks hex/rgba colors, font families, type sizes/weights, radii, and spacing values, and emits a draft in the contract shape below. Scope the scan to ONE site's frontend folder, never a whole monorepo (multi-app repos mix palettes — measured in the 2026-11-23 proof run, `proof/` in this skill). For a live URL with no local code, pull the rendered page + its stylesheets and scan those the same way.
3. **Read the hero from the rendered page:** hero pattern, one signature detail, and the never-do list are judgment fields — name them from what the page actually does, and mark them `inferred` until Dave/client confirms. Extracted token values (hex, fonts, sizes) are Verified from the scan; inferred fields are Unverified until confirmed.
4. **Contract shape:** palette (hex, ranked, with role guesses: canvas / ink / accent by frequency + placement), type pairing (display + body families with the size/weight scale), hero pattern, signature detail, never-do list. Extended tokens (spacing scale, radii, component styles) go in when the source actually has them — never invented to fill the template.
5. **Existing DESIGN.md wins:** if one already exists, extraction never overwrites it — the scan only fills gaps and flags drift (a token used in code but missing from DESIGN.md, or a DESIGN.md color that no longer appears in code). Drift is reported, not silently fixed.

## Design variants — the client pick (taken 2026-11-23 from stitch-skills)
Idea source: Stitch's generate + variants workflow, shaped after this house's logo-design narrowing pattern. For a new page/screen where the look isn't already locked by a DESIGN.md:
1. **Build 3 variants, one axis each:** hold the client's real details and brand contract constant; vary ONE axis per variant — hero pattern, palette emphasis, or type pairing. Three random looks are not variants; each must be a distinct, defensible direction for that trade.
2. **Present for the pick, inline:** show all 3 rendered variants side by side (display rule — content shown inline, never just links), each labeled with its axis + a one-line rationale, plus my one recommendation. Then STOP — the pick is Dave's (or the client's, through Dave), same as the logo checkpoint.
3. **Only the pick gets finished:** the picked variant alone runs the full 5-width finish gate and gets polished. Unpicked variants are archived as-is in the project folder — no polish, no gate runs, no extra spend on losers.
4. Variants are previews. A pick approves the *direction*, not publishing — the standing approval gate still applies to anything that ships.

## Gates
Nothing publishes without Dave's approval for that specific item. The gate proves the page is finished; it does not approve shipping it.
