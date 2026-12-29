import type { DbLike } from './queries';

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export const LISTING_VIEWS = ['pending', 'approved', 'rejected', 'archived', 'removed', 'featured', 'all'] as const;
export type ListingView = (typeof LISTING_VIEWS)[number];

export interface AdminListing {
  id: string;
  title: string;
  price: number;
  type: string;
  categorySlug: string | null;
  status: string;
  soldOut: boolean;
  featured: boolean;
  featuredOrder: number | null;
  rejectionReason: string | null;
  vendorName: string;
  vendorKind: string;
  createdAt: string;
}

export async function listAdminListings(db: DbLike, view: ListingView, category: string | null): Promise<AdminListing[]> {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (view === 'featured') where.push("l.featured = 1 AND l.status = 'approved'");
  else if (view === 'all') where.push("l.status != 'removed'");
  else {
    where.push('l.status = ?');
    args.push(view);
  }
  if (category) {
    where.push('l.category_slug = ?');
    args.push(category);
  }
  const order = view === 'featured' ? 'l.featured_order ASC, l.id' : 'l.created_at DESC, l.id';
  const { rows } = await db.execute({
    sql: `SELECT l.id, l.title, l.price_naira, l.type, l.category_slug, l.status, l.sold_out, l.featured,
                 l.featured_order, l.rejection_reason, l.created_at, v.store_name, v.kind
          FROM listings l JOIN vendors v ON v.id = l.vendor_id
          WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 200`,
    args,
  });
  return rows.map((r) => ({
    id: str(r.id),
    title: str(r.title),
    price: Number(r.price_naira),
    type: str(r.type),
    categorySlug: str(r.category_slug) || null,
    status: str(r.status),
    soldOut: Number(r.sold_out) === 1,
    featured: Number(r.featured) === 1,
    featuredOrder: r.featured_order === null ? null : Number(r.featured_order),
    rejectionReason: str(r.rejection_reason) || null,
    vendorName: str(r.store_name),
    vendorKind: str(r.kind),
    createdAt: str(r.created_at),
  }));
}

export async function categoriesWithCounts(db: DbLike) {
  const { rows } = await db.execute({
    sql: `SELECT c.slug, c.label, c.icon,
                 (SELECT COUNT(*) FROM listings l WHERE l.category_slug = c.slug AND l.status != 'removed') AS listing_count
          FROM categories c WHERE c.active = 1 ORDER BY c.sort_order`,
    args: [],
  });
  return rows.map((r) => ({ slug: str(r.slug), label: str(r.label), icon: str(r.icon), listingCount: Number(r.listing_count) }));
}

export const LISTING_ACTIONS = ['approve', 'reject', 'archive', 'restore', 'remove', 'feature', 'unfeature', 'sold_out', 'available'] as const;
export type ListingAction = (typeof LISTING_ACTIONS)[number];

type Fail = { ok: false; status: 400 | 404 | 409; message: string };

// Applies one admin action to a listing and writes it to the audit log.
export async function applyListingAction(
  db: DbLike,
  adminId: string,
  listingId: string,
  action: ListingAction,
  reason?: string,
): Promise<{ ok: true } | Fail> {
  const { rows } = await db.execute({ sql: 'SELECT status FROM listings WHERE id = ?', args: [listingId] });
  if (!rows[0]) return { ok: false, status: 404, message: 'Listing not found.' };
  const status = str(rows[0].status);
  const audit = (detail: string | null) => ({
    sql: 'INSERT INTO audit_log (id, actor_user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)',
    args: [crypto.randomUUID(), adminId, `listing_${action}`, 'listing', listingId, detail],
  });

  const stmts: { sql: string; args: (string | number | null)[] }[] = [];
  switch (action) {
    case 'approve':
      if (status !== 'pending' && status !== 'rejected') return { ok: false, status: 409, message: 'Only pending or rejected listings can be approved.' };
      stmts.push({ sql: "UPDATE listings SET status = 'approved', rejection_reason = NULL, reviewed_at = datetime('now'), reviewed_by = ?, updated_at = datetime('now') WHERE id = ?", args: [adminId, listingId] });
      break;
    case 'reject': {
      if (status !== 'pending') return { ok: false, status: 409, message: 'Only pending listings can be rejected.' };
      const why = (reason ?? '').trim();
      if (why.length < 3 || why.length > 300) return { ok: false, status: 400, message: 'Give a reason of 3 to 300 characters.' };
      stmts.push({ sql: "UPDATE listings SET status = 'rejected', rejection_reason = ?, featured = 0, reviewed_at = datetime('now'), reviewed_by = ?, updated_at = datetime('now') WHERE id = ?", args: [why, adminId, listingId] });
      stmts.push(audit(why));
      break;
    }
    case 'archive':
      if (status !== 'approved') return { ok: false, status: 409, message: 'Only approved listings can be archived.' };
      stmts.push({ sql: "UPDATE listings SET status = 'archived', featured = 0, updated_at = datetime('now') WHERE id = ?", args: [listingId] });
      break;
    case 'restore':
      if (status !== 'archived' && status !== 'removed') return { ok: false, status: 409, message: 'Only archived or removed listings can be restored.' };
      stmts.push({ sql: "UPDATE listings SET status = 'approved', removed_at = NULL, updated_at = datetime('now') WHERE id = ?", args: [listingId] });
      break;
    case 'remove':
      if (status === 'removed') return { ok: false, status: 409, message: 'Already removed.' };
      stmts.push({ sql: "UPDATE listings SET status = 'removed', featured = 0, removed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?", args: [listingId] });
      break;
    case 'feature':
      if (status !== 'approved') return { ok: false, status: 409, message: 'Only approved listings can be featured.' };
      stmts.push({ sql: 'UPDATE listings SET featured = 1, featured_order = (SELECT COALESCE(MAX(featured_order), 0) + 1 FROM listings WHERE featured = 1), updated_at = datetime(\'now\') WHERE id = ?', args: [listingId] });
      break;
    case 'unfeature':
      stmts.push({ sql: "UPDATE listings SET featured = 0, updated_at = datetime('now') WHERE id = ?", args: [listingId] });
      break;
    case 'sold_out':
      stmts.push({ sql: "UPDATE listings SET sold_out = 1, updated_at = datetime('now') WHERE id = ?", args: [listingId] });
      break;
    case 'available':
      stmts.push({ sql: "UPDATE listings SET sold_out = 0, updated_at = datetime('now') WHERE id = ?", args: [listingId] });
      break;
  }
  if (action !== 'reject') stmts.push(audit(null));
  await db.batch(stmts, 'write');
  return { ok: true };
}

// Moves a featured listing up (-1) or down (+1) by swapping order with its neighbour.
export async function moveFeatured(db: DbLike, adminId: string, listingId: string, direction: -1 | 1): Promise<{ ok: true } | Fail> {
  const { rows } = await db.execute({
    sql: "SELECT id, featured_order FROM listings WHERE featured = 1 AND status = 'approved' ORDER BY featured_order ASC, id",
    args: [],
  });
  const i = rows.findIndex((r) => str(r.id) === listingId);
  if (i < 0) return { ok: false, status: 404, message: 'That listing is not featured.' };
  const j = i + direction;
  if (j < 0 || j >= rows.length) return { ok: true };
  const a = rows[i];
  const b = rows[j];
  await db.batch(
    [
      { sql: 'UPDATE listings SET featured_order = ? WHERE id = ?', args: [Number(b.featured_order), str(a.id)] },
      { sql: 'UPDATE listings SET featured_order = ? WHERE id = ?', args: [Number(a.featured_order), str(b.id)] },
      { sql: 'INSERT INTO audit_log (id, actor_user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), adminId, 'featured_move', 'listing', listingId, direction < 0 ? 'up' : 'down'] },
    ],
    'write',
  );
  return { ok: true };
}
