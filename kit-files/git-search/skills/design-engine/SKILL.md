---
name: design_engine
description: Build Dave's own pages, Spaces, and Website Sniper client sites from the Design Engine — master contract, trade bank, and component kit in ~/workspace/design-engine/ — never from a blank canvas or raw generator output.
when_to_use: building or redesigning any P&R / Whop Army page, any Muse Space UI, or any Website Sniper client site; also when a design generator (ui-ux-pro-max or similar) has produced a system that needs curating before use
---

# Design Engine

Source of truth: `~/workspace/design-engine/`
- Master contract: `DESIGN.md` · tokens: `master/tokens.css` ·
  rejection proof: `master/CRITIQUE.md`
- Trade bank: `trades/INDEX.md` + one sheet per trade
- Kit: `kit/tokens.css`, `kit/components.css`, `kit/PATTERNS.md`
- Proof: `proof/index.html` (what "built from the kit" looks like)

No Figma / Lovable accounts are used. Free stack only.

## Mandates

### 1. Start from the contract, never blank
- Own pages / Spaces: read `DESIGN.md` first, build from its tokens.
- Sniper sites: read the client's trade sheet in `trades/` first,
  then the client's own DESIGN.md / record. Palette, type, and hero
  come from the trade + client — never P&R amber/teal by default.
- A client/project DESIGN.md that already exists always wins over
  a fresh extraction or generation.

### 2. Two-pass critique (generator output is never shipped raw)
Pass 1: plan tokens from the subject's own world (trade, materials,
vernacular, real photos). Pass 2: critique the plan against the
banned AI defaults and record what changed and why:
cream `#F4F1EA` + serif + terracotta · near-black + acid green ·
broadsheet hairlines · identical SaaS card kit · all-caps eyebrows
on every section · pink/purple gradients · glow.
Proof case: `master/CRITIQUE.md` — raw output gave P&R pink
`#EC4899` + Brutalism + Inter-only; rejected, curated instead.

### 3. Build only from the kit
Use `kit/components.css` components and `kit/tokens.css` variables.
No new hex values, fonts, radii, or shadows in a page file — if a
token is missing, add it to the kit first with a role name, then use
it. Icons: Lucide SVG only, one family. One accent per page, one
primary action per screen.

### 4. Three variants for new pages — pick gate
For a new page/screen with no locked direction: build 3 variants,
one axis varied each (hero pattern, palette emphasis, or type
pairing), real details held constant. Show all 3 rendered inline,
label the axis + one-line rationale, give one recommendation, then
STOP for Dave's (or the client's, through Dave's) pick. Only the
pick gets polished and gated. A pick approves direction, not
publishing — the standing approval gate still applies.

### 5. Screenshot + 5-width finish gate before handoff (blocks)
Check the ACTUAL rendered page at 360 / 768 / 1024 / 1440 / 1920:
- No placeholder text, no invented details (every number, name,
  price, hour traceable to the real record)
- WCAG AA contrast on every text element
- No column drift, overflow, clipped text, broken images
- Experience checked by looking at screenshots, not by trusting code
Fix and re-run until clean. A screenshot skim does not count.

### 6. Surfaces

| Surface | Start from | Pattern set |
|---|---|---|
| Own pages (P&R, Whop Army) | `DESIGN.md` + master tokens | Hero + In→Out engine strip, crew row (`kit/PATTERNS.md`) |
| Spaces | `DESIGN.md` + master tokens | Preview/approval cards, one-next-tap, live stat tiles, empty states |
| Website Sniper | Trade sheet + client DESIGN.md | Trade hero, services list, real reviews, hours/visit card |

## Gates
Nothing publishes, deploys, or sends without Dave's explicit
approval for that specific item. This skill governs how a design
is built and proven — it does not approve shipping it, and it does
not wire itself into Sniper or any Space (that is a separate step
Dave approves after seeing the proof).
