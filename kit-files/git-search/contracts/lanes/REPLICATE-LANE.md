# Git Search — REPLICATE lane (spec, 2026-11-27, Dave's order: "add replicate button to git search")

Add the house Replicate button to Git Search, following the canonical kit-sharing
model in `~/workspace/space-replication/herenow-kit-share/README.md` and the button
spec in `~/workspace/space-replication/REPLICATE-BUTTON-SPEC.md`. Kits are shared by
ONE here.now PAGE link — never a "Download Kit" button, never a direct zip link.

## 1. Stored replication manifest

Store a `replicationManifest` object in the Space's data, exactly this content
(skills/keys audited from the Space's real lanes on 2026-11-27):

```json
{
  "spaceSlug": "git-search",
  "spaceName": "Git Search",
  "skillsCore": [
    {"name": "fxtwitter_post_reader", "purpose": "Read/verify public X posts (text, author, counts, media) via FxTwitter/vxTwitter APIs — the X Ideas lane verifies every found post before it lands on the board."},
    {"name": "grok_x_search", "purpose": "Find X posts by topic via the Grok Build CLI x_search — powers the X Ideas search lane."},
    {"name": "replicate_space", "purpose": "Assembles this Space's replication kit and publishes the here.now handoff page when the Replicate panel queues a kit."}
  ],
  "skillsSupporting": [
    {"name": "gpt_researcher", "purpose": "Deep-research pass a SEND TO MUSE evaluation can call when a repo needs more than README/API facts.", "fallback": "Evaluations run on GitHub API facts + README + tree alone and say so."},
    {"name": "design_engine + taste_finish_gate", "purpose": "House design contract + finish gate for the board UI.", "fallback": "Build the board with the platform's standard Space components in the same layout."}
  ],
  "keys": [
    {"registryRow": 19, "service": "GitHub (OAuth / gh login)", "required": true, "note": "Every repo lane: daily scan, query search, git analysis measurement. Connect via Muse's GitHub connector OAuth — no pasted key."},
    {"registryRow": 13, "service": "xAI (Grok) API key", "required": false, "note": "Only the X Ideas lane needs it (Grok Build x_search; needs the owner's paid Grok plan/login)."},
    {"registryRow": 6, "service": "Starimg (AI STAR) account key", "required": false, "note": "Cheap LLM seats (DeepSeek/Luna class) for spawned scan/eval tasks."},
    {"registryRow": 3, "service": "Agent37 API key", "required": false, "note": "Only if the owner runs the usefulness reviewer on their own Agent37 instance."}
  ],
  "actions": ["getProjects", "getXIdeas", "getScanStats", "getXStats", "getStackWins", "getSpaceCandidates", "addProjects", "addXIdeas", "setProjectFlag", "setXIdeaFlag", "submitRepoQuery", "requestFreshScan", "completeFreshScan", "requestXSearch", "completeXSearch", "queueRepoAnalysis", "completeRepoAnalysis", "queueUsefulCheck", "completeUsefulCheck", "queueSpacePotential", "completeSpacePotential", "queueMuseEval", "completeMuseEval", "queueSpaceBuild", "completeSpaceBuild", "completeRepoQuerySearch", "getReplicationManifest", "queueReplicationKit", "completeReplicationKit", "getReplicationKitStatus"],
  "schemaSummary": "projects (repo, reportedDate, category, description, why, source, flag; git-analysis facts + verdict; useful verdict; space-potential scores + verdict + idea/loop/leverage/income/first step; muse-eval verdict + overlap map; space-build state), x_ideas (postUrl, reportedDate, text, author, linkedRepo, category, flag), one request table per lane (status queued|running|done|failed, requestedAt, completedAt, counts/reason), replication_kits (status, kitUrl, requestedAt, completedAt, error), replication_manifest (single stored object).",
  "crons": [{"name": "git-search daily fresh scan", "schedule": "daily — invokes requestFreshScan"}],
  "executor": "In-app spawned tasks: every queue action records a request row and immediately spawns its worker task (scan, analysis, swarm, eval, build, kit assembly). No standing executor cron is required; the legacy git-search-useful-executor cron is disabled/finisher-only and is not part of the kit.",
  "privateDataExcluded": true
}
```

Also store the Space's full build prompt as a stored field (`replicationBuildPrompt`):
read `~/workspace/space-replication/kits/git-search-kit/BUILD-PROMPT.md` and store its
FULL text verbatim — the panel's Copy Build Prompt copies exactly that text.

## 2. New data

`replication_kits` rows: id, status (queued | assembling | done | failed), kitUrl
(null until done), error (null unless failed), requestedAt, completedAt.

## 3. New actions (contract)

- `getReplicationManifest {}` → returns the stored manifest object (fast, no
  generation). If none is stored, returns `{ "manifest": null }`.
- `queueReplicationKit {}` → creates a replication_kits row with status "queued",
  records requestedAt, and IMMEDIATELY SPAWNS the kit-assembly task — the same
  in-app spawn pattern every other lane in this Space uses (requestFreshScan,
  queueMuseEval). The spawned task's brief is the assembler brief: run the
  `replicate_space` skill on this Space; assemble the kit zip (README, BUILD-PROMPT,
  skills/, KEYS checklist — names only, never values; SCHEMA; executor/cron
  definitions; screenshots/); FIRST capture real screenshots of this Space (home
  view, Projects board, X Ideas board, a result view such as Stack Wins — no private
  data beyond what the board publicly shows; the board's own project rows are the
  Space's working data, capture the surfaces as they are); publish ONE here.now
  multi-file site per `~/workspace/space-replication/herenow-kit-share/` (index.html
  presenting the kit with the screenshots gallery, recipient steps, the full build
  prompt with a Copy button, a ~24h expiry note, and the kit zip hosted alongside
  linked relatively; zip ships FLAT, no wrapping folder); verify page 200 + zip 200
  from the page's own URL + every screenshot 200 BEFORE writing back; then call
  `completeReplicationKit`. If a kit job is already queued/assembling, return that
  job instead of starting a duplicate. Returns the kit job.
- `completeReplicationKit {id, status, kitUrl?, error?}` → writes back the kit job:
  status done requires kitUrl; status failed requires a plain-language error.
  **SERVER-SIDE ENFORCEMENT (must be in the action's own validation, not just the
  brief): when status is done, REJECT the write-back unless kitUrl is an https URL
  on a here.now host (hostname ends with `.here.now`) AND does not end in `.zip`
  AND is not a local path. A rejected write-back returns an error naming the rule
  ("kitUrl must be the here.now page URL — never the zip URL or a local path") and
  leaves the job unchanged.** Returns the kit job.
- `getReplicationKitStatus {}` → returns the latest replication_kits row (status,
  kitUrl, error, requestedAt, completedAt), or `{ "kit": null }` when none exists.

## 4. Panel UI

- Header, top-right, next to the existing header actions: a button labeled
  **⧉ Replicate** (icon + word, never icon-only), same styling family as the Space's
  other header actions, visible on mobile (header wraps).
- Tapping it opens a Replicate panel that renders ONLY from `getReplicationManifest`:
  1. One line: "A kit to rebuild this Space in another Muse account — on their own keys."
  2. **Skills it needs** — core skills (name + purpose), then supporting (name +
     purpose + fallback), from the manifest.
  3. **API keys it uses** — one row per manifest key: service, Required/Optional,
     the note. Never a key value.
  4. **Copy Build Prompt** button — copies the stored `replicationBuildPrompt` text.
  5. **Give to Muse — here.now link** button — calls `queueReplicationKit`. While
     the latest kit job (from `getReplicationKitStatus`) is queued/assembling, show
     "Kit being assembled by Muse…". When done, show the kitUrl as a copyable link
     with a Copy button and the note "Temporary handoff page — expires in about 24
     hours." When failed, show the error plainly with a "Try again" tap that queues
     a fresh job.
  6. If the manifest is missing, the panel shows "Replication kit being prepared"
     and does not guess skills or keys.
- Design: follow the Space's existing visual language (P&R master design contract):
  one obvious next tap, short lines, no wall of text.

## 5. Do not change

Every existing surface, lane, action, and row stays exactly as it is. This edit only
ADDS the manifest, the build-prompt field, the replication_kits table, the four
actions, and the header button + panel.
