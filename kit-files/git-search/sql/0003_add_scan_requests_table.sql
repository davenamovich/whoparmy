CREATE TABLE scan_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  inserted INTEGER,
  skipped INTEGER,
  error TEXT NOT NULL DEFAULT '',
  task_id TEXT NOT NULL DEFAULT ''
);
