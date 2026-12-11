DROP TABLE entries;
--> statement-breakpoint
CREATE TABLE records (
  id INTEGER PRIMARY KEY,
  wins INTEGER NOT NULL DEFAULT 0,
  runs INTEGER NOT NULL DEFAULT 0,
  last_result TEXT,
  updated_at INTEGER NOT NULL
);
