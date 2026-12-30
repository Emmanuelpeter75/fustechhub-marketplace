import type { DbLike } from './queries';
import { listingImageUrls } from './orders';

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
  imageUrl: string | null;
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
  const listings = rows.map((r) => ({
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
    imageUrl: null as string | null,
  }));
  const images = await listingImageUrls(db, listings.map((l) => l.id));
  for (const l of listings) l.imageUrl = images.get(l.id)?.[0] ?? null;
  return listings;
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

// Informational recent-activities feed for the admin Overview: new registrations,
// product submissions, approvals, orders, reports and completions. Read-only.
export interface ActivityItem {
  id: string;
  icon: string;
  tone: 'info' | 'warning' | 'success' | 'error' | 'neutral';
  title: string;
  detail: string;
  at: string;
}

// Builds the Overview activity feed within the last `days` days, excluding any activity IDs
// an admin has hidden (deleted from the history view only — the underlying records are kept).
export async function recentActivities(db: DbLike, limit = 12, days = 30): Promise<ActivityItem[]> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { rows: hidden } = await db.execute({ sql: 'SELECT activity_id FROM activity_hidden' });
  const hiddenSet = new Set(hidden.map((r) => str(r.activity_id)));
  const events: ActivityItem[] = [];

  const vendors = await db.execute({
    sql: `SELECT v.id, v.store_name, v.kind, v.created_at FROM vendors v
          JOIN users u ON u.id = v.user_id
          WHERE v.created_at >= ? AND (v.kind = 'student' OR u.email_verified_at IS NOT NULL)
          ORDER BY v.created_at DESC LIMIT 8`,
    args: [since],
  });
  for (const r of vendors.rows) {
    events.push({
      id: `vendor-${str(r.id)}`, icon: 'storefront', tone: 'info',
      title: `New seller registration from ${str(r.store_name)} (${str(r.kind) === 'student' ? 'Student Seller' : 'Business Vendor'})`,
      detail: str(r.created_at) === '' ? '' : `Awaiting verification in Vendor Management`,
      at: str(r.created_at),
    });
  }

  const listings = await db.execute({
    sql: `SELECT id, title, created_at FROM listings WHERE created_at >= ? ORDER BY created_at DESC LIMIT 8`,
    args: [since],
  });
  for (const r of listings.rows) {
    events.push({
      id: `listing-new-${str(r.id)}`, icon: 'inventory_2', tone: 'warning',
      title: `New product submitted: ${str(r.title)}`,
      detail: 'Queued for listing approval',
      at: str(r.created_at),
    });
  }

  const approved = await db.execute({
    sql: `SELECT l.id, l.title, l.reviewed_at FROM listings l
          WHERE l.status IN ('approved') AND l.reviewed_at IS NOT NULL AND l.reviewed_at >= ?
          ORDER BY l.reviewed_at DESC LIMIT 8`,
    args: [since],
  });
  for (const r of approved.rows) {
    events.push({
      id: `listing-approved-${str(r.id)}`, icon: 'check_circle', tone: 'success',
      title: `Product approved: ${str(r.title)}`,
      detail: 'Reviewed and published to the marketplace',
      at: str(r.reviewed_at),
    });
  }

  const orders = await db.execute({
    sql: `SELECT e.id, e.reference, e.status, l.title, l.price_naira, e.created_at
          FROM enquiries e JOIN listings l ON l.id = e.listing_id
          WHERE e.created_at >= ? ORDER BY e.created_at DESC LIMIT 8`,
    args: [since],
  });
  for (const r of orders.rows) {
    const paid = str(r.status) !== 'sent';
    events.push({
      id: `order-${str(r.id)}`, icon: 'shopping_bag', tone: 'info',
      title: `New order ${str(r.reference)} placed for ${str(r.title)}`,
      detail: `Payment status: ${paid ? 'Paid' : 'Waiting for payment'}`,
      at: str(r.created_at),
    });
  }

  const completed = await db.execute({
    sql: `SELECT e.id, e.reference, e.completed_at
          FROM enquiries e WHERE e.status = 'completed' AND e.completed_at >= ?
          ORDER BY e.completed_at DESC LIMIT 8`,
    args: [since],
  });
  for (const r of completed.rows) {
    events.push({
      id: `order-done-${str(r.id)}`, icon: 'local_shipping', tone: 'success',
      title: `Order ${str(r.reference)} marked Completed`,
      detail: 'Buyer confirmed collection',
      at: str(r.completed_at),
    });
  }

  const reports = await db.execute({
    sql: `SELECT r.id, r.reason, r.created_at, l.title
          FROM listing_reports r JOIN listings l ON l.id = r.listing_id
          WHERE r.created_at >= ? ORDER BY r.created_at DESC LIMIT 8`,
    args: [since],
  });
  for (const r of reports.rows) {
    events.push({
      id: `report-${str(r.id)}`, icon: 'flag', tone: 'error',
      title: `Report submitted against ${str(r.title)}`,
      detail: `Reason: ${str(r.reason)}`,
      at: str(r.created_at),
    });
  }

  return events
    .filter((e) => !hiddenSet.has(e.id))
    .sort((a, b) => (b.at > a.at ? 1 : b.at < a.at ? -1 : 0))
    .slice(0, limit);
}

// Hides one activity entry from the Overview history. Only the history entry is removed; the
// underlying user, order, listing or report is never touched. Idempotent.
export async function hideActivity(db: DbLike, activityId: string): Promise<{ ok: true } | { ok: false; status: 400 }> {
  const id = activityId.trim();
  if (!id) return { ok: false, status: 400 };
  await db.execute({ sql: 'INSERT OR IGNORE INTO activity_hidden (activity_id) VALUES (?)', args: [id] });
  return { ok: true };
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
