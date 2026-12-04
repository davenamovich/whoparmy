// Actions for Git Search — the home board for Dave's daily GitHub scan.
//
// The daily scan job (external, scheduled ~09:54 ET) writes each morning's
// finds through `addProjects`. Dave triages from the UI via `setProjectFlag`.
// The MAKE IT USEFUL flow goes to the swarm: the UI calls
// `queueUsefulCheck`, which records a row in `useful_requests` and spawns a
// background orchestrator task. That task runs a Vercel Board swarm — three
// read-only lens reviews of the repo (practical fit, deploy & upkeep,
// risks & alternatives), one board task per lens — reads the completed
// threads back, synthesizes one verdict, and writes it back with
// `completeUsefulCheck`. (`listUsefulQueue` remains as a legacy read for
// any external executor.) The Scan Now button calls
// `requestFreshScan`, which records a row in `scan_requests` and spawns a
// background agent task that runs the same scan criteria, writes finds back
// through `addProjects`, and closes the request out via `completeFreshScan`.
// This app never calls GitHub itself. The X Ideas tab mirrors the same
// pattern for X: `requestXSearch` records a row in `x_search_requests` and
// spawns a task that searches X via Grok Build x_search, verifies posts via
// FxTwitter, writes ideas back through `addXIdeas`, and closes out via
// `completeXSearch`. This app never calls X or Grok itself either. The Space
// Potential lane mirrors the git-analysis pattern: `queueSpacePotential`
// spawns an evaluation task that measures the repo and applies the Space
// Potential rubric (autonomy / leverage / income / buildability), writing
// back via `completeSpacePotential`; `getSpaceCandidates` lists the
// SPACE_CANDIDATE / SPACE_IDEA projects by score. The TURN INTO SPACE button
// (`queueSpaceBuild`) is Dave's approval tap for one specific build: it
// spawns a build task that creates the real Space to the autonomous build
// standard, passes a live AI verification gate, and writes the built Space's
// name/slug/link back via `completeSpaceBuild`. The SEND TO MUSE lane
// (`queueMuseEval`) mirrors the same pattern: it spawns a Muse evaluation
// task that measures the repo, maps it against the house stack (custom
// skills, connectors, banked TAKE-IDEAS rules, MEMORY.md decisions), and
// writes back one stack verdict (ADOPT / TAKE-IDEAS / BUILD SKILL /
// EXTEND SKILL / TRIAL / SPACE / SKIP) with the overlap map, value, risk,
// and any skill draft seed via `completeMuseEval`. `getStackWins` lists
// the ADOPT / TAKE-IDEAS / BUILD SKILL / EXTEND SKILL projects. The
// REPLICATE lane (`queueReplicationKit`) mirrors the same spawn pattern
// for kit sharing: it spawns an assembly task that captures real
// screenshots, publishes ONE here.now handoff page, and writes the page
// URL back via `completeReplicationKit` (which rejects zip URLs and local
// paths server-side); the ⧉ Replicate panel renders only from the stored
// manifest served by `getReplicationManifest`. The SEND GIT SEARCH lane
// (`queueGitSearchDispatch`) is the header's ⤴ SEND TO MUSE button: one
// tap dispatches a set of board projects (shortlist / Space Candidates /
// Stack Wins / whole board) to Muse — or to Joe as the alternative
// target — as a background task that works the set and writes back what
// got done via `completeGitSearchDispatch`. The X IDEA LANES mirror the
// three project lanes for X ideas (Dave's order 2026-11-30): `queueXMuseEval`
// spawns a Muse stack evaluation of the idea (verdict + overlap map via
// `completeXMuseEval`), `queueXSpaceBuild` is Dave's approval tap to CREATE
// A SPACE from the idea (build result via `completeXSpaceBuild`), and
// `queueXBoard` sends the idea to the Vercel Board swarm for a three-lens
// review (verdict via `completeXBoard`). The AUTO-ANALYSE pipeline (Dave's
// order 2026-12-02) chains the gates with no manual taps: `addProjects`
// auto-queues git analysis for every inserted project, a SEND/HOLD
// analysis auto-queues the SEND TO MUSE stack eval from
// `completeRepoAnalysis`, and `addXIdeas` auto-queues the stack eval for
// every inserted X idea. `autoAnalyzeBoard` drains the remaining backlog
// in capped batches, `getAutoStatus` reports the funnel, and
// `getProjects` / `getXIdeas` accept `winnersOnly` so the board defaults
// to showing only stack winners (ADOPT / TAKE-IDEAS / BUILD SKILL /
// EXTEND SKILL) plus rows still moving through the pipeline.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";
import { REPLICATION_BUILD_PROMPT, REPLICATION_MANIFEST } from "./replication";

const categoryEnum = z.enum(schema.CATEGORIES);
const difficultyEnum = z.enum(["Easy", "Medium", "Hard"]);
const flagEnum = z.enum(["none", "shortlist", "dismissed"]);
const usefulStatusEnum = z.enum(["none", "QUEUED", "DONE", "FAILED"]);
const analysisStatusEnum = z.enum(["none", "queued", "running", "done", "failed"]);
const analysisVerdictEnum = z.enum(["SEND", "HOLD", "SKIP", "NOT_FOUND"]);
const spaceStatusEnum = z.enum(["none", "queued", "done", "failed"]);
const spaceVerdictEnum = z.enum(["SPACE_CANDIDATE", "SPACE_IDEA", "WATCH", "NOT_A_SPACE"]);
const museEvalStatusEnum = z.enum(["none", "queued", "done", "failed"]);
const museVerdictEnum = z.enum(["ADOPT", "TAKE-IDEAS", "BUILD SKILL", "EXTEND SKILL", "TRIAL", "SPACE", "SKIP"]);
const museOverlapRelationEnum = z.enum(["duplicates", "extends", "conflicts", "covers"]);
const integrateStatusEnum = z.enum(["none", "queued", "running", "done", "failed"]);
const integrateModeEnum = z.enum(["auto", "steal", "take-ideas", "build-skill", "extend-skill", "adopt", "trial"]);

const museOverlapEntryShape = z.object({
  name: z.string().max(200),
  relation: museOverlapRelationEnum,
});
type MuseOverlapEntry = z.infer<typeof museOverlapEntryShape>;

const museSkillSeedShape = z.object({
  name: z.string().max(120),
  rules: z.array(z.string().max(400)).max(10),
  evidence: z.string().max(1200),
  boundary: z.string().max(600),
});
type MuseSkillSeed = z.infer<typeof museSkillSeedShape>;

function parseMuseOverlap(raw: string): MuseOverlapEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: MuseOverlapEntry[] = [];
    for (const item of parsed) {
      const checked = museOverlapEntryShape.safeParse(item);
      if (checked.success) out.push(checked.data);
    }
    return out;
  } catch {
    return [];
  }
}

function parseIntegrateArtifacts(raw: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === "string");
  } catch {
    return [];
  }
}

function integrateModeForVerdict(verdict: string | null): z.infer<typeof integrateModeEnum> {
  switch (verdict) {
    case "ADOPT": return "adopt";
    case "TAKE-IDEAS": return "take-ideas";
    case "BUILD SKILL": return "build-skill";
    case "EXTEND SKILL": return "extend-skill";
    case "TRIAL": return "trial";
    default: return "steal";
  }
}

function parseMuseSkillSeed(raw: string): MuseSkillSeed | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    const checked = museSkillSeedShape.safeParse(parsed);
    return checked.success ? checked.data : null;
  } catch {
    return null;
  }
}

function spaceVerdictForScore(score: number): z.infer<typeof spaceVerdictEnum> {
  if (score >= 75) return "SPACE_CANDIDATE";
  if (score >= 55) return "SPACE_IDEA";
  if (score >= 35) return "WATCH";
  return "NOT_A_SPACE";
}

function parseLeverageList(raw: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === "string");
  } catch {
    return [];
  }
}

const analysisFactsShape = z.object({
  stars: z.union([z.number(), z.literal("unavailable")]).optional(),
  forks: z.union([z.number(), z.literal("unavailable")]).optional(),
  language: z.string().optional(),
  license: z.string().optional(),
  archived: z.union([z.boolean(), z.literal("unavailable")]).optional(),
  createdAt: z.string().optional(),
  lastPushedAt: z.string().optional(),
  openIssues: z.union([z.number(), z.literal("unavailable")]).optional(),
  sizeKb: z.union([z.number(), z.literal("unavailable")]).optional(),
  hasDescription: z.union([z.boolean(), z.literal("unavailable")]).optional(),
  hasReadme: z.union([z.boolean(), z.literal("unavailable")]).optional(),
  hasDockerfile: z.union([z.boolean(), z.literal("unavailable")]).optional(),
  hasDockerCompose: z.union([z.boolean(), z.literal("unavailable")]).optional(),
  topics: z.union([z.array(z.string()), z.literal("unavailable")]).optional(),
});

const projectShape = z.object({
  id: z.number(),
  repo: z.string(),
  url: z.string(),
  description: z.string(),
  category: categoryEnum,
  updatedDate: z.string(),
  license: z.string(),
  deployDifficulty: difficultyEnum,
  deployNote: z.string(),
  why: z.string(),
  watchOuts: z.string(),
  stars: z.number(),
  reportedDate: z.string(),
  isUpdate: z.boolean(),
  flag: flagEnum,
  usefulStatus: usefulStatusEnum,
  usefulSummary: z.string(),
  usefulBriefUrl: z.string(),
  usefulBoardRef: z.string(),
  usefulUpdatedAt: z.string().nullable(),
  analysisStatus: analysisStatusEnum,
  analysisVerdict: analysisVerdictEnum.nullable(),
  analysisSummary: z.string(),
  analysisFacts: z.string(),
  analysedAt: z.string().nullable(),
  source: z.string(),
  spaceScore: z.number().nullable(),
  spaceAutonomy: z.number().nullable(),
  spaceLeverage: z.number().nullable(),
  spaceIncome: z.number().nullable(),
  spaceBuildability: z.number().nullable(),
  spaceVerdict: spaceVerdictEnum.nullable(),
  spaceIdea: z.string(),
  autonomousLoop: z.string(),
  spaceLeverageList: z.array(z.string()),
  incomePath: z.string(),
  spaceFirstStep: z.string(),
  spaceStatus: spaceStatusEnum,
  spaceEvaluatedAt: z.string().nullable(),
  spaceBuildStatus: z.enum(["none", "queued", "building", "done", "failed"]),
  spaceBuildName: z.string(),
  spaceBuildSlug: z.string(),
  spaceBuildUrl: z.string(),
  spaceBuildNotes: z.string(),
  spaceBuildRequestedAt: z.string().nullable(),
  spaceBuildCompletedAt: z.string().nullable(),
  museEvalStatus: museEvalStatusEnum,
  museVerdict: museVerdictEnum.nullable(),
  museSummary: z.string(),
  museOverlap: z.array(museOverlapEntryShape),
  museValue: z.string(),
  museRisk: z.string(),
  museSkillSeed: museSkillSeedShape.nullable(),
  museEvaluatedAt: z.string().nullable(),
  integrateStatus: integrateStatusEnum,
  integrateMode: integrateModeEnum.nullable(),
  integrateSummary: z.string(),
  integrateArtifacts: z.array(z.string()),
  integrateRequestedAt: z.string().nullable(),
  integrateCompletedAt: z.string().nullable(),
});

type ProjectRow = typeof schema.projects.$inferSelect;
type ProjectOut = z.infer<typeof projectShape>;

function toProject(row: ProjectRow): ProjectOut {
  return {
    id: row.id,
    repo: row.repo,
    url: row.url,
    description: row.description,
    category: row.category,
    updatedDate: row.updatedDate,
    license: row.license,
    deployDifficulty: row.deployDifficulty,
    deployNote: row.deployNote,
    why: row.why,
    watchOuts: row.watchOuts,
    stars: row.stars,
    reportedDate: row.reportedDate,
    isUpdate: row.isUpdate,
    flag: row.flag,
    usefulStatus: row.usefulStatus,
    usefulSummary: row.usefulSummary,
    usefulBriefUrl: row.usefulBriefUrl,
    usefulBoardRef: row.usefulBoardRef,
    usefulUpdatedAt: row.usefulUpdatedAt,
    analysisStatus: row.analysisStatus,
    analysisVerdict: row.analysisVerdict,
    analysisSummary: row.analysisSummary,
    analysisFacts: row.analysisFacts,
    analysedAt: row.analysedAt,
    source: row.source,
    spaceScore: row.spaceScore,
    spaceAutonomy: row.spaceAutonomy,
    spaceLeverage: row.spaceLeverage,
    spaceIncome: row.spaceIncome,
    spaceBuildability: row.spaceBuildability,
    spaceVerdict: row.spaceVerdict,
    spaceIdea: row.spaceIdea,
    autonomousLoop: row.autonomousLoop,
    spaceLeverageList: parseLeverageList(row.spaceLeverageList),
    incomePath: row.incomePath,
    spaceFirstStep: row.spaceFirstStep,
    spaceStatus: row.spaceStatus,
    spaceEvaluatedAt: row.spaceEvaluatedAt,
    spaceBuildStatus: row.spaceBuildStatus,
    spaceBuildName: row.spaceBuildName,
    spaceBuildSlug: row.spaceBuildSlug,
    spaceBuildUrl: row.spaceBuildUrl,
    spaceBuildNotes: row.spaceBuildNotes,
    spaceBuildRequestedAt: row.spaceBuildRequestedAt,
    spaceBuildCompletedAt: row.spaceBuildCompletedAt,
    museEvalStatus: row.museEvalStatus,
    museVerdict: row.museVerdict,
    museSummary: row.museSummary,
    museOverlap: parseMuseOverlap(row.museOverlap),
    museValue: row.museValue,
    museRisk: row.museRisk,
    museSkillSeed: parseMuseSkillSeed(row.museSkillSeed),
    museEvaluatedAt: row.museEvaluatedAt,
    integrateStatus: row.integrateStatus,
    integrateMode: row.integrateMode,
    integrateSummary: row.integrateSummary,
    integrateArtifacts: parseIntegrateArtifacts(row.integrateArtifacts),
    integrateRequestedAt: row.integrateRequestedAt,
    integrateCompletedAt: row.integrateCompletedAt,
  };
}

function todayInNY(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function parseRepoQuery(raw: string): { kind: "repo"; owner: string; repoName: string; full: string } | { kind: "search"; query: string } {
  const q = raw.trim();
  // Full GitHub URL (with or without scheme, trailing path ok)
  const urlMatch = q.match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i);
  if (urlMatch && urlMatch[1] && urlMatch[2]) {
    const owner = urlMatch[1];
    const repoName = urlMatch[2].replace(/\.git$/i, "");
    return { kind: "repo", owner, repoName, full: `${owner}/${repoName}` };
  }
  const shortMatch = q.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (shortMatch && shortMatch[1] && shortMatch[2]) {
    const owner = shortMatch[1];
    const repoName = shortMatch[2].replace(/\.git$/i, "");
    return { kind: "repo", owner, repoName, full: `${owner}/${repoName}` };
  }
  return { kind: "search", query: q };
}

async function loadProject(ctx: Ctx, id: number): Promise<ProjectOut> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.projects)
    .where(eq(schema.projects.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) {
    throw new Error(`project ${id} not found`);
  }
  return toProject(row);
}

// --- Auto-analyse pipeline (Dave's order 2026-12-02) ------------------------
//
// "Auto run analyze and only show winners that help our stack": every new
// find runs the full chain with no manual taps —
//   git analysis → (verdict SEND or HOLD) → SEND TO MUSE stack eval →
//   winner iff the Muse verdict is ADOPT / TAKE-IDEAS / BUILD SKILL /
//   EXTEND SKILL (the same set as the Stack Wins tab).
// SKIP / NOT_FOUND analyses are dead ends (no stack eval — nothing to win).
// The chain is driven from the write-backs themselves: `addProjects` /
// `addXIdeas` queue the first step for every inserted row, and
// `completeRepoAnalysis` queues the stack eval the moment a repo passes
// the gate. `autoAnalyzeBoard` drains whatever backlog is left (rows that
// predates the pipeline, failed dispatches, rows past the per-insert cap)
// in capped batches; the board calls it on load and whenever the in-flight
// count drains to zero, so the pipeline progresses on its own. INTEGRATE
// is NOT part of the chain — it stays Dave's per-item tap.

const STACK_WIN_VERDICTS = new Set(["ADOPT", "TAKE-IDEAS", "BUILD SKILL", "EXTEND SKILL"]);
// How many first-step dispatches one insert call starts immediately; the
// rest stay "none" and the board sweep picks them up in batches.
const AUTO_DISPATCH_CAP = 10;
// How many pipeline steps one autoAnalyzeBoard sweep starts at most.
const AUTO_SWEEP_CAP = 12;

function isStackWinner(row: { museEvalStatus: string; museVerdict: string | null }): boolean {
  return row.museEvalStatus === "done" && row.museVerdict !== null && STACK_WIN_VERDICTS.has(row.museVerdict);
}

// A project still moving through the auto pipeline: waiting for analysis,
// being analysed, waiting for its stack eval, or being evaluated. These
// stay visible in Winners-only mode so Dave can watch the funnel work;
// everything decided-and-not-a-winner is what Winners-only hides.
function projectInPipeline(row: ProjectRow): boolean {
  if (row.flag === "dismissed") return false;
  if (row.analysisStatus === "queued" || row.analysisStatus === "running") return true;
  if (row.museEvalStatus === "queued") return true;
  // Never analysed, or a failed step the sweep will retry — still in play.
  if (row.analysisStatus === "none" || row.analysisStatus === "failed") return true;
  if (
    row.analysisStatus === "done" &&
    (row.analysisVerdict === "SEND" || row.analysisVerdict === "HOLD") &&
    (row.museEvalStatus === "none" || row.museEvalStatus === "failed")
  ) return true;
  return false;
}

function xIdeaInPipeline(row: XIdeaRow): boolean {
  if (row.flag === "dismissed") return false;
  return row.museEvalStatus === "none" || row.museEvalStatus === "queued" || row.museEvalStatus === "failed";
}

const autoStatusShape = z.object({
  awaitingAnalysis: z.number(),
  analysing: z.number(),
  awaitingStackEval: z.number(),
  evaluating: z.number(),
  winners: z.number(),
  filteredOut: z.number(),
  xAwaitingEval: z.number(),
  xEvaluating: z.number(),
  xWinners: z.number(),
  xFilteredOut: z.number(),
});
type AutoStatusOut = z.infer<typeof autoStatusShape>;

async function computeAutoStatus(ctx: Ctx): Promise<AutoStatusOut> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.projects);
  let awaitingAnalysis = 0;
  let analysing = 0;
  let awaitingStackEval = 0;
  let evaluating = 0;
  let winners = 0;
  let filteredOut = 0;
  for (const row of rows) {
    if (row.flag === "dismissed") continue;
    if (isStackWinner(row)) { winners += 1; continue; }
    // Failed steps count as awaiting — the sweep retries them.
    if (row.analysisStatus === "none" || row.analysisStatus === "failed") { awaitingAnalysis += 1; continue; }
    if (row.analysisStatus === "queued" || row.analysisStatus === "running") { analysing += 1; continue; }
    if (row.museEvalStatus === "queued") { evaluating += 1; continue; }
    if (
      row.analysisStatus === "done" &&
      (row.analysisVerdict === "SEND" || row.analysisVerdict === "HOLD") &&
      (row.museEvalStatus === "none" || row.museEvalStatus === "failed")
    ) { awaitingStackEval += 1; continue; }
    // Decided and not a winner (analysis SKIP/NOT_FOUND, stack SKIP /
    // TRIAL / SPACE) — hidden by the Winners-only view.
    filteredOut += 1;
  }
  const ideas = await db.select().from(schema.xIdeas);
  let xAwaitingEval = 0;
  let xEvaluating = 0;
  let xWinners = 0;
  let xFilteredOut = 0;
  for (const row of ideas) {
    if (row.flag === "dismissed") continue;
    if (isStackWinner(row)) { xWinners += 1; continue; }
    if (row.museEvalStatus === "none" || row.museEvalStatus === "failed") { xAwaitingEval += 1; continue; }
    if (row.museEvalStatus === "queued") { xEvaluating += 1; continue; }
    xFilteredOut += 1;
  }
  return {
    awaitingAnalysis,
    analysing,
    awaitingStackEval,
    evaluating,
    winners,
    filteredOut,
    xAwaitingEval,
    xEvaluating,
    xWinners,
    xFilteredOut,
  };
}

// One sweep of the pipeline: start the next step for backlog rows, newest
// first, capped so a single call never spawns a storm of tasks. Projects
// whose analysis already passed the gate go straight to the stack eval;
// unanalysed projects get their analysis; X ideas get their stack eval.
// Failed steps are retried here too (a failed analysis/eval is backlog,
// not a verdict). Returns how many steps were started per lane.
async function runAutoSweep(ctx: Ctx, cap: number): Promise<{ analysisQueued: number; museQueued: number; xMuseQueued: number }> {
  const db = ctx.db<typeof schema>();
  let budget = Math.max(1, Math.min(cap, 25));
  let analysisQueued = 0;
  let museQueued = 0;
  let xMuseQueued = 0;
  const rows = await db
    .select()
    .from(schema.projects)
    .orderBy(desc(schema.projects.reportedDate), desc(schema.projects.id));
  // Stage 2 first: repos already past the gate are closest to a verdict.
  for (const row of rows) {
    if (budget <= 0) break;
    if (row.flag === "dismissed") continue;
    if (
      row.analysisStatus === "done" &&
      (row.analysisVerdict === "SEND" || row.analysisVerdict === "HOLD") &&
      (row.museEvalStatus === "none" || row.museEvalStatus === "failed")
    ) {
      await dispatchMuseEval(ctx, row.id);
      museQueued += 1;
      budget -= 1;
    }
  }
  // Stage 1: everything never analysed (or whose analysis failed).
  for (const row of rows) {
    if (budget <= 0) break;
    if (row.flag === "dismissed") continue;
    if (row.analysisStatus === "none" || row.analysisStatus === "failed") {
      await dispatchAnalysis(ctx, row.id);
      analysisQueued += 1;
      budget -= 1;
    }
  }
  // X ideas: the stack eval is their only gate.
  const ideas = await db
    .select()
    .from(schema.xIdeas)
    .orderBy(desc(schema.xIdeas.reportedDate), desc(schema.xIdeas.id));
  for (const row of ideas) {
    if (budget <= 0) break;
    if (row.flag === "dismissed") continue;
    if (row.museEvalStatus === "none" || row.museEvalStatus === "failed") {
      await dispatchXMuseEval(ctx, row.id);
      xMuseQueued += 1;
      budget -= 1;
    }
  }
  if (analysisQueued + museQueued + xMuseQueued > 0) ctx.invalidateQueries();
  return { analysisQueued, museQueued, xMuseQueued };
}

// --- Fresh scans (the board's "Scan Now" button) ---------------------------

const scanStatusShape = z.object({
  status: z.enum(["none", "QUEUED", "RUNNING", "DONE", "FAILED"]),
  requestedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  inserted: z.number().nullable(),
  skipped: z.number().nullable(),
  error: z.string(),
  lastReportedDate: z.string().nullable(),
});

type ScanRequestRow = typeof schema.scanRequests.$inferSelect;
type ScanStatusOut = z.infer<typeof scanStatusShape>;

async function lastReportedDate(ctx: Ctx): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({ reportedDate: schema.projects.reportedDate })
    .from(schema.projects);
  let latest: string | null = null;
  for (const row of rows) {
    if (latest === null || row.reportedDate > latest) {
      latest = row.reportedDate;
    }
  }
  return latest;
}

async function latestScanRequest(ctx: Ctx): Promise<ScanRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.scanRequests)
    .orderBy(desc(schema.scanRequests.id))
    .limit(1);
  return rows[0] ?? null;
}

function toScanStatus(
  row: ScanRequestRow | null,
  lastDate: string | null,
): ScanStatusOut {
  if (!row) {
    return {
      status: "none",
      requestedAt: null,
      completedAt: null,
      inserted: null,
      skipped: null,
      error: "",
      lastReportedDate: lastDate,
    };
  }
  return {
    status: row.status,
    requestedAt: row.requestedAt,
    completedAt: row.completedAt,
    inserted: row.inserted,
    skipped: row.skipped,
    error: row.error,
    lastReportedDate: lastDate,
  };
}

// If the spawned scan task died without calling completeFreshScan, the agent
// runtime's task status says so — fold that into the stored row so the board
// never shows a scan "running" forever.
async function reconcileScanRequest(
  ctx: Ctx,
  row: ScanRequestRow,
): Promise<ScanRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try {
    task = await ctx.agent.status(row.taskId);
  } catch {
    return row;
  }
  let failure: string | null = null;
  if (task.status === "failed") {
    failure =
      task.failureReason ??
      "The scan task failed before it could report back.";
  } else if (task.status === "not_found") {
    failure =
      "The scan task is no longer running, so it never reported back. Tap Scan Now to try again.";
  } else if (
    task.status === "completed" &&
    task.returnContractStatus === "unsatisfied"
  ) {
    failure =
      "The scan task finished without reporting results. Tap Scan Now to try again.";
  }
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db
    .update(schema.scanRequests)
    .set({ status: "FAILED", error: failure, completedAt })
    .where(eq(schema.scanRequests.id, row.id));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

// --- MAKE IT USEFUL swarm dispatches ----------------------------------------

const usefulStatusShape = z.object({
  status: z.enum(["none", "QUEUED", "RUNNING", "DONE", "FAILED"]),
  requestedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  boardRefs: z.string(),
  error: z.string(),
});

type UsefulRequestRow = typeof schema.usefulRequests.$inferSelect;
type UsefulStatusOut = z.infer<typeof usefulStatusShape>;

async function latestUsefulRequest(
  ctx: Ctx,
  projectId: number,
): Promise<UsefulRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.usefulRequests)
    .where(eq(schema.usefulRequests.projectId, projectId))
    .orderBy(desc(schema.usefulRequests.id))
    .limit(1);
  return rows[0] ?? null;
}

function toUsefulStatus(row: UsefulRequestRow | null): UsefulStatusOut {
  if (!row) {
    return {
      status: "none",
      requestedAt: null,
      completedAt: null,
      boardRefs: "",
      error: "",
    };
  }
  return {
    status: row.status,
    requestedAt: row.requestedAt,
    completedAt: row.completedAt,
    boardRefs: row.boardRefs,
    error: row.error,
  };
}

// Same dead-task reconciliation as fresh scans: if the spawned swarm
// orchestrator died without calling completeUsefulCheck, fold that into the
// stored rows so a project never shows "swarm is on it" forever.
async function reconcileUsefulRequest(
  ctx: Ctx,
  row: UsefulRequestRow,
): Promise<UsefulRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try {
    task = await ctx.agent.status(row.taskId);
  } catch {
    return row;
  }
  let failure: string | null = null;
  if (task.status === "failed") {
    failure =
      task.failureReason ??
      "The swarm task failed before it could report back.";
  } else if (task.status === "not_found") {
    failure =
      "The swarm task is no longer running, so it never reported back. Tap RE-CHECK to send it to the swarm again.";
  } else if (
    task.status === "completed" &&
    task.returnContractStatus === "unsatisfied"
  ) {
    failure =
      "The swarm task finished without reporting a verdict. Tap RE-CHECK to send it to the swarm again.";
  }
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db
    .update(schema.usefulRequests)
    .set({ status: "FAILED", error: failure, completedAt })
    .where(eq(schema.usefulRequests.id, row.id));
  await db
    .update(schema.projects)
    .set({
      usefulStatus: "FAILED",
      usefulSummary: failure,
      usefulUpdatedAt: completedAt,
    })
    .where(eq(schema.projects.id, row.projectId));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

// --- Git analysis (triage gate before the Board swarm) ---------------------

type AnalysisRequestRow = typeof schema.repoAnalysisRequests.$inferSelect;

async function latestAnalysisRequest(ctx: Ctx, projectId: number): Promise<AnalysisRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.repoAnalysisRequests).where(eq(schema.repoAnalysisRequests.projectId, projectId)).orderBy(desc(schema.repoAnalysisRequests.id)).limit(1);
  return rows[0] ?? null;
}

async function reconcileAnalysisRequest(ctx: Ctx, row: AnalysisRequestRow): Promise<AnalysisRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try { task = await ctx.agent.status(row.taskId); } catch { return row; }
  let failure: string | null = null;
  if (task.status === "failed") failure = task.failureReason ?? "The analysis task failed before it could report back.";
  else if (task.status === "not_found") failure = "The analysis task is no longer running, so it never reported back. Tap Analyse to try again.";
  else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") failure = "The analysis task finished without reporting a verdict. Tap Analyse to try again.";
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db.update(schema.repoAnalysisRequests).set({ status: "FAILED", error: failure, completedAt }).where(eq(schema.repoAnalysisRequests.id, row.id));
  await db.update(schema.projects).set({ analysisStatus: "failed", analysisSummary: failure, analysedAt: completedAt }).where(eq(schema.projects.id, row.projectId));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

async function dispatchAnalysis(ctx: Ctx, projectId: number): Promise<ProjectOut> {
  const db = ctx.db<typeof schema>();
  const current = await loadProject(ctx, projectId);
  if (current.analysisStatus === "queued" || current.analysisStatus === "running") {
    const openRaw = await latestAnalysisRequest(ctx, projectId);
    const open = openRaw ? await reconcileAnalysisRequest(ctx, openRaw) : null;
    if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
      return await loadProject(ctx, projectId);
    }
  }
  const requestedAt = new Date().toISOString();
  await db.update(schema.projects).set({ analysisStatus: "queued", analysisSummary: "", analysedAt: null }).where(eq(schema.projects.id, projectId));
  await db.insert(schema.repoAnalysisRequests).values({ projectId, status: "QUEUED", requestedAt });
  const requestRow = await latestAnalysisRequest(ctx, projectId);
  if (!requestRow) throw new Error("could not record the analysis request");
  const p = current;
  const message = [
    `Analyse one GitHub repo for the Git Search board (analysis request #${requestRow.id}, project #${p.id}). This is the triage gate BEFORE the Board swarm — you measure facts and decide a verdict; you do NOT send anything to the Board.`,
    ``,
    `THE REPO`,
    `- Repo: ${p.repo} — ${p.url}`,
    ``,
    `STEP 1 — EXISTENCE FIRST (do this before anything else):`,
    `- Fetch https://api.github.com/repos/${p.repo} (curl -s -w "\\n%{http_code}" or any HTTP read). If the HTTP status is 404 — repo missing OR owner/org missing, both are 404 — the verdict is final: call completeRepoAnalysis once with { projectId: ${p.id}, verdict: "NOT_FOUND", summary: "This repo doesn't exist on GitHub (404) — nothing to review.", facts: { stars: "unavailable", forks: "unavailable", language: "unavailable", license: "unavailable", archived: "unavailable", createdAt: "unavailable", lastPushedAt: "unavailable", openIssues: "unavailable", sizeKb: "unavailable", hasDescription: "unavailable", hasReadme: "unavailable", hasDockerfile: "unavailable", hasDockerCompose: "unavailable", topics: "unavailable" } } and STOP. No retry loop, no swarm.`,
    ``,
    `STEP 2 — MEASURE (only if the repo exists). Every value must come from an API response or page you read in THIS run — never estimate. If a check cannot be made, use the string "unavailable" for that fact.`,
    `- From GET https://api.github.com/repos/${p.repo}: stars = stargazers_count, forks = forks_count, language = language (or "none" if null), license = license.spdx_id (or "none" if null), archived = archived (boolean), createdAt = created_at (YYYY-MM-DD), lastPushedAt = pushed_at (YYYY-MM-DD), openIssues = open_issues_count, sizeKb = size, hasDescription = description is non-empty (boolean), topics = topics array.`,
    `- README: GET https://api.github.com/repos/${p.repo}/readme — 200 means hasReadme true, 404 means false, anything else "unavailable".`,
    `- Root files: GET https://api.github.com/repos/${p.repo}/contents/ — hasDockerfile = a file named "Dockerfile" is present, hasDockerCompose = "docker-compose.yml" or "docker-compose.yaml" is present; if the listing cannot be read, both are "unavailable".`,
    ``,
    `STEP 3 — VERDICT from the facts (exactly one):`,
    `- "SKIP" if archived is true, OR sizeKb is 0 / repo is empty, OR the repo is clearly irrelevant to Dave's stack (Plunder & Riffle MCP engine, Whoparmy, Agent37, Cloudflare, Upload-Post, Fish Audio, self-hosted tooling, AI agents, bots, automation, API gateways, free VPS tooling).`,
    `- "SEND" if it is active (lastPushedAt within roughly the last 12 months), has real substance (README present, non-trivial size, a real description, some stars/forks or clear utility), is not archived, and is plausibly useful to Dave's stack — worth the swarm's three-lens review.`,
    `- "HOLD" otherwise: a real repo, but weak, stale, or thin — parked for Dave to eyeball.`,
    `- Summary: one paragraph, plain language, naming the facts that decided it (stars, last push, archived/readme/docker, relevance). Max 900 characters.`,
    ``,
    `WRITE BACK: call completeRepoAnalysis once with { projectId: ${p.id}, verdict, summary, facts: { stars, forks, language, license, archived, createdAt, lastPushedAt, openIssues, sizeKb, hasDescription, hasReadme, hasDockerfile, hasDockerCompose, topics } }. If the GitHub API is unreachable for a reason other than 404, still call completeRepoAnalysis with verdict "HOLD" and a summary saying the measurement could not be completed and why, with unavailable facts — do not invent values.`,
  ].join("\n");
  let taskId = "";
  try {
    const spawned = await ctx.agent.spawnTask(message, { expectsAction: "completeRepoAnalysis", dedupeKey: `git-search-analysis-${requestRow.id}` });
    if (spawned.ok) taskId = spawned.taskId;
  } catch { taskId = ""; }
  if (taskId !== "") {
    await db.update(schema.repoAnalysisRequests).set({ status: "RUNNING", taskId }).where(eq(schema.repoAnalysisRequests.id, requestRow.id));
    await db.update(schema.projects).set({ analysisStatus: "running" }).where(eq(schema.projects.id, projectId));
  } else {
    const failedAt = new Date().toISOString();
    const reason = "Couldn't start the analysis — the analysis task didn't start. Tap Analyse to try again.";
    await db.update(schema.repoAnalysisRequests).set({ status: "FAILED", error: reason, completedAt: failedAt }).where(eq(schema.repoAnalysisRequests.id, requestRow.id));
    await db.update(schema.projects).set({ analysisStatus: "failed", analysisSummary: reason, analysedAt: failedAt }).where(eq(schema.projects.id, projectId));
  }
  ctx.invalidateQueries();
  return await loadProject(ctx, projectId);
}

// --- Space Potential lane (could this repo become a self-running Space?) ---

const spaceStatusShape = z.object({
  status: z.enum(["none", "QUEUED", "RUNNING", "DONE", "FAILED"]),
  requestedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  error: z.string(),
});
type SpaceStatusOut = z.infer<typeof spaceStatusShape>;

type SpaceRequestRow = typeof schema.spacePotentialRequests.$inferSelect;

async function latestSpaceRequest(ctx: Ctx, projectId: number): Promise<SpaceRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.spacePotentialRequests).where(eq(schema.spacePotentialRequests.projectId, projectId)).orderBy(desc(schema.spacePotentialRequests.id)).limit(1);
  return rows[0] ?? null;
}

function toSpaceStatus(row: SpaceRequestRow | null): SpaceStatusOut {
  if (!row) return { status: "none", requestedAt: null, completedAt: null, error: "" };
  return { status: row.status, requestedAt: row.requestedAt, completedAt: row.completedAt, error: row.error };
}

// Same dead-task reconciliation as git analysis: if the spawned evaluation
// task died without calling completeSpacePotential, fold that into the
// stored rows so a project never shows "evaluating" forever.
async function reconcileSpaceRequest(ctx: Ctx, row: SpaceRequestRow): Promise<SpaceRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try { task = await ctx.agent.status(row.taskId); } catch { return row; }
  let failure: string | null = null;
  if (task.status === "failed") failure = task.failureReason ?? "The Space Potential evaluation task failed before it could report back.";
  else if (task.status === "not_found") failure = "The evaluation task is no longer running, so it never reported back. Tap ✦ SPACE POTENTIAL to try again.";
  else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") failure = "The evaluation task finished without reporting a score. Tap ✦ SPACE POTENTIAL to try again.";
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db.update(schema.spacePotentialRequests).set({ status: "FAILED", error: failure, completedAt }).where(eq(schema.spacePotentialRequests.id, row.id));
  await db.update(schema.projects).set({ spaceStatus: "failed", spaceEvaluatedAt: completedAt }).where(eq(schema.projects.id, row.projectId));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

async function dispatchSpacePotential(ctx: Ctx, projectId: number): Promise<ProjectOut> {
  const db = ctx.db<typeof schema>();
  const current = await loadProject(ctx, projectId);
  if (current.spaceStatus === "queued") {
    const openRaw = await latestSpaceRequest(ctx, projectId);
    const open = openRaw ? await reconcileSpaceRequest(ctx, openRaw) : null;
    if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
      return await loadProject(ctx, projectId);
    }
  }
  const requestedAt = new Date().toISOString();
  await db.update(schema.projects).set({ spaceStatus: "queued" }).where(eq(schema.projects.id, projectId));
  await db.insert(schema.spacePotentialRequests).values({ projectId, status: "QUEUED", requestedAt });
  const requestRow = await latestSpaceRequest(ctx, projectId);
  if (!requestRow) throw new Error("could not record the Space Potential request");
  const p = current;
  const message = [
    `Evaluate one GitHub repo for the Git Search board's SPACE POTENTIAL lane (evaluation request #${requestRow.id}, project #${p.id}). The question is NOT "is this repo useful" — it is: could this repo become a Muse Space that runs itself, plugs into what Dave already owns, and makes money? A repo can be useful but NOT a Space. You measure facts and apply the rubric below; you do NOT build anything and you do NOT send anything to the Board.`,
    ``,
    `THE REPO`,
    `- Repo: ${p.repo} — ${p.url}`,
    `- Board description: ${p.description}`,
    `- Category: ${p.category} · Stars: ${p.stars} · License (board read): ${p.license} · Repo updated: ${p.updatedDate}`,
    ``,
    `STEP 1 — MEASURE (every fact from an API response or page you read in THIS run — never estimate; if a check cannot be made, say so in your reasoning and score that part conservatively):`,
    `- GET https://api.github.com/repos/${p.repo} — if the HTTP status is 404 the repo does not exist: call completeSpacePotential once with { projectId: ${p.id}, spaceScore: 0, spaceAutonomy: 0, spaceLeverage: 0, spaceIncome: 0, spaceBuildability: 0, spaceVerdict: "NOT_A_SPACE", spaceIdea: "", autonomousLoop: "This repo doesn't exist on GitHub (404) — nothing to evaluate.", leverageList: [], incomePath: "None — the repo doesn't exist.", spaceFirstStep: "None — pick a real repo." } and STOP.`,
    `- Otherwise read: archived, pushed_at (recency), license.spdx_id, description, topics, size, open issues; GET /readme and read what the tool actually DOES (its real job, inputs, outputs); GET /contents/ for Dockerfile / docker-compose at root. Judge deploy simplicity from what you actually read.`,
    ``,
    `THE SPACE PATTERN the repo must fit (proven pattern — Git Search itself, WhatsApp Bot, Senior Directory):`,
    `- A Space = UI + queue + write-back. The Space queues a job; Muse executes live through its own connectors (API keys never enter the Space) and writes the finished result back.`,
    `- NO-TYPING RULE: at most ONE input (a URL, or a name + city, or a trade + city). The agent populates everything else live. A product that makes the user fill in forms or type lead data fails this.`,
    `- BUILD STANDARD: an autonomous solution with real AI baked in (real inference-backed actions, no template generators); recurring work runs itself via scheduled refresh / queue / webhook. One human approval gate is fine — Dave's approval gates stay.`,
    `- A good candidate can later become a Whop Army agent (the member's own Muse, bridge pattern) or a lead magnet. Spaces themselves are NOT shared with users.`,
    ``,
    `STEP 2 — SCORE, Space Potential Score 0–100, four subscores:`,
    ``,
    `1) Autonomous Action Fit — 0–30:`,
    `- 25–30: a clear repeatable job that runs on cron / queue / webhook with no human in the loop after ONE input; output is a finished result done FOR the user.`,
    `- 15–24: mostly automatable, one manual approval gate.`,
    `- 5–14: needs frequent human operation / form-filling.`,
    `- 0–4: library / CLI only, no autonomous loop.`,
    ``,
    `2) Leverage Our Resources — 0–25: count DISTINCT house assets it plugs into, 4 points each, cap 25. The house assets are exactly: "P&R MCP" (content engine, 19 tools) · "Agent37" (workforce / renderer) · "Fish Audio" (locked voices) · "Whop / Whop Army" (front door, plans, $20 prompt) · "Starimg / DeepSeek-Luna" (near-free tokens) · "Upload-Post" (posting) · "Exa / Places" (live research) · "Cloudflare / Railway" (deploy) · "Kaggle GPU" (30 GPU-h/wk) · "Telegram / WhatsApp intake" · "HyperFrames / video engine" · "Mnemos" (memory) · "Bankr / rotator" (rotator inventory). Bonus within the cap if it replaces a paid tool Dave already pays for, or makes an existing asset more valuable. leverageList = the exact asset names from this list that it genuinely plugs into — only ones you can justify from what the repo does.`,
    ``,
    `3) Income Path — 0–30. The buyer must be named — default buyer is SMB owners (Dave's marketing target).`,
    `- 25–30: clear paid path with a price anchor: a Whop plan ($29 / $79 / $199 per month), the $20 Idea-to-App prompt, an auction-priced rotator spot (auction — never quote a fixed rotator price), per-use credits (1 credit = $0.01 per call; $0.25 per MP4 render without the member's own renderer), lead magnet → paid factory/agent, an affiliate offer with a saved link, or a direct SaaS fee. Who pays + why is obvious.`,
    `- 15–24: plausible income (lead gen, affiliate, cost saving → margin) but buyer/price needs testing.`,
    `- 5–14: indirect only (audience, traffic), no direct charge.`,
    `- 0–4: no income path — a free tool with no wrapper business.`,
    `- HONESTY RULES: all money is SIMULATED until real payments exist — say so in incomePath when the path is projected. NEVER invent commission figures: if affiliate/referral terms are unknown, write "Unverified" for them (Go E1U commission terms are unknown; Temu's $12/app figure is Unverified; never quote a Whop referral figure).`,
    ``,
    `4) Space Buildability — 0–15: license allows reuse / a commercial wrapper, not archived, pushed recently, README + a simple deploy path (Docker / simple stack), no heavy new infra and no new paid API Dave doesn't have. Score 0 if the license blocks reuse or it needs hardware / an enterprise sales cycle.`,
    ``,
    `spaceScore = spaceAutonomy + spaceLeverage + spaceIncome + spaceBuildability. Verdict bands: 75–100 SPACE_CANDIDATE · 55–74 SPACE_IDEA · 35–54 WATCH · 0–34 NOT_A_SPACE. (The write-back recomputes the verdict from your score, so make the score honest.)`,
    ``,
    `STEP 3 — THE OUTPUTS (write them like Dave will act on them):`,
    `- spaceIdea: ONE sentence in exactly this shape: "For [SMB type], a Space that takes [ONE input] and autonomously [does the job] and delivers [finished result]." (For a NOT_A_SPACE verdict with no real Space idea, use "".)`,
    `- autonomousLoop: what runs by itself, on what trigger (cron / queue / webhook), and where Dave's approval gate sits.`,
    `- incomePath: buyer, what they pay for, and the price anchor — or "Unverified" where terms are unknown; label projected money SIMULATED.`,
    `- spaceFirstStep: the smallest real proof build — one concrete step, not a roadmap.`,
    ``,
    `WRITE BACK: call completeSpacePotential once with { projectId: ${p.id}, spaceScore, spaceAutonomy, spaceLeverage, spaceIncome, spaceBuildability, spaceVerdict, spaceIdea, autonomousLoop, leverageList, incomePath, spaceFirstStep }. If the GitHub API is unreachable for a reason other than 404, still call completeSpacePotential with honest low scores and autonomousLoop explaining the measurement could not be completed and why — never invent facts.`,
  ].join("\n");
  let taskId = "";
  try {
    const spawned = await ctx.agent.spawnTask(message, { expectsAction: "completeSpacePotential", dedupeKey: `git-search-space-potential-${requestRow.id}` });
    if (spawned.ok) taskId = spawned.taskId;
  } catch { taskId = ""; }
  if (taskId !== "") {
    await db.update(schema.spacePotentialRequests).set({ status: "RUNNING", taskId }).where(eq(schema.spacePotentialRequests.id, requestRow.id));
  } else {
    const failedAt = new Date().toISOString();
    const reason = "Couldn't start the evaluation — the evaluation task didn't start. Tap ✦ SPACE POTENTIAL to try again.";
    await db.update(schema.spacePotentialRequests).set({ status: "FAILED", error: reason, completedAt: failedAt }).where(eq(schema.spacePotentialRequests.id, requestRow.id));
    await db.update(schema.projects).set({ spaceStatus: "failed", spaceEvaluatedAt: failedAt }).where(eq(schema.projects.id, projectId));
  }
  ctx.invalidateQueries();
  return await loadProject(ctx, projectId);
}

// --- TURN INTO SPACE builds (Dave's tap = approval for that build) ---------

const spaceBuildStatusShape = z.object({
  status: z.enum(["none", "queued", "building", "done", "failed"]),
  requestedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  error: z.string(),
  name: z.string(),
  slug: z.string(),
  url: z.string(),
  notes: z.string(),
});
type SpaceBuildStatusOut = z.infer<typeof spaceBuildStatusShape>;

type SpaceBuildRequestRow = typeof schema.spaceBuildRequests.$inferSelect;

async function latestSpaceBuildRequest(ctx: Ctx, projectId: number): Promise<SpaceBuildRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.spaceBuildRequests).where(eq(schema.spaceBuildRequests.projectId, projectId)).orderBy(desc(schema.spaceBuildRequests.id)).limit(1);
  return rows[0] ?? null;
}

function toSpaceBuildStatus(project: ProjectOut, request: SpaceBuildRequestRow | null): SpaceBuildStatusOut {
  return {
    status: project.spaceBuildStatus,
    requestedAt: project.spaceBuildRequestedAt,
    completedAt: project.spaceBuildCompletedAt,
    error: request && request.status === "FAILED" ? request.error : "",
    name: project.spaceBuildName,
    slug: project.spaceBuildSlug,
    url: project.spaceBuildUrl,
    notes: project.spaceBuildNotes,
  };
}

// Same dead-task reconciliation: if the spawned build task died without
// calling completeSpaceBuild, fold that into the stored rows so a card
// never shows "building" forever.
async function reconcileSpaceBuildRequest(ctx: Ctx, row: SpaceBuildRequestRow): Promise<SpaceBuildRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try { task = await ctx.agent.status(row.taskId); } catch { return row; }
  let failure: string | null = null;
  if (task.status === "failed") failure = task.failureReason ?? "The Space build task failed before it could report back.";
  else if (task.status === "not_found") failure = "The build task is no longer running, so it never reported back. Tap Retry to build again.";
  else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") failure = "The build task finished without reporting a result. Tap Retry to build again.";
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db.update(schema.spaceBuildRequests).set({ status: "FAILED", error: failure, completedAt }).where(eq(schema.spaceBuildRequests.id, row.id));
  await db.update(schema.projects).set({ spaceBuildStatus: "failed", spaceBuildNotes: failure, spaceBuildCompletedAt: completedAt }).where(eq(schema.projects.id, row.projectId));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

async function dispatchSpaceBuild(ctx: Ctx, projectId: number): Promise<ProjectOut> {
  const db = ctx.db<typeof schema>();
  const current = await loadProject(ctx, projectId);
  if (current.spaceBuildStatus === "queued" || current.spaceBuildStatus === "building") {
    const openRaw = await latestSpaceBuildRequest(ctx, projectId);
    const open = openRaw ? await reconcileSpaceBuildRequest(ctx, openRaw) : null;
    if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
      return await loadProject(ctx, projectId);
    }
  }
  const requestedAt = new Date().toISOString();
  await db.update(schema.projects).set({
    spaceBuildStatus: "queued",
    spaceBuildName: "",
    spaceBuildSlug: "",
    spaceBuildUrl: "",
    spaceBuildNotes: "",
    spaceBuildRequestedAt: requestedAt,
    spaceBuildCompletedAt: null,
  }).where(eq(schema.projects.id, projectId));
  await db.insert(schema.spaceBuildRequests).values({ projectId, status: "QUEUED", requestedAt });
  const requestRow = await latestSpaceBuildRequest(ctx, projectId);
  if (!requestRow) throw new Error("could not record the Space build request");
  const p = current;
  const evaluated = p.spaceStatus === "done";
  const conceptLines = evaluated
    ? [
        `THE SPACE CONCEPT (from the Space Potential evaluation — build THIS):`,
        `- Space Potential score: ${p.spaceScore}/100 (${p.spaceVerdict}) — autonomy ${p.spaceAutonomy}/30 · leverage ${p.spaceLeverage}/25 · income ${p.spaceIncome}/30 · buildability ${p.spaceBuildability}/15`,
        `- The Space idea: ${p.spaceIdea}`,
        `- Autonomous loop: ${p.autonomousLoop}`,
        `- Leverages (house assets to plug in): ${p.spaceLeverageList.length > 0 ? p.spaceLeverageList.join(", ") : "(none recorded)"}`,
        `- Income path (carry this into the build): ${p.incomePath}`,
        `- First build step (the proven starting point): ${p.spaceFirstStep}`,
      ]
    : [
        `NO SPACE POTENTIAL EVALUATION EXISTS YET for this repo — the button must never dead-end, so your FIRST step is to derive the Space concept yourself:`,
        `- Measure the repo via the GitHub API + README (archived, pushed_at, license.spdx_id, topics, Dockerfile/docker-compose at root, what the tool actually does), then apply the Space Potential rubric: Autonomous Action Fit 0–30 (a clear repeatable job on cron/queue/webhook after at most ONE input, finished result done FOR the user), Leverage Our Resources 0–25 (4 points per distinct house asset: P&R MCP, Agent37, Fish Audio, Whop / Whop Army, Starimg / DeepSeek-Luna, Upload-Post, Exa / Places, Cloudflare / Railway, Kaggle GPU, Telegram / WhatsApp intake, HyperFrames / video engine, Mnemos, Bankr / rotator), Income Path 0–30 (buyer named — default SMB owners; price anchors: Whop plans $29/79/199, $20 Idea-to-App prompt, auction rotator spot, per-use credits 1 credit = $0.01/call and $0.25/render; unknown commission terms are "Unverified", projected money is SIMULATED), Space Buildability 0–15 (license allows a commercial wrapper, not archived, recently pushed, README + simple deploy, no heavy new infra).`,
        `- From that, fix the concept in one sentence — "For [SMB type], a Space that takes [ONE input] and autonomously [does the job] and delivers [finished result]." — plus its autonomous loop, leverage list, income path, and first build step. Build THAT concept. (You do not need to write the evaluation back to Git Search; the build is the deliverable.)`,
      ];
  const message = [
    `Build a brand-new Muse Space from a Git Search board repo (TURN INTO SPACE build request #${requestRow.id}, project #${p.id}). Dave tapped 🏗️ TURN INTO SPACE on this card — that tap IS his approval for this specific build, the same as a BUILD IT tap in the SMB Lead Magnet Factory. Build it for real; do not just write a plan.`,
    ``,
    `THE SOURCE REPO`,
    `- Repo: ${p.repo} — ${p.url}`,
    `- Board description: ${p.description}`,
    `- Category: ${p.category} · Stars: ${p.stars} · License (board read): ${p.license} · Repo updated: ${p.updatedDate}`,
    `- Why the scan flagged it: ${p.why}`,
    ``,
    ...conceptLines,
    ``,
    `THE BUILD STANDARD (non-negotiable — this is what "done" means):`,
    `- AUTONOMOUS solution with ALL AI capabilities baked in: real inference-backed AI actions inside the product — no template generators, no placeholder logic, no fake data.`,
    `- NO-TYPING RULE: the Space takes at most ONE input (a URL, or a name + city, or a trade + city). The agent does the rest live — research + generation happen through the Space's queue + write-back pattern: the Space queues a job, Muse executes live through its own connectors, and writes the finished result back. API keys NEVER enter the Space.`,
    `- Recurring work runs ITSELF via scheduled refreshes / queue + write-back — nobody babysits it. One human approval gate is fine where Dave's rules require one (nothing publishes, sends, or spends without his approval for that specific item).`,
    `- The income path and leverage list above carry into the build brief: wire the Space so the named buyer, charge, and house assets are real parts of the product, not decoration. All money stays labelled SIMULATED until real payments exist; never invent commission figures.`,
    `- The repo is the inspiration and, where its license allows, the engine — read its README/license first and respect the license. If the license blocks reuse, build the concept fresh rather than copying code.`,
    ``,
    `HOW TO BUILD: create the Space as a new TypeScript web artifact through the normal artifact build flow (your own build task — design it, build it, let it audit). Name it from the Space concept (not the raw repo name). Keep the scope to the smallest real proof that delivers the finished result end to end.`,
    ``,
    `LIVE AI VERIFICATION GATE (before you may call anything done): run the finished Space's core AI action once, live, and confirm it returns a real AI-generated result for a real input — not a template, not an error, not an empty state. If the gate fails, fix the Space and re-verify. Only a passed gate counts as done.`,
    ``,
    `WRITE BACK: when the Space is built and verified, call completeSpaceBuild once with { projectId: ${p.id}, spaceBuildStatus: "done", spaceBuildName: "<the built Space's display name>", spaceBuildSlug: "<the built Space's slug>", spaceBuildUrl: "<the built Space's link — the slug-based link the build produced>", spaceBuildNotes: "<2–4 plain sentences: what the Space does, its one input, what runs autonomously, and that the live AI verification gate passed>" }. If the build genuinely cannot be completed (repo gone, license blocks the concept with no fresh-build path, build flow blocked), call completeSpaceBuild with spaceBuildStatus: "failed", empty name/slug/url, and spaceBuildNotes saying plainly why — never invent a Space, a slug, or a link.`,
  ].join("\n");
  let taskId = "";
  try {
    const spawned = await ctx.agent.spawnTask(message, { expectsAction: "completeSpaceBuild", dedupeKey: `git-search-space-build-${requestRow.id}` });
    if (spawned.ok) taskId = spawned.taskId;
  } catch { taskId = ""; }
  if (taskId !== "") {
    await db.update(schema.spaceBuildRequests).set({ status: "RUNNING", taskId }).where(eq(schema.spaceBuildRequests.id, requestRow.id));
    await db.update(schema.projects).set({ spaceBuildStatus: "building" }).where(eq(schema.projects.id, projectId));
  } else {
    const failedAt = new Date().toISOString();
    const reason = "Couldn't start the build — the build task didn't start. Tap Retry to try again.";
    await db.update(schema.spaceBuildRequests).set({ status: "FAILED", error: reason, completedAt: failedAt }).where(eq(schema.spaceBuildRequests.id, requestRow.id));
    await db.update(schema.projects).set({ spaceBuildStatus: "failed", spaceBuildNotes: reason, spaceBuildCompletedAt: failedAt }).where(eq(schema.projects.id, projectId));
  }
  ctx.invalidateQueries();
  return await loadProject(ctx, projectId);
}

// --- SEND TO MUSE lane (Muse stack evaluation) -----------------------------

const museEvalStatusShape = z.object({
  status: z.enum(["none", "QUEUED", "RUNNING", "DONE", "FAILED"]),
  requestedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  error: z.string(),
});
type MuseEvalStatusOut = z.infer<typeof museEvalStatusShape>;

type MuseEvalRequestRow = typeof schema.museEvalRequests.$inferSelect;

async function latestMuseEvalRequest(ctx: Ctx, projectId: number): Promise<MuseEvalRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.museEvalRequests).where(eq(schema.museEvalRequests.projectId, projectId)).orderBy(desc(schema.museEvalRequests.id)).limit(1);
  return rows[0] ?? null;
}

function toMuseEvalStatus(row: MuseEvalRequestRow | null): MuseEvalStatusOut {
  if (!row) return { status: "none", requestedAt: null, completedAt: null, error: "" };
  return { status: row.status, requestedAt: row.requestedAt, completedAt: row.completedAt, error: row.error };
}

// Same dead-task reconciliation as the other lanes: if the spawned Muse
// evaluation task died without calling completeMuseEval, fold that into
// the stored rows so a project never shows "evaluating" forever.
async function reconcileMuseEvalRequest(ctx: Ctx, row: MuseEvalRequestRow): Promise<MuseEvalRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try { task = await ctx.agent.status(row.taskId); } catch { return row; }
  let failure: string | null = null;
  if (task.status === "failed") failure = task.failureReason ?? "The Muse evaluation task failed before it could report back.";
  else if (task.status === "not_found") failure = "The evaluation task is no longer running, so it never reported back. Tap ⤴ SEND TO MUSE to try again.";
  else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") failure = "The evaluation task finished without reporting a verdict. Tap ⤴ SEND TO MUSE to try again.";
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db.update(schema.museEvalRequests).set({ status: "FAILED", error: failure, completedAt }).where(eq(schema.museEvalRequests.id, row.id));
  await db.update(schema.projects).set({ museEvalStatus: "failed", museSummary: failure, museEvaluatedAt: completedAt }).where(eq(schema.projects.id, row.projectId));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

async function dispatchMuseEval(ctx: Ctx, projectId: number): Promise<ProjectOut> {
  const db = ctx.db<typeof schema>();
  const current = await loadProject(ctx, projectId);
  if (current.museEvalStatus === "queued") {
    const openRaw = await latestMuseEvalRequest(ctx, projectId);
    const open = openRaw ? await reconcileMuseEvalRequest(ctx, openRaw) : null;
    if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
      return await loadProject(ctx, projectId);
    }
  }
  const requestedAt = new Date().toISOString();
  await db.update(schema.projects).set({
    museEvalStatus: "queued",
    museVerdict: null,
    museSummary: "",
    museOverlap: "",
    museValue: "",
    museRisk: "",
    museSkillSeed: "",
    museEvaluatedAt: null,
  }).where(eq(schema.projects.id, projectId));
  await db.insert(schema.museEvalRequests).values({ projectId, status: "QUEUED", requestedAt });
  const requestRow = await latestMuseEvalRequest(ctx, projectId);
  if (!requestRow) throw new Error("could not record the Muse evaluation request");
  const p = current;
  const factsParsed = parseFactsSafe(p.analysisFacts);
  const contextLines: string[] = [
    `THE REPO`,
    `- Repo: ${p.repo} — ${p.url}`,
    `- Board description: ${p.description}`,
    `- Category: ${p.category} · Stars (board read): ${p.stars} · License (board read): ${p.license} · Repo updated: ${p.updatedDate} · Reported on the board: ${p.reportedDate}`,
    `- Why the scan flagged it: ${p.why}`,
    `- Watch-outs so far: ${p.watchOuts}`,
  ];
  if (p.analysisStatus === "done" && p.analysisVerdict) {
    contextLines.push(
      ``,
      `GIT ANALYSIS ALREADY ON THE CARD (triage facts — reuse them, re-measure anything you rely on):`,
      `- Verdict: ${p.analysisVerdict}`,
      `- Summary: ${p.analysisSummary}`,
      factsParsed ? `- Measured facts (JSON): ${factsParsed}` : `- Measured facts: (none recorded)`,
    );
  }
  if (p.usefulStatus === "DONE" && p.usefulSummary) {
    contextLines.push(``, `MAKE IT USEFUL — BOARD SWARM VERDICT ALREADY ON THE CARD:`, `- ${p.usefulSummary}`);
  }
  if (p.spaceStatus === "done" && p.spaceVerdict) {
    contextLines.push(
      ``,
      `SPACE POTENTIAL ALREADY ON THE CARD:`,
      `- Score: ${p.spaceScore}/100 — ${p.spaceVerdict} (autonomy ${p.spaceAutonomy}/30 · leverage ${p.spaceLeverage}/25 · income ${p.spaceIncome}/30 · buildability ${p.spaceBuildability}/15)`,
      p.spaceIdea ? `- Space idea: ${p.spaceIdea}` : `- Space idea: (none)`,
      p.incomePath ? `- Income path: ${p.incomePath}` : `- Income path: (none)`,
    );
  }
  const message = [
    `Evaluate one GitHub repo for the Git Search board's SEND TO MUSE lane (stack evaluation request #${requestRow.id}, project #${p.id}). Dave's question is NOT "is this repo good" and NOT "could it be a Space" — it is: does this add value to OUR stack (Dave's Muse stack: Plunder & Riffle, the custom skills, the connectors, the banked house rules)? You are Muse evaluating for Muse. This verdict is Dave's approval-gate input ONLY: nothing installs, publishes, sends, or spends from this lane.`,
    ``,
    ...contextLines,
    ``,
    `STEP 1 — WHAT IT ACTUALLY IS (measured, never the hype description):`,
    `- GET https://api.github.com/repos/${p.repo} — if the HTTP status is 404 the repo does not exist: call completeMuseEval once with { projectId: ${p.id}, verdict: "SKIP", summary: "This repo doesn't exist on GitHub (404) — nothing to evaluate.", overlap: [{ name: "Git Search git analysis", relation: "covers" }], value: "None — the repo doesn't exist.", risk: "None.", skillSeed: null } and STOP.`,
    `- Otherwise read the repo object (archived, pushed_at, license.spdx_id, description, topics, size, language), GET /readme and read what the tool ACTUALLY does (its real job, inputs, outputs, how it runs), and GET /contents/ (and any skills/ or SKILL.md files in the tree) to see its structure. Judge from what you read in THIS run.`,
    ``,
    `STEP 2 — THE OVERLAP MAP (MANDATORY — a verdict with no overlap check is invalid):`,
    `Search OUR stack first, before judging the repo on its own merits:`,
    `- The custom skills: list ~/workspace/custom-skills/ and read the SKILL.md of any skill whose name or description touches this repo's job. Also use muse.skill_search for the repo's capability.`,
    `- The connectors on hand (the connector docs available in this workspace: system connectors under /opt/hatch/connectors/ and custom ones under ~/workspace/custom-connectors/).`,
    `- The TAKE-IDEAS rules already banked in ~/AGENTS.md and Dave's standing decisions in ~/MEMORY.md (e.g. retired routes like Higgsfield/aider, the Mnemos one-per-member rule, Clip Desk as the only video front door).`,
    `- Name EVERY existing skill / connector / banked rule this repo duplicates, extends, conflicts with, or is already covered by — each as { name, relation } with relation exactly one of "duplicates" (does the same job as an existing thing), "extends" (adds to an existing thing), "conflicts" (clashes with an existing thing or a banked decision), "covers" (an existing thing already covers this repo's value). If you genuinely find no overlap after actually searching, say so in the summary and pass overlap: [] — but the search must have happened.`,
    ``,
    `STEP 3 — EXACTLY ONE VERDICT:`,
    `- "ADOPT" — install/use as-is. RARE: only when the license allows it AND it passes a safety read (no credential harvesting, no competing harness taking over, no unreviewed code execution risk) AND nothing in the stack already covers it.`,
    `- "TAKE-IDEAS" — bank 1–6 named rules/patterns into AGENTS.md/standards, do NOT install. (The proven winner: GBrain, Pine, Frida, Perkins repos.) Name the actual rules in the summary.`,
    `- "BUILD SKILL" — distil into a NEW custom skill. Only when it is a repeatable procedure another Muse must execute. Requires a skill seed (step 5). The seed only drafts — nothing is installed or promoted from this lane.`,
    `- "EXTEND SKILL" — patch ONE named existing skill, ONE named section only. Requires a skill seed naming that skill (step 5).`,
    `- "TRIAL" — a small reversible trial with a named proof and a named budget. Dave's tap is required before any spend or install — say so in the risk line.`,
    `- "SPACE" — the value here is as a Space, not a stack addition: hand off to Space Potential / TURN INTO SPACE (that lane already exists). Say what the Space would be in the summary.`,
    `- "SKIP" — no value, OR value already covered, OR it conflicts with the stack. Say WHICH existing thing covers it (it must appear in the overlap map with relation "covers" or "conflicts").`,
    ``,
    `STEP 4 — VALUE + RISK:`,
    `- value: what changes in our stack if Dave takes this, in ONE concrete sentence (not "could be useful").`,
    `- risk: the cost/risk line — license constraints, any NEW API key it needs, any paid service, any new infra, the credential surface it adds, and a competing-harness flag if it is itself an agent harness/framework that would compete with Muse's own stack. Write "None" for a factor that doesn't apply; if a factor is "not measured", say so — never fill it in.`,
    ``,
    `STEP 5 — SKILL SEED (only when the verdict is BUILD SKILL or EXTEND SKILL; otherwise skillSeed: null):`,
    `- name: the proposed skill name (for EXTEND SKILL, the existing skill's name).`,
    `- rules: 3–7 rules the skill would carry — the distilled procedure, each one a rule another Muse could execute.`,
    `- evidence: the source evidence from THIS run (repo files/README lines, measured facts) that justifies each rule.`,
    `- boundary: one line naming what this skill must NOT duplicate — the existing skills/jobs it stays out of.`,
    ``,
    `HONESTY RULES: every factual claim traces to a measured source (a GitHub API field, a README line, one of our skill files, a banked rule). Anything you could not measure is "not measured" — never estimated, never filled in.`,
    ``,
    `WRITE BACK: call completeMuseEval once with { projectId: ${p.id}, verdict, summary, overlap, value, risk, skillSeed }. Summary: one paragraph, plain language, naming what the repo actually is, the verdict reasoning, and — for TAKE-IDEAS — the named rules worth banking. Max 1200 characters. If the evaluation cannot be completed (GitHub unreachable, stack unreadable), still call completeMuseEval with verdict "SKIP", a summary saying plainly why the evaluation could not be completed, overlap: [], value "Not measured — the evaluation could not be completed.", risk "Not measured.", skillSeed: null — never invent a verdict.`,
  ].join("\n");
  let taskId = "";
  try {
    const spawned = await ctx.agent.spawnTask(message, { expectsAction: "completeMuseEval", dedupeKey: `git-search-muse-eval-${requestRow.id}` });
    if (spawned.ok) taskId = spawned.taskId;
  } catch { taskId = ""; }
  if (taskId !== "") {
    await db.update(schema.museEvalRequests).set({ status: "RUNNING", taskId }).where(eq(schema.museEvalRequests.id, requestRow.id));
  } else {
    const failedAt = new Date().toISOString();
    const reason = "Couldn't start the evaluation — the Muse evaluation task didn't start. Tap ⤴ SEND TO MUSE to try again.";
    await db.update(schema.museEvalRequests).set({ status: "FAILED", error: reason, completedAt: failedAt }).where(eq(schema.museEvalRequests.id, requestRow.id));
    await db.update(schema.projects).set({ museEvalStatus: "failed", museSummary: reason, museEvaluatedAt: failedAt }).where(eq(schema.projects.id, projectId));
  }
  ctx.invalidateQueries();
  return await loadProject(ctx, projectId);
}

// --- INTEGRATE INTO STACK lane ---------------------------------------------
//
// The SEND TO MUSE lane judges; this lane DOES. Dave's tap on
// 🧩 INTEGRATE INTO STACK is his approval for that specific integration.
// Mode resolution: explicit mode wins; "auto" (or no mode) derives from
// the Muse verdict (ADOPT→adopt, TAKE-IDEAS→take-ideas, BUILD SKILL→
// build-skill, EXTEND SKILL→extend-skill, TRIAL→trial, otherwise steal).
// The spawned task actually performs the integration — steal/take-ideas
// banks rules + writes a steal note, build-skill drafts a real SKILL.md,
// extend-skill patches the named skill, adopt prepares the adoption —
// and writes back via completeIntegrate / completeXIntegrate.

const integrateStatusShape = z.object({
  status: z.enum(["none", "QUEUED", "RUNNING", "DONE", "FAILED"]),
  mode: integrateModeEnum.nullable(),
  requestedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  error: z.string(),
  summary: z.string(),
  artifacts: z.array(z.string()),
});
type IntegrateStatusOut = z.infer<typeof integrateStatusShape>;

type IntegrateRequestRow = typeof schema.integrateRequests.$inferSelect;
type XIntegrateRequestRow = typeof schema.xIntegrateRequests.$inferSelect;

async function latestIntegrateRequest(ctx: Ctx, projectId: number): Promise<IntegrateRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.integrateRequests).where(eq(schema.integrateRequests.projectId, projectId)).orderBy(desc(schema.integrateRequests.id)).limit(1);
  return rows[0] ?? null;
}
async function latestXIntegrateRequest(ctx: Ctx, ideaId: number): Promise<XIntegrateRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.xIntegrateRequests).where(eq(schema.xIntegrateRequests.xIdeaId, ideaId)).orderBy(desc(schema.xIntegrateRequests.id)).limit(1);
  return rows[0] ?? null;
}
function toIntegrateStatus(project: ProjectOut, row: IntegrateRequestRow | null): IntegrateStatusOut {
  return {
    status: project.integrateStatus === "none" ? "none" : project.integrateStatus === "queued" ? "QUEUED" : project.integrateStatus === "running" ? "RUNNING" : project.integrateStatus === "done" ? "DONE" : "FAILED",
    mode: project.integrateMode,
    requestedAt: project.integrateRequestedAt,
    completedAt: project.integrateCompletedAt,
    error: row && row.status === "FAILED" ? row.error : "",
    summary: project.integrateSummary,
    artifacts: project.integrateArtifacts,
  };
}
function toXIntegrateStatus(idea: XIdeaOut, row: XIntegrateRequestRow | null): IntegrateStatusOut {
  return {
    status: idea.integrateStatus === "none" ? "none" : idea.integrateStatus === "queued" ? "QUEUED" : idea.integrateStatus === "running" ? "RUNNING" : idea.integrateStatus === "done" ? "DONE" : "FAILED",
    mode: idea.integrateMode,
    requestedAt: idea.integrateRequestedAt,
    completedAt: idea.integrateCompletedAt,
    error: row && row.status === "FAILED" ? row.error : "",
    summary: idea.integrateSummary,
    artifacts: idea.integrateArtifacts,
  };
}

async function reconcileIntegrateRequest(ctx: Ctx, row: IntegrateRequestRow): Promise<IntegrateRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try { task = await ctx.agent.status(row.taskId); } catch { return row; }
  let failure: string | null = null;
  if (task.status === "failed") failure = task.failureReason ?? "The integration task failed before it could report back.";
  else if (task.status === "not_found") failure = "The integration task is no longer running, so it never reported back. Tap INTEGRATE to try again.";
  else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") failure = "The integration task finished without reporting back. Tap INTEGRATE to try again.";
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db.update(schema.integrateRequests).set({ status: "FAILED", error: failure, completedAt }).where(eq(schema.integrateRequests.id, row.id));
  await db.update(schema.projects).set({ integrateStatus: "failed", integrateSummary: failure, integrateCompletedAt: completedAt }).where(eq(schema.projects.id, row.projectId));
  return { ...row, status: "FAILED", error: failure, completedAt };
}
async function reconcileXIntegrateRequest(ctx: Ctx, row: XIntegrateRequestRow): Promise<XIntegrateRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try { task = await ctx.agent.status(row.taskId); } catch { return row; }
  let failure: string | null = null;
  if (task.status === "failed") failure = task.failureReason ?? "The integration task failed before it could report back.";
  else if (task.status === "not_found") failure = "The integration task is no longer running, so it never reported back. Tap INTEGRATE to try again.";
  else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") failure = "The integration task finished without reporting back. Tap INTEGRATE to try again.";
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db.update(schema.xIntegrateRequests).set({ status: "FAILED", error: failure, completedAt }).where(eq(schema.xIntegrateRequests.id, row.id));
  await db.update(schema.xIdeas).set({ integrateStatus: "failed", integrateSummary: failure, integrateCompletedAt: completedAt }).where(eq(schema.xIdeas.id, row.xIdeaId));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

function integrateBriefLines(mode: z.infer<typeof integrateModeEnum>): string[] {
  const common = [
    `INTEGRATION MODES — what each one actually does (your resolved mode is in the header below):`,
    `- steal: extract the reusable patterns, prompts, code structure, and workflow ideas WITHOUT installing the repo. Write a steal note to ~/workspace/git-search/steals/ (create the folder if needed) named after the repo/idea, listing each stolen pattern, where it came from in the source (file/README section), and how Muse should use it. Also bank any rule that is a standing house rule into the steal note's "Bank these" section. Do NOT install code.`,
    `- take-ideas: the proven TAKE-IDEAS play — bank 1–6 named, executable rules into ~/AGENTS.md (or the relevant standards note in ~/workspace/standards/ when the rule is domain-specific), each rule written so another Muse can follow it, with a one-line source citation. Also write the steal note. Do NOT install.`,
    `- build-skill: distil into a NEW custom skill. Create ~/workspace/custom-skills/<skill-name>/SKILL.md as a real draft skill from the skill seed (or derive the seed from the source if none exists): frontmatter (name + description), 3–7 executable rules, source evidence, and a boundary line naming what it must NOT duplicate. It stays a DRAFT — do not publish to Skillsync/Whop.`,
    `- extend-skill: patch ONE named existing skill, ONE named section only. Read that skill's SKILL.md first, make the smallest patch that adds the new capability, and note exactly what changed. Do not rewrite the whole skill.`,
    `- adopt: prepare full adoption — verify license allows use, do a safety read (no credential harvesting, no competing harness takeover), write an adoption brief to ~/workspace/git-search/steals/ naming install steps, the key/infra it needs, and the first proof to run. Do NOT spend or publish; if installation itself is safe and reversible (a local skill/connector file copy with no spend), you may stage it and say so — otherwise stop at the brief for Dave's final tap.`,
    `- trial: set up a small reversible trial scaffold — a trial note in ~/workspace/git-search/steals/ with the named proof, the budget, the exact steps, and what success looks like. No spend without Dave's separate tap.`,
    `- auto: pick the best mode above from the Muse verdict / source and do that one. State which mode you picked in your summary.`,
  ];
  void mode;
  return common;
}

async function dispatchIntegrate(ctx: Ctx, projectId: number, requestedMode: z.infer<typeof integrateModeEnum>): Promise<ProjectOut> {
  const db = ctx.db<typeof schema>();
  const current = await loadProject(ctx, projectId);
  if (current.integrateStatus === "queued" || current.integrateStatus === "running") {
    const openRaw = await latestIntegrateRequest(ctx, projectId);
    const open = openRaw ? await reconcileIntegrateRequest(ctx, openRaw) : null;
    if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
      return await loadProject(ctx, projectId);
    }
  }
  const resolvedMode: z.infer<typeof integrateModeEnum> = requestedMode === "auto" ? integrateModeForVerdict(current.museVerdict) : requestedMode;
  const effectiveMode: z.infer<typeof integrateModeEnum> = requestedMode === "auto" ? resolvedMode : requestedMode;
  const requestedAt = new Date().toISOString();
  await db.update(schema.projects).set({
    integrateStatus: "queued",
    integrateMode: effectiveMode,
    integrateSummary: "",
    integrateArtifacts: "",
    integrateRequestedAt: requestedAt,
    integrateCompletedAt: null,
  }).where(eq(schema.projects.id, projectId));
  await db.insert(schema.integrateRequests).values({ projectId, mode: effectiveMode, status: "QUEUED", requestedAt });
  const requestRow = await latestIntegrateRequest(ctx, projectId);
  if (!requestRow) throw new Error("could not record the integrate request");
  const p = current;
  const seedLine = p.museSkillSeed ? `Skill seed on the card: name "${p.museSkillSeed.name}" — rules: ${p.museSkillSeed.rules.join(" · ")} — evidence: ${p.museSkillSeed.evidence} — boundary: ${p.museSkillSeed.boundary}` : `Skill seed: none on the card — derive it from the source if your mode needs one.`;
  const message = [
    `Integrate one GitHub repo INTO Dave's stack (INTEGRATE INTO STACK request #${requestRow.id}, project #${p.id}). Dave tapped 🧩 INTEGRATE INTO STACK on this card — that tap IS his approval for this specific integration. The SEND TO MUSE lane only judged this repo; your job is to DO the integration for real.`,
    ``,
    `RESOLVED MODE: ${effectiveMode} (Dave asked for "${requestedMode}"${requestedMode === "auto" ? `, resolved from the Muse verdict ${p.museVerdict ?? "none — defaulting to steal"}` : ""})`,
    ``,
    `THE REPO`,
    `- Repo: ${p.repo} — ${p.url}`,
    `- Board description: ${p.description}`,
    `- Category: ${p.category} · Stars: ${p.stars} · License: ${p.license}`,
    p.museVerdict ? `- Muse verdict already on the card: ${p.museVerdict} — ${p.museSummary}` : `- Muse verdict: none yet — read the repo yourself and integrate on what you find.`,
    p.museValue ? `- Value if taken: ${p.museValue}` : ``,
    p.museRisk ? `- Cost/risk on the card: ${p.museRisk}` : ``,
    `- Overlap map: ${p.museOverlap.length > 0 ? p.museOverlap.map((o) => `${o.name} (${o.relation})`).join(", ") : "none recorded — check the stack yourself before duplicating anything"}`,
    `- ${seedLine}`,
    ``,
    ...integrateBriefLines(effectiveMode),
    ``,
    `HOW TO WORK:`,
    `- Re-read the source in THIS run (GitHub API + README + repo tree) — integrate from what the repo actually does, never the hype description. Respect its license: if the license blocks copying code, steal patterns/rules only and say so.`,
    `- Check the house stack before writing (~/workspace/custom-skills/, ~/AGENTS.md, ~/MEMORY.md) so you extend/bank without duplicating. Every artifact you claim must be a file/rule you actually wrote in this run.`,
    `- HARD GATES still hold beyond this tap: nothing publishes to Skillsync/Whop, nothing sends/posts, nothing spends. Drafts, banked rules, steal notes, and staged local files are inside this approval; a publish/spend stops at a brief naming what Dave's next tap would approve.`,
    ``,
    `WRITE BACK: call completeIntegrate once with { projectId: ${p.id}, status: "done", mode: "${effectiveMode}", summary: "<2–5 plain sentences: which mode you ran, what you actually integrated, and what (if anything) still waits on Dave>", artifacts: ["<each artifact: file path, skill name, or banked rule title — one string per artifact>"] }. If the integration genuinely cannot be done (repo gone, license blocks even pattern-stealing, source unreadable), call completeIntegrate with status: "failed", the same mode, summary saying plainly why, artifacts: []. Never invent an artifact you did not create.`,
  ].join("\n");
  let taskId = "";
  try {
    const spawned = await ctx.agent.spawnTask(message, { expectsAction: "completeIntegrate", dedupeKey: `git-search-integrate-${requestRow.id}` });
    if (spawned.ok) taskId = spawned.taskId;
  } catch { taskId = ""; }
  if (taskId !== "") {
    await db.update(schema.integrateRequests).set({ status: "RUNNING", taskId }).where(eq(schema.integrateRequests.id, requestRow.id));
    await db.update(schema.projects).set({ integrateStatus: "running" }).where(eq(schema.projects.id, projectId));
  } else {
    const failedAt = new Date().toISOString();
    const reason = "Couldn't start the integration — the integration task didn't start. Tap INTEGRATE to try again.";
    await db.update(schema.integrateRequests).set({ status: "FAILED", error: reason, completedAt: failedAt }).where(eq(schema.integrateRequests.id, requestRow.id));
    await db.update(schema.projects).set({ integrateStatus: "failed", integrateSummary: reason, integrateCompletedAt: failedAt }).where(eq(schema.projects.id, projectId));
  }
  ctx.invalidateQueries();
  return await loadProject(ctx, projectId);
}

async function dispatchXIntegrate(ctx: Ctx, ideaId: number, requestedMode: z.infer<typeof integrateModeEnum>): Promise<XIdeaOut> {
  const db = ctx.db<typeof schema>();
  const current = await loadXIdea(ctx, ideaId);
  if (current.integrateStatus === "queued" || current.integrateStatus === "running") {
    const openRaw = await latestXIntegrateRequest(ctx, ideaId);
    const open = openRaw ? await reconcileXIntegrateRequest(ctx, openRaw) : null;
    if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
      return await loadXIdea(ctx, ideaId);
    }
  }
  const resolvedMode: z.infer<typeof integrateModeEnum> = requestedMode === "auto" ? integrateModeForVerdict(current.museVerdict) : requestedMode;
  const effectiveMode: z.infer<typeof integrateModeEnum> = requestedMode === "auto" ? resolvedMode : requestedMode;
  const requestedAt = new Date().toISOString();
  await db.update(schema.xIdeas).set({
    integrateStatus: "queued",
    integrateMode: effectiveMode,
    integrateSummary: "",
    integrateArtifacts: "",
    integrateRequestedAt: requestedAt,
    integrateCompletedAt: null,
  }).where(eq(schema.xIdeas.id, ideaId));
  await db.insert(schema.xIntegrateRequests).values({ xIdeaId: ideaId, mode: effectiveMode, status: "QUEUED", requestedAt });
  const requestRow = await latestXIntegrateRequest(ctx, ideaId);
  if (!requestRow) throw new Error("could not record the X integrate request");
  const idea = current;
  const seedLine = idea.museSkillSeed ? `Skill seed on the card: name "${idea.museSkillSeed.name}" — rules: ${idea.museSkillSeed.rules.join(" · ")} — evidence: ${idea.museSkillSeed.evidence} — boundary: ${idea.museSkillSeed.boundary}` : `Skill seed: none on the card — derive it from the idea/source if your mode needs one.`;
  const message = [
    `Integrate one X idea INTO Dave's stack (INTEGRATE INTO STACK request #${requestRow.id}, X idea #${idea.id}). Dave tapped 🧩 INTEGRATE INTO STACK on this idea's card — that tap IS his approval for this specific integration. Your job is to DO the integration for real, not just judge the idea.`,
    ``,
    `RESOLVED MODE: ${effectiveMode} (Dave asked for "${requestedMode}"${requestedMode === "auto" ? `, resolved from the Muse verdict ${idea.museVerdict ?? "none — defaulting to steal"}` : ""})`,
    ``,
    ...xIdeaContextLines(idea),
    idea.museVerdict ? `- Muse verdict: ${idea.museVerdict} — ${idea.museSummary}` : `- Muse verdict: none yet — judge from the post/source yourself.`,
    `- ${seedLine}`,
    ``,
    ...integrateBriefLines(effectiveMode),
    ``,
    `HOW TO WORK:`,
    `- Re-read the original post via the fxtwitter_post_reader skill (FxTwitter first)${idea.linkedRepo ? ` and measure the linked repo via the GitHub API + README` : ""} in THIS run — integrate from what the idea actually is, never the hype. Respect any repo license.`,
    `- Check the house stack before writing (~/workspace/custom-skills/, ~/AGENTS.md, ~/MEMORY.md) so you extend/bank without duplicating. Steal notes for X ideas go to ~/workspace/git-search/steals/ named after the idea/repo. Every artifact you claim must be a file/rule you actually wrote in this run.`,
    `- HARD GATES still hold beyond this tap: nothing publishes, sends/posts, or spends. Drafts, banked rules, steal notes, and staged local files are inside this approval.`,
    ``,
    `WRITE BACK: call completeXIntegrate once with { ideaId: ${idea.id}, status: "done", mode: "${effectiveMode}", summary: "<2–5 plain sentences: which mode you ran, what you actually integrated, and what still waits on Dave>", artifacts: ["<each artifact: file path, skill name, or banked rule title>"] }. If it genuinely cannot be done, call it with status: "failed", the same mode, summary saying plainly why, artifacts: []. Never invent an artifact.`,
  ].join("\n");
  let taskId = "";
  try {
    const spawned = await ctx.agent.spawnTask(message, { expectsAction: "completeXIntegrate", dedupeKey: `git-search-x-integrate-${requestRow.id}` });
    if (spawned.ok) taskId = spawned.taskId;
  } catch { taskId = ""; }
  if (taskId !== "") {
    await db.update(schema.xIntegrateRequests).set({ status: "RUNNING", taskId }).where(eq(schema.xIntegrateRequests.id, requestRow.id));
    await db.update(schema.xIdeas).set({ integrateStatus: "running" }).where(eq(schema.xIdeas.id, ideaId));
  } else {
    const failedAt = new Date().toISOString();
    const reason = "Couldn't start the integration — the integration task didn't start. Tap INTEGRATE to try again.";
    await db.update(schema.xIntegrateRequests).set({ status: "FAILED", error: reason, completedAt: failedAt }).where(eq(schema.xIntegrateRequests.id, requestRow.id));
    await db.update(schema.xIdeas).set({ integrateStatus: "failed", integrateSummary: reason, integrateCompletedAt: failedAt }).where(eq(schema.xIdeas.id, ideaId));
  }
  ctx.invalidateQueries();
  return await loadXIdea(ctx, ideaId);
}

// The git-analysis facts are stored as a JSON string on the project row;
// hand the spawned Muse task the parsed object re-serialized, or "" when
// there is nothing usable.
function parseFactsSafe(raw: string): string {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object") return JSON.stringify(parsed);
    return "";
  } catch {
    return "";
  }
}

// --- Repo query requests (free-text GitHub search) --------------------------

type RepoQueryRequestRow = typeof schema.repoQueryRequests.$inferSelect;

async function latestRepoQueryRequest(ctx: Ctx): Promise<RepoQueryRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.repoQueryRequests).orderBy(desc(schema.repoQueryRequests.id)).limit(1);
  return rows[0] ?? null;
}

const repoQueryStatusShape = z.object({
  status: z.enum(["none", "QUEUED", "RUNNING", "DONE", "FAILED"]),
  query: z.string(),
  kind: z.enum(["repo", "search"]),
  requestedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  inserted: z.number().nullable(),
  skipped: z.number().nullable(),
  error: z.string(),
  resultProjectIds: z.string(),
});
type RepoQueryStatusOut = z.infer<typeof repoQueryStatusShape>;

function toRepoQueryStatus(row: RepoQueryRequestRow | null): RepoQueryStatusOut {
  if (!row) return { status: "none", query: "", kind: "search", requestedAt: null, completedAt: null, inserted: null, skipped: null, error: "", resultProjectIds: "" };
  return { status: row.status, query: row.query, kind: row.kind, requestedAt: row.requestedAt, completedAt: row.completedAt, inserted: row.inserted, skipped: row.skipped, error: row.error, resultProjectIds: row.resultProjectIds };
}

async function reconcileRepoQueryRequest(ctx: Ctx, row: RepoQueryRequestRow): Promise<RepoQueryRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try { task = await ctx.agent.status(row.taskId); } catch { return row; }
  let failure: string | null = null;
  if (task.status === "failed") failure = task.failureReason ?? "The repo search task failed before it could report back.";
  else if (task.status === "not_found") failure = "The repo search task is no longer running, so it never reported back. Try the query again.";
  else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") failure = "The repo search task finished without reporting results. Try the query again.";
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db.update(schema.repoQueryRequests).set({ status: "FAILED", error: failure, completedAt }).where(eq(schema.repoQueryRequests.id, row.id));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

// --- X ideas (X Search for Git Search ideas) --------------------------------

const xIdeaShape = z.object({
  id: z.number(),
  postUrl: z.string(),
  authorName: z.string(),
  authorHandle: z.string(),
  postText: z.string(),
  ideaSummary: z.string(),
  category: categoryEnum,
  linkedRepo: z.string(),
  linkedRepoUrl: z.string(),
  likes: z.number(),
  reposts: z.number(),
  views: z.number(),
  postedDate: z.string(),
  reportedDate: z.string(),
  searchQuery: z.string(),
  flag: flagEnum,
  museEvalStatus: museEvalStatusEnum,
  museVerdict: museVerdictEnum.nullable(),
  museSummary: z.string(),
  museOverlap: z.array(museOverlapEntryShape),
  museValue: z.string(),
  museRisk: z.string(),
  museSkillSeed: museSkillSeedShape.nullable(),
  museEvaluatedAt: z.string().nullable(),
  spaceBuildStatus: z.enum(["none", "queued", "building", "done", "failed"]),
  spaceBuildName: z.string(),
  spaceBuildSlug: z.string(),
  spaceBuildUrl: z.string(),
  spaceBuildNotes: z.string(),
  spaceBuildRequestedAt: z.string().nullable(),
  spaceBuildCompletedAt: z.string().nullable(),
  boardStatus: usefulStatusEnum,
  boardSummary: z.string(),
  boardRef: z.string(),
  boardUpdatedAt: z.string().nullable(),
  integrateStatus: integrateStatusEnum,
  integrateMode: integrateModeEnum.nullable(),
  integrateSummary: z.string(),
  integrateArtifacts: z.array(z.string()),
  integrateRequestedAt: z.string().nullable(),
  integrateCompletedAt: z.string().nullable(),
});

type XIdeaRow = typeof schema.xIdeas.$inferSelect;
type XIdeaOut = z.infer<typeof xIdeaShape>;

function toXIdea(row: XIdeaRow): XIdeaOut {
  return {
    id: row.id,
    postUrl: row.postUrl,
    authorName: row.authorName,
    authorHandle: row.authorHandle,
    postText: row.postText,
    ideaSummary: row.ideaSummary,
    category: row.category,
    linkedRepo: row.linkedRepo,
    linkedRepoUrl: row.linkedRepoUrl,
    likes: row.likes,
    reposts: row.reposts,
    views: row.views,
    postedDate: row.postedDate,
    reportedDate: row.reportedDate,
    searchQuery: row.searchQuery,
    flag: row.flag,
    museEvalStatus: row.museEvalStatus,
    museVerdict: row.museVerdict,
    museSummary: row.museSummary,
    museOverlap: parseMuseOverlap(row.museOverlap),
    museValue: row.museValue,
    museRisk: row.museRisk,
    museSkillSeed: parseMuseSkillSeed(row.museSkillSeed),
    museEvaluatedAt: row.museEvaluatedAt,
    spaceBuildStatus: row.spaceBuildStatus,
    spaceBuildName: row.spaceBuildName,
    spaceBuildSlug: row.spaceBuildSlug,
    spaceBuildUrl: row.spaceBuildUrl,
    spaceBuildNotes: row.spaceBuildNotes,
    spaceBuildRequestedAt: row.spaceBuildRequestedAt,
    spaceBuildCompletedAt: row.spaceBuildCompletedAt,
    boardStatus: row.boardStatus,
    boardSummary: row.boardSummary,
    boardRef: row.boardRef,
    boardUpdatedAt: row.boardUpdatedAt,
    integrateStatus: row.integrateStatus,
    integrateMode: row.integrateMode,
    integrateSummary: row.integrateSummary,
    integrateArtifacts: parseIntegrateArtifacts(row.integrateArtifacts),
    integrateRequestedAt: row.integrateRequestedAt,
    integrateCompletedAt: row.integrateCompletedAt,
  };
}

async function loadXIdea(ctx: Ctx, id: number): Promise<XIdeaOut> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.xIdeas)
    .where(eq(schema.xIdeas.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) throw new Error(`x idea ${id} not found`);
  return toXIdea(row);
}

// --- X idea lanes: SEND TO MUSE / CREATE A SPACE / SEND TO BOARD ----------
//
// The three project lanes, adapted to an X idea (a verified post + its
// idea summary + any linked repo). Each lane follows the house pattern:
// queue action marks the idea, records a request row, spawns a background
// task; the task writes back via the lane's complete action; the status
// read reconciles a dead task into FAILED so a card never spins forever.

type XMuseEvalRequestRow = typeof schema.xMuseEvalRequests.$inferSelect;
type XSpaceBuildRequestRow = typeof schema.xSpaceBuildRequests.$inferSelect;
type XBoardRequestRow = typeof schema.xBoardRequests.$inferSelect;

async function latestXMuseEvalRequest(ctx: Ctx, ideaId: number): Promise<XMuseEvalRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.xMuseEvalRequests).where(eq(schema.xMuseEvalRequests.xIdeaId, ideaId)).orderBy(desc(schema.xMuseEvalRequests.id)).limit(1);
  return rows[0] ?? null;
}

async function latestXSpaceBuildRequest(ctx: Ctx, ideaId: number): Promise<XSpaceBuildRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.xSpaceBuildRequests).where(eq(schema.xSpaceBuildRequests.xIdeaId, ideaId)).orderBy(desc(schema.xSpaceBuildRequests.id)).limit(1);
  return rows[0] ?? null;
}

async function latestXBoardRequest(ctx: Ctx, ideaId: number): Promise<XBoardRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.xBoardRequests).where(eq(schema.xBoardRequests.xIdeaId, ideaId)).orderBy(desc(schema.xBoardRequests.id)).limit(1);
  return rows[0] ?? null;
}

function toXMuseEvalStatus(row: XMuseEvalRequestRow | null): MuseEvalStatusOut {
  if (!row) return { status: "none", requestedAt: null, completedAt: null, error: "" };
  return { status: row.status, requestedAt: row.requestedAt, completedAt: row.completedAt, error: row.error };
}

function toXBoardStatus(row: XBoardRequestRow | null): UsefulStatusOut {
  if (!row) return { status: "none", requestedAt: null, completedAt: null, boardRefs: "", error: "" };
  return { status: row.status, requestedAt: row.requestedAt, completedAt: row.completedAt, boardRefs: row.boardRefs, error: row.error };
}

const xSpaceBuildStatusShape = z.object({
  status: z.enum(["none", "queued", "building", "done", "failed"]),
  requestedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  error: z.string(),
  name: z.string(),
  slug: z.string(),
  url: z.string(),
  notes: z.string(),
});
type XSpaceBuildStatusOut = z.infer<typeof xSpaceBuildStatusShape>;

function toXSpaceBuildStatus(idea: XIdeaOut, request: XSpaceBuildRequestRow | null): XSpaceBuildStatusOut {
  return {
    status: idea.spaceBuildStatus,
    requestedAt: idea.spaceBuildRequestedAt,
    completedAt: idea.spaceBuildCompletedAt,
    error: request && request.status === "FAILED" ? request.error : "",
    name: idea.spaceBuildName,
    slug: idea.spaceBuildSlug,
    url: idea.spaceBuildUrl,
    notes: idea.spaceBuildNotes,
  };
}

async function reconcileXMuseEvalRequest(ctx: Ctx, row: XMuseEvalRequestRow): Promise<XMuseEvalRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try { task = await ctx.agent.status(row.taskId); } catch { return row; }
  let failure: string | null = null;
  if (task.status === "failed") failure = task.failureReason ?? "The Muse evaluation task failed before it could report back.";
  else if (task.status === "not_found") failure = "The evaluation task is no longer running, so it never reported back. Tap ⤴ SEND TO MUSE to try again.";
  else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") failure = "The evaluation task finished without reporting a verdict. Tap ⤴ SEND TO MUSE to try again.";
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db.update(schema.xMuseEvalRequests).set({ status: "FAILED", error: failure, completedAt }).where(eq(schema.xMuseEvalRequests.id, row.id));
  await db.update(schema.xIdeas).set({ museEvalStatus: "failed", museSummary: failure, museEvaluatedAt: completedAt }).where(eq(schema.xIdeas.id, row.xIdeaId));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

async function reconcileXSpaceBuildRequest(ctx: Ctx, row: XSpaceBuildRequestRow): Promise<XSpaceBuildRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try { task = await ctx.agent.status(row.taskId); } catch { return row; }
  let failure: string | null = null;
  if (task.status === "failed") failure = task.failureReason ?? "The Space build task failed before it could report back.";
  else if (task.status === "not_found") failure = "The build task is no longer running, so it never reported back. Tap Retry to build again.";
  else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") failure = "The build task finished without reporting a result. Tap Retry to build again.";
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db.update(schema.xSpaceBuildRequests).set({ status: "FAILED", error: failure, completedAt }).where(eq(schema.xSpaceBuildRequests.id, row.id));
  await db.update(schema.xIdeas).set({ spaceBuildStatus: "failed", spaceBuildNotes: failure, spaceBuildCompletedAt: completedAt }).where(eq(schema.xIdeas.id, row.xIdeaId));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

async function reconcileXBoardRequest(ctx: Ctx, row: XBoardRequestRow): Promise<XBoardRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try { task = await ctx.agent.status(row.taskId); } catch { return row; }
  let failure: string | null = null;
  if (task.status === "failed") failure = task.failureReason ?? "The Board swarm task failed before it could report back.";
  else if (task.status === "not_found") failure = "The Board swarm task is no longer running, so it never reported back. Tap SEND TO BOARD to try again.";
  else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") failure = "The Board swarm task finished without reporting a verdict. Tap SEND TO BOARD to try again.";
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db.update(schema.xBoardRequests).set({ status: "FAILED", error: failure, completedAt }).where(eq(schema.xBoardRequests.id, row.id));
  await db.update(schema.xIdeas).set({ boardStatus: "FAILED", boardSummary: failure, boardUpdatedAt: completedAt }).where(eq(schema.xIdeas.id, row.xIdeaId));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

function xIdeaContextLines(idea: XIdeaOut): string[] {
  const lines = [
    `THE X IDEA`,
    `- Post: ${idea.postUrl}`,
    `- Author: ${idea.authorName}${idea.authorHandle ? ` (@${idea.authorHandle})` : ""}${idea.postedDate ? ` · posted ${idea.postedDate}` : ""} · ♥ ${idea.likes} · ↻ ${idea.reposts}${idea.views > 0 ? ` · ◉ ${idea.views}` : ""}`,
    `- Category: ${idea.category} · Found: ${idea.reportedDate}${idea.searchQuery ? ` · Search: "${idea.searchQuery}"` : ""}`,
    `- Post text (verified via FxTwitter at search time): ${idea.postText}`,
    `- Why this is an idea (the board's summary): ${idea.ideaSummary || "(none recorded)"}`,
  ];
  if (idea.linkedRepo) {
    lines.push(`- Repo the post links/names: ${idea.linkedRepo}${idea.linkedRepoUrl ? ` — ${idea.linkedRepoUrl}` : ""}`);
  } else {
    lines.push(`- Linked repo: none — this idea stands on the post itself.`);
  }
  if (idea.museEvalStatus === "done" && idea.museVerdict) {
    lines.push(`- Muse stack verdict already on the card: ${idea.museVerdict} — ${idea.museSummary}`);
  }
  if (idea.boardStatus === "DONE" && idea.boardSummary) {
    lines.push(`- Board swarm verdict already on the card: ${idea.boardSummary}`);
  }
  if (idea.spaceBuildStatus === "done") {
    lines.push(`- Space already built from this idea: ${idea.spaceBuildName} (${idea.spaceBuildUrl})`);
  }
  return lines;
}

async function dispatchXMuseEval(ctx: Ctx, ideaId: number): Promise<XIdeaOut> {
  const db = ctx.db<typeof schema>();
  const current = await loadXIdea(ctx, ideaId);
  if (current.museEvalStatus === "queued") {
    const openRaw = await latestXMuseEvalRequest(ctx, ideaId);
    const open = openRaw ? await reconcileXMuseEvalRequest(ctx, openRaw) : null;
    if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
      return await loadXIdea(ctx, ideaId);
    }
  }
  const requestedAt = new Date().toISOString();
  await db.update(schema.xIdeas).set({
    museEvalStatus: "queued",
    museVerdict: null,
    museSummary: "",
    museOverlap: "",
    museValue: "",
    museRisk: "",
    museSkillSeed: "",
    museEvaluatedAt: null,
  }).where(eq(schema.xIdeas.id, ideaId));
  await db.insert(schema.xMuseEvalRequests).values({ xIdeaId: ideaId, status: "QUEUED", requestedAt });
  const requestRow = await latestXMuseEvalRequest(ctx, ideaId);
  if (!requestRow) throw new Error("could not record the X idea Muse evaluation request");
  const idea = current;
  const message = [
    `Evaluate one X idea for the Git Search board's SEND TO MUSE lane (stack evaluation request #${requestRow.id}, X idea #${idea.id}). Dave's question is NOT "is this post popular" — it is: does the IDEA in this post add value to OUR stack (Dave's Muse stack: Plunder & Riffle, the custom skills, the connectors, the banked house rules)? You are Muse evaluating for Muse. This verdict is Dave's approval-gate input ONLY: nothing installs, publishes, sends, or spends from this lane.`,
    ``,
    ...xIdeaContextLines(idea),
    ``,
    `STEP 1 — WHAT THE IDEA ACTUALLY IS (measured, never the hype):`,
    `- Re-read the original post via the fxtwitter_post_reader skill (FxTwitter API first) and confirm the text/authorship above; if the post cannot be read, say so and judge only from what the board recorded — never invent post content.`,
    idea.linkedRepo
      ? `- The post links/names a repo (${idea.linkedRepo}): GET https://api.github.com/repos/${idea.linkedRepo} and read its README — judge the idea on what the repo actually does. If the API returns 404, say the named repo doesn't resolve and judge the idea on the post alone.`
      : `- There is no linked repo: judge the idea itself — the tool, workflow, or pattern the post describes — from the post text and any concrete source the post names that you can actually read in this run.`,
    ``,
    `STEP 2 — THE OVERLAP MAP (MANDATORY — a verdict with no overlap check is invalid):`,
    `Search OUR stack first, before judging the idea on its own merits:`,
    `- The custom skills: list ~/workspace/custom-skills/ and read the SKILL.md of any skill whose name or description touches this idea's job. Also use muse.skill_search for the idea's capability.`,
    `- The connectors on hand (system connectors under /opt/hatch/connectors/ and custom ones under ~/workspace/custom-connectors/).`,
    `- The TAKE-IDEAS rules already banked in ~/AGENTS.md and Dave's standing decisions in ~/MEMORY.md.`,
    `- Name EVERY existing skill / connector / banked rule this idea duplicates, extends, conflicts with, or is already covered by — each as { name, relation } with relation exactly one of "duplicates", "extends", "conflicts", "covers". If you genuinely find no overlap after actually searching, say so in the summary and pass overlap: [] — but the search must have happened.`,
    ``,
    `STEP 3 — EXACTLY ONE VERDICT (same set as the repo lane):`,
    `- "ADOPT" — take the tool/pattern as-is. RARE: only when it is real, safe, and nothing in the stack already covers it.`,
    `- "TAKE-IDEAS" — bank 1–6 named rules/patterns, do NOT install. Name the actual rules in the summary.`,
    `- "BUILD SKILL" — distil the idea into a NEW custom skill. Requires a skill seed (step 5). The seed only drafts — nothing is installed from this lane.`,
    `- "EXTEND SKILL" — patch ONE named existing skill, ONE named section only. Requires a skill seed naming that skill.`,
    `- "TRIAL" — a small reversible trial with a named proof and a named budget. Dave's tap is required before any spend or install — say so in the risk line.`,
    `- "SPACE" — the value here is as a Space, not a stack addition: hand off to CREATE A SPACE on this card. Say what the Space would be in the summary.`,
    `- "SKIP" — no value, OR value already covered, OR it conflicts with the stack. Say WHICH existing thing covers it (it must appear in the overlap map with relation "covers" or "conflicts").`,
    ``,
    `STEP 4 — VALUE + RISK:`,
    `- value: what changes in our stack if Dave takes this idea, in ONE concrete sentence.`,
    `- risk: the cost/risk line — any new API key, paid service, new infra, credential surface, or competing-harness flag. Write "None" for a factor that doesn't apply; anything unmeasured is "not measured" — never filled in.`,
    ``,
    `STEP 5 — SKILL SEED (only when the verdict is BUILD SKILL or EXTEND SKILL; otherwise skillSeed: null): name, 3–7 rules, source evidence from THIS run, and a boundary line naming what the skill must NOT duplicate.`,
    ``,
    `HONESTY RULES: every factual claim traces to a source you read in this run (the post, the repo, one of our skill files, a banked rule). Anything you could not measure is "not measured".`,
    ``,
    `WRITE BACK: call completeXMuseEval once with { ideaId: ${idea.id}, verdict, summary, overlap, value, risk, skillSeed }. Summary: one paragraph, plain language, naming what the idea actually is and the verdict reasoning. Max 1200 characters. If the evaluation cannot be completed, still call completeXMuseEval with verdict "SKIP", a summary saying plainly why, overlap: [], value "Not measured — the evaluation could not be completed.", risk "Not measured.", skillSeed: null — never invent a verdict.`,
  ].join("\n");
  let taskId = "";
  try {
    const spawned = await ctx.agent.spawnTask(message, { expectsAction: "completeXMuseEval", dedupeKey: `git-search-x-muse-eval-${requestRow.id}` });
    if (spawned.ok) taskId = spawned.taskId;
  } catch { taskId = ""; }
  if (taskId !== "") {
    await db.update(schema.xMuseEvalRequests).set({ status: "RUNNING", taskId }).where(eq(schema.xMuseEvalRequests.id, requestRow.id));
  } else {
    const failedAt = new Date().toISOString();
    const reason = "Couldn't start the evaluation — the Muse evaluation task didn't start. Tap ⤴ SEND TO MUSE to try again.";
    await db.update(schema.xMuseEvalRequests).set({ status: "FAILED", error: reason, completedAt: failedAt }).where(eq(schema.xMuseEvalRequests.id, requestRow.id));
    await db.update(schema.xIdeas).set({ museEvalStatus: "failed", museSummary: reason, museEvaluatedAt: failedAt }).where(eq(schema.xIdeas.id, ideaId));
  }
  ctx.invalidateQueries();
  return await loadXIdea(ctx, ideaId);
}

async function dispatchXSpaceBuild(ctx: Ctx, ideaId: number): Promise<XIdeaOut> {
  const db = ctx.db<typeof schema>();
  const current = await loadXIdea(ctx, ideaId);
  if (current.spaceBuildStatus === "queued" || current.spaceBuildStatus === "building") {
    const openRaw = await latestXSpaceBuildRequest(ctx, ideaId);
    const open = openRaw ? await reconcileXSpaceBuildRequest(ctx, openRaw) : null;
    if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
      return await loadXIdea(ctx, ideaId);
    }
  }
  const requestedAt = new Date().toISOString();
  await db.update(schema.xIdeas).set({
    spaceBuildStatus: "queued",
    spaceBuildName: "",
    spaceBuildSlug: "",
    spaceBuildUrl: "",
    spaceBuildNotes: "",
    spaceBuildRequestedAt: requestedAt,
    spaceBuildCompletedAt: null,
  }).where(eq(schema.xIdeas.id, ideaId));
  await db.insert(schema.xSpaceBuildRequests).values({ xIdeaId: ideaId, status: "QUEUED", requestedAt });
  const requestRow = await latestXSpaceBuildRequest(ctx, ideaId);
  if (!requestRow) throw new Error("could not record the X idea Space build request");
  const idea = current;
  const message = [
    `Build a brand-new Muse Space from an X idea on the Git Search board (CREATE A SPACE build request #${requestRow.id}, X idea #${idea.id}). Dave tapped 🏗️ CREATE A SPACE on this idea's card — that tap IS his approval for this specific build, the same as a BUILD IT tap in the SMB Lead Magnet Factory. Build it for real; do not just write a plan.`,
    ``,
    ...xIdeaContextLines(idea),
    ``,
    `STEP 1 — DERIVE THE SPACE CONCEPT from the idea (the button never dead-ends):`,
    `- Re-read the original post via the fxtwitter_post_reader skill (FxTwitter API first)${idea.linkedRepo ? ` and measure the linked repo via the GitHub API + README (archived, pushed_at, license.spdx_id, topics, what it actually does)` : ""}. Fix the concept in one sentence — "For [SMB type], a Space that takes [ONE input] and autonomously [does the job] and delivers [finished result]." — plus its autonomous loop (what runs by itself, on what trigger), the house assets it leverages (from: P&R MCP, Agent37, Fish Audio, Whop / Whop Army, Starimg / DeepSeek-Luna, Upload-Post, Exa / Places, Cloudflare / Railway, Kaggle GPU, Telegram / WhatsApp intake, HyperFrames / video engine, Mnemos, Bankr / rotator), and its income path (buyer named — default SMB owners; price anchors: Whop plans $29/79/199, $20 Idea-to-App prompt, auction rotator spot, per-use credits 1 credit = $0.01/call and $0.25/render; unknown commission terms are "Unverified", projected money is SIMULATED). Build THAT concept.`,
    ``,
    `THE BUILD STANDARD (non-negotiable — this is what "done" means):`,
    `- AUTONOMOUS solution with ALL AI capabilities baked in: real inference-backed AI actions inside the product — no template generators, no placeholder logic, no fake data.`,
    `- NO-TYPING RULE: the Space takes at most ONE input (a URL, or a name + city, or a trade + city). The agent does the rest live — research + generation happen through the Space's queue + write-back pattern: the Space queues a job, Muse executes live through its own connectors, and writes the finished result back. API keys NEVER enter the Space.`,
    `- Recurring work runs ITSELF via scheduled refreshes / queue + write-back — nobody babysits it. One human approval gate is fine where Dave's rules require one (nothing publishes, sends, or spends without his approval for that specific item).`,
    idea.linkedRepo
      ? `- The linked repo is the inspiration and, where its license allows, the engine — read its README/license first and respect the license. If the license blocks reuse, build the concept fresh rather than copying code.`
      : `- There is no linked repo: build the concept fresh from the idea in the post.`,
    ``,
    `HOW TO BUILD: create the Space as a new TypeScript web artifact through the normal artifact build flow (your own build task — design it, build it, let it audit). Name it from the Space concept (not the post author's name). Keep the scope to the smallest real proof that delivers the finished result end to end.`,
    ``,
    `LIVE AI VERIFICATION GATE (before you may call anything done): run the finished Space's core AI action once, live, and confirm it returns a real AI-generated result for a real input — not a template, not an error, not an empty state. If the gate fails, fix the Space and re-verify. Only a passed gate counts as done.`,
    ``,
    `WRITE BACK: when the Space is built and verified, call completeXSpaceBuild once with { ideaId: ${idea.id}, spaceBuildStatus: "done", spaceBuildName: "<the built Space's display name>", spaceBuildSlug: "<the built Space's slug>", spaceBuildUrl: "<the built Space's link — the slug-based link the build produced>", spaceBuildNotes: "<2–4 plain sentences: the concept, its one input, what runs autonomously, and that the live AI verification gate passed>" }. If the build genuinely cannot be completed, call completeXSpaceBuild with spaceBuildStatus: "failed", empty name/slug/url, and spaceBuildNotes saying plainly why — never invent a Space, a slug, or a link.`,
  ].join("\n");
  let taskId = "";
  try {
    const spawned = await ctx.agent.spawnTask(message, { expectsAction: "completeXSpaceBuild", dedupeKey: `git-search-x-space-build-${requestRow.id}` });
    if (spawned.ok) taskId = spawned.taskId;
  } catch { taskId = ""; }
  if (taskId !== "") {
    await db.update(schema.xSpaceBuildRequests).set({ status: "RUNNING", taskId }).where(eq(schema.xSpaceBuildRequests.id, requestRow.id));
    await db.update(schema.xIdeas).set({ spaceBuildStatus: "building" }).where(eq(schema.xIdeas.id, ideaId));
  } else {
    const failedAt = new Date().toISOString();
    const reason = "Couldn't start the build — the build task didn't start. Tap Retry to try again.";
    await db.update(schema.xSpaceBuildRequests).set({ status: "FAILED", error: reason, completedAt: failedAt }).where(eq(schema.xSpaceBuildRequests.id, requestRow.id));
    await db.update(schema.xIdeas).set({ spaceBuildStatus: "failed", spaceBuildNotes: reason, spaceBuildCompletedAt: failedAt }).where(eq(schema.xIdeas.id, ideaId));
  }
  ctx.invalidateQueries();
  return await loadXIdea(ctx, ideaId);
}

async function dispatchXBoard(ctx: Ctx, ideaId: number): Promise<XIdeaOut> {
  const db = ctx.db<typeof schema>();
  const current = await loadXIdea(ctx, ideaId);
  if (current.boardStatus === "QUEUED") {
    const openRaw = await latestXBoardRequest(ctx, ideaId);
    const open = openRaw ? await reconcileXBoardRequest(ctx, openRaw) : null;
    if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
      return await loadXIdea(ctx, ideaId);
    }
  }
  const requestedAt = new Date().toISOString();
  await db.update(schema.xIdeas).set({ boardStatus: "QUEUED", boardUpdatedAt: requestedAt }).where(eq(schema.xIdeas.id, ideaId));
  await db.insert(schema.xBoardRequests).values({ xIdeaId: ideaId, status: "QUEUED", requestedAt });
  const requestRow = await latestXBoardRequest(ctx, ideaId);
  if (!requestRow) throw new Error("could not record the Board request");
  const idea = current;
  const subject = idea.linkedRepo || `X idea by ${idea.authorHandle ? `@${idea.authorHandle}` : idea.authorName}`;
  const message = [
    `Run a SEND TO BOARD swarm review for one X idea on the Git Search board (Board request #${requestRow.id}, X idea #${idea.id}). The verdict goes to "the swarm" — the Vercel Board review swarm — the same three-lens review the GitHub projects get from MAKE IT USEFUL, adapted to an idea from X.`,
    ``,
    ...xIdeaContextLines(idea),
    ``,
    `THE BOARD (Vercel Board — Dave's review swarm lives here)`,
    `- CLI: ~/workspace/tools/vercel-cli/node_modules/.bin/vercel — ALWAYS pass --as muse on board commands. Board profile is muse; the only channel so far is "general" — post the swarm there.`,
    `- Dave's board rule: reviews are READ-ONLY — read the original post (FxTwitter), the linked repo's README/license/issues if there is one; install nothing, run nothing.`,
    ``,
    `RUN THE SWARM — three lens tasks, created in this order:`,
    `1. Create three board tasks in channel "general", one per lens, each with labels kind=x-idea-review, subject=${subject}, and lens=<lens name>:`,
    `   - lens=practical-fit — "X IDEA · ${subject} · PRACTICAL FIT: What would Dave actually use this idea for in his real stack (Plunder & Riffle MCP engine, Whoparmy, Agent37 workforce, Cloudflare, Upload-Post, Fish Audio, the Git Search board itself)? Name the concrete first use, or say plainly there isn't one."`,
    `   - lens=buildability — "X IDEA · ${subject} · BUILDABILITY: Could this idea become a real thing — a Space, a skill, or a product feature? Judge from the post and ${idea.linkedRepo ? "the linked repo's README/license/recency" : "any concrete source the post names"}: what's the smallest real proof, and what blocks it?"`,
    `   - lens=risks-alternatives — "X IDEA · ${subject} · RISKS & ALTERNATIVES: Hype check (does the post overclaim?), risks, and whether anything already in Dave's stack or already on the Git Search board covers this idea better."`,
    `   Command shape: ~/workspace/tools/vercel-cli/node_modules/.bin/vercel board tasks create general "<task text>" --as muse --label kind=x-idea-review --label subject=${subject} --label lens=<lens name> --json — capture each task's message id from the JSON output.`,
    `2. Work each lens yourself as a swarm worker: read the sources live (the post via FxTwitter${idea.linkedRepo ? ", the linked repo's README/license/issues via GitHub" : ""} — every fact from a page or API response you read in THIS run; never invent counts, dates, or capabilities), claim the task (vercel board tasks claim <id> --as muse-1 for practical-fit, --as muse-2 for buildability, --as muse-3 for risks-alternatives), post the lens findings as a reply in its thread (vercel board reply <id> "<findings>" --as muse-N), then complete it (vercel board tasks complete <id> "<one-line lens verdict>" --as muse-N).`,
    `3. Read the three threads back (vercel board read <id> --as muse --json) and confirm all three tasks show completed before you synthesize.`,
    ``,
    `WRITE THE VERDICT BACK through this artifact's actions:`,
    `- Call completeXBoard once with { id: ${idea.id}, status: "DONE", summary: "<one plain-language verdict, 600 characters max: is this idea worth acting on, for what exactly, and the main catch — synthesized from the three lens reviews>", boardRefs: "<the three board task message ids, comma-separated>" }.`,
    `- If the swarm cannot run (board CLI unreachable, post unreadable), still call completeXBoard with status "FAILED", a short plain-language reason as summary, and boardRefs set to whatever task ids were created (or omit boardRefs if none were).`,
  ].join("\n");
  let taskId = "";
  try {
    const spawned = await ctx.agent.spawnTask(message, { expectsAction: "completeXBoard", dedupeKey: `git-search-x-board-${requestRow.id}` });
    if (spawned.ok) taskId = spawned.taskId;
  } catch { taskId = ""; }
  if (taskId !== "") {
    await db.update(schema.xBoardRequests).set({ status: "RUNNING", taskId }).where(eq(schema.xBoardRequests.id, requestRow.id));
  } else {
    const failedAt = new Date().toISOString();
    const reason = "Couldn't reach the Board — the review task didn't start. Tap SEND TO BOARD to try again.";
    await db.update(schema.xBoardRequests).set({ status: "FAILED", error: reason, completedAt: failedAt }).where(eq(schema.xBoardRequests.id, requestRow.id));
    await db.update(schema.xIdeas).set({ boardStatus: "FAILED", boardSummary: reason, boardUpdatedAt: failedAt }).where(eq(schema.xIdeas.id, ideaId));
  }
  ctx.invalidateQueries();
  return await loadXIdea(ctx, ideaId);
}

const xSearchStatusShape = z.object({
  status: z.enum(["none", "QUEUED", "RUNNING", "DONE", "FAILED"]),
  requestedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  inserted: z.number().nullable(),
  skipped: z.number().nullable(),
  error: z.string(),
  query: z.string(),
  lastReportedDate: z.string().nullable(),
});

type XSearchRequestRow = typeof schema.xSearchRequests.$inferSelect;
type XSearchStatusOut = z.infer<typeof xSearchStatusShape>;

async function latestXSearchRequest(
  ctx: Ctx,
): Promise<XSearchRequestRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.xSearchRequests)
    .orderBy(desc(schema.xSearchRequests.id))
    .limit(1);
  return rows[0] ?? null;
}

async function lastXIdeaReportedDate(ctx: Ctx): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select({ reportedDate: schema.xIdeas.reportedDate }).from(schema.xIdeas);
  let latest: string | null = null;
  for (const row of rows) {
    if (latest === null || row.reportedDate > latest) latest = row.reportedDate;
  }
  return latest;
}

function toXSearchStatus(
  row: XSearchRequestRow | null,
  lastDate: string | null,
): XSearchStatusOut {
  if (!row) {
    return {
      status: "none",
      requestedAt: null,
      completedAt: null,
      inserted: null,
      skipped: null,
      error: "",
      query: "",
      lastReportedDate: lastDate,
    };
  }
  return {
    status: row.status,
    requestedAt: row.requestedAt,
    completedAt: row.completedAt,
    inserted: row.inserted,
    skipped: row.skipped,
    error: row.error,
    query: row.query,
    lastReportedDate: lastDate,
  };
}

async function reconcileXSearchRequest(
  ctx: Ctx,
  row: XSearchRequestRow,
): Promise<XSearchRequestRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try {
    task = await ctx.agent.status(row.taskId);
  } catch {
    return row;
  }
  let failure: string | null = null;
  if (task.status === "failed") {
    failure = task.failureReason ?? "The X search task failed before it could report back.";
  } else if (task.status === "not_found") {
    failure = "The X search task is no longer running, so it never reported back. Tap Search X to try again.";
  } else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") {
    failure = "The X search task finished without reporting results. Tap Search X to try again.";
  }
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db
    .update(schema.xSearchRequests)
    .set({ status: "FAILED", error: failure, completedAt })
    .where(eq(schema.xSearchRequests.id, row.id));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

const xIdeaInput = z.object({
  postUrl: z.string().min(1).max(500),
  authorName: z.string().max(200),
  authorHandle: z.string().max(100),
  postText: z.string().max(4000),
  ideaSummary: z.string().max(1200),
  category: categoryEnum,
  linkedRepo: z.string().max(300),
  linkedRepoUrl: z.string().max(500),
  likes: z.number().int().nonnegative(),
  reposts: z.number().int().nonnegative(),
  views: z.number().int().nonnegative(),
  postedDate: z.string().max(40),
  reportedDate: z.string().max(20),
  searchQuery: z.string().max(500),
});

const scanProjectInput = z.object({
  repo: z.string().min(1),
  url: z.string().min(1),
  description: z.string(),
  category: categoryEnum,
  updatedDate: z.string(),
  license: z.string(),
  deployDifficulty: difficultyEnum,
  deployNote: z.string(),
  why: z.string(),
  watchOuts: z.string(),
  stars: z.number().int().nonnegative(),
  reportedDate: z.string(),
  isUpdate: z.boolean(),
});

// --- SEND GIT SEARCH lane (header ⤴ SEND TO MUSE button) -------------------
//
// Dave's fastest path to done: one tap sends a SET of board projects to
// Muse (the stack owner) or to Joe (Jobless Joe) — no re-typing repos, no
// hand-carrying cards. `queueGitSearchDispatch` snapshots the chosen set
// onto the dispatch row, spawns the recipient task with the full board
// context for every item, and the task writes back what it actually did
// via `completeGitSearchDispatch`. Dave's standing gates still hold inside
// the brief: nothing installs, publishes, sends, or spends — those stay
// Dave's per-item tap.

const dispatchTargetEnum = z.enum(["muse", "joe"]);
const dispatchScopeEnum = z.enum(["shortlist", "space_candidates", "stack_wins", "all"]);

const dispatchShape = z.object({
  id: z.number(),
  target: dispatchTargetEnum,
  scope: dispatchScopeEnum,
  status: z.enum(["none", "QUEUED", "RUNNING", "DONE", "FAILED"]),
  requestedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  error: z.string(),
  summary: z.string(),
  itemCount: z.number().nullable(),
  itemRepos: z.array(z.string()),
});
type DispatchOut = z.infer<typeof dispatchShape>;
type DispatchRow = typeof schema.gitSearchDispatches.$inferSelect;

const DISPATCH_CAP = 25;

function parseItemRepos(raw: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === "string");
  } catch {
    return [];
  }
}

function toDispatch(row: DispatchRow | null): DispatchOut {
  if (!row) {
    return {
      id: 0,
      target: "muse",
      scope: "shortlist",
      status: "none",
      requestedAt: null,
      completedAt: null,
      error: "",
      summary: "",
      itemCount: null,
      itemRepos: [],
    };
  }
  return {
    id: row.id,
    target: row.target,
    scope: row.scope,
    status: row.status,
    requestedAt: row.requestedAt,
    completedAt: row.completedAt,
    error: row.error,
    summary: row.summary,
    itemCount: row.itemCount,
    itemRepos: parseItemRepos(row.itemRepos),
  };
}

async function latestDispatch(ctx: Ctx): Promise<DispatchRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.gitSearchDispatches)
    .orderBy(desc(schema.gitSearchDispatches.id))
    .limit(1);
  return rows[0] ?? null;
}

// Same dead-task reconciliation as every other lane: if the spawned
// dispatch task died without calling completeGitSearchDispatch, fold that
// into the stored row so the panel never shows a dispatch "running"
// forever.
async function reconcileDispatch(ctx: Ctx, row: DispatchRow): Promise<DispatchRow> {
  if (row.status !== "RUNNING" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try { task = await ctx.agent.status(row.taskId); } catch { return row; }
  let failure: string | null = null;
  if (task.status === "failed") failure = task.failureReason ?? "The dispatch task failed before it could report back.";
  else if (task.status === "not_found") failure = "The dispatch task is no longer running, so it never reported back. Tap Send again to re-dispatch.";
  else if (task.status === "completed" && task.returnContractStatus === "unsatisfied") failure = "The dispatch task finished without reporting back. Tap Send again to re-dispatch.";
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db.update(schema.gitSearchDispatches).set({ status: "FAILED", error: failure, completedAt }).where(eq(schema.gitSearchDispatches.id, row.id));
  return { ...row, status: "FAILED", error: failure, completedAt };
}

// The set a scope sends, in send order, dismissed projects always excluded.
// Capped at DISPATCH_CAP so one tap stays one workable batch.
async function selectDispatchProjects(
  ctx: Ctx,
  scope: z.infer<typeof dispatchScopeEnum>,
): Promise<ProjectRow[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.projects);
  const live = rows.filter((r) => r.flag !== "dismissed");
  let picked: ProjectRow[] = [];
  if (scope === "shortlist") {
    picked = live
      .filter((r) => r.flag === "shortlist")
      .sort((a, b) => b.reportedDate.localeCompare(a.reportedDate) || b.id - a.id);
  } else if (scope === "space_candidates") {
    picked = live
      .filter((r) => r.spaceVerdict === "SPACE_CANDIDATE" || r.spaceVerdict === "SPACE_IDEA")
      .sort((a, b) => (b.spaceScore ?? -1) - (a.spaceScore ?? -1) || b.id - a.id);
  } else if (scope === "stack_wins") {
    const wins = new Set(["ADOPT", "TAKE-IDEAS", "BUILD SKILL", "EXTEND SKILL"]);
    picked = live
      .filter((r) => r.museEvalStatus === "done" && r.museVerdict !== null && wins.has(r.museVerdict))
      .sort((a, b) => (b.museEvaluatedAt ?? "").localeCompare(a.museEvaluatedAt ?? "") || b.id - a.id);
  } else {
    picked = live.sort((a, b) => b.reportedDate.localeCompare(a.reportedDate) || b.id - a.id);
  }
  return picked.slice(0, DISPATCH_CAP);
}

function dispatchItemLines(p: ProjectRow): string[] {
  const lines = [
    `- ${p.repo} — ${p.url}`,
    `  Category: ${p.category} · Stars: ${p.stars} · License: ${p.license} · Reported: ${p.reportedDate}`,
    `  What it is: ${p.description}`,
  ];
  if (p.analysisStatus === "done" && p.analysisVerdict) {
    lines.push(`  Git analysis: ${p.analysisVerdict} — ${p.analysisSummary}`);
  }
  if (p.usefulStatus === "DONE" && p.usefulSummary) {
    lines.push(`  Swarm usefulness verdict: ${p.usefulSummary}`);
  }
  if (p.spaceStatus === "done" && p.spaceVerdict) {
    lines.push(`  Space Potential: ${p.spaceScore}/100 ${p.spaceVerdict}${p.spaceIdea ? ` — ${p.spaceIdea}` : ""}`);
    if (p.spaceBuildStatus === "done") {
      lines.push(`  Space already built: ${p.spaceBuildName} (${p.spaceBuildUrl})`);
    }
  }
  if (p.museEvalStatus === "done" && p.museVerdict) {
    lines.push(`  Muse stack verdict: ${p.museVerdict} — ${p.museSummary}`);
    if (p.museValue) lines.push(`  Value if taken: ${p.museValue}`);
  }
  return lines;
}

const DISPATCH_SCOPE_LABELS: Record<z.infer<typeof dispatchScopeEnum>, string> = {
  shortlist: "Dave's shortlist",
  space_candidates: "Space Candidates + Space Ideas",
  stack_wins: "Stack Wins (Muse verdicts ADOPT / TAKE-IDEAS / BUILD SKILL / EXTEND SKILL)",
  all: "the whole board (newest first)",
};

async function dispatchGitSearch(
  ctx: Ctx,
  target: z.infer<typeof dispatchTargetEnum>,
  scope: z.infer<typeof dispatchScopeEnum>,
): Promise<DispatchOut> {
  const db = ctx.db<typeof schema>();
  const existingRaw = await latestDispatch(ctx);
  const existing = existingRaw ? await reconcileDispatch(ctx, existingRaw) : null;
  if (existing && (existing.status === "QUEUED" || existing.status === "RUNNING")) {
    return toDispatch(existing);
  }
  const picked = await selectDispatchProjects(ctx, scope);
  if (picked.length === 0) {
    const emptyReason =
      scope === "shortlist"
        ? "Nothing to send — the shortlist is empty. Star a project ☆ Shortlist first, or pick a different set."
        : scope === "space_candidates"
          ? "Nothing to send — no Space Candidates yet. Run ✦ SPACE POTENTIAL on a project first, or pick a different set."
          : scope === "stack_wins"
            ? "Nothing to send — no Stack Wins yet. Send a project to Muse from its card first, or pick a different set."
            : "Nothing to send — the board is empty.";
    throw new Error(emptyReason);
  }
  const requestedAt = new Date().toISOString();
  await db.insert(schema.gitSearchDispatches).values({
    target,
    scope,
    status: "QUEUED",
    requestedAt,
    itemCount: picked.length,
    itemRepos: JSON.stringify(picked.map((p) => p.repo)),
  });
  const row = await latestDispatch(ctx);
  if (!row) throw new Error("could not record the dispatch");
  const itemBlock = picked.flatMap((p, i) => [`${i + 1}.`, ...dispatchItemLines(p), ``]).join("\n");
  const recipientLines =
    target === "muse"
      ? [
          `You are Muse, Dave's main agent and the owner of his stack. Dave tapped ⤴ SEND TO MUSE on the Git Search board — his fastest path to done: instead of triaging cards one by one, he is handing you this set to WORK.`,
          ``,
          `YOUR JOB, in priority order:`,
          `1. For every item missing a verdict it needs, queue it through the Git Search Space's own actions: queueRepoAnalysis { id } for a missing git analysis, queueMuseEval { projectId } for a missing stack evaluation, queueSpacePotential { projectId } for a promising repo with no Space score. (Project ids: ${picked.map((p) => `${p.repo} = #${p.id}`).join(", ")}.) Queuing an evaluation is analysis, not a publish/send/spend — it is inside this dispatch's approval.`,
          `2. For items whose Muse verdict is already TAKE-IDEAS, bank the named rules exactly as the card's summary states them (AGENTS.md / the relevant standards note), following the house TAKE-IDEAS pattern — rules only, no installs.`,
          `3. For BUILD SKILL / EXTEND SKILL verdicts, draft the skill from the card's skill seed into ~/workspace/custom-skills/ as a DRAFT only — do not promote or publish it; Dave's per-item tap still gates that.`,
          `4. For SPACE_CANDIDATE items with no build yet, do NOT start the build from here — TURN INTO SPACE stays Dave's per-item tap. Instead leave each one a one-line build-ready note in your summary.`,
          `5. HARD GATES (Dave's standing rules, unchanged by this dispatch): nothing installs, publishes, sends, or spends. ADOPT and TRIAL items stop at a prepared brief naming exactly what Dave's tap would approve.`,
        ]
      : [
          `You are Joe — Jobless Joe, coordinator of the Jobless Joe agent team ("There are no jobs. So we stopped hunting them."). Dave tapped SEND TO JOE on the Git Search board: he is handing you this set of repos/tools to turn into Joe-lane work — business builds and content — because that's the fastest way these finds become something real.`,
          ``,
          `YOUR JOB, in priority order:`,
          `1. Rank the set for Joe's audience (SMB owners who need income, not hobbies): which of these could a real small business actually use or sell this week? Name the top 3 with the business type each fits.`,
          `2. For the #1 pick, draft the "Joe Builds It Live" angle: the business, the ONE input the setup takes, what gets built/delivered on camera, and the first concrete step. Follow the Story Gate + packaging foundation for the angle (format named, curiosity gap in the open, one-sentence retell).`,
          `3. For the rest of the top picks, one line each: the content or build angle and its first step.`,
          `4. HARD GATES (Dave's standing rules, unchanged by this dispatch): nothing publishes, posts, sends, or spends, and no outreach to any business — episode release and any contact stay Dave's separate word. Drafts and plans only.`,
        ];
  const message = [
    `Git Search dispatch #${row.id} — ${target === "muse" ? "SEND TO MUSE" : "SEND TO JOE"} (Dave's tap on the Git Search board's ⤴ SEND TO MUSE button IS his approval for this dispatch).`,
    ``,
    `THE SET — ${DISPATCH_SCOPE_LABELS[scope]}, ${picked.length} project${picked.length === 1 ? "" : "s"}:`,
    ``,
    itemBlock,
    ...recipientLines,
    ``,
    `WRITE BACK: when the work above is done, call completeGitSearchDispatch once with { dispatchId: ${row.id}, status: "DONE", summary: "<2–5 plain sentences: what you actually did — evaluations queued, rules banked, drafts made, Joe picks/angles — and what still waits on Dave's tap>" } (max 1500 characters). If the dispatch genuinely cannot be worked, call it with status "FAILED", the same summary field saying plainly why, and error set to the short reason. Never invent actions you did not take.`,
  ].join("\n");
  let taskId = "";
  try {
    const spawned = await ctx.agent.spawnTask(message, { expectsAction: "completeGitSearchDispatch", dedupeKey: `git-search-dispatch-${row.id}` });
    if (spawned.ok) taskId = spawned.taskId;
  } catch { taskId = ""; }
  if (taskId !== "") {
    await db.update(schema.gitSearchDispatches).set({ status: "RUNNING", taskId }).where(eq(schema.gitSearchDispatches.id, row.id));
    ctx.invalidateQueries();
    return toDispatch({ ...row, status: "RUNNING", taskId });
  }
  const failedAt = new Date().toISOString();
  const reason = `Couldn't start the dispatch — the ${target === "muse" ? "Muse" : "Joe"} task didn't start. Tap Send again.`;
  await db.update(schema.gitSearchDispatches).set({ status: "FAILED", error: reason, completedAt: failedAt }).where(eq(schema.gitSearchDispatches.id, row.id));
  ctx.invalidateQueries();
  return toDispatch({ ...row, status: "FAILED", error: reason, completedAt: failedAt });
}

// --- REPLICATE lane (here.now kit sharing) ----------------------------------
//
// Kits are shared by ONE here.now PAGE link — never a "Download Kit" button,
// never a direct zip link. `getReplicationManifest` serves the stored
// manifest + build prompt (seeded once from ./replication). The panel's
// "Give to Muse — here.now link" tap calls `queueReplicationKit`, which
// records a replication_kits row and immediately spawns the kit-assembly
// task; the task publishes the here.now page and writes its URL back via
// `completeReplicationKit`, which enforces server-side that a done kitUrl
// is an https URL on a .here.now host — never a .zip URL, never a local
// path.

const replicationSkillShape = z.object({
  name: z.string(),
  purpose: z.string(),
});
const replicationSupportingSkillShape = z.object({
  name: z.string(),
  purpose: z.string(),
  fallback: z.string(),
});
const replicationKeyShape = z.object({
  registryRow: z.number(),
  service: z.string(),
  required: z.boolean(),
  note: z.string(),
});
const replicationManifestShape = z.object({
  spaceSlug: z.string(),
  spaceName: z.string(),
  skillsCore: z.array(replicationSkillShape),
  skillsSupporting: z.array(replicationSupportingSkillShape),
  keys: z.array(replicationKeyShape),
  actions: z.array(z.string()),
  schemaSummary: z.string(),
  crons: z.array(z.object({ name: z.string(), schedule: z.string() })),
  executor: z.string(),
  privateDataExcluded: z.boolean(),
});
const replicationManifestResponse = z.object({
  manifest: replicationManifestShape.nullable(),
  buildPrompt: z.string(),
});
type ReplicationManifestOut = z.infer<typeof replicationManifestResponse>;

const replicationKitShape = z.object({
  id: z.number(),
  status: z.enum(["queued", "assembling", "done", "failed"]),
  kitUrl: z.string().nullable(),
  error: z.string().nullable(),
  requestedAt: z.string(),
  completedAt: z.string().nullable(),
});
type ReplicationKitOut = z.infer<typeof replicationKitShape>;
type ReplicationKitRow = typeof schema.replicationKits.$inferSelect;

function toReplicationKit(row: ReplicationKitRow): ReplicationKitOut {
  return {
    id: row.id,
    status: row.status,
    kitUrl: row.kitUrl,
    error: row.error,
    requestedAt: row.requestedAt,
    completedAt: row.completedAt,
  };
}

async function latestReplicationKit(
  ctx: Ctx,
): Promise<ReplicationKitRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.replicationKits)
    .orderBy(desc(schema.replicationKits.id))
    .limit(1);
  return rows[0] ?? null;
}

// If the spawned kit-assembly task died without calling
// completeReplicationKit, fold the runtime's task status into the stored
// row so the panel never shows a kit "assembling" forever.
async function reconcileReplicationKit(
  ctx: Ctx,
  row: ReplicationKitRow,
): Promise<ReplicationKitRow> {
  if (row.status !== "assembling" || row.taskId === "") return row;
  let task: Awaited<ReturnType<Ctx["agent"]["status"]>>;
  try {
    task = await ctx.agent.status(row.taskId);
  } catch {
    return row;
  }
  let failure: string | null = null;
  if (task.status === "failed") {
    failure =
      task.failureReason ??
      "The kit assembly task failed before it could report back.";
  } else if (task.status === "not_found") {
    failure =
      "The kit assembly task is no longer running, so it never reported back. Tap Try again to queue a fresh kit.";
  } else if (
    task.status === "completed" &&
    task.returnContractStatus === "unsatisfied"
  ) {
    failure =
      "The kit assembly task finished without reporting a kit link. Tap Try again to queue a fresh kit.";
  }
  if (failure === null) return row;
  const completedAt = new Date().toISOString();
  const db = ctx.db<typeof schema>();
  await db
    .update(schema.replicationKits)
    .set({ status: "failed", error: failure, completedAt })
    .where(eq(schema.replicationKits.id, row.id));
  return { ...row, status: "failed", error: failure, completedAt };
}

// Reads the stored manifest row; seeds it once from the spec constants in
// ./replication when the table is still empty (first read after the lane
// shipped). Returns null when nothing usable is stored.
async function loadReplicationManifest(
  ctx: Ctx,
): Promise<ReplicationManifestOut> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.replicationManifest)
    .orderBy(asc(schema.replicationManifest.id))
    .limit(1);
  let row = rows[0] ?? null;
  if (!row) {
    await db.insert(schema.replicationManifest).values({
      manifest: JSON.stringify(REPLICATION_MANIFEST),
      buildPrompt: REPLICATION_BUILD_PROMPT,
    });
    const seeded = await db
      .select()
      .from(schema.replicationManifest)
      .orderBy(asc(schema.replicationManifest.id))
      .limit(1);
    row = seeded[0] ?? null;
  }
  if (!row) return { manifest: null, buildPrompt: "" };
  try {
    const parsed = replicationManifestShape.safeParse(
      JSON.parse(row.manifest) as unknown,
    );
    return {
      manifest: parsed.success ? parsed.data : null,
      buildPrompt: row.buildPrompt,
    };
  } catch {
    return { manifest: null, buildPrompt: row.buildPrompt };
  }
}

export const Actions = {
  addProjects: defineAction({
    description:
      "Adds one day's scanned projects; rows whose repo + reportedDate already exist are skipped. Every inserted project is auto-queued for git analysis (the first step of the auto-analyse pipeline — analysis SEND/HOLD then auto-queues its SEND TO MUSE stack eval), up to a per-call cap; the rest are picked up by the board's autoAnalyzeBoard sweep. Returns {inserted, skipped}.",
    request: z.object({ projects: z.array(scanProjectInput) }),
    response: z.object({
      inserted: z.number(),
      skipped: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let inserted = 0;
      let skipped = 0;
      const insertedIds: number[] = [];
      for (const p of args.projects) {
        const existing = await db
          .select({ id: schema.projects.id })
          .from(schema.projects)
          .where(
            and(
              eq(schema.projects.repo, p.repo),
              eq(schema.projects.reportedDate, p.reportedDate),
            ),
          )
          .limit(1);
        if (existing.length > 0) {
          skipped += 1;
          continue;
        }
        await db.insert(schema.projects).values({
          repo: p.repo,
          url: p.url,
          description: p.description,
          category: p.category,
          updatedDate: p.updatedDate,
          license: p.license,
          deployDifficulty: p.deployDifficulty,
          deployNote: p.deployNote,
          why: p.why,
          watchOuts: p.watchOuts,
          stars: p.stars,
          reportedDate: p.reportedDate,
          isUpdate: p.isUpdate,
        });
        inserted += 1;
        const created = await db
          .select({ id: schema.projects.id })
          .from(schema.projects)
          .where(
            and(
              eq(schema.projects.repo, p.repo),
              eq(schema.projects.reportedDate, p.reportedDate),
            ),
          )
          .limit(1);
        if (created[0]) insertedIds.push(created[0].id);
      }
      // Auto-analyse: queue the git analysis for each new find right away
      // (capped per call — the board sweep drains any remainder).
      for (const id of insertedIds.slice(0, AUTO_DISPATCH_CAP)) {
        try {
          await dispatchAnalysis(ctx, id);
        } catch {
          // dispatchAnalysis records its own failure on the row; one bad
          // dispatch must not fail the whole scan write-back.
        }
      }
      if (inserted > 0) {
        ctx.invalidateQueries();
      }
      return { inserted, skipped };
    },
  }),

  getProjects: defineAction({
    description:
      "Lists scanned projects, newest reportedDate first. Optional text query (repo/description/why), exact category filter; dismissed rows are excluded unless includeDismissed is true. With winnersOnly, only stack winners (Muse verdict ADOPT / TAKE-IDEAS / BUILD SKILL / EXTEND SKILL) plus projects still moving through the auto-analyse pipeline are returned — decided non-winners are hidden.",
    request: z.object({
      query: z.string().optional(),
      category: categoryEnum.optional(),
      includeDismissed: z.boolean().optional(),
      winnersOnly: z.boolean().optional(),
    }),
    response: z.object({ projects: z.array(projectShape) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.projects)
        .orderBy(desc(schema.projects.reportedDate), desc(schema.projects.id));
      const q = args.query?.trim().toLowerCase() ?? "";
      const includeDismissed = args.includeDismissed ?? false;
      const winnersOnly = args.winnersOnly ?? false;
      const filtered = rows.filter((row) => {
        if (!includeDismissed && row.flag === "dismissed") return false;
        if (winnersOnly && !isStackWinner(row) && !projectInPipeline(row)) return false;
        if (args.category && row.category !== args.category) return false;
        if (q) {
          const haystack =
            `${row.repo}\n${row.description}\n${row.why}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });
      return { projects: filtered.map(toProject) };
    },
  }),

  getAutoStatus: defineAction({
    description:
      "Returns the auto-analyse pipeline counts for projects and X ideas: how many are waiting for git analysis, being analysed, waiting for their SEND TO MUSE stack eval, being evaluated, how many are stack winners (ADOPT / TAKE-IDEAS / BUILD SKILL / EXTEND SKILL), and how many decided rows the Winners-only view filters out.",
    request: z.object({}),
    response: autoStatusShape,
    async handler(ctx): Promise<AutoStatusOut> {
      return await computeAutoStatus(ctx);
    },
  }),

  autoAnalyzeBoard: defineAction({
    description:
      "Drains the auto-analyse backlog in one capped sweep: queues SEND TO MUSE stack evals for projects whose git analysis came back SEND or HOLD and that have no eval yet, queues git analyses for projects never analysed (or whose analysis failed), and queues stack evals for X ideas never evaluated. Newest first; at most `limit` steps (default 12, max 25) per call — call again to drain more. Returns the counts started plus the pipeline status after the sweep.",
    request: z.object({ limit: z.number().int().min(1).max(25).optional() }),
    response: z.object({
      analysisQueued: z.number(),
      museQueued: z.number(),
      xMuseQueued: z.number(),
      auto: autoStatusShape,
    }),
    async handler(ctx, args) {
      const started = await runAutoSweep(ctx, args.limit ?? AUTO_SWEEP_CAP);
      const auto = await computeAutoStatus(ctx);
      return { ...started, auto };
    },
  }),

  setProjectFlag: defineAction({
    description:
      "Sets Dave's flag on a project (none | shortlist | dismissed) and returns the updated project.",
    request: z.object({ id: z.number().int(), flag: flagEnum }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.projects)
        .set({ flag: args.flag })
        .where(eq(schema.projects.id, args.id));
      const project = await loadProject(ctx, args.id);
      ctx.invalidateQueries();
      return { project };
    },
  }),

  getScanStats: defineAction({
    description:
      "Returns board totals: project count, per-category counts, last reported scan date, shortlisted count, git-analysis counts (analysed, send, hold, skip, not_found), Space Potential counts (spaceCandidates, spaceIdeas, highestSpaceScore), SEND TO MUSE counts (muse: evaluated total plus the verdict breakdown, including stackWins = ADOPT + TAKE-IDEAS + BUILD SKILL + EXTEND SKILL), INTEGRATE counts (integrated total + in-flight), and the auto-analyse pipeline counts (auto).",
    request: z.object({}),
    response: z.object({
      totalProjects: z.number(),
      byCategory: z.object({
        "Free VPS tools": z.number(),
        "AI agents": z.number(),
        "API gateways": z.number(),
        "Automation scripts": z.number(),
        "Practical bots": z.number(),
      }),
      lastReportedDate: z.string().nullable(),
      shortlisted: z.number(),
      analysis: z.object({
        analysed: z.number(),
        send: z.number(),
        hold: z.number(),
        skip: z.number(),
        not_found: z.number(),
      }),
      spaceCandidates: z.number(),
      spaceIdeas: z.number(),
      highestSpaceScore: z.number().nullable(),
      muse: z.object({
        evaluated: z.number(),
        adopt: z.number(),
        takeIdeas: z.number(),
        buildSkill: z.number(),
        extendSkill: z.number(),
        trial: z.number(),
        space: z.number(),
        skip: z.number(),
        stackWins: z.number(),
      }),
      integrated: z.number(),
      integrating: z.number(),
      auto: autoStatusShape,
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const auto = await computeAutoStatus(ctx);
      const rows = await db
        .select({
          category: schema.projects.category,
          reportedDate: schema.projects.reportedDate,
          flag: schema.projects.flag,
          analysisStatus: schema.projects.analysisStatus,
          analysisVerdict: schema.projects.analysisVerdict,
          spaceVerdict: schema.projects.spaceVerdict,
          spaceScore: schema.projects.spaceScore,
          museEvalStatus: schema.projects.museEvalStatus,
          museVerdict: schema.projects.museVerdict,
          integrateStatus: schema.projects.integrateStatus,
        })
        .from(schema.projects);
      const byCategory: Record<(typeof schema.CATEGORIES)[number], number> = {
        "Free VPS tools": 0,
        "AI agents": 0,
        "API gateways": 0,
        "Automation scripts": 0,
        "Practical bots": 0,
      };
      let lastReportedDate: string | null = null;
      let shortlisted = 0;
      const analysis = { analysed: 0, send: 0, hold: 0, skip: 0, not_found: 0 };
      let spaceCandidates = 0;
      let spaceIdeas = 0;
      let highestSpaceScore: number | null = null;
      const muse = { evaluated: 0, adopt: 0, takeIdeas: 0, buildSkill: 0, extendSkill: 0, trial: 0, space: 0, skip: 0, stackWins: 0 };
      let integrated = 0;
      let integrating = 0;
      for (const row of rows) {
        byCategory[row.category] += 1;
        if (lastReportedDate === null || row.reportedDate > lastReportedDate) {
          lastReportedDate = row.reportedDate;
        }
        if (row.flag === "shortlist") shortlisted += 1;
        if (row.analysisStatus === "done") {
          analysis.analysed += 1;
          if (row.analysisVerdict === "SEND") analysis.send += 1;
          else if (row.analysisVerdict === "HOLD") analysis.hold += 1;
          else if (row.analysisVerdict === "SKIP") analysis.skip += 1;
          else if (row.analysisVerdict === "NOT_FOUND") analysis.not_found += 1;
        }
        if (row.spaceVerdict === "SPACE_CANDIDATE") spaceCandidates += 1;
        else if (row.spaceVerdict === "SPACE_IDEA") spaceIdeas += 1;
        if (row.spaceScore !== null && (highestSpaceScore === null || row.spaceScore > highestSpaceScore)) {
          highestSpaceScore = row.spaceScore;
        }
        if (row.museEvalStatus === "done" && row.museVerdict) {
          muse.evaluated += 1;
          if (row.museVerdict === "ADOPT") muse.adopt += 1;
          else if (row.museVerdict === "TAKE-IDEAS") muse.takeIdeas += 1;
          else if (row.museVerdict === "BUILD SKILL") muse.buildSkill += 1;
          else if (row.museVerdict === "EXTEND SKILL") muse.extendSkill += 1;
          else if (row.museVerdict === "TRIAL") muse.trial += 1;
          else if (row.museVerdict === "SPACE") muse.space += 1;
          else if (row.museVerdict === "SKIP") muse.skip += 1;
        }
        if (row.integrateStatus === "done") integrated += 1;
        if (row.integrateStatus === "queued" || row.integrateStatus === "running") integrating += 1;
      }
      muse.stackWins = muse.adopt + muse.takeIdeas + muse.buildSkill + muse.extendSkill;
      return {
        totalProjects: rows.length,
        byCategory,
        lastReportedDate,
        shortlisted,
        analysis,
        spaceCandidates,
        spaceIdeas,
        highestSpaceScore,
        muse,
        integrated,
        integrating,
        auto,
      };
    },
  }),

  queueSpacePotential: defineAction({
    description:
      "Queues (or re-queues) the Space Potential evaluation for one project: marks it queued and spawns the evaluation task that measures the repo on GitHub, applies the Space Potential rubric (autonomy / leverage / income / buildability), and writes back via completeSpacePotential. If an evaluation is already in flight, returns the project unchanged. Returns the project.",
    request: z.object({ projectId: z.number().int() }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const project = await dispatchSpacePotential(ctx, args.projectId);
      return { project };
    },
  }),

  completeSpacePotential: defineAction({
    description:
      "Writes back a Space Potential evaluation: total score (0–100), the four subscores (autonomy 0–30, leverage 0–25, income 0–30, buildability 0–15), the one-sentence Space idea, the autonomous loop, the house assets leveraged, the income path, and the first build step. The verdict is recomputed from the score (75+ SPACE_CANDIDATE, 55+ SPACE_IDEA, 35+ WATCH, else NOT_A_SPACE). Marks the project evaluated and closes its open evaluation request. Called by the spawned evaluation task. Returns the project.",
    request: z.object({
      projectId: z.number().int(),
      spaceScore: z.number().int().min(0).max(100),
      spaceAutonomy: z.number().int().min(0).max(30),
      spaceLeverage: z.number().int().min(0).max(25),
      spaceIncome: z.number().int().min(0).max(30),
      spaceBuildability: z.number().int().min(0).max(15),
      spaceVerdict: spaceVerdictEnum,
      spaceIdea: z.string().max(500),
      autonomousLoop: z.string().max(1200),
      leverageList: z.array(z.string().max(80)).max(20),
      incomePath: z.string().max(1200),
      spaceFirstStep: z.string().max(1200),
    }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const evaluatedAt = new Date().toISOString();
      await db.update(schema.projects).set({
        spaceScore: args.spaceScore,
        spaceAutonomy: args.spaceAutonomy,
        spaceLeverage: args.spaceLeverage,
        spaceIncome: args.spaceIncome,
        spaceBuildability: args.spaceBuildability,
        spaceVerdict: spaceVerdictForScore(args.spaceScore),
        spaceIdea: args.spaceIdea,
        autonomousLoop: args.autonomousLoop,
        spaceLeverageList: JSON.stringify(args.leverageList),
        incomePath: args.incomePath,
        spaceFirstStep: args.spaceFirstStep,
        spaceStatus: "done",
        spaceEvaluatedAt: evaluatedAt,
      }).where(eq(schema.projects.id, args.projectId));
      const open = await latestSpaceRequest(ctx, args.projectId);
      if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
        await db.update(schema.spacePotentialRequests).set({ status: "DONE", completedAt: evaluatedAt }).where(eq(schema.spacePotentialRequests.id, open.id));
      }
      const project = await loadProject(ctx, args.projectId);
      ctx.invalidateQueries();
      return { project };
    },
  }),

  getSpacePotentialStatus: defineAction({
    description:
      "Returns the latest Space Potential evaluation dispatch for a project (status, requested/completed times, failure reason), reconciling a dead evaluation task into FAILED.",
    request: z.object({ projectId: z.number().int() }),
    response: spaceStatusShape,
    async handler(ctx, args): Promise<SpaceStatusOut> {
      const raw = await latestSpaceRequest(ctx, args.projectId);
      const row = raw ? await reconcileSpaceRequest(ctx, raw) : null;
      return toSpaceStatus(row);
    },
  }),

  getSpaceCandidates: defineAction({
    description:
      "Lists projects whose Space Potential verdict is SPACE_CANDIDATE or SPACE_IDEA, sorted by spaceScore descending (dismissed projects excluded).",
    request: z.object({}),
    response: z.object({ projects: z.array(projectShape) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.projects);
      const filtered = rows
        .filter((row) => row.flag !== "dismissed" && (row.spaceVerdict === "SPACE_CANDIDATE" || row.spaceVerdict === "SPACE_IDEA"))
        .sort((a, b) => (b.spaceScore ?? -1) - (a.spaceScore ?? -1) || b.id - a.id);
      return { projects: filtered.map(toProject) };
    },
  }),

  queueSpaceBuild: defineAction({
    description:
      "Queues a TURN INTO SPACE build for one project (Dave's tap is his approval for that specific build): marks it queued, records a space_build_requests row, and spawns the build task carrying the repo, the Space Potential evaluation (idea, loop, leverage, income path, first step, scores) and the autonomous build standard. If the project has no evaluation yet, the task derives the Space concept from the repo + rubric first — the button never dead-ends. If a build is already queued/building, returns the project unchanged. Returns the project.",
    request: z.object({ projectId: z.number().int() }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const project = await dispatchSpaceBuild(ctx, args.projectId);
      return { project };
    },
  }),

  completeSpaceBuild: defineAction({
    description:
      "Writes back a TURN INTO SPACE build result: done with the built Space's name, slug, and link, or failed with the reason in spaceBuildNotes. Marks the project build state and closes its open build request. Called by the spawned build task after the live AI verification gate. Returns the project.",
    request: z.object({
      projectId: z.number().int(),
      spaceBuildStatus: z.enum(["done", "failed"]),
      spaceBuildName: z.string().max(200),
      spaceBuildSlug: z.string().max(120),
      spaceBuildUrl: z.string().max(600),
      spaceBuildNotes: z.string().max(2000),
    }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const completedAt = new Date().toISOString();
      await db.update(schema.projects).set({
        spaceBuildStatus: args.spaceBuildStatus,
        spaceBuildName: args.spaceBuildStatus === "done" ? args.spaceBuildName : "",
        spaceBuildSlug: args.spaceBuildStatus === "done" ? args.spaceBuildSlug : "",
        spaceBuildUrl: args.spaceBuildStatus === "done" ? args.spaceBuildUrl : "",
        spaceBuildNotes: args.spaceBuildNotes,
        spaceBuildCompletedAt: completedAt,
      }).where(eq(schema.projects.id, args.projectId));
      const open = await latestSpaceBuildRequest(ctx, args.projectId);
      if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
        await db.update(schema.spaceBuildRequests).set({
          status: args.spaceBuildStatus === "done" ? "DONE" : "FAILED",
          completedAt,
          error: args.spaceBuildStatus === "failed" ? args.spaceBuildNotes : open.error,
        }).where(eq(schema.spaceBuildRequests.id, open.id));
      }
      const project = await loadProject(ctx, args.projectId);
      ctx.invalidateQueries();
      return { project };
    },
  }),

  getSpaceBuildStatus: defineAction({
    description:
      "Returns the latest TURN INTO SPACE build state for a project (status, requested/completed times, failure reason, and the built Space's name/slug/url/notes), reconciling a dead build task into FAILED.",
    request: z.object({ projectId: z.number().int() }),
    response: spaceBuildStatusShape,
    async handler(ctx, args): Promise<SpaceBuildStatusOut> {
      const raw = await latestSpaceBuildRequest(ctx, args.projectId);
      const request = raw ? await reconcileSpaceBuildRequest(ctx, raw) : null;
      const project = await loadProject(ctx, args.projectId);
      return toSpaceBuildStatus(project, request);
    },
  }),

  queueMuseEval: defineAction({
    description:
      "Queues (or re-queues) a SEND TO MUSE stack evaluation for one project: marks it queued, records a muse_eval_requests row, and immediately spawns a Muse evaluation task carrying the repo, its git analysis / swarm verdict / Space Potential already on the card, and the full stack-eval rubric (measured repo read, mandatory overlap map against the house stack, exactly one verdict: ADOPT | TAKE-IDEAS | BUILD SKILL | EXTEND SKILL | TRIAL | SPACE | SKIP). If an evaluation is already in flight, returns the project unchanged. Returns the project.",
    request: z.object({ projectId: z.number().int() }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const project = await dispatchMuseEval(ctx, args.projectId);
      return { project };
    },
  }),

  completeMuseEval: defineAction({
    description:
      "Writes back a SEND TO MUSE stack evaluation: exactly one verdict (ADOPT | TAKE-IDEAS | BUILD SKILL | EXTEND SKILL | TRIAL | SPACE | SKIP), a plain-language summary, the mandatory overlap map (array of {name, relation: duplicates|extends|conflicts|covers} naming existing skills/connectors/banked rules), the one-sentence value, the cost/risk line, and — for BUILD SKILL / EXTEND SKILL — a skill draft seed {name, rules, evidence, boundary} (null otherwise). Marks the project evaluated and closes its open eval request. Called by the spawned Muse evaluation task. Returns the project.",
    request: z.object({
      projectId: z.number().int(),
      verdict: museVerdictEnum,
      summary: z.string().max(1200),
      overlap: z.array(museOverlapEntryShape).max(30),
      value: z.string().max(600),
      risk: z.string().max(900),
      skillSeed: museSkillSeedShape.nullable(),
    }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const evaluatedAt = new Date().toISOString();
      const seedApplies = args.verdict === "BUILD SKILL" || args.verdict === "EXTEND SKILL";
      await db.update(schema.projects).set({
        museEvalStatus: "done",
        museVerdict: args.verdict,
        museSummary: args.summary,
        museOverlap: JSON.stringify(args.overlap),
        museValue: args.value,
        museRisk: args.risk,
        museSkillSeed: seedApplies && args.skillSeed ? JSON.stringify(args.skillSeed) : "",
        museEvaluatedAt: evaluatedAt,
      }).where(eq(schema.projects.id, args.projectId));
      const open = await latestMuseEvalRequest(ctx, args.projectId);
      if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
        await db.update(schema.museEvalRequests).set({ status: "DONE", completedAt: evaluatedAt }).where(eq(schema.museEvalRequests.id, open.id));
      }
      const project = await loadProject(ctx, args.projectId);
      ctx.invalidateQueries();
      return { project };
    },
  }),

  getMuseEvalStatus: defineAction({
    description:
      "Returns the latest SEND TO MUSE evaluation dispatch for a project (status, requested/completed times, failure reason), reconciling a dead evaluation task into FAILED.",
    request: z.object({ projectId: z.number().int() }),
    response: museEvalStatusShape,
    async handler(ctx, args): Promise<MuseEvalStatusOut> {
      const raw = await latestMuseEvalRequest(ctx, args.projectId);
      const row = raw ? await reconcileMuseEvalRequest(ctx, raw) : null;
      return toMuseEvalStatus(row);
    },
  }),

  getStackWins: defineAction({
    description:
      "Lists projects whose SEND TO MUSE verdict is ADOPT, TAKE-IDEAS, BUILD SKILL, or EXTEND SKILL (the Stack Wins), newest evaluated first (dismissed projects excluded).",
    request: z.object({}),
    response: z.object({ projects: z.array(projectShape) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.projects);
      const wins = new Set(["ADOPT", "TAKE-IDEAS", "BUILD SKILL", "EXTEND SKILL"]);
      const filtered = rows
        .filter((row) => row.flag !== "dismissed" && row.museEvalStatus === "done" && row.museVerdict !== null && wins.has(row.museVerdict))
        .sort((a, b) => (b.museEvaluatedAt ?? "").localeCompare(a.museEvaluatedAt ?? "") || b.id - a.id);
      return { projects: filtered.map(toProject) };
    },
  }),

  queueIntegrate: defineAction({
    description:
      "Queues an INTEGRATE INTO STACK job for one project (Dave's tap is his approval for that specific integration): marks it queued, records an integrate_requests row, and spawns the integration task that actually does the work — steal patterns, bank TAKE-IDEAS rules, draft a BUILD SKILL, patch an EXTEND SKILL, or prepare an ADOPT brief — based on the mode (auto derives from the Muse verdict; explicit modes: steal | take-ideas | build-skill | extend-skill | adopt | trial). If an integration is already in flight, returns the project unchanged. Returns the project.",
    request: z.object({ projectId: z.number().int(), mode: integrateModeEnum.optional() }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const project = await dispatchIntegrate(ctx, args.projectId, args.mode ?? "auto");
      return { project };
    },
  }),

  completeIntegrate: defineAction({
    description:
      "Writes back an INTEGRATE INTO STACK result for a project: done with the mode actually run, a plain-language summary of what was integrated, and the artifacts created (file paths / skill names / banked rule titles), or failed with the reason in summary. Marks the project integrate state and closes its open integrate request. Called by the spawned integration task. Returns the project.",
    request: z.object({
      projectId: z.number().int(),
      status: z.enum(["done", "failed"]),
      mode: integrateModeEnum,
      summary: z.string().max(2000),
      artifacts: z.array(z.string().max(500)).max(30),
    }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const completedAt = new Date().toISOString();
      await db.update(schema.projects).set({
        integrateStatus: args.status,
        integrateMode: args.mode,
        integrateSummary: args.summary,
        integrateArtifacts: JSON.stringify(args.status === "done" ? args.artifacts : []),
        integrateCompletedAt: completedAt,
      }).where(eq(schema.projects.id, args.projectId));
      const open = await latestIntegrateRequest(ctx, args.projectId);
      if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
        await db.update(schema.integrateRequests).set({
          status: args.status === "done" ? "DONE" : "FAILED",
          completedAt,
          error: args.status === "failed" ? args.summary : open.error,
        }).where(eq(schema.integrateRequests.id, open.id));
      }
      const project = await loadProject(ctx, args.projectId);
      ctx.invalidateQueries();
      return { project };
    },
  }),

  getIntegrateStatus: defineAction({
    description:
      "Returns the latest INTEGRATE INTO STACK state for a project (status, mode, summary, artifacts, failure reason), reconciling a dead integration task into FAILED.",
    request: z.object({ projectId: z.number().int() }),
    response: integrateStatusShape,
    async handler(ctx, args): Promise<IntegrateStatusOut> {
      const raw = await latestIntegrateRequest(ctx, args.projectId);
      const row = raw ? await reconcileIntegrateRequest(ctx, raw) : null;
      const project = await loadProject(ctx, args.projectId);
      return toIntegrateStatus(project, row);
    },
  }),

  getIntegrated: defineAction({
    description:
      "Lists projects already integrated into the stack (integrateStatus done), newest integrated first (dismissed excluded).",
    request: z.object({}),
    response: z.object({ projects: z.array(projectShape) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.projects);
      const filtered = rows
        .filter((row) => row.flag !== "dismissed" && row.integrateStatus === "done")
        .sort((a, b) => (b.integrateCompletedAt ?? "").localeCompare(a.integrateCompletedAt ?? "") || b.id - a.id);
      return { projects: filtered.map(toProject) };
    },
  }),

  submitRepoQuery: defineAction({
    description:
      "Query intake: accepts a GitHub URL, an owner/repo, or a free-text search topic. A repo creates/finds its project row (source: manual query) and immediately spawns its git analysis. Free text records a repo-search request and spawns a GitHub repository search that adds the top matches and queues an analysis for each. Always returns what was accepted.",
    request: z.object({ query: z.string().trim().min(1).max(500) }),
    response: z.object({
      kind: z.enum(["repo", "search"]),
      query: z.string(),
      message: z.string(),
      projects: z.array(projectShape),
      requestId: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const parsed = parseRepoQuery(args.query);
      if (parsed.kind === "repo") {
        const today = todayInNY();
        const all = await db.select().from(schema.projects);
        let existing = all.find((r) => r.repo.toLowerCase() === parsed.full.toLowerCase());
        if (!existing) {
          await db.insert(schema.projects).values({
            repo: parsed.full,
            url: `https://github.com/${parsed.full}`,
            description: "Added from your query — git analysis is measuring this repo now.",
            category: "AI agents",
            updatedDate: today,
            license: "unavailable",
            deployDifficulty: "Medium",
            deployNote: "Pending git analysis",
            why: "Added manually via query intake.",
            watchOuts: "",
            stars: 0,
            reportedDate: today,
            isUpdate: false,
            source: "manual query",
          });
          const refreshed = await db.select().from(schema.projects);
          existing = refreshed.find((r) => r.repo.toLowerCase() === parsed.full.toLowerCase());
          if (!existing) throw new Error("could not create the project for that repo");
        }
        const project = await dispatchAnalysis(ctx, existing.id);
        ctx.invalidateQueries();
        return {
          kind: "repo" as const,
          query: args.query,
          message: `Added ${parsed.full} — git analysis is running. The verdict will land on its card.`,
          projects: [project],
          requestId: null,
        };
      }
      // Free-text: GitHub repository search via a spawned task.
      const requestedAt = new Date().toISOString();
      await db.insert(schema.repoQueryRequests).values({ query: parsed.query, kind: "search", status: "QUEUED", requestedAt });
      let row = await latestRepoQueryRequest(ctx);
      if (!row) throw new Error("could not record the repo search request");
      const today = todayInNY();
      const boardRows = await db.select({ repo: schema.projects.repo }).from(schema.projects);
      const boardRepos = [...new Set(boardRows.map((r) => r.repo))];
      const safeQuery = parsed.query.replace(/"/g, "'");
      const message = [
        `Run a GitHub repository search for the Git Search board (repo query request #${row.id}). Dave typed a free-text topic in the query intake: "${safeQuery}".`,
        ``,
        `SEARCH:`,
        `- Query the GitHub repository search API: GET https://api.github.com/search/repositories?q=${encodeURIComponent(parsed.query)}&sort=stars&order=desc&per_page=5 — read the response in THIS run. If the API needs URL-encoding fixes, adjust the query string but keep the topic.`,
        `- Take the top 5 matching repos at most. Skip any already on the board: ${boardRepos.length > 0 ? boardRepos.join(", ") : "(board is empty)"} — count those as skipped.`,
        `- For each remaining repo, read its repo object from the search results (full_name, html_url, description, stargazers_count, license.spdx_id, pushed_at/updated_at). Assign exactly one category using these exact names: "Free VPS tools", "AI agents", "API gateways", "Automation scripts", "Practical bots" — pick the closest fit. Set deployDifficulty "Medium" and deployNote "Pending git analysis" unless the description makes the deploy path obvious; why = "Found via topic search: ${safeQuery}"; watchOuts = "".`,
        ``,
        `WRITE BACK through this artifact's actions:`,
        `1. Call addProjects once with { projects: [...] } using reportedDate = "${today}" (today, America/New_York), isUpdate false, updatedDate = the repo's pushed/updated date (YYYY-MM-DD) from the API, license = SPDX id or "none", stars = the number you read, description = the repo description or "" if none. addProjects AUTO-QUEUES the git analysis for every project it inserts (and a SEND/HOLD analysis auto-queues the stack evaluation) — you do not need to queue anything yourself.`,
        `2. Then find each added project: call getProjects with { query: "<owner/name>" } for each repo and note its id (for the write-back list below).`,
        `4. Finally call completeRepoQuerySearch with { requestId: ${row.id}, status: "DONE", inserted: <inserted from addProjects>, skipped: <skipped from addProjects plus board duplicates you skipped>, projectIds: [<the project ids you queued analysis for>] }. If the search returns nothing, still call it DONE with inserted 0, skipped 0, projectIds []. If the search itself fails, call it with status "FAILED" and a short plain-language error.`,
      ].join("\n");
      let taskId = "";
      try {
        const spawned = await ctx.agent.spawnTask(message, { expectsAction: "completeRepoQuerySearch", dedupeKey: `git-search-repo-query-${row.id}` });
        if (spawned.ok) taskId = spawned.taskId;
      } catch { taskId = ""; }
      if (taskId !== "") {
        await db.update(schema.repoQueryRequests).set({ status: "RUNNING", taskId }).where(eq(schema.repoQueryRequests.id, row.id));
        row = { ...row, status: "RUNNING", taskId };
      } else {
        const failedAt = new Date().toISOString();
        const reason = "Couldn't start the repo search — the search task didn't start. Try the query again.";
        await db.update(schema.repoQueryRequests).set({ status: "FAILED", error: reason, completedAt: failedAt }).where(eq(schema.repoQueryRequests.id, row.id));
        row = { ...row, status: "FAILED", error: reason, completedAt: failedAt };
      }
      ctx.invalidateQueries();
      return {
        kind: "search" as const,
        query: parsed.query,
        message: taskId !== "" ? `Searching GitHub for “${parsed.query}” — top matches will appear on the board, each with its own analysis.` : "Couldn't start the repo search — try the query again.",
        projects: [],
        requestId: row.id,
      };
    },
  }),

  queueRepoAnalysis: defineAction({
    description:
      "Queues (or re-queues) the git analysis for one project: marks it queued and spawns the analysis task that measures the repo on GitHub and writes back via completeRepoAnalysis. If an analysis is already in flight, returns the project unchanged. Returns the project.",
    request: z.object({ id: z.number().int() }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const project = await dispatchAnalysis(ctx, args.id);
      return { project };
    },
  }),

  completeRepoAnalysis: defineAction({
    description:
      "Writes back a git analysis verdict (SEND | HOLD | SKIP | NOT_FOUND) with a plain-language summary and the measured facts object; marks the project analysis done and closes its open analysis request. Auto-pipeline: a SEND or HOLD verdict immediately queues the project's SEND TO MUSE stack eval (unless one is already done or in flight) — SKIP / NOT_FOUND end the chain. Called by the spawned analysis task. Returns the project.",
    request: z.object({
      projectId: z.number().int(),
      verdict: analysisVerdictEnum,
      summary: z.string().max(1200),
      facts: analysisFactsShape,
    }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const analysedAt = new Date().toISOString();
      const summary = args.verdict === "NOT_FOUND" && args.summary.trim() === "" ? "This repo doesn't exist on GitHub (404) — nothing to review." : args.summary;
      await db.update(schema.projects).set({
        analysisStatus: "done",
        analysisVerdict: args.verdict,
        analysisSummary: summary,
        analysisFacts: JSON.stringify(args.facts),
        analysedAt,
      }).where(eq(schema.projects.id, args.projectId));
      const open = await latestAnalysisRequest(ctx, args.projectId);
      if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
        await db.update(schema.repoAnalysisRequests).set({ status: "DONE", completedAt: analysedAt }).where(eq(schema.repoAnalysisRequests.id, open.id));
      }
      // Auto-pipeline stage 2: a repo that passed the gate (SEND, or HOLD
      // — real but weak, still worth the stack judge) goes straight to its
      // SEND TO MUSE stack evaluation with no tap from Dave. A dispatch
      // failure is recorded on the project by dispatchMuseEval itself and
      // must not fail this write-back.
      if (args.verdict === "SEND" || args.verdict === "HOLD") {
        const fresh = await loadProject(ctx, args.projectId);
        if (fresh.museEvalStatus === "none" || fresh.museEvalStatus === "failed") {
          try {
            await dispatchMuseEval(ctx, args.projectId);
          } catch {
            // The eval stays "none"/"failed" and the board sweep retries it.
          }
        }
      }
      const project = await loadProject(ctx, args.projectId);
      ctx.invalidateQueries();
      return { project };
    },
  }),

  getRepoQueryStatus: defineAction({
    description:
      "Returns the latest free-text repo query (GitHub search) request: status, query, inserted/skipped counts, failure reason, and result project ids, reconciling a dead search task into FAILED.",
    request: z.object({}),
    response: repoQueryStatusShape,
    async handler(ctx): Promise<RepoQueryStatusOut> {
      const raw = await latestRepoQueryRequest(ctx);
      const row = raw ? await reconcileRepoQueryRequest(ctx, raw) : null;
      return toRepoQueryStatus(row);
    },
  }),

  completeRepoQuerySearch: defineAction({
    description:
      "Closes out a free-text repo query search: DONE with inserted/skipped counts and the project ids that got an analysis queued, or FAILED with a plain-language reason. Called by the spawned search task; returns the repo query status.",
    request: z.object({
      requestId: z.number().int(),
      status: z.enum(["DONE", "FAILED"]),
      inserted: z.number().int().nonnegative().optional(),
      skipped: z.number().int().nonnegative().optional(),
      projectIds: z.array(z.number().int()).optional(),
      error: z.string().max(500).optional(),
    }),
    response: repoQueryStatusShape,
    async handler(ctx, args): Promise<RepoQueryStatusOut> {
      const db = ctx.db<typeof schema>();
      await db.update(schema.repoQueryRequests).set({
        status: args.status,
        completedAt: new Date().toISOString(),
        inserted: args.inserted ?? null,
        skipped: args.skipped ?? null,
        resultProjectIds: (args.projectIds ?? []).join(","),
        error: args.status === "FAILED" ? (args.error ?? "The repo search failed before it could report a reason.") : "",
      }).where(eq(schema.repoQueryRequests.id, args.requestId));
      ctx.invalidateQueries();
      const row = await latestRepoQueryRequest(ctx);
      return toRepoQueryStatus(row);
    },
  }),

  queueUsefulCheck: defineAction({
    description:
      "Sends a project to the Board swarm for a MAKE IT USEFUL review: marks it QUEUED, records a useful_requests row, and spawns the swarm orchestrator task (which runs three Vercel Board lens reviews and writes the verdict back via completeUsefulCheck). If a swarm run is already in flight for the project, returns it unchanged. Returns the project.",
    request: z.object({ id: z.number().int() }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const current = await loadProject(ctx, args.id);
      if (current.usefulStatus === "QUEUED") {
        const openRaw = await latestUsefulRequest(ctx, args.id);
        const open = openRaw
          ? await reconcileUsefulRequest(ctx, openRaw)
          : null;
        if (
          open &&
          (open.status === "QUEUED" || open.status === "RUNNING")
        ) {
          return { project: current };
        }
        // Otherwise fall through and dispatch a fresh swarm run: either
        // the previous run died without a verdict (reconciled to FAILED
        // above, which also flipped the project row), or this is a legacy
        // row queued before the swarm flow existed and never dispatched.
      }

      const requestedAt = new Date().toISOString();
      await db
        .update(schema.projects)
        .set({ usefulStatus: "QUEUED", usefulUpdatedAt: requestedAt })
        .where(eq(schema.projects.id, args.id));
      await db.insert(schema.usefulRequests).values({
        projectId: args.id,
        status: "QUEUED",
        requestedAt,
      });
      const requestRow = await latestUsefulRequest(ctx, args.id);
      if (!requestRow) {
        throw new Error("could not record the usefulness request");
      }

      const p = current;
      const message = [
        `Run a MAKE IT USEFUL swarm review for one Git Search board project (usefulness request #${requestRow.id}). The verdict goes to "the swarm" — the Vercel Board review swarm — NOT to the old single Agent37 reviewer.`,
        ``,
        `THE PROJECT`,
        `- Repo: ${p.repo} — ${p.url}`,
        `- Board description: ${p.description}`,
        `- Category: ${p.category} · Stars: ${p.stars} · License: ${p.license} · Repo updated: ${p.updatedDate} · Reported on the board: ${p.reportedDate}`,
        `- Deploy read so far: ${p.deployDifficulty} — ${p.deployNote}`,
        `- Why the scan flagged it: ${p.why}`,
        `- Watch-outs so far: ${p.watchOuts}`,
        ``,
        `THE BOARD (Vercel Board — Dave's review swarm lives here)`,
        `- CLI: ~/workspace/tools/vercel-cli/node_modules/.bin/vercel — ALWAYS pass --as muse on board commands. Board profile is muse; the only channel so far is "general" — post the swarm there.`,
        `- Dave's board rule: reviews are READ-ONLY — read the repo's README, license, and recent issues (GitHub web/API); install nothing, run nothing.`,
        ``,
        `RUN THE SWARM — three lens tasks, created in this order:`,
        `1. Create three board tasks in channel "general", one per lens, each with labels kind=useful-check, repo=${p.repo}, and lens=<lens name>:`,
        `   - lens=practical-fit — "MAKE IT USEFUL · ${p.repo} · PRACTICAL FIT: What would Dave actually use this for in his real stack (Plunder & Riffle MCP engine, Whoparmy, Agent37 workforce, Cloudflare Pages/Workers, Upload-Post, Fish Audio, the Git Search board itself)? Name the concrete first use, or say plainly there isn't one."`,
        `   - lens=deploy-upkeep — "MAKE IT USEFUL · ${p.repo} · DEPLOY & UPKEEP: Verify the deploy path from the README (one-command Docker first), license, maintenance pulse, and recent issues for deal-breakers. Rate the real effort to run it."`,
        `   - lens=risks-alternatives — "MAKE IT USEFUL · ${p.repo} · RISKS & ALTERNATIVES: Watch-outs, security/maintenance red flags, and whether anything already in Dave's stack or already on the Git Search board does this job better."`,
        `   Command shape: ~/workspace/tools/vercel-cli/node_modules/.bin/vercel board tasks create general "<task text>" --as muse --label kind=useful-check --label repo=${p.repo} --label lens=<lens name> --json — capture each task's message id from the JSON output.`,
        `2. Work each lens yourself as a swarm worker: read the repo live (README, license, recent issues, deploy docs — every fact from a page or API response you read in THIS run; never invent stars, dates, or test results), claim the task (vercel board tasks claim <id> --as muse-1 for practical-fit, --as muse-2 for deploy-upkeep, --as muse-3 for risks-alternatives), post the lens findings as a reply in its thread (vercel board reply <id> "<findings>" --as muse-N), then complete it (vercel board tasks complete <id> "<one-line lens verdict>" --as muse-N).`,
        `3. Read the three threads back (vercel board read <id> --as muse --json) and confirm all three tasks show completed before you synthesize.`,
        ``,
        `WRITE THE VERDICT BACK through this artifact's actions:`,
        `- Call completeUsefulCheck once with { id: ${p.id}, status: "DONE", summary: "<one plain-language usefulness verdict, 600 characters max: is it useful, for what exactly, and the main catch — synthesized from the three lens reviews>", boardRefs: "<the three board task message ids, comma-separated>" }. Set briefUrl ONLY if a lens produced a real, public full-brief URL you verified in this run; otherwise omit it — never invent a URL.`,
        `- If the swarm cannot run (board CLI unreachable, repo unreadable), still call completeUsefulCheck with status "FAILED", a short plain-language reason as summary, and boardRefs set to whatever task ids were created (or omit boardRefs if none were).`,
      ].join("\n");

      let taskId = "";
      try {
        const spawned = await ctx.agent.spawnTask(message, {
          expectsAction: "completeUsefulCheck",
          dedupeKey: `git-search-useful-swarm-${requestRow.id}`,
        });
        if (spawned.ok) {
          taskId = spawned.taskId;
        }
      } catch {
        taskId = "";
      }
      if (taskId !== "") {
        await db
          .update(schema.usefulRequests)
          .set({ status: "RUNNING", taskId })
          .where(eq(schema.usefulRequests.id, requestRow.id));
      } else {
        // The swarm could not even be dispatched — say so honestly on both
        // rows so Dave can tap RE-CHECK instead of waiting forever.
        const failedAt = new Date().toISOString();
        const reason =
          "Couldn't reach the swarm — the review task didn't start. Tap RE-CHECK to try again.";
        await db
          .update(schema.usefulRequests)
          .set({ status: "FAILED", error: reason, completedAt: failedAt })
          .where(eq(schema.usefulRequests.id, requestRow.id));
        await db
          .update(schema.projects)
          .set({
            usefulStatus: "FAILED",
            usefulSummary: reason,
            usefulUpdatedAt: failedAt,
          })
          .where(eq(schema.projects.id, args.id));
      }
      const project = await loadProject(ctx, args.id);
      ctx.invalidateQueries();
      return { project };
    },
  }),

  getUsefulStatus: defineAction({
    description:
      "Returns the latest MAKE IT USEFUL swarm dispatch for a project (status, requested/completed times, board task refs, failure reason), reconciling a dead orchestrator task into FAILED.",
    request: z.object({ id: z.number().int() }),
    response: usefulStatusShape,
    async handler(ctx, args): Promise<UsefulStatusOut> {
      const raw = await latestUsefulRequest(ctx, args.id);
      const row = raw ? await reconcileUsefulRequest(ctx, raw) : null;
      return toUsefulStatus(row);
    },
  }),

  listUsefulQueue: defineAction({
    description:
      "Legacy read: lists all projects currently marked QUEUED for a usefulness check, oldest queued first. The live flow is the Board swarm spawned by queueUsefulCheck; this remains for any external executor watching the queue.",
    request: z.object({}),
    response: z.object({ projects: z.array(projectShape) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.usefulStatus, "QUEUED"))
        .orderBy(asc(schema.projects.usefulUpdatedAt), asc(schema.projects.id));
      return { projects: rows.map(toProject) };
    },
  }),

  completeUsefulCheck: defineAction({
    description:
      "Writes back the Board swarm's usefulness verdict (DONE or FAILED) with a plain-language summary, optional full-brief URL, and the board task refs the swarm ran under; also closes the project's open useful_requests row. Returns the project.",
    request: z.object({
      id: z.number().int(),
      status: z.enum(["DONE", "FAILED"]),
      summary: z.string().max(600),
      briefUrl: z.string().optional(),
      boardRefs: z.string().max(500).optional(),
    }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const patch: Partial<ProjectRow> = {
        usefulStatus: args.status,
        usefulSummary: args.summary,
        usefulUpdatedAt: new Date().toISOString(),
      };
      if (args.briefUrl !== undefined) {
        patch.usefulBriefUrl = args.briefUrl;
      }
      if (args.boardRefs !== undefined) {
        patch.usefulBoardRef = args.boardRefs;
      }
      await db
        .update(schema.projects)
        .set(patch)
        .where(eq(schema.projects.id, args.id));
      const open = await latestUsefulRequest(ctx, args.id);
      if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
        await db
          .update(schema.usefulRequests)
          .set({
            status: args.status,
            completedAt: new Date().toISOString(),
            boardRefs: args.boardRefs ?? open.boardRefs,
            error: args.status === "FAILED" ? args.summary : open.error,
          })
          .where(eq(schema.usefulRequests.id, open.id));
      }
      const project = await loadProject(ctx, args.id);
      ctx.invalidateQueries();
      return { project };
    },
  }),

  requestFreshScan: defineAction({
    description:
      "Records a fresh-scan request and immediately spawns a background GitHub scan task with the daily scan's criteria; if a scan is already queued or running, returns that request instead of starting a duplicate. Returns the scan status.",
    request: z.object({}),
    response: scanStatusShape,
    async handler(ctx): Promise<ScanStatusOut> {
      const db = ctx.db<typeof schema>();
      const lastDate = await lastReportedDate(ctx);
      const existingRaw = await latestScanRequest(ctx);
      const existing = existingRaw
        ? await reconcileScanRequest(ctx, existingRaw)
        : null;
      if (
        existing &&
        (existing.status === "QUEUED" || existing.status === "RUNNING")
      ) {
        return toScanStatus(existing, lastDate);
      }

      await db.insert(schema.scanRequests).values({
        status: "QUEUED",
        requestedAt: new Date().toISOString(),
      });
      let row = await latestScanRequest(ctx);
      if (!row) {
        throw new Error("could not record the scan request");
      }

      // Every repo already on the board (dismissed included), so the scan
      // task dedupes against all of them.
      const boardRows = await db
        .select({ repo: schema.projects.repo })
        .from(schema.projects);
      const boardRepos = [...new Set(boardRows.map((r) => r.repo))];

      const message = [
        `Run a fresh GitHub scan for the Git Search board right now (scan request #${row.id}, started from the board's Scan Now button).`,
        ``,
        `Use the SAME criteria as the daily GitHub scan:`,
        `- Sources: GitHub Trending plus GitHub repository search — projects pushed/updated within the last 7 days.`,
        `- Categories — assign exactly one per project, using these exact names: "Free VPS tools", "AI agents", "API gateways", "Automation scripts", "Practical bots".`,
        `- For every candidate, actually read its GitHub page during this run: README and license read, real open source (not a demo page or landing page), recent issues scanned for deal-breakers, deploy path checked — one-command Docker deploys first.`,
        `- Report 6–10 projects at most. Every fact (stars, license, dates, description) must come from a page or API response you read in this run — never invent or estimate facts, stars, or test results.`,
        `- Dedupe against ALL repos already on the board: ${boardRepos.length > 0 ? boardRepos.join(", ") : "(the board is empty)"}. Skip those, UNLESS one has a genuine, meaningful update since it was reported — then include it with isUpdate true.`,
        ``,
        `Write the results back through this artifact's actions:`,
        `1. Call addProjects once with { projects: [...] }. Every project uses reportedDate = today's date in America/New_York (YYYY-MM-DD) and carries: repo ("owner/name"), url (its GitHub URL), description, category, updatedDate (the YYYY-MM-DD you read), license (SPDX name, or "none"), deployDifficulty ("Easy" | "Medium" | "Hard"), deployNote, why, watchOuts, stars (the number you read), isUpdate (boolean). addProjects AUTO-QUEUES the git analysis for every project it inserts, and a SEND/HOLD analysis auto-queues that project's stack evaluation — the board's Winners-only view fills itself in from there; you queue nothing yourself.`,
        `2. Then call completeFreshScan with { requestId: ${row.id}, status: "DONE", inserted: <the inserted count addProjects returned>, skipped: <the skipped count addProjects returned> }. If no project passed the criteria, still call completeFreshScan with status "DONE", inserted 0, skipped 0. If the scan itself fails, call completeFreshScan with status "FAILED" and a short plain-language error.`,
      ].join("\n");

      let taskId = "";
      try {
        const spawned = await ctx.agent.spawnTask(message, {
          expectsAction: "completeFreshScan",
          dedupeKey: `git-search-fresh-scan-${row.id}`,
        });
        if (spawned.ok) {
          taskId = spawned.taskId;
        }
      } catch {
        taskId = "";
      }
      if (taskId !== "") {
        await db
          .update(schema.scanRequests)
          .set({ status: "RUNNING", taskId })
          .where(eq(schema.scanRequests.id, row.id));
        row = { ...row, status: "RUNNING", taskId };
      }
      ctx.invalidateQueries();
      return toScanStatus(row, lastDate);
    },
  }),

  getScanStatus: defineAction({
    description:
      "Returns the latest fresh-scan request (status, requested/completed times, inserted/skipped counts, failure reason) plus the board's last reported scan date.",
    request: z.object({}),
    response: scanStatusShape,
    async handler(ctx): Promise<ScanStatusOut> {
      const lastDate = await lastReportedDate(ctx);
      const raw = await latestScanRequest(ctx);
      const row = raw ? await reconcileScanRequest(ctx, raw) : null;
      return toScanStatus(row, lastDate);
    },
  }),

  addXIdeas: defineAction({
    description:
      "Adds X ideas found by an X search; rows whose postUrl + reportedDate already exist are skipped. Every inserted idea is auto-queued for its SEND TO MUSE stack evaluation (the X side of the auto-analyse pipeline), up to a per-call cap; the rest are picked up by the board's autoAnalyzeBoard sweep. Returns {inserted, skipped}.",
    request: z.object({ ideas: z.array(xIdeaInput) }),
    response: z.object({ inserted: z.number(), skipped: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let inserted = 0;
      let skipped = 0;
      const insertedIds: number[] = [];
      for (const idea of args.ideas) {
        const existing = await db
          .select({ id: schema.xIdeas.id })
          .from(schema.xIdeas)
          .where(
            and(
              eq(schema.xIdeas.postUrl, idea.postUrl),
              eq(schema.xIdeas.reportedDate, idea.reportedDate),
            ),
          )
          .limit(1);
        if (existing.length > 0) {
          skipped += 1;
          continue;
        }
        await db.insert(schema.xIdeas).values({
          postUrl: idea.postUrl,
          authorName: idea.authorName,
          authorHandle: idea.authorHandle,
          postText: idea.postText,
          ideaSummary: idea.ideaSummary,
          category: idea.category,
          linkedRepo: idea.linkedRepo,
          linkedRepoUrl: idea.linkedRepoUrl,
          likes: idea.likes,
          reposts: idea.reposts,
          views: idea.views,
          postedDate: idea.postedDate,
          reportedDate: idea.reportedDate,
          searchQuery: idea.searchQuery,
        });
        inserted += 1;
        const created = await db
          .select({ id: schema.xIdeas.id })
          .from(schema.xIdeas)
          .where(
            and(
              eq(schema.xIdeas.postUrl, idea.postUrl),
              eq(schema.xIdeas.reportedDate, idea.reportedDate),
            ),
          )
          .limit(1);
        if (created[0]) insertedIds.push(created[0].id);
      }
      // Auto-analyse: queue the stack evaluation for each new idea.
      for (const id of insertedIds.slice(0, AUTO_DISPATCH_CAP)) {
        try {
          await dispatchXMuseEval(ctx, id);
        } catch {
          // dispatchXMuseEval records its own failure on the idea row.
        }
      }
      if (inserted > 0) ctx.invalidateQueries();
      return { inserted, skipped };
    },
  }),

  getXIdeas: defineAction({
    description:
      "Lists X ideas, newest reportedDate first. Optional text query (post text / summary / author / linked repo), exact category filter; dismissed rows excluded unless includeDismissed is true. With winnersOnly, only stack winners (Muse verdict ADOPT / TAKE-IDEAS / BUILD SKILL / EXTEND SKILL) plus ideas still awaiting or inside their auto stack evaluation are returned.",
    request: z.object({
      query: z.string().optional(),
      category: categoryEnum.optional(),
      includeDismissed: z.boolean().optional(),
      winnersOnly: z.boolean().optional(),
    }),
    response: z.object({ ideas: z.array(xIdeaShape) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.xIdeas)
        .orderBy(desc(schema.xIdeas.reportedDate), desc(schema.xIdeas.id));
      const q = args.query?.trim().toLowerCase() ?? "";
      const includeDismissed = args.includeDismissed ?? false;
      const winnersOnly = args.winnersOnly ?? false;
      const filtered = rows.filter((row) => {
        if (!includeDismissed && row.flag === "dismissed") return false;
        if (winnersOnly && !isStackWinner(row) && !xIdeaInPipeline(row)) return false;
        if (args.category && row.category !== args.category) return false;
        if (q) {
          const haystack =
            `${row.postText}\n${row.ideaSummary}\n${row.authorName}\n${row.authorHandle}\n${row.linkedRepo}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });
      return { ideas: filtered.map(toXIdea) };
    },
  }),

  setXIdeaFlag: defineAction({
    description:
      "Sets Dave's flag on an X idea (none | shortlist | dismissed) and returns the updated idea.",
    request: z.object({ id: z.number().int(), flag: flagEnum }),
    response: z.object({ idea: xIdeaShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.xIdeas)
        .set({ flag: args.flag })
        .where(eq(schema.xIdeas.id, args.id));
      const idea = await loadXIdea(ctx, args.id);
      ctx.invalidateQueries();
      return { idea };
    },
  }),

  queueXMuseEval: defineAction({
    description:
      "Queues (or re-queues) a SEND TO MUSE stack evaluation for one X idea: marks it queued, records an x_muse_eval_requests row, and immediately spawns a Muse evaluation task carrying the post, its idea summary, any linked repo, and the full stack-eval rubric (measured read, mandatory overlap map against the house stack, exactly one verdict: ADOPT | TAKE-IDEAS | BUILD SKILL | EXTEND SKILL | TRIAL | SPACE | SKIP). If an evaluation is already in flight, returns the idea unchanged. Returns the idea.",
    request: z.object({ ideaId: z.number().int() }),
    response: z.object({ idea: xIdeaShape }),
    async handler(ctx, args) {
      const idea = await dispatchXMuseEval(ctx, args.ideaId);
      return { idea };
    },
  }),

  completeXMuseEval: defineAction({
    description:
      "Writes back a SEND TO MUSE stack evaluation for an X idea: exactly one verdict (ADOPT | TAKE-IDEAS | BUILD SKILL | EXTEND SKILL | TRIAL | SPACE | SKIP), a plain-language summary, the mandatory overlap map (array of {name, relation: duplicates|extends|conflicts|covers}), the one-sentence value, the cost/risk line, and — for BUILD SKILL / EXTEND SKILL — a skill draft seed (null otherwise). Marks the idea evaluated and closes its open eval request. Called by the spawned Muse evaluation task. Returns the idea.",
    request: z.object({
      ideaId: z.number().int(),
      verdict: museVerdictEnum,
      summary: z.string().max(1200),
      overlap: z.array(museOverlapEntryShape).max(30),
      value: z.string().max(600),
      risk: z.string().max(900),
      skillSeed: museSkillSeedShape.nullable(),
    }),
    response: z.object({ idea: xIdeaShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const evaluatedAt = new Date().toISOString();
      const seedApplies = args.verdict === "BUILD SKILL" || args.verdict === "EXTEND SKILL";
      await db.update(schema.xIdeas).set({
        museEvalStatus: "done",
        museVerdict: args.verdict,
        museSummary: args.summary,
        museOverlap: JSON.stringify(args.overlap),
        museValue: args.value,
        museRisk: args.risk,
        museSkillSeed: seedApplies && args.skillSeed ? JSON.stringify(args.skillSeed) : "",
        museEvaluatedAt: evaluatedAt,
      }).where(eq(schema.xIdeas.id, args.ideaId));
      const open = await latestXMuseEvalRequest(ctx, args.ideaId);
      if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
        await db.update(schema.xMuseEvalRequests).set({ status: "DONE", completedAt: evaluatedAt }).where(eq(schema.xMuseEvalRequests.id, open.id));
      }
      const idea = await loadXIdea(ctx, args.ideaId);
      ctx.invalidateQueries();
      return { idea };
    },
  }),

  getXMuseEvalStatus: defineAction({
    description:
      "Returns the latest SEND TO MUSE evaluation dispatch for an X idea (status, requested/completed times, failure reason), reconciling a dead evaluation task into FAILED.",
    request: z.object({ ideaId: z.number().int() }),
    response: museEvalStatusShape,
    async handler(ctx, args): Promise<MuseEvalStatusOut> {
      const raw = await latestXMuseEvalRequest(ctx, args.ideaId);
      const row = raw ? await reconcileXMuseEvalRequest(ctx, raw) : null;
      return toXMuseEvalStatus(row);
    },
  }),

  queueXSpaceBuild: defineAction({
    description:
      "Queues a CREATE A SPACE build for one X idea (Dave's tap is his approval for that specific build): marks it queued, records an x_space_build_requests row, and spawns the build task carrying the post, its idea summary, any linked repo, and the autonomous build standard — the task derives the Space concept from the idea first, so the button never dead-ends. If a build is already queued/building, returns the idea unchanged. Returns the idea.",
    request: z.object({ ideaId: z.number().int() }),
    response: z.object({ idea: xIdeaShape }),
    async handler(ctx, args) {
      const idea = await dispatchXSpaceBuild(ctx, args.ideaId);
      return { idea };
    },
  }),

  completeXSpaceBuild: defineAction({
    description:
      "Writes back a CREATE A SPACE build result for an X idea: done with the built Space's name, slug, and link, or failed with the reason in spaceBuildNotes. Marks the idea build state and closes its open build request. Called by the spawned build task after the live AI verification gate. Returns the idea.",
    request: z.object({
      ideaId: z.number().int(),
      spaceBuildStatus: z.enum(["done", "failed"]),
      spaceBuildName: z.string().max(200),
      spaceBuildSlug: z.string().max(120),
      spaceBuildUrl: z.string().max(600),
      spaceBuildNotes: z.string().max(2000),
    }),
    response: z.object({ idea: xIdeaShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const completedAt = new Date().toISOString();
      await db.update(schema.xIdeas).set({
        spaceBuildStatus: args.spaceBuildStatus,
        spaceBuildName: args.spaceBuildStatus === "done" ? args.spaceBuildName : "",
        spaceBuildSlug: args.spaceBuildStatus === "done" ? args.spaceBuildSlug : "",
        spaceBuildUrl: args.spaceBuildStatus === "done" ? args.spaceBuildUrl : "",
        spaceBuildNotes: args.spaceBuildNotes,
        spaceBuildCompletedAt: completedAt,
      }).where(eq(schema.xIdeas.id, args.ideaId));
      const open = await latestXSpaceBuildRequest(ctx, args.ideaId);
      if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
        await db.update(schema.xSpaceBuildRequests).set({
          status: args.spaceBuildStatus === "done" ? "DONE" : "FAILED",
          completedAt,
          error: args.spaceBuildStatus === "failed" ? args.spaceBuildNotes : open.error,
        }).where(eq(schema.xSpaceBuildRequests.id, open.id));
      }
      const idea = await loadXIdea(ctx, args.ideaId);
      ctx.invalidateQueries();
      return { idea };
    },
  }),

  getXSpaceBuildStatus: defineAction({
    description:
      "Returns the latest CREATE A SPACE build state for an X idea (status, requested/completed times, failure reason, and the built Space's name/slug/url/notes), reconciling a dead build task into FAILED.",
    request: z.object({ ideaId: z.number().int() }),
    response: xSpaceBuildStatusShape,
    async handler(ctx, args): Promise<XSpaceBuildStatusOut> {
      const raw = await latestXSpaceBuildRequest(ctx, args.ideaId);
      const request = raw ? await reconcileXSpaceBuildRequest(ctx, raw) : null;
      const idea = await loadXIdea(ctx, args.ideaId);
      return toXSpaceBuildStatus(idea, request);
    },
  }),

  queueXBoard: defineAction({
    description:
      "Sends an X idea to the Board swarm for a three-lens review (practical fit, buildability, risks & alternatives): marks it QUEUED, records an x_board_requests row, and spawns the swarm orchestrator task (which runs three Vercel Board lens reviews and writes the verdict back via completeXBoard). If a swarm run is already in flight for the idea, returns it unchanged. Returns the idea.",
    request: z.object({ id: z.number().int() }),
    response: z.object({ idea: xIdeaShape }),
    async handler(ctx, args) {
      const idea = await dispatchXBoard(ctx, args.id);
      return { idea };
    },
  }),

  completeXBoard: defineAction({
    description:
      "Writes back the Board swarm's verdict for an X idea (DONE or FAILED) with a plain-language summary and the board task refs the swarm ran under; also closes the idea's open x_board_requests row. Called by the spawned swarm orchestrator task. Returns the idea.",
    request: z.object({
      id: z.number().int(),
      status: z.enum(["DONE", "FAILED"]),
      summary: z.string().max(600),
      boardRefs: z.string().max(500).optional(),
    }),
    response: z.object({ idea: xIdeaShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const completedAt = new Date().toISOString();
      await db.update(schema.xIdeas).set({
        boardStatus: args.status,
        boardSummary: args.summary,
        boardRef: args.boardRefs ?? (await loadXIdea(ctx, args.id)).boardRef,
        boardUpdatedAt: completedAt,
      }).where(eq(schema.xIdeas.id, args.id));
      const open = await latestXBoardRequest(ctx, args.id);
      if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
        await db.update(schema.xBoardRequests).set({
          status: args.status,
          completedAt,
          boardRefs: args.boardRefs ?? open.boardRefs,
          error: args.status === "FAILED" ? args.summary : open.error,
        }).where(eq(schema.xBoardRequests.id, open.id));
      }
      const idea = await loadXIdea(ctx, args.id);
      ctx.invalidateQueries();
      return { idea };
    },
  }),

  getXBoardStatus: defineAction({
    description:
      "Returns the latest SEND TO BOARD swarm dispatch for an X idea (status, requested/completed times, board task refs, failure reason), reconciling a dead orchestrator task into FAILED.",
    request: z.object({ id: z.number().int() }),
    response: usefulStatusShape,
    async handler(ctx, args): Promise<UsefulStatusOut> {
      const raw = await latestXBoardRequest(ctx, args.id);
      const row = raw ? await reconcileXBoardRequest(ctx, raw) : null;
      return toXBoardStatus(row);
    },
  }),

  queueXIntegrate: defineAction({
    description:
      "Queues an INTEGRATE INTO STACK job for one X idea (Dave's tap is his approval for that specific integration): marks it queued, records an x_integrate_requests row, and spawns the integration task that actually does the work — steal patterns, bank TAKE-IDEAS rules, draft a BUILD SKILL, patch an EXTEND SKILL, or prepare an ADOPT brief — based on the mode (auto derives from the Muse verdict; explicit: steal | take-ideas | build-skill | extend-skill | adopt | trial). If an integration is already in flight, returns the idea unchanged. Returns the idea.",
    request: z.object({ ideaId: z.number().int(), mode: integrateModeEnum.optional() }),
    response: z.object({ idea: xIdeaShape }),
    async handler(ctx, args) {
      const idea = await dispatchXIntegrate(ctx, args.ideaId, args.mode ?? "auto");
      return { idea };
    },
  }),

  completeXIntegrate: defineAction({
    description:
      "Writes back an INTEGRATE INTO STACK result for an X idea: done with the mode actually run, a plain-language summary of what was integrated, and the artifacts created, or failed with the reason in summary. Marks the idea integrate state and closes its open integrate request. Called by the spawned integration task. Returns the idea.",
    request: z.object({
      ideaId: z.number().int(),
      status: z.enum(["done", "failed"]),
      mode: integrateModeEnum,
      summary: z.string().max(2000),
      artifacts: z.array(z.string().max(500)).max(30),
    }),
    response: z.object({ idea: xIdeaShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const completedAt = new Date().toISOString();
      await db.update(schema.xIdeas).set({
        integrateStatus: args.status,
        integrateMode: args.mode,
        integrateSummary: args.summary,
        integrateArtifacts: JSON.stringify(args.status === "done" ? args.artifacts : []),
        integrateCompletedAt: completedAt,
      }).where(eq(schema.xIdeas.id, args.ideaId));
      const open = await latestXIntegrateRequest(ctx, args.ideaId);
      if (open && (open.status === "QUEUED" || open.status === "RUNNING")) {
        await db.update(schema.xIntegrateRequests).set({
          status: args.status === "done" ? "DONE" : "FAILED",
          completedAt,
          error: args.status === "failed" ? args.summary : open.error,
        }).where(eq(schema.xIntegrateRequests.id, open.id));
      }
      const idea = await loadXIdea(ctx, args.ideaId);
      ctx.invalidateQueries();
      return { idea };
    },
  }),

  getXIntegrateStatus: defineAction({
    description:
      "Returns the latest INTEGRATE INTO STACK state for an X idea (status, mode, summary, artifacts, failure reason), reconciling a dead integration task into FAILED.",
    request: z.object({ ideaId: z.number().int() }),
    response: integrateStatusShape,
    async handler(ctx, args): Promise<IntegrateStatusOut> {
      const raw = await latestXIntegrateRequest(ctx, args.ideaId);
      const row = raw ? await reconcileXIntegrateRequest(ctx, raw) : null;
      const idea = await loadXIdea(ctx, args.ideaId);
      return toXIntegrateStatus(idea, row);
    },
  }),

  getXStats: defineAction({
    description:
      "Returns X ideas totals: count, per-category counts, last reported date, shortlisted count, plus the X idea lane counts — SEND TO MUSE (museEvaluated, museStackWins = ADOPT + TAKE-IDEAS + BUILD SKILL + EXTEND SKILL), SEND TO BOARD verdicts in (boardDone), Spaces built from ideas (spacesBuilt), and INTEGRATE counts (integrated, integrating).",
    request: z.object({}),
    response: z.object({
      totalIdeas: z.number(),
      byCategory: z.object({
        "Free VPS tools": z.number(),
        "AI agents": z.number(),
        "API gateways": z.number(),
        "Automation scripts": z.number(),
        "Practical bots": z.number(),
      }),
      lastReportedDate: z.string().nullable(),
      shortlisted: z.number(),
      museEvaluated: z.number(),
      museStackWins: z.number(),
      boardDone: z.number(),
      spacesBuilt: z.number(),
      integrated: z.number(),
      integrating: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select({
          category: schema.xIdeas.category,
          reportedDate: schema.xIdeas.reportedDate,
          flag: schema.xIdeas.flag,
          museEvalStatus: schema.xIdeas.museEvalStatus,
          museVerdict: schema.xIdeas.museVerdict,
          boardStatus: schema.xIdeas.boardStatus,
          spaceBuildStatus: schema.xIdeas.spaceBuildStatus,
          integrateStatus: schema.xIdeas.integrateStatus,
        })
        .from(schema.xIdeas);
      const byCategory: Record<(typeof schema.CATEGORIES)[number], number> = {
        "Free VPS tools": 0,
        "AI agents": 0,
        "API gateways": 0,
        "Automation scripts": 0,
        "Practical bots": 0,
      };
      let lastReportedDate: string | null = null;
      let shortlisted = 0;
      let museEvaluated = 0;
      let museStackWins = 0;
      let boardDone = 0;
      let spacesBuilt = 0;
      let integrated = 0;
      let integrating = 0;
      const wins = new Set(["ADOPT", "TAKE-IDEAS", "BUILD SKILL", "EXTEND SKILL"]);
      for (const row of rows) {
        byCategory[row.category] += 1;
        if (lastReportedDate === null || row.reportedDate > lastReportedDate) {
          lastReportedDate = row.reportedDate;
        }
        if (row.flag === "shortlist") shortlisted += 1;
        if (row.museEvalStatus === "done") {
          museEvaluated += 1;
          if (row.museVerdict !== null && wins.has(row.museVerdict)) museStackWins += 1;
        }
        if (row.boardStatus === "DONE") boardDone += 1;
        if (row.spaceBuildStatus === "done") spacesBuilt += 1;
        if (row.integrateStatus === "done") integrated += 1;
        if (row.integrateStatus === "queued" || row.integrateStatus === "running") integrating += 1;
      }
      return { totalIdeas: rows.length, byCategory, lastReportedDate, shortlisted, museEvaluated, museStackWins, boardDone, spacesBuilt, integrated, integrating };
    },
  }),

  requestXSearch: defineAction({
    description:
      "Records an X-search request and spawns a background task that searches X for Git Search ideas via Grok Build x_search, verifies each post via FxTwitter, and writes finds back via addXIdeas. If a search is already queued/running, returns it instead of starting a duplicate. Optional topic query narrows the search.",
    request: z.object({ query: z.string().max(300).optional() }),
    response: xSearchStatusShape,
    async handler(ctx, args): Promise<XSearchStatusOut> {
      const db = ctx.db<typeof schema>();
      const lastDate = await lastXIdeaReportedDate(ctx);
      const existingRaw = await latestXSearchRequest(ctx);
      const existing = existingRaw
        ? await reconcileXSearchRequest(ctx, existingRaw)
        : null;
      if (existing && (existing.status === "QUEUED" || existing.status === "RUNNING")) {
        return toXSearchStatus(existing, lastDate);
      }
      const query = (args.query ?? "").trim();
      await db.insert(schema.xSearchRequests).values({
        status: "QUEUED",
        requestedAt: new Date().toISOString(),
        query,
      });
      let row = await latestXSearchRequest(ctx);
      if (!row) throw new Error("could not record the X search request");

      const boardRows = await db.select({ repo: schema.projects.repo }).from(schema.projects);
      const boardRepos = [...new Set(boardRows.map((r) => r.repo))];
      const existingIdeas = await db.select({ postUrl: schema.xIdeas.postUrl }).from(schema.xIdeas);
      const existingUrls = [...new Set(existingIdeas.map((r) => r.postUrl))];

      const topicLine = query
        ? `Topic Dave asked for: "${query}" — make the search concrete around this topic, still within the Git Search idea space (tools/repos worth scanning on GitHub).`
        : `No specific topic given — sweep the five Git Search categories: "Free VPS tools", "AI agents", "API gateways", "Automation scripts", "Practical bots". Look for posts sharing or discussing open-source tools, GitHub repos, self-hosted projects, and practical automations.`;

      const message = [
        `Search X for Git Search ideas right now (X search request #${row.id}, started from the Git Search board's X Ideas tab).`,
        ``,
        topicLine,
        ``,
        `HOW TO SEARCH — follow the grok_x_search skill exactly (~/workspace/custom-skills/grok_x_search/SKILL.md):`,
        `- Division of labor: search = Grok Build (x_search only), read/verify = FxTwitter.`,
        `- FIRST check preconditions: run \`grok models\`. If the grok CLI is missing or it does not say "You are logged in with grok.com", STOP and call completeXSearch with status "FAILED" and error "Grok X search isn't available — the Grok CLI isn't installed or isn't logged in on Dave's side (paid Grok plan + grok login required). No X search was run." Do NOT install anything and do NOT attempt a login.`,
        `- Search command shape: grok --no-subagents --max-turns 6 --reasoning-effort low -p "<instruction>" — the instruction MUST say: use x_search only / the topic, names and period (last 7 days) made concrete / return at most 15 results / return dates, accounts, a summary and URLs for each / if nothing matches answer "not found". Narrow scope, low frequency — this consumes Dave's Grok quota. Run at most 2 such searches total in this task.`,
        ``,
        `VERIFY EVERY POST — follow the fxtwitter_post_reader skill (~/workspace/custom-skills/fxtwitter_post_reader/SKILL.md), read-only only:`,
        `- For each result URL, fetch https://api.fxtwitter.com/<user>/status/<post_id> (curl -sL). If that fails, try https://api.vxtwitter.com/<user>/status/<post_id>, then the official oEmbed endpoint. Never repeat a failed method.`,
        `- Use ONLY facts from those fetches: full post text, author name/handle, posted date, likes/reposts/views as of fetch time. If a post cannot be read by any method, drop it — never invent text, counts, or authors.`,
        `- From the verified text, write ideaSummary (≤1200 chars, plain language): what tool/project/idea the post points at, why it could matter for Dave's stack, and the catch if any. If the post links or names a GitHub repo, set linkedRepo to "owner/name" and linkedRepoUrl to its exact GitHub URL as it appears in the post's links; otherwise leave both empty strings — never guess a repo.`,
        `- Assign exactly one category per idea, using these exact names: "Free VPS tools", "AI agents", "API gateways", "Automation scripts", "Practical bots".`,
        ``,
        `DEDUPE:`,
        `- Skip post URLs already on the X board: ${existingUrls.length > 0 ? existingUrls.join(", ") : "(none yet)"}.`,
        `- Repos already on the GitHub board (still include the X idea if the post adds a genuinely new angle, and note that in ideaSummary): ${boardRepos.length > 0 ? boardRepos.join(", ") : "(board is empty)"}.`,
        ``,
        `WRITE THE RESULTS BACK through this artifact's actions:`,
        `1. Call addXIdeas once with { ideas: [...] } — at most 15 ideas. Every idea carries: postUrl (exact X URL from the search), authorName, authorHandle (without @), postText (verified full text), ideaSummary, category, linkedRepo, linkedRepoUrl, likes, reposts, views (numbers you read; 0 if a method gave none), postedDate (YYYY-MM-DD you read), reportedDate = today's date in America/New_York (YYYY-MM-DD), searchQuery = "${query.replace(/"/g, "'")}". addXIdeas AUTO-QUEUES the SEND TO MUSE stack evaluation for every idea it inserts — you queue nothing yourself.`,
        `2. Then call completeXSearch with { requestId: ${row.id}, status: "DONE", inserted: <inserted from addXIdeas>, skipped: <skipped from addXIdeas> }. If the search found nothing that verified, still call completeXSearch DONE with inserted 0, skipped 0. If the search itself fails for any other reason, call completeXSearch FAILED with a short plain-language error.`,
      ].join("\n");

      let taskId = "";
      try {
        const spawned = await ctx.agent.spawnTask(message, {
          expectsAction: "completeXSearch",
          dedupeKey: `git-search-x-search-${row.id}`,
        });
        if (spawned.ok) taskId = spawned.taskId;
      } catch {
        taskId = "";
      }
      if (taskId !== "") {
        await db
          .update(schema.xSearchRequests)
          .set({ status: "RUNNING", taskId })
          .where(eq(schema.xSearchRequests.id, row.id));
        row = { ...row, status: "RUNNING", taskId };
      }
      ctx.invalidateQueries();
      return toXSearchStatus(row, lastDate);
    },
  }),

  getXSearchStatus: defineAction({
    description:
      "Returns the latest X-search request (status, times, inserted/skipped counts, failure reason, query) plus the X board's last reported date.",
    request: z.object({}),
    response: xSearchStatusShape,
    async handler(ctx): Promise<XSearchStatusOut> {
      const lastDate = await lastXIdeaReportedDate(ctx);
      const raw = await latestXSearchRequest(ctx);
      const row = raw ? await reconcileXSearchRequest(ctx, raw) : null;
      return toXSearchStatus(row, lastDate);
    },
  }),

  completeXSearch: defineAction({
    description:
      "Closes out an X-search request: DONE with inserted/skipped counts from addXIdeas, or FAILED with a plain-language reason. Called by the spawned X-search task; returns the X search status.",
    request: z.object({
      requestId: z.number().int(),
      status: z.enum(["DONE", "FAILED"]),
      inserted: z.number().int().nonnegative().optional(),
      skipped: z.number().int().nonnegative().optional(),
      error: z.string().max(500).optional(),
    }),
    response: xSearchStatusShape,
    async handler(ctx, args): Promise<XSearchStatusOut> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.xSearchRequests)
        .set({
          status: args.status,
          completedAt: new Date().toISOString(),
          inserted: args.inserted ?? null,
          skipped: args.skipped ?? null,
          error:
            args.status === "FAILED"
              ? (args.error ?? "The X search failed before it could report a reason.")
              : "",
        })
        .where(eq(schema.xSearchRequests.id, args.requestId));
      ctx.invalidateQueries();
      const lastDate = await lastXIdeaReportedDate(ctx);
      const row = await latestXSearchRequest(ctx);
      return toXSearchStatus(row, lastDate);
    },
  }),

  completeFreshScan: defineAction({
    description:
      "Closes out a fresh-scan request: DONE with the inserted/skipped counts from addProjects, or FAILED with a plain-language reason. Called by the spawned scan task; returns the scan status.",
    request: z.object({
      requestId: z.number().int(),
      status: z.enum(["DONE", "FAILED"]),
      inserted: z.number().int().nonnegative().optional(),
      skipped: z.number().int().nonnegative().optional(),
      error: z.string().max(500).optional(),
    }),
    response: scanStatusShape,
    async handler(ctx, args): Promise<ScanStatusOut> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.scanRequests)
        .set({
          status: args.status,
          completedAt: new Date().toISOString(),
          inserted: args.inserted ?? null,
          skipped: args.skipped ?? null,
          error:
            args.status === "FAILED"
              ? (args.error ??
                "The scan failed before it could report a reason.")
              : "",
        })
        .where(eq(schema.scanRequests.id, args.requestId));
      ctx.invalidateQueries();
      const lastDate = await lastReportedDate(ctx);
      const row = await latestScanRequest(ctx);
      return toScanStatus(row, lastDate);
    },
  }),

  getReplicationManifest: defineAction({
    description:
      "Returns the stored replication manifest (skills, keys by name, actions, schema summary) plus the Space's full build prompt verbatim, for the ⧉ Replicate panel. Returns manifest null when none is stored.",
    request: z.object({}),
    response: replicationManifestResponse,
    async handler(ctx): Promise<ReplicationManifestOut> {
      return await loadReplicationManifest(ctx);
    },
  }),

  queueReplicationKit: defineAction({
    description:
      "Queues a replication-kit job and immediately spawns the kit-assembly task (replicate_space skill: real screenshots first, ONE here.now multi-file publish, page/zip/screenshot verification, write-back via completeReplicationKit). If a kit job is already queued or assembling, returns that job instead of starting a duplicate. Returns the kit job.",
    request: z.object({}),
    response: z.object({ kit: replicationKitShape }),
    async handler(ctx): Promise<{ kit: ReplicationKitOut }> {
      const db = ctx.db<typeof schema>();
      const existingRaw = await latestReplicationKit(ctx);
      const existing = existingRaw
        ? await reconcileReplicationKit(ctx, existingRaw)
        : null;
      if (
        existing &&
        (existing.status === "queued" || existing.status === "assembling")
      ) {
        return { kit: toReplicationKit(existing) };
      }

      await db.insert(schema.replicationKits).values({
        status: "queued",
        requestedAt: new Date().toISOString(),
      });
      let row = await latestReplicationKit(ctx);
      if (!row) {
        throw new Error("could not record the replication kit job");
      }

      const message = [
        `Assemble the replication kit for the Git Search Space (kit job #${row.id}, queued from the Space's ⧉ Replicate panel) and publish its here.now handoff page. Dave tapped "Give to Muse — here.now link" — that tap is the approval for this kit publish.`,
        ``,
        `Follow the replicate_space skill (~/workspace/custom-skills/replicate-space/SKILL.md) and the canonical kit-sharing model in ~/workspace/space-replication/herenow-kit-share/README.md. Kits are shared by ONE here.now PAGE link — never a "Download Kit" button, never a direct zip link.`,
        ``,
        `STEP 1 — SCREENSHOTS FIRST (required, before assembling anything):`,
        `- Capture REAL screenshots of the live Git Search Space as it is: the home view, the Projects board, the X Ideas board, and a result view (Stack Wins or Space Candidates). The board's own project rows are the Space's working data — capture the surfaces as they are, no private data beyond what the board itself shows.`,
        `- Save them under the kit's screenshots/ folder; they are hosted alongside the page AND included inside the kit zip. A publish without screenshots is not done.`,
        ``,
        `STEP 2 — ASSEMBLE THE KIT ZIP (ships FLAT, no wrapping top folder):`,
        `- README (what the kit rebuilds), BUILD-PROMPT (the Space's full build prompt — the stored text lives in the git-search-kit at ~/workspace/space-replication/kits/git-search-kit/BUILD-PROMPT.md), skills/ (the skills the manifest names), KEYS checklist (service names and purposes ONLY — never a key value), SCHEMA, executor/cron definitions, screenshots/.`,
        `- The manifest (skills core/supporting, key rows, actions, schema summary, crons, executor note) is the one the Space stores — read it via the Space's getReplicationManifest action and mirror it in the kit.`,
        ``,
        `STEP 3 — PUBLISH ONE here.now MULTI-FILE SITE:`,
        `- index.html presents the kit: title, what it rebuilds, the screenshots gallery, the recipient steps, the full build prompt with a Copy button, a ~24h expiry note, and the kit zip hosted alongside, linked relatively.`,
        ``,
        `STEP 4 — VERIFY BEFORE WRITE-BACK:`,
        `- From the published page's own URL, confirm: the page returns 200, the zip returns 200, and every screenshot returns 200. Eyeball the screenshots. Do not write back until all of that passes.`,
        ``,
        `WRITE BACK: call completeReplicationKit once with { id: ${row.id}, status: "done", kitUrl: "<the here.now PAGE URL>" } — the page URL only, never the zip URL, never a local path (the action rejects anything else and leaves the job unchanged). If assembly or publishing fails, call completeReplicationKit with { id: ${row.id}, status: "failed", error: "<one plain-language reason>" }.`,
      ].join("\n");

      let taskId = "";
      try {
        const spawned = await ctx.agent.spawnTask(message, {
          expectsAction: "completeReplicationKit",
          dedupeKey: `git-search-replication-kit-${row.id}`,
        });
        if (spawned.ok) {
          taskId = spawned.taskId;
        }
      } catch {
        taskId = "";
      }
      if (taskId !== "") {
        await db
          .update(schema.replicationKits)
          .set({ status: "assembling", taskId })
          .where(eq(schema.replicationKits.id, row.id));
        row = { ...row, status: "assembling", taskId };
      } else {
        const failedAt = new Date().toISOString();
        const reason =
          "Couldn't start the kit assembly — the assembly task didn't start. Tap Try again.";
        await db
          .update(schema.replicationKits)
          .set({ status: "failed", error: reason, completedAt: failedAt })
          .where(eq(schema.replicationKits.id, row.id));
        row = { ...row, status: "failed", error: reason, completedAt: failedAt };
      }
      ctx.invalidateQueries();
      return { kit: toReplicationKit(row) };
    },
  }),

  completeReplicationKit: defineAction({
    description:
      "Writes back a replication-kit job: done requires the here.now PAGE URL (https, hostname ending .here.now, never a .zip URL, never a local path — anything else is rejected with the rule named and the job left unchanged); failed requires a plain-language error. Called by the spawned kit-assembly task; returns the kit job.",
    request: z.object({
      id: z.number().int(),
      status: z.enum(["done", "failed"]),
      kitUrl: z.string().max(2000).optional(),
      error: z.string().max(1000).optional(),
    }),
    response: z.object({ kit: replicationKitShape }),
    async handler(ctx, args): Promise<{ kit: ReplicationKitOut }> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.replicationKits)
        .where(eq(schema.replicationKits.id, args.id))
        .limit(1);
      const row = rows[0] ?? null;
      if (!row) {
        throw new Error(`replication kit job ${args.id} not found`);
      }
      if (args.status === "done") {
        // SERVER-SIDE ENFORCEMENT of the house kit-sharing model: a done
        // kitUrl must be the here.now PAGE URL — https, on a .here.now
        // host, never the zip URL, never a local path. A rejected
        // write-back leaves the job unchanged.
        const kitUrl = (args.kitUrl ?? "").trim();
        let parsed: URL | null = null;
        try {
          parsed = new URL(kitUrl);
        } catch {
          parsed = null;
        }
        const isHerenowPage =
          parsed !== null &&
          parsed.protocol === "https:" &&
          parsed.hostname.endsWith(".here.now") &&
          !parsed.pathname.toLowerCase().endsWith(".zip") &&
          !kitUrl.toLowerCase().endsWith(".zip");
        if (!isHerenowPage) {
          throw new Error(
            "kitUrl must be the here.now page URL — never the zip URL or a local path",
          );
        }
        await db
          .update(schema.replicationKits)
          .set({
            status: "done",
            kitUrl,
            error: null,
            completedAt: new Date().toISOString(),
          })
          .where(eq(schema.replicationKits.id, args.id));
      } else {
        const error = (args.error ?? "").trim();
        if (!error) {
          throw new Error(
            "a failed kit job requires a plain-language error saying what went wrong",
          );
        }
        await db
          .update(schema.replicationKits)
          .set({
            status: "failed",
            error,
            completedAt: new Date().toISOString(),
          })
          .where(eq(schema.replicationKits.id, args.id));
      }
      ctx.invalidateQueries();
      const byId = await db
        .select()
        .from(schema.replicationKits)
        .where(eq(schema.replicationKits.id, args.id))
        .limit(1);
      const finalRow = byId[0] ?? row;
      return { kit: toReplicationKit(finalRow) };
    },
  }),

  getReplicationKitStatus: defineAction({
    description:
      "Returns the latest replication-kit job (status, kitUrl, error, requested/completed times), or kit null when no kit has ever been queued. Dead assembly tasks are reconciled to failed.",
    request: z.object({}),
    response: z.object({ kit: replicationKitShape.nullable() }),
    async handler(ctx): Promise<{ kit: ReplicationKitOut | null }> {
      const raw = await latestReplicationKit(ctx);
      const row = raw ? await reconcileReplicationKit(ctx, raw) : null;
      return { kit: row ? toReplicationKit(row) : null };
    },
  }),

  queueGitSearchDispatch: defineAction({
    description:
      "The header ⤴ SEND TO MUSE button: dispatches a set of board projects (scope: shortlist | space_candidates | stack_wins | all, dismissed excluded, capped at 25) to Muse — or to Joe (target: joe) as the alternative — in one tap. Records a git_search_dispatches row and spawns the recipient task carrying every item's board context (analysis, swarm verdict, Space Potential, Muse verdict); the task works the set and writes back via completeGitSearchDispatch. If a dispatch is already queued/running, returns it unchanged. Throws a plain-language error when the chosen set is empty. Returns the dispatch.",
    request: z.object({ target: dispatchTargetEnum, scope: dispatchScopeEnum }),
    response: z.object({ dispatch: dispatchShape }),
    async handler(ctx, args): Promise<{ dispatch: DispatchOut }> {
      const dispatch = await dispatchGitSearch(ctx, args.target, args.scope);
      return { dispatch };
    },
  }),

  completeGitSearchDispatch: defineAction({
    description:
      "Writes back a SEND GIT SEARCH dispatch: DONE with a plain-language summary of what the recipient (Muse or Joe) actually did with the set, or FAILED with the reason. Closes the dispatch row. Called by the spawned dispatch task. Returns the dispatch.",
    request: z.object({
      dispatchId: z.number().int(),
      status: z.enum(["DONE", "FAILED"]),
      summary: z.string().max(1500),
      error: z.string().max(500).optional(),
    }),
    response: z.object({ dispatch: dispatchShape }),
    async handler(ctx, args): Promise<{ dispatch: DispatchOut }> {
      const db = ctx.db<typeof schema>();
      const completedAt = new Date().toISOString();
      await db.update(schema.gitSearchDispatches).set({
        status: args.status,
        summary: args.summary,
        error: args.status === "FAILED" ? (args.error ?? args.summary) : "",
        completedAt,
      }).where(eq(schema.gitSearchDispatches.id, args.dispatchId));
      ctx.invalidateQueries();
      const rows = await db.select().from(schema.gitSearchDispatches).where(eq(schema.gitSearchDispatches.id, args.dispatchId)).limit(1);
      const row = rows[0] ?? null;
      if (!row) throw new Error(`dispatch ${args.dispatchId} not found`);
      return { dispatch: toDispatch(row) };
    },
  }),

  getGitSearchDispatchStatus: defineAction({
    description:
      "Returns the latest SEND GIT SEARCH dispatch (target, scope, status, item count + repos sent, the recipient's write-back summary, failure reason), or a status-none dispatch when none has ever been sent. Dead dispatch tasks are reconciled to FAILED.",
    request: z.object({}),
    response: z.object({ dispatch: dispatchShape }),
    async handler(ctx): Promise<{ dispatch: DispatchOut }> {
      const raw = await latestDispatch(ctx);
      const row = raw ? await reconcileDispatch(ctx, raw) : null;
      return { dispatch: toDispatch(row) };
    },
  }),
} satisfies ActionsModule;
