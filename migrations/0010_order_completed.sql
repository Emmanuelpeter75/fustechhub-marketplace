-- Buyer confirms receipt of a delivered order: add the 'completed' status.
-- The enquiries CHECK constraint must list it, so the table is rebuilt (SQLite cannot
-- alter a CHECK constraint in place). All columns from migrations 0006 and 0008 are kept.
ALTER TABLE enquiries RENAME TO enquiries_old;

CREATE TABLE enquiries (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  buyer_phone TEXT NOT NULL,
  buyer_user_id TEXT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'marked_paid', 'handed_over', 'completed', 'access_released', 'cancelled')),
  marked_paid_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  pickup_location_text TEXT,
  seller_link_hash TEXT,
  seller_link_expires_at TEXT,
  expired_at TEXT,
  stock_warning INTEGER NOT NULL DEFAULT 0 CHECK (stock_warning IN (0, 1))
);

INSERT INTO enquiries (id, reference, listing_id, vendor_id, buyer_phone, buyer_user_id, status, marked_paid_at, completed_at, created_at, pickup_location_text, seller_link_hash, seller_link_expires_at, expired_at, stock_warning)
  SELECT id, reference, listing_id, vendor_id, buyer_phone, buyer_user_id, status, marked_paid_at, completed_at, created_at, pickup_location_text, seller_link_hash, seller_link_expires_at, expired_at, stock_warning FROM enquiries_old;

DROP TABLE enquiries_old;

CREATE INDEX enquiries_vendor ON enquiries(vendor_id, status);
