# Skills — what THIS Space's build needs (per-Space rule)

Per Dave's ruling (2026-12-02): a kit declares only the skills its own
Space needs — no universal bundle, no other Space's skills riding
along. The skills themselves install through the normal skill lane;
this file is the manifest of names + sources for the Mission Control
build.

## Bundled in this kit (install these first — BUILD-PROMPT Step 0)

| Skill | Source | Why this build needs it |
|---|---|---|
| `plunder-and-riffle` | `skills/plunder-and-riffle/` in this kit (house skill, verbatim copy + `skill.yaml`) | The P&R MCP connection on the member's own key/bridge; the three verification reads (`check_my_unlock`, `list_my_offers`, `get_brand_default`); unlock saves via `save_my_key` / `delete_my_key`. Read it in full before connecting. |
| `replicate-space` | `skills/replicate-space/` in this kit (house skill, verbatim copy + `skill.yaml`) | The replication method and the ⧉ Replicate Button standard — Mission Control carries its own stored manifest and Replicate panel. |

## Named by the build — house skills, NOT bundled (use if present; the fallback is stated, never fake the skill)

| Skill | Source | Fallback if absent |
|---|---|---|
| `design_engine` | House skill (Dave's workspace) — the P&R design contract used by the Step 6 finish gate | The exact design tokens in `SPEC.md` §2 *are* the contract values for this Space — use them verbatim. |
| `taste_finish_gate` | House skill (Dave's workspace) — 5-width screenshot finish gate + WCAG pass run on the finished build | Run the Acceptance Checklist (`../ACCEPTANCE-CHECKLIST.md`) panel by panel and inspect every screen at phone width manually; report the gate as not run. |
| `ultimate-muse-prompt` | House-only — the personalized onboarding prompt that connects a new member's Muse and creates their first agent | Connect by hand via Lane 1 / Lane 2 in the `plunder-and-riffle` skill (BUILD-PROMPT Step 0). |

## Explicitly NOT in this kit

Skills belonging to other Spaces (Clip Desk's executor/writing skills,
`seo-gaps`, and every other Space's set) travel with **their own kits**
— the dependency Spaces are built from their own kits first
(`../DEPENDENCY-MAP.md`), and their skills arrive with them.
