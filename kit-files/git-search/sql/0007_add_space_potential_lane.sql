ALTER TABLE projects ADD COLUMN space_score INTEGER;
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_autonomy INTEGER;
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_leverage INTEGER;
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_income INTEGER;
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_buildability INTEGER;
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_verdict TEXT;
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_idea TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN autonomous_loop TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_leverage_list TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN income_path TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_first_step TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_status TEXT NOT NULL DEFAULT 'none';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_evaluated_at TEXT;
--> statement-breakpoint
CREATE TABLE space_potential_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  task_id TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT ''
);
