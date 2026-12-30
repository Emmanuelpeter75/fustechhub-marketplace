-- Every admin action is recorded here.
CREATE TABLE audit_log (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX audit_target ON audit_log(target_type, target_id);

-- Marketplace settings. Keys are fixed in code; values are changed by the admin.
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO settings (key, value) VALUES
  ('marketplace_name', 'FUSTECHHub Marketplace'),
  ('support_whatsapp', ''),
  ('featured_home_limit', '4');
