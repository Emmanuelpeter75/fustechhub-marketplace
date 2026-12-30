// Public catalog reads. Only approved listings from approved sellers, that are not sold out, are returned.
// Private access links (digital and course) are never selected, so they can't leak through these queries.

export interface Row {
  [key: string]: unknown;
}

// The subset of the database client these queries need. Works with the Turso client.
export interface DbLike {
  execute(stmt: { sql: string; args?: (string | number | null)[] }): Promise<{ rows: Row[] }>;
  batch(stmts: { sql: string; args?: (string | number | null)[] }[], mode: 'write'): Promise<unknown>;
}

export type ListingType = 'physical' | 'digital' | 'course';
export type VendorKind = 'student' | 'business';

export interface Category {
  slug: string;
  label: string;
  icon: string;
  sortOrder: number;
}

export interface PublicVendor {
  slug: string;
  name: string;
  kind: VendorKind;
  verified: boolean;
}

export interface PublicListing {
  id: string;
  title: string;
  price: number;
  slashPrice: number | null;
  type: ListingType;
  categorySlug: string | null;
  description: string;
  soldOut: boolean;
  createdAt: string;
  featured: boolean;
  featuredOrder: number | null;
  condition: string | null;
  stock: number | null;
  vendor: PublicVendor;
  imagePaths: string[];
}

// Shown only on the single-listing page, where the buyer is ready to order.
export interface PublicListingDetail extends PublicListing {
  whatsapp: string;
  location: string | null;
  instructor: string | null;
  outline: string[] | null;
  format: string | null;
}

export interface ListingFilters {
  type: 'all' | ListingType;
  category: string | null;
  vendorKind: 'all' | VendorKind;
  priceBand: 'any' | 'under-5000' | '5000-25000' | 'over-25000';
  q: string;
  sort: 'newest' | 'price-asc' | 'price-desc';
  vendorSlug: string | null;
  limit: number;
}

const TYPES = ['all', 'physical', 'digital', 'course'] as const;
const KINDS = ['all', 'student', 'business'] as const;
const BANDS = ['any', 'under-5000', '5000-25000', 'over-25000'] as const;
const SORTS = ['newest', 'price-asc', 'price-desc'] as const;

function pick<T extends string>(value: string | null | undefined, allowed: readonly T[], fallback: T): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

// Unknown or invalid values fall back to safe defaults. Nothing from the URL goes into SQL directly.
export function parseListingFilters(params: Record<string, string | undefined>): ListingFilters {
  const type = pick(params.type, TYPES, 'all');
  const rawCategory = (params.cat ?? '').trim();
  const categoryAllowed = type === 'all' || type === 'physical';
  const limit = Math.min(Math.max(Number(params.limit) || 60, 1), 60);
  return {
    type,
    category: categoryAllowed && /^[a-z-]{1,40}$/.test(rawCategory) ? rawCategory : null,
    vendorKind: pick(params.vendor, KINDS, 'all'),
    priceBand: pick(params.price, BANDS, 'any'),
    q: (params.q ?? '').trim().slice(0, 80),
    sort: pick(params.sort, SORTS, 'newest'),
    vendorSlug: params.seller && /^[a-z0-9-]{1,80}$/.test(params.seller) ? params.seller : null,
    limit,
  };
}

const str = (v: unknown) => (v === null || v === undefined ? null : String(v));

function toVendor(r: Row): PublicVendor {
  return {
    slug: String(r.vendor_slug),
    name: String(r.vendor_name),
    kind: r.vendor_kind as VendorKind,
    verified: Number(r.vendor_verified) === 1,
  };
}

function toListing(r: Row, imagePaths: string[]): PublicListing {
  return {
    id: String(r.id),
    title: String(r.title),
    price: Number(r.price),
    slashPrice: r.slash_price_naira === null || r.slash_price_naira === undefined ? null : Number(r.slash_price_naira),
    type: r.type as ListingType,
    categorySlug: str(r.category_slug),
    description: String(r.description),
    soldOut: Number(r.sold_out) === 1,
    createdAt: String(r.created_at),
    featured: Number(r.featured) === 1,
    featuredOrder: r.featured_order === null ? null : Number(r.featured_order),
    condition: str(r.condition),
    stock: r.stock === null ? null : Number(r.stock),
    vendor: toVendor(r),
    imagePaths,
  };
}

// Columns and joins shared by every public listing query. The status filters are the public rule.
const BASE_SELECT = `
  SELECT l.id, l.title, l.price_naira AS price, l.slash_price_naira, l.type, l.category_slug, l.description,
         l.sold_out, l.created_at, l.featured, l.featured_order, l.condition, l.stock,
         v.slug AS vendor_slug, v.store_name AS vendor_name, v.kind AS vendor_kind, v.verified AS vendor_verified,
         v.whatsapp, v.location
  FROM listings l
  JOIN vendors v ON v.id = l.vendor_id
  WHERE l.status = 'approved' AND l.sold_out = 0 AND v.status = 'approved'`;

// Loads up to three photos per listing, in position order.
async function loadImages(db: DbLike, ids: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (ids.length === 0) return map;
  const placeholders = ids.map(() => '?').join(', ');
  const { rows } = await db.execute({
    sql: `SELECT li.listing_id, so.storage_path FROM listing_images li
          JOIN storage_objects so ON so.id = li.storage_object_id
          WHERE li.listing_id IN (${placeholders}) ORDER BY li.listing_id, li.position`,
    args: ids,
  });
  for (const r of rows) {
    const id = String(r.listing_id);
    map.set(id, [...(map.get(id) ?? []), String(r.storage_path)]);
  }
  return map;
}

async function withImages(db: DbLike, rows: Row[]): Promise<PublicListing[]> {
  const images = await loadImages(db, rows.map((r) => String(r.id)));
  return rows.map((r) => toListing(r, images.get(String(r.id)) ?? []));
}

export async function listCategories(db: DbLike): Promise<Category[]> {
  const { rows } = await db.execute({
    sql: 'SELECT slug, label, icon, sort_order FROM categories WHERE active = 1 ORDER BY sort_order',
  });
  return rows.map((r) => ({ slug: String(r.slug), label: String(r.label), icon: String(r.icon), sortOrder: Number(r.sort_order) }));
}

export async function listPublicListings(db: DbLike, f: ListingFilters): Promise<PublicListing[]> {
  const where: string[] = [];
  const args: (string | number)[] = [];

  if (f.type !== 'all') {
    where.push('l.type = ?');
    args.push(f.type);
  }
  if (f.category) {
    where.push('l.category_slug = ?');
    args.push(f.category);
  }
  if (f.vendorKind !== 'all') {
    where.push('v.kind = ?');
    args.push(f.vendorKind);
  }
  if (f.vendorSlug) {
    where.push('v.slug = ?');
    args.push(f.vendorSlug);
  }
  if (f.priceBand === 'under-5000') where.push('l.price_naira < 5000');
  if (f.priceBand === '5000-25000') where.push('l.price_naira BETWEEN 5000 AND 25000');
  if (f.priceBand === 'over-25000') where.push('l.price_naira > 25000');
  if (f.q) {
    where.push('(l.title LIKE ? OR l.description LIKE ?)');
    args.push(`%${f.q}%`, `%${f.q}%`);
  }

  const order =
    f.sort === 'price-asc' ? 'l.price_naira ASC, l.id' :
    f.sort === 'price-desc' ? 'l.price_naira DESC, l.id' :
    'l.created_at DESC, l.id';

  const sql = `${BASE_SELECT}${where.length ? ' AND ' + where.join(' AND ') : ''} ORDER BY ${order} LIMIT ?`;
  const { rows } = await db.execute({ sql, args: [...args, f.limit] });
  return withImages(db, rows);
}

// Featured products set by the admin, in the admin's order.
export async function listFeatured(db: DbLike, limit = 100): Promise<PublicListing[]> {
  const { rows } = await db.execute({
    sql: `${BASE_SELECT} AND l.featured = 1 ORDER BY l.featured_order ASC, l.id LIMIT ?`,
    args: [Math.min(Math.max(limit, 1), 100)],
  });
  return withImages(db, rows);
}

export async function getPublicListing(db: DbLike, id: string): Promise<PublicListingDetail | null> {
  const { rows } = await db.execute({ sql: `${BASE_SELECT} AND l.id = ?`, args: [id] });
  if (rows.length === 0) return null;
  const [listing] = await withImages(db, rows);

  let instructor: string | null = null;
  let outline: string[] | null = null;
  // Digital products expose their saved file type on the detail page only (not on cards).
  let format: string | null = null;
  if (listing.type === 'digital') {
    const { rows: dig } = await db.execute({
      sql: 'SELECT format FROM listing_digital WHERE listing_id = ?',
      args: [id],
    });
    if (dig[0]) format = str(dig[0].format) || null;
  }
  if (listing.type === 'course') {
    // Only the outline and instructor. The access link is never selected.
    const { rows: course } = await db.execute({
      sql: 'SELECT instructor, outline FROM listing_courses WHERE listing_id = ?',
      args: [id],
    });
    if (course[0]) {
      instructor = str(course[0].instructor);
      outline = course[0].outline ? JSON.parse(String(course[0].outline)) : null;
    }
  }

  return {
    ...listing,
    whatsapp: String(rows[0].whatsapp),
    location: str(rows[0].location),
    instructor,
    outline,
    format,
  };
}

export async function getPublicVendor(db: DbLike, slug: string) {
  const { rows } = await db.execute({
    sql: `SELECT slug, store_name, kind, verified, description, location FROM vendors
          WHERE slug = ? AND status = 'approved'`,
    args: [slug],
  });
  if (rows.length === 0) return null;
  const r = rows[0];
  const listings = await listPublicListings(db, {
    type: 'all', category: null, vendorKind: 'all', priceBand: 'any', q: '', sort: 'newest', vendorSlug: slug, limit: 60,
  });
  return {
    slug: String(r.slug),
    name: String(r.store_name),
    kind: r.kind as VendorKind,
    verified: Number(r.verified) === 1,
    description: str(r.description),
    location: str(r.location),
    listings,
  };
}

// Approved sellers for the Stores directory, with how many live listings each has.
export async function listPublicVendors(db: DbLike, kind: 'all' | VendorKind): Promise<PublicVendorSummary[]> {
  const kindClause = kind === 'all' ? '' : ' AND v.kind = ?';
  const { rows } = await db.execute({
    sql: `SELECT v.slug, v.store_name, v.kind, v.verified, v.description, v.location,
                 (SELECT COUNT(*) FROM listings l WHERE l.vendor_id = v.id AND l.status = 'approved' AND l.sold_out = 0) AS listing_count
          FROM vendors v WHERE v.status = 'approved'${kindClause}
          ORDER BY v.store_name LIMIT 200`,
    args: kind === 'all' ? [] : [kind],
  });
  return rows.map((r) => ({
    slug: String(r.slug),
    storeName: String(r.store_name),
    kind: r.kind as VendorKind,
    verified: Number(r.verified) === 1,
    description: str(r.description),
    location: str(r.location),
    listingCount: Number(r.listing_count),
  }));
}

export interface PublicVendorSummary {
  slug: string;
  storeName: string;
  kind: VendorKind;
  verified: boolean;
  description: string | null;
  location: string | null;
  listingCount: number;
}

// ---- Public product feed (for FUSTECHHub) ----
// A small, read-only feed of published products that have an image. Built for an external
// consumer, so it returns only id, title, type, price and the first image. It never selects
// seller contact details, locations, access links or any private data.

export interface PublicProduct {
  id: string;
  title: string;
  type: 'physical' | 'digital_file' | 'ebook' | 'course';
  price: number;
  // Raw storage path of the first photo. The route turns it into a full image URL.
  imagePath: string;
}

// Book/document formats are ebooks; every other digital item is a downloadable file.
function digitalProductType(format: string | null): 'digital_file' | 'ebook' {
  const f = (format ?? '').toLowerCase();
  if (/pdf|epub|mobi|txt|docx?|azw/.test(f)) return 'ebook';
  return 'digital_file';
}

// Shared select for the feed. The EXISTS clause keeps only products that have at least one
// photo. The format is joined only to classify digital items as ebooks or files.
const PUBLIC_PRODUCT_BASE = `
  SELECT l.id, l.title, l.price_naira AS price, l.type, l.created_at, ld.format AS format
  FROM listings l
  JOIN vendors v ON v.id = l.vendor_id
  LEFT JOIN listing_digital ld ON ld.listing_id = l.id AND l.type = 'digital'
  WHERE l.status = 'approved' AND l.sold_out = 0 AND v.status = 'approved'
    AND EXISTS (SELECT 1 FROM listing_images li WHERE li.listing_id = l.id)`;

// Returns up to 8 published products with an image: 4 newest physical, 2 newest digital
// (ebooks + files), 2 newest courses. If a group has fewer than its quota, the empty slots
// are filled with the newest remaining products of any type. Newest is by created_at.
export async function listPublicProducts(db: DbLike): Promise<PublicProduct[]> {
  const TARGET = 8;
  const GROUPS: { type: 'physical' | 'digital' | 'course'; limit: number }[] = [
    { type: 'physical', limit: 4 },
    { type: 'digital', limit: 2 },
    { type: 'course', limit: 2 },
  ];

  const chosen: { id: string; row: Row }[] = [];
  const seen = new Set<string>();

  // Newest of each group, up to its quota.
  for (const g of GROUPS) {
    const { rows } = await db.execute({
      sql: `${PUBLIC_PRODUCT_BASE} AND l.type = ? ORDER BY l.created_at DESC, l.id LIMIT ?`,
      args: [g.type, g.limit],
    });
    for (const row of rows) {
      const id = String(row.id);
      if (!seen.has(id)) {
        seen.add(id);
        chosen.push({ id, row });
      }
    }
  }

  // Fill empty slots with the newest remaining products of any type.
  if (chosen.length < TARGET) {
    const need = TARGET - chosen.length;
    const { rows } = await db.execute({
      sql: `${PUBLIC_PRODUCT_BASE} ORDER BY l.created_at DESC, l.id LIMIT ?`,
      args: [100],
    });
    for (const row of rows) {
      if (chosen.length >= TARGET) break;
      const id = String(row.id);
      if (!seen.has(id)) {
        seen.add(id);
        chosen.push({ id, row });
      }
    }
  }

  const images = await loadImages(db, chosen.map((c) => c.id));
  return chosen.map(({ id, row }) => {
    const paths = images.get(id) ?? [];
    const type =
      row.type === 'physical' ? 'physical' :
      row.type === 'course' ? 'course' :
      digitalProductType(str(row.format));
    return {
      id,
      title: String(row.title),
      type,
      price: Number(row.price),
      imagePath: paths[0] ?? '',
    };
  });
}
