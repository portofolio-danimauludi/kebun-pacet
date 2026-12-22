CREATE TABLE IF NOT EXISTS foto_tumbuhan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tumbuhan_id INTEGER NOT NULL REFERENCES tumbuhan(id) ON DELETE CASCADE,
  file TEXT NOT NULL,
  keterangan TEXT,
  urutan INTEGER NOT NULL DEFAULT 0,
  fotografer TEXT,
  diambil_pada TEXT,
  UNIQUE (tumbuhan_id, file)
);

CREATE INDEX IF NOT EXISTS idx_foto_tumbuhan_tumbuhan_id
  ON foto_tumbuhan(tumbuhan_id, urutan);