CREATE TABLE x_ideas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_url TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  author_handle TEXT NOT NULL DEFAULT '',
  post_text TEXT NOT NULL,
  idea_summary TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  linked_repo TEXT NOT NULL DEFAULT '',
  linked_repo_url TEXT NOT NULL DEFAULT '',
  likes INTEGER NOT NULL DEFAULT 0,
  reposts INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  posted_date TEXT NOT NULL DEFAULT '',
  reported_date TEXT NOT NULL,
  search_query TEXT NOT NULL DEFAULT '',
  flag TEXT NOT NULL DEFAULT 'none'
);
--> statement-breakpoint
CREATE UNIQUE INDEX x_ideas_post_url_reported_date ON x_ideas (post_url, reported_date);
--> statement-breakpoint
CREATE TABLE x_search_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  inserted INTEGER,
  skipped INTEGER,
  error TEXT NOT NULL DEFAULT '',
  task_id TEXT NOT NULL DEFAULT '',
  query TEXT NOT NULL DEFAULT ''
);
