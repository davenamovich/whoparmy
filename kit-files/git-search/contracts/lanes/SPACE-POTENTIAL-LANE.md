# Git Search — Space Potential Lane (Dave's order 2026-11-22)

Dave: "add a element of Git Search that looks for gits that would make great Spaces for autonomous actions and leverage our resources and can generate income"

## Purpose
Git Search already finds useful repos and sends the best to the Board swarm (MAKE IT USEFUL). This lane answers a different question:

**Could this repo become a Muse Space that runs itself, plugs into what we already own, and makes money?**

A repo can be useful but NOT a Space. This lane separates the two.

## The Space pattern it must fit (proven in WhatsApp Bot / Senior Directory / Git Search itself)
- Space = UI + queue + write-back. The Space queues a job, Muse executes live through its own connectors (keys never enter the Space), writes the result back.
- **No-typing rule:** at most ONE input (a URL, or name + city, or trade + city). The agent populates everything else live.
- **Build standard:** AUTONOMOUS solution with real AI baked in — real inference-backed actions inside the product, no template generators. Recurring work runs itself via scheduled refresh / queue.
- **Factories rule:** a good Space candidate can later become a Whop Army agent (member's own Muse, bridge pattern) or a lead magnet. Spaces themselves are NOT shared with users.

## Scoring — Space Potential Score 0–100

### 1. Autonomous Action Fit — 0–30
- 25–30: Has a clear repeatable job that runs on cron / queue / webhook with no human in the loop after ONE input. Output is a finished result done FOR the user.
- 15–24: Mostly automatable, 1 manual approval gate (which is fine — Dave's approval gates stay).
- 5–14: Needs frequent human operation / form-filling.
- 0–4: Library / CLI only, no autonomous loop.

### 2. Leverage Our Resources — 0–25
Count distinct house assets it plugs into (4 points each, cap 25):
P&R MCP (content engine, 19 tools) · Agent37 workforce/renderer · Fish Audio (locked voices) · Whop / Whop Army (front door, $20 prompt, plans) · Starimg / DeepSeek-Luna (near-free tokens) · Upload-Post (posting) · Exa / Places (live research) · Cloudflare / Railway (deploy) · Kaggle GPU (30h/wk) · Telegram / WhatsApp intake · HyperFrames / video engine · Mnemos (memory) · Bankr / rotator inventory
- Bonus: replaces a paid tool we already pay for, or makes an existing asset more valuable.

### 3. Income Path — 0–30
Buyer must be named — default buyer is SMB owners (Dave's marketing target, 2026-11-16).
- 25–30: Clear paid path with price anchor: Whop plan ($29/79/199), $20 Idea-to-App prompt, auction rotator spot, per-use credits (1 credit = $0.01/call, $0.25/render without own renderer), lead magnet → paid factory/agent, affiliate offer with saved link, or direct SaaS fee. Who pays + why is obvious.
- 15–24: Plausible income (lead gen, affiliate, cost saving → margin) but buyer/price needs testing.
- 5–14: Indirect only (audience, traffic) with no direct charge.
- 0–4: No income path. Free tool with no wrapper business.
All money claims stay honest: SIMULATED until real payments exist; never invent commission figures (Go E1U unknown, Temu $12 unverified, Whop referral never quoted).

### 4. Space Buildability — 0–15
- License allows reuse/commercial wrapper, not archived, pushed recently, README + deploy path (Docker / simple stack), doesn't need heavy new infra or a new paid API we don't have.
- 0 if license blocks it or it needs hardware / enterprise sales cycle.

## Verdicts
- **75–100 — 🚀 SPACE CANDIDATE:** build brief ready. Show the Space idea + first build step.
- **55–74 — 💡 SPACE IDEA:** take the idea / adapt it; not a direct build.
- **35–54 — 👀 WATCH:** leverage exists, income or autonomy weak.
- **0–34 — NOT A SPACE:** may still be useful as a tool/library — stays in the normal MAKE IT USEFUL lane.

## Every evaluation must output
- `spaceScore` (0–100) + subscores (autonomy / leverage / income / buildability)
- `spaceVerdict` (SPACE_CANDIDATE | SPACE_IDEA | WATCH | NOT_A_SPACE)
- `spaceIdea` — one sentence: "For [SMB type], a Space that takes [ONE input] and autonomously [does the job] and delivers [finished result]."
- `autonomousLoop` — what runs by itself, on what trigger (cron / queue / webhook), and where Dave's approval gate sits
- `leverageList` — the house assets it uses
- `incomePath` — buyer, what they pay for, price anchor (or "Unverified" if terms unknown)
- `firstBuildStep` — the smallest real proof build

## Where it lives in Git Search
- Every project card gets a Space Potential badge + score (or "Not evaluated").
- A dedicated **🚀 Space Candidates** filter/tab showing only SPACE_CANDIDATE + SPACE_IDEA, sorted by score.
- A **✦ SPACE POTENTIAL** button on each card (next to MAKE IT USEFUL) that queues the evaluation; the spawned task measures the repo + applies this rubric and writes back via a new complete action.
- Git Analysis (the SEND/HOLD/SKIP gate) also flags likely Space candidates so the daily scan and X lane surface them without Dave hunting.
- Stats strip gains: Space Candidates count + highest score.

## TURN INTO SPACE button (Dave, 2026-11-22, added same build)
- Prominent 🏗️ TURN INTO SPACE button on every card (primary on SPACE_CANDIDATE / SPACE_IDEA + in the Candidates tab). One click, no form — the click IS Dave's approval for that specific build (same as SMB Factory BUILD IT).
- Actions: queueSpaceBuild {projectId} spawns a background build task with repo + spaceIdea + autonomousLoop + leverageList + incomePath + firstBuildStep; completeSpaceBuild writes back name/slug/url/notes. States: none → queued/building (pipeline strip Queued → Designing → Building → AI verification → Done) → done (✅ SPACE BUILT + open link) / failed (retry).
- Build standard: autonomous, real AI baked in, ONE input, queue + write-back, keys never in the Space, live AI verification gate before done. If no evaluation yet, the build task derives the concept from the repo + this rubric first — never dead-ends.
