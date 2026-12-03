ALTER TABLE projects ADD COLUMN muse_eval_status TEXT NOT NULL DEFAULT 'none';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN muse_verdict TEXT;
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN muse_summary TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN muse_overlap TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN muse_value TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN muse_risk TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN muse_skill_seed TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN muse_evaluated_at TEXT;
--> statement-breakpoint
CREATE TABLE muse_eval_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  task_id TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT ''
);
