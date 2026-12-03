ALTER TABLE x_ideas ADD COLUMN muse_eval_status TEXT NOT NULL DEFAULT 'none';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN muse_verdict TEXT;
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN muse_summary TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN muse_overlap TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN muse_value TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN muse_risk TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN muse_skill_seed TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN muse_evaluated_at TEXT;
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN space_build_status TEXT NOT NULL DEFAULT 'none';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN space_build_name TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN space_build_slug TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN space_build_url TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN space_build_notes TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN space_build_requested_at TEXT;
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN space_build_completed_at TEXT;
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN board_status TEXT NOT NULL DEFAULT 'none';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN board_summary TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN board_ref TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE x_ideas ADD COLUMN board_updated_at TEXT;
--> statement-breakpoint
CREATE TABLE x_muse_eval_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  x_idea_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  task_id TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE x_space_build_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  x_idea_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  task_id TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE x_board_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  x_idea_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  task_id TEXT NOT NULL DEFAULT '',
  board_refs TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT ''
);
