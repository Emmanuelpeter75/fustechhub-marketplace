-- Accounts and sessions.
-- Students sign in with FUSTECHHub (fustech_sub). Vendors and admins use email and password.
-- Buyers are students with a FUSTECHHub account, recorded when they first sign in.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  fustech_sub TEXT UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT,
  name TEXT,
  role TEXT NOT NULL CHECK (role IN ('buyer', 'student_vendor', 'business_vendor', 'admin')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Only a hash of the session token is stored, never the token itself.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Failed sign-in counts per email or IP address, used to slow down guessing.
CREATE TABLE login_attempts (
  key TEXT PRIMARY KEY,
  failures INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT
);
