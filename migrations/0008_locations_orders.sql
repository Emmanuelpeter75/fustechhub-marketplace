-- Pickup locations, managed by the admin, grouped by campus (FUSTECH, LASU, LASUED, YABATECH).
CREATE TABLE pickup_locations (
  id TEXT PRIMARY KEY,
  campus TEXT NOT NULL,
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX pickup_locations_campus ON pickup_locations(campus, active);

-- A physical product has one pickup location, chosen by the seller when listing it.
ALTER TABLE listings ADD COLUMN pickup_location_id TEXT REFERENCES pickup_locations(id);

-- Orders keep the pickup location as text, so later changes to the list don't alter past orders.
ALTER TABLE enquiries ADD COLUMN pickup_location_text TEXT;
ALTER TABLE enquiries ADD COLUMN seller_link_hash TEXT;
ALTER TABLE enquiries ADD COLUMN seller_link_expires_at TEXT;
ALTER TABLE enquiries ADD COLUMN expired_at TEXT;
ALTER TABLE enquiries ADD COLUMN stock_warning INTEGER NOT NULL DEFAULT 0 CHECK (stock_warning IN (0, 1));
