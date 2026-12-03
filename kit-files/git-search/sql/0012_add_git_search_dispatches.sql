CREATE TABLE git_search_dispatches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target TEXT NOT NULL,
  scope TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  task_id TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  item_count INTEGER,
  item_repos TEXT NOT NULL DEFAULT ''
);
