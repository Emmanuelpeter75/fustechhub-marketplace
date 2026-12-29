-- Business vendor email verification, and password reset tokens.
-- Students are not affected: FUSTECHHub already verifies their identity at sign-in.
ALTER TABLE users ADD COLUMN email_verified_at TEXT;
ALTER TABLE users ADD COLUMN email_verify_hash TEXT;
ALTER TABLE users ADD COLUMN email_verify_expires_at TEXT;
-- Set when a signed-in vendor changes their email. The old email keeps working until the new one is verified.
ALTER TABLE users ADD COLUMN pending_email TEXT;
ALTER TABLE users ADD COLUMN reset_hash TEXT;
ALTER TABLE users ADD COLUMN reset_expires_at TEXT;

-- FUSTECHHub students are verified at creation, since FUSTECHHub already confirmed their identity.
UPDATE users SET email_verified_at = datetime('now') WHERE fustech_sub IS NOT NULL;
