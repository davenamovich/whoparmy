CREATE TABLE replication_kits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL DEFAULT 'queued',
  kit_url TEXT,
  error TEXT,
  requested_at TEXT NOT NULL,
  completed_at TEXT,
  task_id TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE replication_manifest (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  manifest TEXT NOT NULL DEFAULT '',
  build_prompt TEXT NOT NULL DEFAULT ''
);
