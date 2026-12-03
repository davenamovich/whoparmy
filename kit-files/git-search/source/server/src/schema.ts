// Drizzle schema for Git Search.
//
// `projects` — every project the daily GitHub scan has reported.
// Rows are written by the scan job through the `addProjects` action; the app
// itself never calls GitHub. Dave's own markings live on the row (`flag`),
// and the MAKE IT USEFUL swarm state lives on the row too (`useful*` —
// `usefulBoardRef` holds the Vercel Board task refs for the latest swarm
// run). Each MAKE IT USEFUL tap also gets a row in `useful_requests`,
// tracking the swarm dispatch from queue to verdict.
//
// `repo_analysis_requests` — one row per git analysis dispatch (the triage
// gate before the Board swarm). Written by `queueRepoAnalysis` /
// `submitRepoQuery`; the spawned analysis task closes its row out through
// `completeRepoAnalysis`, which also writes verdict/summary/facts onto the
// project row (`analysis*` columns).
//
// `repo_query_requests` — one row per free-text query submission (GitHub
// repository search). Written by `submitRepoQuery`; the spawned search task
// closes its row out through `completeRepoQuerySearch`.
//
// SEND TO MUSE lane (Dave's order 2026-11-27): every project can carry a
// Muse stack evaluation on the row (`muse*` columns — eval status, the one
// verdict, summary, the mandatory overlap map as a JSON array in
// `museOverlap`, the one-sentence value, the cost/risk line, and the skill
// draft seed as a JSON object in `museSkillSeed` when the verdict is
// BUILD SKILL / EXTEND SKILL). Each ⤴ SEND TO MUSE tap gets a row in
// `muse_eval_requests`, tracking the spawned evaluation task from queue to
// write-back (`completeMuseEval`).

// REPLICATE lane (Dave's order 2026-11-27): `replication_kits` holds one
// row per kit-assembly job queued from the ⧉ Replicate panel — the spawned
// assembler task publishes ONE here.now handoff page and writes its URL
// back through `completeReplicationKit` (the page URL only, never the zip
// URL or a local path; enforced server-side). `replication_manifest` holds
// a single stored row: the replication manifest JSON (skills, keys by name,
// actions, schema summary) plus the Space's full build prompt verbatim —
// the Replicate panel renders ONLY from that row.

// SEND GIT SEARCH lane (Dave's order 2026-11-29: "add send to muse button
// for Git Search — that is the fastest things get done; or Joe"): the
// header's ⤴ SEND TO MUSE button dispatches a SET of board projects
// (shortlist / Space Candidates / Stack Wins / whole board) straight to
// Muse — or to Joe (Jobless Joe) as the alternative target — in one tap.
// Each tap gets a row in `git_search_dispatches`, tracking the spawned
// dispatch task from queue to write-back (`completeGitSearchDispatch`).

// `x_ideas` — ideas found on X (Twitter) via the X Search flow. Rows are
// written by the spawned X-search task through `addXIdeas`; the app itself
// never calls X/Grok directly. Each X search gets a row in
// `x_search_requests`, tracking the dispatch from queue to results.
//
// X IDEA LANES (Dave's order 2026-11-30: "add send to muse, create a
// space, send to board for X ideas"): every X idea carries the same three
// lanes the GitHub projects have, adapted to an idea (a post + its idea
// summary + any linked repo) instead of a repo:
// - SEND TO MUSE stack evaluation on the row (`muse*` columns, same shape
//   as projects) with one row per dispatch in `x_muse_eval_requests`.
// - CREATE A SPACE build state on the row (`spaceBuild*` columns — Dave's
//   tap is his approval for that specific build) with one row per dispatch
//   in `x_space_build_requests`.
// - SEND TO BOARD (Vercel Board swarm review) state on the row (`board*`
//   columns) with one row per dispatch in `x_board_requests`
//   (`boardRefs` holds the Board task refs for the swarm run).
//
// Space Potential lane (Dave's order 2026-11-22): every project can carry a
// Space Potential evaluation on the row (`space*` columns — score 0–100 from
// four subscores, verdict, the one-sentence Space idea, the autonomous loop,
// the house assets it leverages as a JSON array in `spaceLeverageList`, the
// income path, and the first build step). Each ✦ SPACE POTENTIAL tap gets a
// row in `space_potential_requests`, tracking the spawned evaluation task
// from queue to write-back (`completeSpacePotential`).
//
// INTEGRATE INTO STACK lane (Dave's order 2026-11-30: "add integrate button
// into stack for git search using take steal, etc"): the SEND TO MUSE lane
// only *judges* — this lane *does* the integration. Dave's tap on
// 🧩 INTEGRATE INTO STACK is his approval for that specific integration.
// The mode is derived from the Muse verdict when present (ADOPT → adopt,
// TAKE-IDEAS → take-ideas, BUILD SKILL → build-skill, EXTEND SKILL →
// extend-skill, TRIAL → trial) or chosen explicitly (steal / take-ideas /
// build-skill / extend-skill / adopt / auto). The spawned integration task
// actually performs the work — banks rules, drafts/extends a skill, writes
// a steal note, prepares an adopt brief — and writes back via
// `completeIntegrate` (summary + artifacts JSON array). State lives on the
// project row (`integrate*` columns) and on the X idea row (same shape),
// with one dispatch row per tap in `integrate_requests` /
// `x_integrate_requests`.

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const CATEGORIES = [
  "Free VPS tools",
  "AI agents",
  "API gateways",
  "Automation scripts",
  "Practical bots",
] as const;

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  repo: text("repo").notNull(),
  url: text("url").notNull(),
  description: text("description").notNull(),
  category: text("category", { enum: CATEGORIES }).notNull(),
  updatedDate: text("updated_date").notNull(),
  license: text("license").notNull(),
  deployDifficulty: text("deploy_difficulty", {
    enum: ["Easy", "Medium", "Hard"],
  }).notNull(),
  deployNote: text("deploy_note").notNull(),
  why: text("why").notNull(),
  watchOuts: text("watch_outs").notNull(),
  stars: integer("stars").notNull(),
  reportedDate: text("reported_date").notNull(),
  isUpdate: integer("is_update", { mode: "boolean" }).notNull().default(false),
  flag: text("flag", { enum: ["none", "shortlist", "dismissed"] })
    .notNull()
    .default("none"),
  usefulStatus: text("useful_status", {
    enum: ["none", "QUEUED", "DONE", "FAILED"],
  })
    .notNull()
    .default("none"),
  usefulSummary: text("useful_summary").notNull().default(""),
  usefulBriefUrl: text("useful_brief_url").notNull().default(""),
  usefulBoardRef: text("useful_board_ref").notNull().default(""),
  usefulUpdatedAt: text("useful_updated_at"),
  analysisStatus: text("analysis_status", {
    enum: ["none", "queued", "running", "done", "failed"],
  })
    .notNull()
    .default("none"),
  analysisVerdict: text("analysis_verdict", {
    enum: ["SEND", "HOLD", "SKIP", "NOT_FOUND"],
  }),
  analysisSummary: text("analysis_summary").notNull().default(""),
  // JSON-encoded measured facts object (see completeRepoAnalysis), or "".
  analysisFacts: text("analysis_facts").notNull().default(""),
  analysedAt: text("analysed_at"),
  source: text("source").notNull().default("scan"),
  // Space Potential lane: null score/verdict until an evaluation runs.
  spaceScore: integer("space_score"),
  spaceAutonomy: integer("space_autonomy"),
  spaceLeverage: integer("space_leverage"),
  spaceIncome: integer("space_income"),
  spaceBuildability: integer("space_buildability"),
  spaceVerdict: text("space_verdict", {
    enum: ["SPACE_CANDIDATE", "SPACE_IDEA", "WATCH", "NOT_A_SPACE"],
  }),
  spaceIdea: text("space_idea").notNull().default(""),
  autonomousLoop: text("autonomous_loop").notNull().default(""),
  // JSON-encoded array of house asset names (see completeSpacePotential).
  spaceLeverageList: text("space_leverage_list").notNull().default(""),
  incomePath: text("income_path").notNull().default(""),
  spaceFirstStep: text("space_first_step").notNull().default(""),
  spaceStatus: text("space_status", {
    enum: ["none", "queued", "done", "failed"],
  })
    .notNull()
    .default("none"),
  spaceEvaluatedAt: text("space_evaluated_at"),
  // TURN INTO SPACE build state: Dave's tap on the button is his approval
  // for that specific Space build. The spawned build task writes the result
  // back through `completeSpaceBuild` (name/slug/url of the built Space).
  spaceBuildStatus: text("space_build_status", {
    enum: ["none", "queued", "building", "done", "failed"],
  })
    .notNull()
    .default("none"),
  spaceBuildName: text("space_build_name").notNull().default(""),
  spaceBuildSlug: text("space_build_slug").notNull().default(""),
  spaceBuildUrl: text("space_build_url").notNull().default(""),
  spaceBuildNotes: text("space_build_notes").notNull().default(""),
  spaceBuildRequestedAt: text("space_build_requested_at"),
  spaceBuildCompletedAt: text("space_build_completed_at"),
  // SEND TO MUSE stack evaluation: null verdict until an evaluation runs.
  museEvalStatus: text("muse_eval_status", {
    enum: ["none", "queued", "done", "failed"],
  })
    .notNull()
    .default("none"),
  museVerdict: text("muse_verdict", {
    enum: ["ADOPT", "TAKE-IDEAS", "BUILD SKILL", "EXTEND SKILL", "TRIAL", "SPACE", "SKIP"],
  }),
  museSummary: text("muse_summary").notNull().default(""),
  // JSON-encoded array of {name, relation} overlap entries (see
  // completeMuseEval), or "".
  museOverlap: text("muse_overlap").notNull().default(""),
  museValue: text("muse_value").notNull().default(""),
  museRisk: text("muse_risk").notNull().default(""),
  // JSON-encoded skill draft seed object (see completeMuseEval), or "".
  museSkillSeed: text("muse_skill_seed").notNull().default(""),
  museEvaluatedAt: text("muse_evaluated_at"),
  // INTEGRATE INTO STACK: Dave's tap is approval for that integration.
  // Mode derives from museVerdict or is chosen explicitly.
  integrateStatus: text("integrate_status", {
    enum: ["none", "queued", "running", "done", "failed"],
  })
    .notNull()
    .default("none"),
  integrateMode: text("integrate_mode", {
    enum: ["auto", "steal", "take-ideas", "build-skill", "extend-skill", "adopt", "trial"],
  }),
  integrateSummary: text("integrate_summary").notNull().default(""),
  // JSON-encoded array of artifact strings (files/rules/skills created).
  integrateArtifacts: text("integrate_artifacts").notNull().default(""),
  integrateRequestedAt: text("integrate_requested_at"),
  integrateCompletedAt: text("integrate_completed_at"),
});

// One row per SEND TO MUSE evaluation dispatch. Written by
// `queueMuseEval`; the spawned evaluation task closes its row out through
// `completeMuseEval`.
export const museEvalRequests = sqliteTable("muse_eval_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").notNull(),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
  error: text("error").notNull().default(""),
});

// One row per TURN INTO SPACE build dispatch. Written by `queueSpaceBuild`;
// the spawned build task closes its row out through `completeSpaceBuild`.
export const spaceBuildRequests = sqliteTable("space_build_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").notNull(),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
  error: text("error").notNull().default(""),
});

// One row per Space Potential evaluation dispatch. Written by
// `queueSpacePotential`; the spawned evaluation task closes its row out
// through `completeSpacePotential`.
export const spacePotentialRequests = sqliteTable("space_potential_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").notNull(),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
  error: text("error").notNull().default(""),
});

// One row per git analysis dispatch. Written by `queueRepoAnalysis` and
// `submitRepoQuery`; the spawned analysis task closes its row out through
// `completeRepoAnalysis`.
export const repoAnalysisRequests = sqliteTable("repo_analysis_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").notNull(),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
  error: text("error").notNull().default(""),
});

// One row per free-text repo query (GitHub repository search). Written by
// `submitRepoQuery`; the spawned search task closes its row out through
// `completeRepoQuerySearch` after adding projects via `addProjects` and
// queueing an analysis for each.
export const repoQueryRequests = sqliteTable("repo_query_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  query: text("query").notNull().default(""),
  kind: text("kind", { enum: ["repo", "search"] }).notNull().default("search"),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  inserted: integer("inserted"),
  skipped: integer("skipped"),
  error: text("error").notNull().default(""),
  taskId: text("task_id").notNull().default(""),
  resultProjectIds: text("result_project_ids").notNull().default(""),
});

// One row per MAKE IT USEFUL swarm dispatch. Written by `queueUsefulCheck`;
// the spawned swarm-orchestrator task closes its row out through
// `completeUsefulCheck`. `boardRefs` records the Vercel Board task/message
// ids the swarm ran under, so every verdict can be traced back to the
// board threads that produced it.
export const usefulRequests = sqliteTable("useful_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").notNull(),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
  boardRefs: text("board_refs").notNull().default(""),
  error: text("error").notNull().default(""),
});

// One idea found on X. Written by the spawned X-search task through
// `addXIdeas` (search = Grok Build x_search, read/verify = FxTwitter).
// `postUrl` is the canonical X post URL returned by the search and verified
// via FxTwitter; counts are as-of fetch time in that run.
export const xIdeas = sqliteTable("x_ideas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  postUrl: text("post_url").notNull(),
  authorName: text("author_name").notNull().default(""),
  authorHandle: text("author_handle").notNull().default(""),
  postText: text("post_text").notNull(),
  ideaSummary: text("idea_summary").notNull().default(""),
  category: text("category", { enum: CATEGORIES }).notNull(),
  linkedRepo: text("linked_repo").notNull().default(""),
  linkedRepoUrl: text("linked_repo_url").notNull().default(""),
  likes: integer("likes").notNull().default(0),
  reposts: integer("reposts").notNull().default(0),
  views: integer("views").notNull().default(0),
  postedDate: text("posted_date").notNull().default(""),
  reportedDate: text("reported_date").notNull(),
  searchQuery: text("search_query").notNull().default(""),
  flag: text("flag", { enum: ["none", "shortlist", "dismissed"] })
    .notNull()
    .default("none"),
  // SEND TO MUSE stack evaluation for the idea (same shape as projects):
  // null verdict until an evaluation runs.
  museEvalStatus: text("muse_eval_status", {
    enum: ["none", "queued", "done", "failed"],
  })
    .notNull()
    .default("none"),
  museVerdict: text("muse_verdict", {
    enum: ["ADOPT", "TAKE-IDEAS", "BUILD SKILL", "EXTEND SKILL", "TRIAL", "SPACE", "SKIP"],
  }),
  museSummary: text("muse_summary").notNull().default(""),
  // JSON-encoded array of {name, relation} overlap entries, or "".
  museOverlap: text("muse_overlap").notNull().default(""),
  museValue: text("muse_value").notNull().default(""),
  museRisk: text("muse_risk").notNull().default(""),
  // JSON-encoded skill draft seed object, or "".
  museSkillSeed: text("muse_skill_seed").notNull().default(""),
  museEvaluatedAt: text("muse_evaluated_at"),
  // CREATE A SPACE build state: Dave's tap on the button is his approval
  // for that specific Space build. The spawned build task writes the
  // result back through `completeXSpaceBuild`.
  spaceBuildStatus: text("space_build_status", {
    enum: ["none", "queued", "building", "done", "failed"],
  })
    .notNull()
    .default("none"),
  spaceBuildName: text("space_build_name").notNull().default(""),
  spaceBuildSlug: text("space_build_slug").notNull().default(""),
  spaceBuildUrl: text("space_build_url").notNull().default(""),
  spaceBuildNotes: text("space_build_notes").notNull().default(""),
  spaceBuildRequestedAt: text("space_build_requested_at"),
  spaceBuildCompletedAt: text("space_build_completed_at"),
  // SEND TO BOARD swarm review state (the X-idea equivalent of the
  // projects' MAKE IT USEFUL lane).
  boardStatus: text("board_status", {
    enum: ["none", "QUEUED", "DONE", "FAILED"],
  })
    .notNull()
    .default("none"),
  boardSummary: text("board_summary").notNull().default(""),
  boardRef: text("board_ref").notNull().default(""),
  boardUpdatedAt: text("board_updated_at"),
  // INTEGRATE INTO STACK for the idea (same shape as projects).
  integrateStatus: text("integrate_status", {
    enum: ["none", "queued", "running", "done", "failed"],
  })
    .notNull()
    .default("none"),
  integrateMode: text("integrate_mode", {
    enum: ["auto", "steal", "take-ideas", "build-skill", "extend-skill", "adopt", "trial"],
  }),
  integrateSummary: text("integrate_summary").notNull().default(""),
  integrateArtifacts: text("integrate_artifacts").notNull().default(""),
  integrateRequestedAt: text("integrate_requested_at"),
  integrateCompletedAt: text("integrate_completed_at"),
});

// One row per SEND TO MUSE evaluation dispatch for an X idea. Written by
// `queueXMuseEval`; the spawned evaluation task closes its row out
// through `completeXMuseEval`.
export const xMuseEvalRequests = sqliteTable("x_muse_eval_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  xIdeaId: integer("x_idea_id").notNull(),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
  error: text("error").notNull().default(""),
});

// One row per CREATE A SPACE build dispatch for an X idea. Written by
// `queueXSpaceBuild`; the spawned build task closes its row out through
// `completeXSpaceBuild`.
export const xSpaceBuildRequests = sqliteTable("x_space_build_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  xIdeaId: integer("x_idea_id").notNull(),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
  error: text("error").notNull().default(""),
});

// One row per SEND TO BOARD swarm dispatch for an X idea. Written by
// `queueXBoard`; the spawned swarm-orchestrator task closes its row out
// through `completeXBoard`. `boardRefs` records the Vercel Board
// task/message ids the swarm ran under.
export const xBoardRequests = sqliteTable("x_board_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  xIdeaId: integer("x_idea_id").notNull(),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
  boardRefs: text("board_refs").notNull().default(""),
  error: text("error").notNull().default(""),
});

// One row per X-search request (the X Ideas tab's "Search X" button).
// Written by `requestXSearch`; the spawned task closes its row out through
// `completeXSearch`.
export const xSearchRequests = sqliteTable("x_search_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  inserted: integer("inserted"),
  skipped: integer("skipped"),
  error: text("error").notNull().default(""),
  taskId: text("task_id").notNull().default(""),
  query: text("query").notNull().default(""),
});

// One row per replication-kit job (the Replicate panel's "Give to Muse —
// here.now link" button). Written by `queueReplicationKit`; the spawned
// kit-assembly task closes its row out through `completeReplicationKit`.
// `kitUrl` stays null until done and then holds the here.now PAGE URL only.
export const replicationKits = sqliteTable("replication_kits", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  status: text("status", {
    enum: ["queued", "assembling", "done", "failed"],
  })
    .notNull()
    .default("queued"),
  kitUrl: text("kit_url"),
  error: text("error"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
});

// The single stored replication manifest + build prompt. `manifest` is the
// JSON-encoded manifest object from the REPLICATE lane spec;
// `buildPrompt` is the Space's full build prompt text, stored verbatim —
// the panel's Copy Build Prompt copies exactly this text.
export const replicationManifest = sqliteTable("replication_manifest", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  manifest: text("manifest").notNull().default(""),
  buildPrompt: text("build_prompt").notNull().default(""),
});

// One row per SEND GIT SEARCH dispatch (the header's ⤴ SEND TO MUSE
// button). Written by `queueGitSearchDispatch`; the spawned dispatch task
// closes its row out through `completeGitSearchDispatch`. `itemRepos` is a
// JSON array of the repo names sent, in send order; `summary` is the
// recipient's write-back of what got done.
export const gitSearchDispatches = sqliteTable("git_search_dispatches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  target: text("target", { enum: ["muse", "joe"] }).notNull(),
  scope: text("scope", {
    enum: ["shortlist", "space_candidates", "stack_wins", "all"],
  }).notNull(),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
  error: text("error").notNull().default(""),
  summary: text("summary").notNull().default(""),
  itemCount: integer("item_count"),
  // JSON-encoded array of repo names sent (see queueGitSearchDispatch).
  itemRepos: text("item_repos").notNull().default(""),
});

// One row per INTEGRATE INTO STACK dispatch for a project. Written by
// `queueIntegrate`; the spawned integration task closes its row out
// through `completeIntegrate`.
export const integrateRequests = sqliteTable("integrate_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").notNull(),
  mode: text("mode", {
    enum: ["auto", "steal", "take-ideas", "build-skill", "extend-skill", "adopt", "trial"],
  })
    .notNull()
    .default("auto"),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
  error: text("error").notNull().default(""),
});

// One row per INTEGRATE INTO STACK dispatch for an X idea. Written by
// `queueXIntegrate`; the spawned task closes it via `completeXIntegrate`.
export const xIntegrateRequests = sqliteTable("x_integrate_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  xIdeaId: integer("x_idea_id").notNull(),
  mode: text("mode", {
    enum: ["auto", "steal", "take-ideas", "build-skill", "extend-skill", "adopt", "trial"],
  })
    .notNull()
    .default("auto"),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  taskId: text("task_id").notNull().default(""),
  error: text("error").notNull().default(""),
});

// One row per fresh-scan request (the board's "Scan Now" button). Written by
// `requestFreshScan`; the spawned scan task closes its row out through
// `completeFreshScan`. The daily scan job does not use this table — it writes
// projects directly through `addProjects`.
export const scanRequests = sqliteTable("scan_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  status: text("status", { enum: ["QUEUED", "RUNNING", "DONE", "FAILED"] })
    .notNull()
    .default("QUEUED"),
  requestedAt: text("requested_at").notNull(),
  completedAt: text("completed_at"),
  inserted: integer("inserted"),
  skipped: integer("skipped"),
  error: text("error").notNull().default(""),
  taskId: text("task_id").notNull().default(""),
});
