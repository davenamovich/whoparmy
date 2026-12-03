ALTER TABLE projects ADD COLUMN space_build_status TEXT NOT NULL DEFAULT 'none';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_build_name TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_build_slug TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_build_url TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_build_notes TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_build_requested_at TEXT;
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN space_build_completed_at TEXT;
--> statement-breakpoint
CREATE TABLE space_build_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  task_id TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT ''
);
