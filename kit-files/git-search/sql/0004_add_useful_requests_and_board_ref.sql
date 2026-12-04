ALTER TABLE projects ADD COLUMN useful_board_ref TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE useful_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  task_id TEXT NOT NULL DEFAULT '',
  board_refs TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT ''
);
