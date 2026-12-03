// Stored replication data for the REPLICATE lane (Dave's order 2026-11-27;
// spec: ~/workspace/git-search/REPLICATE-LANE.md).
//
// REPLICATION_MANIFEST is the manifest object from the spec, stored verbatim
// — the ⧉ Replicate panel renders ONLY from this object (served by
// getReplicationManifest). REPLICATION_BUILD_PROMPT is the full text of
// ~/workspace/space-replication/kits/git-search-kit/BUILD-PROMPT.md, stored
// verbatim — the panel's Copy Build Prompt copies exactly this text.
// getReplicationManifest seeds both into the replication_manifest table on
// first read when the table is still empty.

export const REPLICATION_MANIFEST = {
  "spaceSlug": "git-search",
  "spaceName": "Git Search",
  "skillsCore": [
    {
      "name": "fxtwitter_post_reader",
      "purpose": "Read/verify public X posts (text, author, counts, media) via FxTwitter/vxTwitter APIs — the X Ideas lane verifies every found post before it lands on the board."
    },
    {
      "name": "grok_x_search",
      "purpose": "Find X posts by topic via the Grok Build CLI x_search — powers the X Ideas search lane."
    },
    {
      "name": "replicate_space",
      "purpose": "Assembles this Space's replication kit and publishes the here.now handoff page when the Replicate panel queues a kit."
    }
  ],
  "skillsSupporting": [
    {
      "name": "gpt_researcher",
      "purpose": "Deep-research pass a SEND TO MUSE evaluation can call when a repo needs more than README/API facts.",
      "fallback": "Evaluations run on GitHub API facts + README + tree alone and say so."
    },
    {
      "name": "design_engine + taste_finish_gate",
      "purpose": "House design contract + finish gate for the board UI.",
      "fallback": "Build the board with the platform's standard Space components in the same layout."
    }
  ],
  "keys": [
    {
      "registryRow": 19,
      "service": "GitHub (OAuth / gh login)",
      "required": true,
      "note": "Every repo lane: daily scan, query search, git analysis measurement. Connect via Muse's GitHub connector OAuth — no pasted key."
    },
    {
      "registryRow": 13,
      "service": "xAI (Grok) API key",
      "required": false,
      "note": "Only the X Ideas lane needs it (Grok Build x_search; needs the owner's paid Grok plan/login)."
    },
    {
      "registryRow": 6,
      "service": "Starimg (AI STAR) account key",
      "required": false,
      "note": "Cheap LLM seats (DeepSeek/Luna class) for spawned scan/eval tasks."
    },
    {
      "registryRow": 3,
      "service": "Agent37 API key",
      "required": false,
      "note": "Only if the owner runs the usefulness reviewer on their own Agent37 instance."
    }
  ],
  "actions": [
    "getProjects",
    "getXIdeas",
    "getScanStats",
    "getXStats",
    "getStackWins",
    "getSpaceCandidates",
    "addProjects",
    "addXIdeas",
    "setProjectFlag",
    "setXIdeaFlag",
    "submitRepoQuery",
    "requestFreshScan",
    "completeFreshScan",
    "requestXSearch",
    "completeXSearch",
    "queueRepoAnalysis",
    "completeRepoAnalysis",
    "queueUsefulCheck",
    "completeUsefulCheck",
    "queueSpacePotential",
    "completeSpacePotential",
    "queueMuseEval",
    "completeMuseEval",
    "queueSpaceBuild",
    "completeSpaceBuild",
    "completeRepoQuerySearch",
    "getReplicationManifest",
    "queueReplicationKit",
    "completeReplicationKit",
    "getReplicationKitStatus"
  ],
  "schemaSummary": "projects (repo, reportedDate, category, description, why, source, flag; git-analysis facts + verdict; useful verdict; space-potential scores + verdict + idea/loop/leverage/income/first step; muse-eval verdict + overlap map; space-build state), x_ideas (postUrl, reportedDate, text, author, linkedRepo, category, flag), one request table per lane (status queued|running|done|failed, requestedAt, completedAt, counts/reason), replication_kits (status, kitUrl, requestedAt, completedAt, error), replication_manifest (single stored object).",
  "crons": [
    {
      "name": "git-search daily fresh scan",
      "schedule": "daily — invokes requestFreshScan"
    }
  ],
  "executor": "In-app spawned tasks: every queue action records a request row and immediately spawns its worker task (scan, analysis, swarm, eval, build, kit assembly). No standing executor cron is required; the legacy git-search-useful-executor cron is disabled/finisher-only and is not part of the kit.",
  "privateDataExcluded": true
} as const;

export const REPLICATION_BUILD_PROMPT = "# BUILD-PROMPT — Git Search (replication kit)\n\nPaste this whole prompt into your own Muse. It rebuilds the **Git Search** Space in\nyour account, on your keys, with none of the original owner's data.\n\n---\n\nYou are building a copy of the **Git Search** Space for me, in my Muse account, on my\nown keys. Git Search is a repo-triage board: it scans GitHub daily for interesting new\nrepositories, lets me paste a GitHub link / owner-repo / search topic, and runs a stack\nof evaluation lanes over every find — measured git analysis, a usefulness review swarm,\na Space Potential score, a SEND TO MUSE stack evaluation, and a TURN INTO SPACE build\nlane — plus an X (Twitter) ideas board fed by Grok X search with every post verified\nbefore it lands.\n\n## Ground rules (read first, they bind the whole build)\n\n1. **Queue + write-back architecture.** The Space itself holds NO keys and runs NO\n   inference. Every lane works the same way: a Space action records a request row and\n   immediately spawns a worker task (you, Muse, acting through my connectors); the\n   worker does the real work outside the Space and writes the result back through a\n   `complete…` action. A Space whose buttons queue jobs nothing drains is a dead Space —\n   every queue action below MUST spawn its worker in the same step, and the daily scan\n   cron in Step 3 must be created in the same build.\n2. **Nothing publishes, sends, or spends without my approval for that specific item.**\n   Queueing an evaluation is my tap for that evaluation. Building a Space from a project\n   (TURN INTO SPACE) happens only on my tap on that project. Nothing in this system\n   posts, emails, or buys anything on its own.\n3. **Measured facts only.** Repo facts come from the GitHub API and repo contents —\n   never estimated, never invented. A check that cannot be made is recorded as\n   \"unavailable\", not guessed. Money figures in Space Potential are labelled SIMULATED\n   until real payments exist; unknown terms are marked Unverified.\n4. **Keys enter only through secure entry.** When a key is needed, show me the secure\n   entry page; I paste it there. Never ask me to paste a key in chat, never write a key\n   value into a file, a Space, or this prompt.\n5. **No private data travels.** Build the schema and empty boards only. The original\n   owner's projects, ideas, verdicts, and history are not part of this kit.\n\n## Step 0 — Install the skills first\n\nInstall these skills into my skills library and verify each is discoverable before\nbuilding anything:\n\n**Core (the Space cannot run without them):**\n- `fxtwitter_post_reader` — reads/verifies a public X post's text, author, counts and\n  media via the FxTwitter/vxTwitter public APIs (oEmbed fallback). The X Ideas lane\n  verifies every found post through it before the post lands on the board.\n- `grok_x_search` — finds X posts by topic/keyword using the Grok Build CLI's\n  `x_search`, then hands chosen posts to the FxTwitter method. Needs my own paid Grok\n  plan and login.\n- `replicate_space` — assembles this Space's own replication kit and publishes its\n  here.now handoff page when the Replicate panel queues a kit (so my copy can itself\n  be replicated).\n\n**Supporting (better with them; fallback named for each):**\n- `gpt_researcher` — deep-research pass a SEND TO MUSE evaluation may call when a\n  repo needs more than its README/API facts. Fallback: evaluations run on GitHub API\n  facts + README + tree alone and say so.\n- `design_engine` + `taste_finish_gate` — the house design contract and finish gate\n  for the board UI. Fallback: build the board with the platform's standard Space\n  components in the same layout (header, query intake, two boards, lane buttons per\n  card, one obvious next tap, no wall of text).\n\n## Step 1 — Connect the keys (secure entry only)\n\nWalk me through these one at a time, verifying each before moving on. Names and\npurposes only — my values never appear in chat or files.\n\n| Service | Required? | What it's for | Where I get my own | Verify by |\n|---|---|---|---|---|\n| GitHub (OAuth / gh login) | **Required** | Every repo lane: daily scan, query search, git analysis measurement | Connect via the GitHub connector OAuth in Muse (no pasted key) | Repo search returns results |\n| xAI (Grok) API key + paid Grok plan/login | Optional — required only for the X Ideas lane | Grok Build `x_search` finds X posts by topic | console.x.ai → API keys; X search needs the paid Grok plan/login for the CLI lane | One Grok chat completion / one x_search returns |\n| Starimg (AI STAR) account key | Optional | Cheap LLM seats (DeepSeek / GPT-Luna class) the spawned scan and evaluation tasks can run on | ai.starimg.ru → account → issue a key | One chat completion returns |\n| Agent37 API key | Optional | Only if I run a reviewer instance of my own for the usefulness lane | agent37.com → sign up → create API key | Instance list returns |\n\nAlso connect the **Vercel Board CLI** (the usefulness swarm posts its lens reviews\nthere): `vercel` CLI logged in via its device flow, board access confirmed with a\nread before the lane is enabled. It is a login, not a key — if I don't want the swarm\nlane, the board still works with the swarm buttons disabled.\n\n## Step 2 — Build the Space (slug: `git-search`, name: \"Git Search\")\n\nA full-stack Space (saved state + published actions). Two boards and a query intake:\n\n**Surfaces**\n- Header: title, board stats (project count, per-category counts, last scan date,\n  shortlisted count, lane verdict counts), a **Fresh Scan** button, and the\n  **⧉ Replicate** button top-right (step 5).\n- **Query intake** at the top: one input — \"Paste a GitHub link, an owner/repo, or a\n  search topic\". Every submission returns a visible result immediately; a pasted link\n  never fails silently.\n- **Projects board**: cards newest-first, each showing repo, description, why-it-matters,\n  category, source, my flag (none | shortlist | dismissed), and one button per lane\n  with its live state: Git Analysis verdict, MAKE IT USEFUL verdict, Space Potential\n  score + verdict, SEND TO MUSE verdict, TURN INTO SPACE state.\n- **X Ideas board**: cards from X search — post text, author, linked repo if any,\n  category, my flag.\n- **Stack Wins view**: projects whose SEND TO MUSE verdict is ADOPT, TAKE-IDEAS,\n  BUILD SKILL, or EXTEND SKILL.\n- **Space Candidates view**: projects whose Space Potential verdict is SPACE_CANDIDATE\n  or SPACE_IDEA, sorted by score.\n\n**Data model**\n- `projects`: repo (owner/name), repoUrl, reportedDate, category, description, why,\n  source (daily scan | manual query | repo search | x), flag; git-analysis facts\n  (stars, forks, primaryLanguage, licenseSpdx, archived, createdAt, lastPushedAt,\n  openIssues, sizeKb, hasReadme, hasDockerfile, topics) + analysisVerdict\n  (SEND | HOLD | SKIP | NOT_FOUND) + analysisSummary; usefulVerdict + usefulSummary;\n  spaceScore + four subscores (spaceAutonomy 0–30, spaceLeverage 0–25, spaceIncome\n  0–30, spaceBuildability 0–15) + spaceVerdict (SPACE_CANDIDATE | SPACE_IDEA | WATCH |\n  NOT_A_SPACE) + spaceIdea + autonomousLoop + leverageList + incomePath +\n  spaceFirstStep; museVerdict (ADOPT | TAKE-IDEAS | BUILD SKILL | EXTEND SKILL |\n  TRIAL | SPACE | SKIP) + museSummary + overlapMap [{name, relation}]; space-build\n  state (built Space name/slug/url/notes).\n- `x_ideas`: postUrl, reportedDate, text, author, linkedRepo, category, flag.\n- One request table per lane (fresh_scans, repo_query_searches, x_searches,\n  useful_requests, space_potential_requests, muse_eval_requests, space_build_requests,\n  repo_analysis_requests): projectId where applicable, status\n  (queued | running | done | failed), requestedAt, completedAt, counts/reason.\n  A status read for a lane reconciles a dead worker task into FAILED with the reason —\n  never leave a lane spinning forever.\n- `replication_manifest` (single stored object, step 5) and `replication_kits`\n  (status, kitUrl, requestedAt, completedAt, error).\n\n**Published actions** (queue actions spawn their worker immediately, in the same call):\n- Reads: `getProjects`, `getXIdeas`, `getScanStats`, `getXStats`, `getStackWins`,\n  `getSpaceCandidates`, `getScanStatus`, `getXSearchStatus`, `getRepoQueryStatus`,\n  `getUsefulStatus`, `getSpacePotentialStatus`, `getMuseEvalStatus`,\n  `getSpaceBuildStatus`, `listUsefulQueue` (legacy read).\n- Intake/writes: `addProjects` (dedupe on repo + reportedDate), `addXIdeas` (dedupe\n  on postUrl + reportedDate), `setProjectFlag`, `setXIdeaFlag`, `submitRepoQuery`\n  (repo → create/find project + spawn git analysis; free text → spawn a repo search\n  that adds top matches, each with its own analysis queued).\n- Lanes (queue → spawn → complete): `requestFreshScan`/`completeFreshScan`,\n  `requestXSearch`/`completeXSearch`, `queueRepoAnalysis`/`completeRepoAnalysis`,\n  `queueUsefulCheck`/`completeUsefulCheck`, `queueSpacePotential`/\n  `completeSpacePotential`, `queueMuseEval`/`completeMuseEval`,\n  `queueSpaceBuild`/`completeSpaceBuild`, `completeRepoQuerySearch`.\n- Replicate (step 5): `getReplicationManifest`, `queueReplicationKit`,\n  `completeReplicationKit`, `getReplicationKitStatus`.\n\n**Lane rules the workers must follow**\n- *Fresh scan*: GitHub search on the daily criteria (new/trending repos with real\n  substance), dedupe against existing repo + date, write back inserted/skipped counts.\n- *Git analysis*: existence first — a repo or owner that 404s is NOT_FOUND, final, no\n  retry loop. Otherwise measure the facts above from the API; verdict SEND / HOLD /\n  SKIP from the measured facts.\n- *MAKE IT USEFUL*: three read-only Vercel Board lens reviews, synthesized into one\n  verdict, QA'd against the GitHub API facts before write-back.\n- *Space Potential*: score 0–100 from the four subscores — Autonomous Action Fit\n  (a repeatable job on cron/queue/webhook after at most ONE input, delivering a\n  finished result done FOR the user), Leverage (house assets it plugs into — list\n  them), Income Path (buyer named, price anchor, SIMULATED until real), Buildability\n  (license, not archived, recently pushed, simple deploy). Verdict bands: 75+\n  SPACE_CANDIDATE, 55+ SPACE_IDEA, 35+ WATCH, else NOT_A_SPACE.\n- *SEND TO MUSE*: my own stack evaluation — what the repo actually is (measured),\n  a mandatory overlap map against my existing skills/connectors/banked rules\n  (duplicates | extends | conflicts | covers), exactly one verdict, the concrete\n  value if taken, and cost/risk. For BUILD SKILL / EXTEND SKILL include a skill\n  draft seed (name, the rules it would carry, its boundary line).\n- *TURN INTO SPACE*: only on my tap on that project; builds the Space from the\n  project's Space Potential evaluation and writes back its name/slug/link after a\n  live verification that the built Space answers.\n- *X search*: Grok `x_search` on the topic, every found post verified via\n  `fxtwitter_post_reader` before `addXIdeas`; unverifiable posts are dropped, not\n  guessed at.\n\n## Step 3 — Executor definitions (so the copy is not dead)\n\n- Every queue action spawns its worker task immediately (the pattern above) — there\n  is no standing executor cron for the lanes, and none may be promised in its place.\n- Create ONE cron: **daily fresh scan** — once a day it invokes `requestFreshScan`\n  on this Space so the board never goes stale; if a scan is already queued/running\n  the action returns that request instead of duplicating.\n- The kit lane (step 5) uses the same spawn pattern: `queueReplicationKit` spawns\n  the assembly task; no separate kit cron.\n\n## Step 4 — The Replicate button (so my copy can be shared onward)\n\n- Header top-right: **⧉ Replicate** button opening a panel that renders ONLY from\n  the stored `replication_manifest` (this Space's skills core/supporting, its key\n  rows by name, actions, schema summary, crons, executor note, privateDataExcluded:\n  true). If no manifest exists, the panel says \"Replication kit being prepared\" and\n  queues a manifest build — it never guesses skills or keys.\n- Panel actions: **Copy Build Prompt** (copies this prompt) and\n  **Give to Muse — here.now link**.\n- \"Give to Muse — here.now link\" calls `queueReplicationKit`, which records a kit\n  job AND spawns the assembly task. The assembler (running the `replicate_space`\n  skill) assembles the kit zip (README, this BUILD-PROMPT, skills/, KEYS checklist —\n  names only, SCHEMA, executor/cron definitions, screenshots/), captures REAL\n  screenshots of this Space first (home, each main board/flow, a result view — no\n  private data), publishes ONE here.now multi-file site (index page presenting the\n  kit with a screenshots gallery, the recipient steps, this build prompt with a Copy\n  button, a ~24h expiry note, and the kit zip hosted alongside, linked relatively;\n  zip ships FLAT, no wrapping folder), verifies page 200 + zip 200 from the page's\n  own URL + every screenshot 200, then writes back via `completeReplicationKit`\n  with the **page URL only**.\n- `completeReplicationKit` enforces this server-side: it REJECTS any kitUrl that is\n  a .zip URL, a local file path, or not an https here.now page URL. The panel shows\n  the returned page URL as a copyable link. Never a \"Download Kit\" button, never a\n  direct zip link.\n\n## Step 5 — Verification (one live proof per lane, then report)\n\nBefore you call this done, prove each lane once and show me the evidence:\n1. Fresh Scan returns inserted/skipped counts and new cards appear.\n2. Pasting a real GitHub URL creates its project and its git analysis completes\n   with measured facts; pasting a nonexistent repo returns NOT_FOUND.\n3. A free-text query adds matching projects, each with an analysis queued.\n4. MAKE IT USEFUL, Space Potential, and SEND TO MUSE each complete on one project\n   with their verdicts written back (SEND TO MUSE includes its overlap map).\n5. X search with a topic adds verified ideas only.\n6. The daily scan cron exists and names this Space.\n7. The Replicate panel renders from the stored manifest, Copy Build Prompt copies\n   this prompt, and `queueReplicationKit` + `completeReplicationKit` round-trip:\n   a page URL is accepted, a .zip URL is rejected.\n\nThen give me a short setup report: what was built, which keys are connected and\nverified, which lanes are proven, and anything still Unverified. Nothing in this\nbuild publishes, sends, or spends on my behalf — if a step seems to need that, stop\nand ask me.\n";
