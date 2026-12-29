import type { DbLike } from './queries';

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export const REPORT_REASONS = [
  'Prohibited or unsafe item',
  'Misleading price or description',
  'Seller asked for payment outside WhatsApp',
  'Copied or stolen content',
  'Other',
] as const;

type Fail = { ok: false; status: 400 | 404 | 409; message: string };

// A signed-in buyer reports a live listing. Only admins see the report.
export async function createReport(
  db: DbLike,
  reporterId: string,
  listingId: string,
  input: { reason?: unknown; details?: unknown },
): Promise<{ ok: true } | Fail> {
  const reason = str(input.reason);
  const details = str(input.details).trim();
  if (!(REPORT_REASONS as readonly string[]).includes(reason)) return { ok: false, status: 400, message: 'Choose a reason from the list.' };
  if (details.length > 500) return { ok: false, status: 400, message: 'Keep the message under 500 characters.' };

  const { rows: l } = await db.execute({ sql: "SELECT id FROM listings WHERE id = ? AND status = 'approved'", args: [listingId] });
  if (!l[0]) return { ok: false, status: 404, message: 'This product is not available to report.' };

  const { rows: dup } = await db.execute({
    sql: "SELECT id FROM listing_reports WHERE listing_id = ? AND reporter_user_id = ? AND status = 'open'",
    args: [listingId, reporterId],
  });
  if (dup[0]) return { ok: false, status: 409, message: 'You have already reported this product. The team is reviewing it.' };

  await db.execute({
    sql: 'INSERT INTO listing_reports (id, listing_id, reason, details, reporter_user_id) VALUES (?, ?, ?, ?, ?)',
    args: [crypto.randomUUID(), listingId, reason, details || null, reporterId],
  });
  return { ok: true };
}

export async function listReports(db: DbLike, status: 'open' | 'dismissed' | 'actioned') {
  const { rows } = await db.execute({
    sql: `SELECT r.id, r.reason, r.details, r.status, r.created_at, l.id AS listing_id, l.title, l.status AS listing_status,
                 u.email AS reporter_email
          FROM listing_reports r
          JOIN listings l ON l.id = r.listing_id
          LEFT JOIN users u ON u.id = r.reporter_user_id
          WHERE r.status = ? ORDER BY r.created_at DESC LIMIT 200`,
    args: [status],
  });
  return rows.map((r) => ({
    id: str(r.id),
    reason: str(r.reason),
    details: str(r.details) || null,
    status: str(r.status),
    createdAt: str(r.created_at),
    listingId: str(r.listing_id),
    listingTitle: str(r.title),
    listingStatus: str(r.listing_status),
    reporterEmail: str(r.reporter_email) || null,
  }));
}

// Dismiss keeps the listing as it is. Hide archives the listing so buyers can no longer see it.
export async function actionReport(db: DbLike, adminId: string, reportId: string, action: 'dismiss' | 'hide'): Promise<{ ok: true } | Fail> {
  const { rows } = await db.execute({ sql: 'SELECT listing_id FROM listing_reports WHERE id = ?', args: [reportId] });
  if (!rows[0]) return { ok: false, status: 404, message: 'Report not found.' };
  const listingId = str(rows[0].listing_id);
  const stmts: { sql: string; args: (string | number | null)[] }[] = [];
  if (action === 'hide') {
    stmts.push({ sql: "UPDATE listings SET status = 'archived', featured = 0, updated_at = datetime('now') WHERE id = ?", args: [listingId] });
    stmts.push({ sql: "UPDATE listing_reports SET status = 'actioned' WHERE id = ?", args: [reportId] });
  } else {
    stmts.push({ sql: "UPDATE listing_reports SET status = 'dismissed' WHERE id = ?", args: [reportId] });
  }
  stmts.push({
    sql: 'INSERT INTO audit_log (id, actor_user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)',
    args: [crypto.randomUUID(), adminId, `report_${action}`, 'listing', listingId, reportId],
  });
  await db.batch(stmts, 'write');
  return { ok: true };
}

// The seller's orders, for their dashboard. Shows status and pickup, never the buyer's login details.
export async function listSellerOrders(db: DbLike, vendorId: string) {
  const { rows } = await db.execute({
    sql: `SELECT e.reference, e.status, e.created_at, e.pickup_location_text, e.stock_warning, e.buyer_phone, l.title, l.price_naira
          FROM enquiries e JOIN listings l ON l.id = e.listing_id
          WHERE e.vendor_id = ? ORDER BY e.created_at DESC LIMIT 100`,
    args: [vendorId],
  });
  return rows.map((r) => ({
    reference: str(r.reference),
    status: str(r.status),
    createdAt: str(r.created_at),
    pickup: str(r.pickup_location_text) || null,
    stockWarning: Number(r.stock_warning) === 1,
    buyerPhone: str(r.buyer_phone),
    title: str(r.title),
    price: Number(r.price_naira),
  }));
}
