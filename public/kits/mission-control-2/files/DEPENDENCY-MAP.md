# Dependency Map — what a new Muse must have before Mission Control works

Verified 2026-11-25 against `space-replication/kits/`,
`space-replication/ROLLOUT-INVENTORY.md`, and `super-muse/` (v1.17.1).

## Build order (a dependency is built and verified before anything that uses it)

### Phase 0 — Connection (exists, works)
- P&R MCP connect — MCP Pack v1.1.0 (`mcp-pack/plunder-riffle-mcp-pack/`):
  bridge-code exchange or own key; verify with `check_my_unlock`,
  `list_my_offers`, `get_brand_default`. Skill: `plunder-and-riffle` (bundled in MC kit).

### Phase 1 — Skills the build instructions assume
| Skill | Bundled where | Status |
|---|---|---|
| plunder-and-riffle | MC kit, Content Engine kit | ✅ delivered |
| replicate-space | MC kit | ✅ delivered |
| ultimate-muse-prompt | nowhere (house-only) | ⚠️ named with prose fallback only |
| design_engine | nowhere (house-only) | ⚠️ named; fallback = exact tokens in MC SPEC §2 |
| seo-gaps | nowhere (house-only) | ❌ needed by SEO Audit Stage; not delivered |
| Clip Desk's 7 skills (executor, sitdown writer/production/QA, character sheet, voice lock, viralfinder) | clip-desk kit only | ✅ delivered *with that kit* — recipient must get that kit too |

### Phase 2 — Sibling Spaces Mission Control dispatches into (by slug, same account)
| Slug | Needed for | Kit | Status |
|---|---|---|---|
| `clip-desk` | `addYourClip` / `addSitdownJob` — every MC video submission | `kits/clip-desk-kit.zip` | ✅ exists, verified 2026-11-24 |
| `seo-audit-stage` | `queueAudit` — MC's SEO toggle, on submission | **none** | ❌ **MISSING — build this kit** |
| `plunder-riffle-content-engine` | Content production; source of pieces that land in Approvals | `kits/plunder-riffle-content-engine-kit.zip` | ✅ exists, verified 2026-11-24 |

### Phase 3 — Mission Control itself
| Slug | Kit | Status |
|---|---|---|
| `mission-control-2` | `kits/mission-control-kit.zip` (11 files, full spec inline) | ✅ exists, verified 2026-11-25, incl. ⧉ Replicate button + stored manifest in the Space |

### Phase 4 — Starter Spaces named in Super Muse onboarding step 1
All five are **summary specs only** (~1.1K each in `super-muse/app/spaces/`).
No BUILD-PROMPT, SCHEMA, EXECUTOR, or bundled skills exist for any of them.

| Space | Spec | Kit |
|---|---|---|
| Approvals Studio | `spaces/APPROVALS-STUDIO.md` | ❌ none |
| Daily Brief | `spaces/DAILY-BRIEF.md` | ❌ none |
| Content Engine (member version) | `spaces/CONTENT-ENGINE.md` | ❌ none — and distinct from the house Content Engine Space above |
| My Links & Rotator | `spaces/MY-LINKS-ROTATOR.md` | ❌ none |
| Settings | `spaces/SETTINGS.md` | ❌ none |
| Business App (personalized) | `spaces/BUSINESS-APP.md` | ❌ none (by design it is per-member; it still needs a build template, not prose) |

### Phase 5 — Add-on modules named in onboarding (post-core, offered once)
Kaggle Free Compute, WhatsApp Bot, Mnemos Control Center + Training,
Skills Market, Outreach Agent, Vercel Board, Agent37 Telegram agent.
All are instruction modules in Super Muse; none ships as a replication
kit. Acceptable *only* if the Direction file labels them add-ons the
member's Muse builds from the module text after core verifies — never
as prerequisites for Mission Control.

## The rule this map enforces
A name in a prompt is not a dependency satisfied. Every row above must be
in one of three states before Mission Control is reported done:
**Built + verified by slug/action**, **Honestly absent + panel shows the
real finishing step**, or **Named to Dave as a missing kit**.
Improvising a substitute is the failure this map exists to prevent.
