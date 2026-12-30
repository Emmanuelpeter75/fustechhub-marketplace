-- Records for photos stored in Supabase Storage. The file itself is not in this database.
-- storage_path is the object path in the bucket. Photos are checked for type and size before saving.
CREATE TABLE storage_objects (
  id TEXT PRIMARY KEY,
  storage_path TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  bytes INTEGER NOT NULL CHECK (bytes > 0),
  uploaded_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
