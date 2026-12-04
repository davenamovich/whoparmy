ALTER TABLE projects ADD COLUMN analysis_status TEXT NOT NULL DEFAULT 'none';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN analysis_verdict TEXT;
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN analysis_summary TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN analysis_facts TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN analysed_at TEXT;
--> statement-breakpoint
ALTER TABLE projects ADD COLUMN source TEXT NOT NULL DEFAULT 'scan';
--> statement-breakpoint
CREATE TABLE repo_analysis_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  task_id TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE repo_query_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  query TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'search',
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  inserted INTEGER,
  skipped INTEGER,
  error TEXT NOT NULL DEFAULT '',
  task_id TEXT NOT NULL DEFAULT '',
  result_project_ids TEXT NOT NULL DEFAULT ''
);
