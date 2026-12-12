-- LandBD application database (Cloudflare D1: landbd-app-db, binding LANDBD_DB).
-- Phase A: a lossless mirror of Firestore documents. Firestore stays the source
-- of truth; this table is filled by the read-only backfill and by dual-write
-- (only when LANDBD_DB_BACKEND != firestore).
CREATE TABLE IF NOT EXISTS firestore_docs (
  path TEXT PRIMARY KEY CHECK (length(path) > 0),
  collection TEXT NOT NULL,
  doc_id TEXT NOT NULL,
  -- Firestore REST typed "fields" object, stored verbatim (lossless).
  fields_json TEXT NOT NULL CHECK (json_valid(fields_json) AND json_type(fields_json) = 'object'),
  -- Plain decoded JSON, used only for equality queries via json_extract.
  data_json TEXT NOT NULL CHECK (json_valid(data_json)),
  create_time TEXT,
  update_time TEXT,
  synced_at TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('backfill', 'dual-write', 'resync'))
);
CREATE INDEX IF NOT EXISTS idx_firestore_docs_collection ON firestore_docs (collection, doc_id);

CREATE TABLE IF NOT EXISTS mirror_runs (
  run_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  docs INTEGER,
  notes TEXT
);
