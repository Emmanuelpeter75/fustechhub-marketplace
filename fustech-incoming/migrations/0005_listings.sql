-- Listings. Every new listing starts as pending and goes public only when approved and not sold out.
-- Removed listings are kept for 30 days (removed_at) before any clean-up.
CREATE TABLE listings (
  id TEXT PRIMARY KEY,
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  type TEXT NOT NULL CHECK (type IN ('physical', 'digital', 'course')),
  category_slug TEXT REFERENCES categories(slug),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  price_naira INTEGER NOT NULL CHECK (price_naira >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'archived', 'removed')),
  rejection_reason TEXT,
  sold_out INTEGER NOT NULL DEFAULT 0 CHECK (sold_out IN (0, 1)),
  stock INTEGER CHECK (stock IS NULL OR stock >= 0),
  condition TEXT CHECK (condition IN ('New', 'Used') OR condition IS NULL),
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  featured_order INTEGER,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES users(id),
  removed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK ((type = 'physical' AND category_slug IS NOT NULL) OR (type <> 'physical' AND category_slug IS NULL))
);
CREATE INDEX listings_public ON listings(status, sold_out);
CREATE INDEX listings_vendor ON listings(vendor_id);
CREATE INDEX listings_featured ON listings(featured, featured_order);

-- Private access links. The API must never return these to the public.
CREATE TABLE listing_digital (
  listing_id TEXT PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
  access_link TEXT NOT NULL,
  format TEXT
);

CREATE TABLE listing_courses (
  listing_id TEXT PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
  instructor TEXT,
  access_link TEXT NOT NULL,
  outline TEXT
);

-- Up to three photos per listing, in position order.
CREATE TABLE listing_images (
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  storage_object_id TEXT NOT NULL REFERENCES storage_objects(id),
  position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 3),
  PRIMARY KEY (listing_id, position)
);
