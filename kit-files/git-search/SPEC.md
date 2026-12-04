# SPEC — Git Search

The Space spec distilled from the Space's data plan: surfaces, lanes,
lane rules, and rubrics. House run-logs, house instance identifiers,
and owner data are not part of this spec. Action contracts live in
`contracts/ACTIONS.md`; the spawned-task mission texts live in
`contracts/lanes/`; migrations live in `sql/` (0001–0014, verbatim).

## What it is

A repo-triage board. It scans GitHub for interesting new repositories,
accepts a pasted GitHub link / owner-repo / search topic, and runs a
stack of evaluation lanes over every find — measured git analysis, a
usefulness review swarm, a Space Potential score, a SEND TO MUSE stack
evaluation, an INTEGRATE lane, and a TURN INTO SPACE build lane — plus
an X (Twitter) ideas board fed by Grok X search with every post
verified before it lands.

**Architecture (binds every lane):** queue + write-back. The Space
holds NO keys and runs NO inference. A Space action records a request
row and immediately spawns a worker task (the owner's Muse, acting
through the owner's own connectors); the worker does the real work
outside the Space and writes the result back through a `complete…`
action. Every lane's status read reconciles a dead worker task into
FAILED with a plain reason — no lane spins forever. In-flight queue
taps return the in-flight job unchanged, never a duplicate.

## Surfaces

- **Header:** title, board stats (project count, per-category counts,
  last scan date, shortlisted count, lane verdict counts), a Fresh
  Scan button, a ⤴ Send to Muse (board dispatch) button, and the
  ⧉ Replicate button top-right.
- **Query intake:** one input — "Paste a GitHub link, an owner/repo,
  or a search topic". Every submission returns a visible result; a
  pasted link never fails silently.
- **Projects board:** cards newest-first — repo, description,
  why-it-matters, category, source, owner flag (none | shortlist |
  dismissed), and one button per lane with its live state.
  **Winners-only is the default view** (see Auto-analyse below).
- **X Ideas board:** cards from X search — post text, author, linked
  repo if any, category, owner flag, and the same evaluation lanes
  adapted to an idea.
- **Stack Wins view:** SEND TO MUSE verdict ∈ {ADOPT, TAKE-IDEAS,
  BUILD SKILL, EXTEND SKILL}.
- **Space Candidates view:** Space Potential verdict ∈
  {SPACE_CANDIDATE, SPACE_IDEA}, sorted by score.
- **Integrated view:** projects (and X ideas) the INTEGRATE lane has
  landed.

## Data model (structure only — boards build empty)

- `projects` — repo (owner/name), repoUrl, reportedDate, category
  (Free VPS tools | AI agents | API gateways | Automation scripts |
  Practical bots), description, why, source (daily scan | manual
  query | repo search | x), flag; git-analysis facts + verdict +
  summary; useful verdict + summary + board refs; Space Potential
  score + 4 subscores + verdict + idea/loop/leverage/income/first
  step; Muse-eval verdict + summary + overlap map + value + risk +
  skill seed; space-build state; integrate state.
- `x_ideas` — postUrl, reportedDate, text, author, linkedRepo,
  category, flag; the same muse-eval / space-build / board / integrate
  lane state as projects.
- One request table per lane (scan_requests, repo_query_requests,
  repo_analysis_requests, useful_requests, space_potential_requests,
  muse_eval_requests, space_build_requests, integrate_requests,
  x_search_requests, x_muse_eval_requests, x_space_build_requests,
  x_board_requests, x_integrate_requests, git_search_dispatches,
  replication_kits): status (queued | running | done | failed),
  requestedAt, completedAt, counts/reason.
- `replication_manifest` — a single stored object (the Space's skills,
  keys by name, actions, schema summary, crons, executor note,
  privateDataExcluded: true) that the Replicate panel renders from.

Full column definitions: `source/server/src/schema.ts`; migrations:
`sql/0001–0014`.

## Lanes and rubrics

### Fresh scan
GitHub Trending + repository search: projects pushed in the last 7
days across the five board categories; README/license read, recent
issues scanned, single-Docker-command deploys prioritized; deduped
against all existing board repos. Writes back via `addProjects`
(inserted/skipped counts). Every fact comes from a live page/API read
in that run; nothing is seeded or invented. One daily cron invokes
`requestFreshScan` in the owner's own environment; the lanes
themselves need no standing executor cron.

### Query intake + git analysis (the triage gate)
`submitRepoQuery {query}`: a GitHub URL or owner/repo creates/finds
the project row and immediately dispatches an analysis; free text
spawns a repository search (top 5 by stars, deduped) that adds the
matches, each with its own analysis queued.

Git analysis measures from the GitHub API — **existence first**: a
repo or owner that 404s is verdict **NOT_FOUND** (summary exactly
"This repo doesn't exist on GitHub (404) — nothing to review."),
final, no retry. Otherwise: stars, forks, primary language, license
SPDX, archived, created/last-pushed, open issues, size, description
present, README present, Dockerfile/docker-compose at root, topics —
"unavailable" when a check can't be made, never estimated. Verdict
**SEND / HOLD / SKIP** from those facts, with a one-paragraph summary
naming them.

### MAKE IT USEFUL (usefulness swarm)
A spawned orchestrator runs three read-only lens reviews of the repo
— practical fit, deploy & upkeep, risks & alternatives — (house
pattern: a Vercel Board swarm, one task per lens; an Agent37 reviewer
instance is the named alternative), synthesizes one verdict
(≤600 chars), QA'd against the GitHub API facts before write-back.
Reviews are read-only: README/license/issues read; nothing installed
or run.

### Space Potential
A different question: could this repo become a Space that runs
itself, plugs into what the owner already has, and makes money?
Score 0–100, recomputed server-side from the score into verdict
bands:

| Subscore | Range | What earns it |
|---|---|---|
| Autonomous Action Fit | 0–30 | A repeatable job on cron/queue/webhook after at most ONE input, delivering a finished result done FOR the user |
| Leverage | 0–25 | Distinct assets the owner already has that it plugs into — list them (4 pts each in the house rubric) |
| Income Path | 0–30 | Buyer named + price anchor; money labelled SIMULATED until real payments exist; unknown terms Unverified; commission figures never invented |
| Space Buildability | 0–15 | License allows a commercial wrapper, not archived, recently pushed, README + simple deploy, no heavy new infra |

Verdicts: **75+ SPACE_CANDIDATE · 55+ SPACE_IDEA · 35+ WATCH · else
NOT_A_SPACE**. Every evaluation outputs: score + subscores, verdict,
one-sentence spaceIdea, autonomousLoop, leverageList, incomePath,
spaceFirstStep. A hint-only "likely Space candidate" line (≥2 of
{Docker present, automation/agent/bot category, API/MCP topics}) is a
hint, never a fake score.

### TURN INTO SPACE
The owner's tap on that project IS the approval for that specific
build. The build task carries the full evaluation context (or derives
the concept from the repo + rubric first — the button never
dead-ends). Build standard: autonomous solution with real AI baked
in, at most ONE input, queue + write-back (keys never in the Space),
and a **live AI verification gate** — run the finished Space's core
AI action once, for real — before anything is marked done.

### SEND TO MUSE (stack evaluation)
Does this repo add value to the owner's own stack, and does it
overlap what they already have? The evaluation: (1) what the repo
actually is, measured from the GitHub API + README + tree, never the
hype description; (2) a **mandatory overlap map** against the owner's
existing skills/connectors/banked rules — every entry {name, relation:
duplicates | extends | conflicts | covers}; a verdict with no overlap
check is invalid; (3) **exactly one verdict**: ADOPT | TAKE-IDEAS |
BUILD SKILL | EXTEND SKILL | TRIAL | SPACE | SKIP; (4) value in one
concrete sentence; (5) cost/risk (license, new key, paid service, new
infra, credential surface, competing-harness flag); (6) for BUILD
SKILL / EXTEND SKILL, a skill seed (proposed name, 3–7 rules, source
evidence, boundary line). Nothing installs, publishes, sends, or
spends from this lane — it is approval-gate input only.

### INTEGRATE INTO STACK
The lane that *does* what SEND TO MUSE judged. Modes: **Auto**
(derived from the Muse verdict) · Steal patterns (extract reusable
patterns into a steal note, no install) · Take ideas — bank rules
(bank 1–6 named executable rules + steal note) · Build skill (draft a
real new skill file — draft only, never published) · Extend skill
(patch one named existing skill, one section only) · Adopt (license +
safety check + adoption brief, staged only) · Trial (reversible trial
scaffold with named proof + budget). The owner's tap is their
approval for that specific integration; publishing/sending/spending
still stop at a brief. Write-back carries the artifacts list — what
actually landed.

### X search + X idea lanes
Search = Grok Build `x_search` only (last 7 days, ≤15 results, ≤2
searches per run — it consumes the owner's Grok quota; a missing or
logged-out CLI fails honestly, nothing is installed and no login is
attempted). Every returned post is verified with the FxTwitter method
before `addXIdeas`; unverifiable posts are dropped, not guessed at.
X idea cards carry the same three lanes as projects: SEND TO MUSE,
CREATE A SPACE, SEND TO BOARD (the three-lens swarm), plus INTEGRATE.

### SEND GIT SEARCH (board-level dispatch)
The header button dispatches a SET of board projects in one tap —
target Muse (stack owner) or Joe; scope shortlist / Space
Candidates / Stack Wins / whole board (dismissed excluded, capped at
25, counts shown first). An empty set fails honestly with a
plain-language error. The briefs queue missing evaluations through
this Space's own actions, bank TAKE-IDEAS rules, draft BUILD SKILL
seeds (draft only) — nothing installs, publishes, sends, or spends;
TURN INTO SPACE stays a per-item tap.

### Auto-analyse + winners-only
(1) `addProjects` auto-queues git analysis for every inserted project
(cap 10 per call). (2) `completeRepoAnalysis` auto-queues the SEND TO
MUSE eval when the verdict lands SEND or HOLD; SKIP / NOT_FOUND end
the chain. (3) `addXIdeas` auto-queues the X stack eval (same cap).
`autoAnalyzeBoard` drains the remaining backlog in capped batches
(default 12, max 25). A **winner** is exactly the Stack Wins set with
eval status done; the winners-only view also shows rows still moving
through the pipeline and hides decided non-winners behind a "Show
everything" toggle with the hidden count named. INTEGRATE is
deliberately NOT in the auto chain — it stays a per-item tap.

### Replicate
The header ⧉ Replicate button opens a panel that renders ONLY from
the stored `replication_manifest` — skills, key rows by name, actions,
schema summary, crons, executor note. If no manifest exists, the panel
says "Replication kit being prepared" and guesses nothing.
**Current delivery model (supersedes the lane's original here.now
text in `contracts/lanes/REPLICATE-LANE.md`):** a kit is handed over
as a **git repo + its gated kit page** — never a "Download Kit"
button, never a direct zip link, never a here.now kit page. The
in-Space `completeReplicationKit` URL enforcement in the shipped
source still reflects the older model; a rebuild that adopts the
current model updates that enforcement to the repo/kit-page route
and says so in its setup report.

## Rules that never bend

- Measured facts only — a check that cannot be made is recorded as
  "unavailable", not guessed.
- Nothing publishes, sends, or spends without the owner's approval
  for that specific item.
- Keys never enter the Space; values enter only through the owner's
  secure entry.
- No private data travels: schema and empty boards only.
