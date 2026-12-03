DROP TABLE entries;
--> statement-breakpoint
CREATE TABLE projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  repo TEXT NOT NULL,
  url TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  updated_date TEXT NOT NULL,
  license TEXT NOT NULL,
  deploy_difficulty TEXT NOT NULL,
  deploy_note TEXT NOT NULL,
  why TEXT NOT NULL,
  watch_outs TEXT NOT NULL,
  stars INTEGER NOT NULL,
  reported_date TEXT NOT NULL,
  is_update INTEGER NOT NULL DEFAULT 0,
  flag TEXT NOT NULL DEFAULT 'none',
  useful_status TEXT NOT NULL DEFAULT 'none',
  useful_summary TEXT NOT NULL DEFAULT '',
  useful_brief_url TEXT NOT NULL DEFAULT '',
  useful_updated_at TEXT
);
--> statement-breakpoint
CREATE UNIQUE INDEX projects_repo_reported_date ON projects (repo, reported_date);
