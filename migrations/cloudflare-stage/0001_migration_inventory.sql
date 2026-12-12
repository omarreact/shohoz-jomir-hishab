-- Isolated migration staging only. Not a production application database.
CREATE TABLE IF NOT EXISTS migration_runs (
  run_id TEXT PRIMARY KEY,
  source_project TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('planned','importing','verifying','verified','failed')),
  created_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE TABLE IF NOT EXISTS firestore_stage_documents (
  run_id TEXT NOT NULL REFERENCES migration_runs(run_id) ON DELETE RESTRICT,
  document_path TEXT NOT NULL CHECK(length(document_path)>0),
  collection_path TEXT NOT NULL CHECK(length(collection_path)>0),
  source_update_time TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL CHECK(length(payload_sha256)=64 AND payload_sha256 NOT GLOB '*[^0-9a-f]*'),
  fields_json TEXT NOT NULL CHECK(json_valid(fields_json) AND json_type(fields_json)='object'),
  PRIMARY KEY(run_id, document_path)
);
CREATE INDEX IF NOT EXISTS idx_stage_collection ON firestore_stage_documents(run_id, collection_path, document_path);
CREATE TABLE IF NOT EXISTS migration_collection_checks (
  run_id TEXT NOT NULL REFERENCES migration_runs(run_id) ON DELETE RESTRICT,
  collection_path TEXT NOT NULL,
  source_count INTEGER NOT NULL CHECK(source_count>=0),
  target_count INTEGER NOT NULL CHECK(target_count>=0),
  verified_at TEXT NOT NULL,
  PRIMARY KEY(run_id, collection_path)
);
CREATE TABLE IF NOT EXISTS migration_identity_checks (
  run_id TEXT NOT NULL REFERENCES migration_runs(run_id) ON DELETE RESTRICT,
  check_name TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK(outcome IN ('pending','passed','failed')),
  checked_at TEXT,
  PRIMARY KEY(run_id, check_name)
);
