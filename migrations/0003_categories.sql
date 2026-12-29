-- Physical categories, shared by students and business vendors.
-- Digital products and courses have no category.
CREATE TABLE categories (
  slug TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  icon TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

INSERT INTO categories (slug, label, icon, sort_order) VALUES
  ('food', 'Food & Grocery', 'restaurant', 1),
  ('books', 'Books', 'menu_book', 2),
  ('beauty-fashion', 'Beauty & Fashion', 'checkroom', 3),
  ('electronics', 'Electronics & Gadgets', 'devices', 4),
  ('other-essentials', 'Other Essentials', 'category', 5);
