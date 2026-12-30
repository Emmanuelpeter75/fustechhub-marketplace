-- Issue 5: admin Overview "Recent Activity" history controls.
-- Activities shown in the Overview are derived from real records (users, vendors, listings,
-- orders, reports). Deleting a history entry must remove ONLY the entry from the Overview —
-- never the underlying user, order or product. So we record which activity IDs an admin has
-- hidden from the feed, instead of deleting the source rows.
CREATE TABLE activity_hidden (
  activity_id TEXT PRIMARY KEY,
  hidden_at TEXT NOT NULL DEFAULT (datetime('now'))
);
