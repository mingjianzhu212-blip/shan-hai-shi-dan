CREATE TABLE meta (
  id INTEGER PRIMARY KEY,
  praise INTEGER NOT NULL DEFAULT 0,
  unlocked_dishes TEXT NOT NULL DEFAULT '[]',
  bonus TEXT,
  updated_at INTEGER NOT NULL
);
