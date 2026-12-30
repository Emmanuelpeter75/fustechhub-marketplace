-- Sellers. A student seller needs a business name and WhatsApp number.
-- A business vendor also needs a location. Students are never verified until the school provides official email.
CREATE TABLE vendors (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('student', 'business')),
  store_name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  whatsapp TEXT NOT NULL,
  location TEXT,
  owner_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'suspended')),
  rejection_reason TEXT,
  verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (kind = 'student' OR location IS NOT NULL)
);
CREATE INDEX vendors_status ON vendors(status);

-- Business vendors choose one line of business, which is a physical category.
CREATE TABLE business_profiles (
  vendor_id TEXT PRIMARY KEY REFERENCES vendors(id) ON DELETE CASCADE,
  line_of_business TEXT,
  admin_notes TEXT
);
