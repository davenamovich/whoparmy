# Git Search — SEND TO MUSE Lane (spec, 2026-11-27, Dave's order)

Dave: "Git search needs a send to muse to evaluate or something to analyze it any of it adds value to our stack"

## Diagnosis — checked live 2026-11-27

Board state (getScanStats): 87 projects · 16 git-analysed (15 SEND, 1 NOT_FOUND, 0 HOLD/SKIP) · Space Potential: 0 candidates, 1 idea, highest 61.

Existing lanes do NOT answer Dave's question:
1. **Git Analysis** (queueRepoAnalysis) — facts only: stars/license/pushed/Docker → SEND/HOLD/SKIP/NOT_FOUND. No stack judgement.
2. **MAKE IT USEFUL** (queueUsefulCheck) — Board swarm, 3 Vercel Board lenses, brief says "Agent37 reviewer · QA'd by Muse". External opinion, not Muse's own stack verdict. Several DONE verdicts already say "useful for one job" but nothing was adopted from them systematically.
3. **Space Potential** (queueSpacePotential) — only asks "could this be a Space?" A repo can fail Space Potential and still be a valuable skill / rule / tool (most TAKE-IDEAS wins were exactly that: GBrain, Pine, Frida, Perkins repos — none became Spaces).

**Missing: one button that sends a repo to Muse (Dave's Muse, this stack) for the house evaluation Dave already uses everywhere else.**

## The lane: ⤴ SEND TO MUSE — Stack Eval

One tap per project card. Queue + write-back, same pattern as every other lane. The spawned task is Muse itself (not Board, not Agent37).

### What Muse evaluates (the house TAKE-IDEAS verdict, formalised)
For the repo AND, when present, its linked X post / README / skills folder:

1. **What it actually is** — measured from GitHub API + README + tree, never the hype description.
2. **Overlap map (mandatory)** — search our own stack first:
   - `muse.skill_search` + `~/workspace/custom-skills/` (74 skills at 2026-11-27)
   - connectors on hand, AGENTS.md TAKE-IDEAS rules already banked, MEMORY.md decisions
   - Name every existing skill/connector/rule it overlaps, duplicates, or conflicts with (e.g. competing harness, Mnemos collision, retired route like Higgsfield/aider).
3. **Verdict — exactly one:**
   - `ADOPT` — install/use as-is (rare; needs license + safety pass)
   - `TAKE-IDEAS` — bank 1–6 named rules/patterns into AGENTS.md/standards, do NOT install (the proven winner: GBrain, Pine, Frida, Perkins, Prehistoriq)
   - `BUILD SKILL` — distil into a NEW custom skill (goes to the Skill Distill pipeline, below)
   - `EXTEND SKILL` — patch an existing named skill, one named section only (skill-distill rule: fix first divergence only)
   - `TRIAL` — small reversible trial with a named proof + budget, Dave's tap required before spend/install
   - `SPACE` — hand off to Space Potential / TURN INTO SPACE (already exists)
   - `SKIP` — no value, or value already covered, or conflict. Say which existing thing already covers it.
4. **Value if taken** — what changes in our stack, in one concrete sentence (not "could be useful").
5. **Cost / risk** — license, new key, new paid service, new infra, credential surface, competing-harness flag.
6. **Skill draft seed (when BUILD SKILL / EXTEND SKILL)** — proposed skill name, the 3–7 rules it would carry, its source evidence, and which existing skills it must NOT duplicate (its boundary line).

### Data + actions (builder contract)
Store on project: `museEvalStatus` (none|queued|done|failed), `museVerdict`, `museSummary`, `museOverlap` (array of {name, relation: duplicates|extends|conflicts|covers}), `museValue`, `museRisk`, `museSkillSeed` (object|null), `museEvaluatedAt`.
Actions: `queueMuseEval {projectId}` (spawns Muse task; dedupes if in flight), `completeMuseEval {projectId, verdict, summary, overlap, value, risk, skillSeed}`.
UI: ⤴ SEND TO MUSE button on every card next to MAKE IT USEFUL / SPACE POTENTIAL; verdict badge + overlap line on the card; a **Stack Wins** filter showing ADOPT/TAKE-IDEAS/BUILD SKILL/EXTEND SKILL only.
Stats: Muse-evaluated count + verdict breakdown.

### Rules
- Muse's verdict is Dave's approval gate input, NOT adoption. Nothing installs, publishes, or spends from this lane — BUILD SKILL only creates a *draft* in staging (see pipeline spec); promotion needs the 3-trial reproduction test + Dave's tap.
- Every factual claim traced to a measured source (GitHub API field, README line, our skill file). Unmeasured = "not measured", never filled in (call-prep discipline, adopted 2026-11-26).
- A verdict that names no overlap check is invalid and gets re-queued — overlap is the whole point.

## Skill Distill pipeline (the second half of Dave's ask)
"start creating some custom skills around new learnings to be able to share with others"

`SEND TO MUSE verdict = BUILD SKILL / EXTEND SKILL`
→ draft skill written to `~/workspace/custom-skills-staging/<name>/` (NOT straight into custom-skills)
→ reproduction test per skill-distill rules (adopted 2026-11-25): fresh agent, clean state, original prompt + skill only, must reproduce the reference result; 3 trials per version; fix first divergence only
→ PASS + Dave tap → promote to `~/workspace/custom-skills/<name>/`, register in asset registry, add to KEYS/skills registry if it needs keys
→ shareable via Skillsync Lane A (free skill = lead) and/or bundled in a Space's replication kit (see overlap model).

Staging-first matters: an untested skill shared with members teaches them a demo, not a capability (skill-distill rule 1).
