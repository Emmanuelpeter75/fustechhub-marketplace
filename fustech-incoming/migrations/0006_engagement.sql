-- WhatsApp orders. The reference (for example FTH-2026-8419) is sent to the seller in the message.
-- Buyers look up an order with the reference and the phone number used on WhatsApp (Option A).
CREATE TABLE enquiries (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  buyer_phone TEXT NOT NULL,
  buyer_user_id TEXT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'marked_paid', 'handed_over', 'access_released', 'cancelled')),
  marked_paid_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX enquiries_vendor ON enquiries(vendor_id, status);

-- Buyer reports on a listing. Reporters are not shown to the seller.
CREATE TABLE listing_reports (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  reason TEXT NOT NULL,
  details TEXT,
  reporter_user_id TEXT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dismissed', 'actioned')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX notifications_user ON notifications(user_id, read_at);
