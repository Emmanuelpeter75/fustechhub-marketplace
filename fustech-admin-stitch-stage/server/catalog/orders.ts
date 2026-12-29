import type { DbLike } from './queries';
import { randomString } from '../lib/encoding';
import { hashToken } from '../auth/accounts';

// WhatsApp orders. The buyer's order is recorded first, then WhatsApp opens with the message filled in.
// The seller gets a private order link by email. It is valid for 7 days.
export const SELLER_LINK_DAYS = 7;
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export type OrderStatus = 'sent' | 'marked_paid' | 'handed_over' | 'access_released' | 'completed' | 'cancelled';

export interface NewOrder {
  reference: string;
  token: string;
  listingTitle: string;
  listingType: string;
  price: number;
  pickup: string | null;
  stockWarning: boolean;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  sellerName: string;
  sellerEmail: string;
  sellerWhatsapp: string;
}

type Fail = { ok: false; status: 400 | 403 | 404 | 409 | 410; message: string };

function reference(): string {
  const digits = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return `FTH-${new Date().getFullYear()}-${digits}`;
}

export async function createOrder(
  db: DbLike,
  buyerUserId: string,
  input: { listingId: string; buyerPhone: string },
): Promise<{ ok: true; order: NewOrder } | Fail> {
  const phone = input.buyerPhone.replace(/[\s()-]/g, '');
  if (!/^(\+?234|0)\d{9,10}$/.test(phone)) return { ok: false, status: 400, message: 'Enter the phone number you use on WhatsApp.' };

  const { rows } = await db.execute({
    sql: `SELECT l.title, l.price_naira, l.type, l.stock, l.pickup_location_id, l.status, l.sold_out, l.vendor_id,
                 v.store_name, v.whatsapp, v.status AS vstatus, su.email AS seller_email
          FROM listings l JOIN vendors v ON v.id = l.vendor_id JOIN users su ON su.id = v.user_id
          WHERE l.id = ?`,
    args: [input.listingId],
  });
  const l = rows[0];
  if (!l || str(l.status) !== 'approved' || Number(l.sold_out) === 1 || str(l.vstatus) !== 'approved') {
    return { ok: false, status: 404, message: 'This product is no longer available.' };
  }

  let pickup: string | null = null;
  if (str(l.type) === 'physical') {
    const { rows: loc } = await db.execute({ sql: 'SELECT campus, name FROM pickup_locations WHERE id = ?', args: [str(l.pickup_location_id)] });
    if (!loc[0]) return { ok: false, status: 400, message: 'This product has no pickup location yet.' };
    pickup = `${str(loc[0].campus)}: ${str(loc[0].name)}`;
  }

  const { rows: buyerRows } = await db.execute({ sql: 'SELECT name, email FROM users WHERE id = ?', args: [buyerUserId] });
  const buyer = buyerRows[0];
  if (!buyer) return { ok: false, status: 403, message: 'Sign in to place an order.' };

  // A seller must not be able to order their own product.
  const { rows: buyerVendor } = await db.execute({ sql: 'SELECT id FROM vendors WHERE user_id = ?', args: [buyerUserId] });
  if (buyerVendor[0] && str(buyerVendor[0].id) === str(l.vendor_id)) {
    return { ok: false, status: 403, message: 'You cannot order your own product.' };
  }

  const token = randomString(32);
  const expires = new Date(Date.now() + SELLER_LINK_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const stockWarning = str(l.type) === 'physical' && l.stock !== null && Number(l.stock) <= 0;
  const id = crypto.randomUUID();
  const tokenHash = await hashToken(token);

  let ref = '';
  for (let attempt = 0; attempt < 5 && !ref; attempt++) {
    const candidate = reference();
    try {
      await db.execute({
        sql: `INSERT INTO enquiries (id, reference, listing_id, vendor_id, buyer_phone, buyer_user_id, status,
                                     pickup_location_text, seller_link_hash, seller_link_expires_at, stock_warning)
              SELECT ?, ?, l.id, l.vendor_id, ?, ?, 'sent', ?, ?, ?, ? FROM listings l WHERE l.id = ?`,
        args: [id, candidate, phone, buyerUserId, pickup, tokenHash, expires, stockWarning ? 1 : 0, input.listingId],
      });
      ref = candidate;
    } catch {
      // Reference already used. Try another.
    }
  }
  if (!ref) return { ok: false, status: 409, message: 'Could not create the order. Please try again.' };

  return {
    ok: true,
    order: {
      reference: ref,
      token,
      listingTitle: str(l.title),
      listingType: str(l.type),
      price: Number(l.price_naira),
      pickup,
      stockWarning,
      buyerName: str(buyer.name),
      buyerEmail: str(buyer.email),
      buyerPhone: phone,
      sellerName: str(l.store_name),
      sellerEmail: str(l.seller_email),
      sellerWhatsapp: str(l.whatsapp),
    },
  };
}

interface OrderRow {
  reference: string;
  status: string;
  listing_id: string;
  listing_title: string;
  listing_type: string;
  price: number;
  pickup: string | null;
  stock_warning: number;
  buyer_phone: string;
  buyer_name: string;
  buyer_email: string;
  seller_name: string;
  seller_email: string;
  seller_link_hash: string | null;
  seller_link_expires_at: string | null;
  expired_at: string | null;
  marked_paid_at: string | null;
}

const ORDER_SELECT = `
  SELECT e.reference, e.status, e.listing_id, l.title AS listing_title, l.type AS listing_type, l.price_naira AS price,
         e.pickup_location_text AS pickup, e.stock_warning, e.buyer_phone, bu.name AS buyer_name, bu.email AS buyer_email,
         v.store_name AS seller_name, v.whatsapp AS seller_whatsapp, su.email AS seller_email, e.seller_link_hash, e.seller_link_expires_at,
         e.expired_at, e.marked_paid_at
  FROM enquiries e
  JOIN listings l ON l.id = e.listing_id
  JOIN vendors v ON v.id = e.vendor_id
  JOIN users su ON su.id = v.user_id
  LEFT JOIN users bu ON bu.id = e.buyer_user_id`;

async function findOrder(db: DbLike, ref: string): Promise<OrderRow | null> {
  const { rows } = await db.execute({ sql: `${ORDER_SELECT} WHERE e.reference = ?`, args: [ref] });
  if (!rows[0]) return null;
  const r = rows[0];
  return {
    reference: str(r.reference), status: str(r.status), listing_id: str(r.listing_id), listing_title: str(r.listing_title),
    listing_type: str(r.listing_type), price: Number(r.price), pickup: str(r.pickup) || null,
    stock_warning: Number(r.stock_warning), buyer_phone: str(r.buyer_phone), buyer_name: str(r.buyer_name),
    buyer_email: str(r.buyer_email), seller_name: str(r.seller_name), seller_email: str(r.seller_email),
    seller_link_hash: r.seller_link_hash ? str(r.seller_link_hash) : null,
    seller_link_expires_at: r.seller_link_expires_at ? str(r.seller_link_expires_at) : null,
    expired_at: r.expired_at ? str(r.expired_at) : null,
    marked_paid_at: r.marked_paid_at ? str(r.marked_paid_at) : null,
  };
}

export interface SellerOrderView {
  reference: string;
  status: string;
  listingTitle: string;
  listingType: string;
  price: number;
  pickup: string | null;
  stockWarning: boolean;
  buyerName: string;
  buyerPhone: string;
  linkExpiresAt: string | null;
}

// The seller opens the order with the reference and the private token from the email.
// An expired link is refused; the seller can then ask for a new one.
export async function openSellerOrder(db: DbLike, ref: string, token: string): Promise<{ ok: true; order: SellerOrderView } | Fail> {
  const o = await findOrder(db, ref);
  if (!o || !o.seller_link_hash || (await hashToken(token)) !== o.seller_link_hash) {
    return { ok: false, status: 404, message: 'This order link is not valid.' };
  }
  if (o.seller_link_expires_at && new Date(o.seller_link_expires_at).getTime() <= Date.now() && o.status === 'sent') {
    return { ok: false, status: 410, message: 'This link has expired. Request a new link, or ask the FUSTECHHub team to mark the order.' };
  }
  return {
    ok: true,
    order: {
      reference: o.reference,
      status: o.status,
      listingTitle: o.listing_title,
      listingType: o.listing_type,
      price: o.price,
      pickup: o.pickup,
      stockWarning: o.stock_warning === 1,
      buyerName: o.buyer_name,
      buyerPhone: o.buyer_phone,
      linkExpiresAt: o.seller_link_expires_at,
    },
  };
}

export interface StatusResult {
  buyerEmail: string;
  buyerName: string;
  listingTitle: string;
  listingType: string;
  pickup: string | null;
  accessLink: string | null;
}

// Moves an order forward. "paid" needs status sent. "handed_over" needs status marked_paid.
// "collected" needs status handed_over and completes the order (buyer confirms receipt).
// Digital products and courses have no delivery: "paid" approves the payment and releases
// the access link immediately (status access_released). Physical orders keep the full chain.
export async function advanceOrder(
  db: DbLike,
  ref: string,
  step: 'paid' | 'handed_over' | 'collected',
  actor: { adminId?: string; actorUserId?: string },
): Promise<{ ok: true; details: StatusResult } | Fail> {
  const o = await findOrder(db, ref);
  if (!o) return { ok: false, status: 404, message: 'Order not found.' };
  if (step === 'paid' && o.status !== 'sent') return { ok: false, status: 409, message: 'This order is already marked paid or closed.' };
  if (step === 'handed_over' && o.status !== 'marked_paid') return { ok: false, status: 409, message: 'Mark the order as paid first.' };
  if (step === 'collected' && o.status !== 'handed_over') return { ok: false, status: 409, message: 'The order is not marked as delivered yet.' };

  // Digital/course orders skip delivery: payment approval is the last seller step.
  const next = o.listing_type === 'physical'
    ? (step === 'paid' ? 'marked_paid' : step === 'handed_over' ? 'handed_over' : 'completed')
    : 'access_released';
  const stmts: { sql: string; args: (string | number | null)[] }[] = [];
  if (step === 'paid') {
    stmts.push({
      sql: "UPDATE enquiries SET status = ?, marked_paid_at = datetime('now') WHERE reference = ?",
      args: [o.listing_type === 'physical' ? 'marked_paid' : 'access_released', ref],
    });
  } else if (step === 'handed_over') {
    stmts.push({ sql: "UPDATE enquiries SET status = 'handed_over', completed_at = datetime('now') WHERE reference = ?", args: [ref] });
  } else {
    stmts.push({ sql: "UPDATE enquiries SET status = 'completed', completed_at = datetime('now') WHERE reference = ?", args: [ref] });
  }
  stmts.push({
    sql: 'INSERT INTO audit_log (id, actor_user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)',
    args: [crypto.randomUUID(), actor.actorUserId ?? actor.adminId ?? null, `order_${next}`, 'order', ref, actor.adminId ? 'by admin' : actor.actorUserId ? 'by buyer' : 'by seller'],
  });
  await db.batch(stmts, 'write');

  // Digital products and courses: the access link is released once payment is approved.
  let accessLink: string | null = null;
  if (o.listing_type === 'digital') {
    const { rows } = await db.execute({ sql: 'SELECT access_link FROM listing_digital WHERE listing_id = ?', args: [o.listing_id] });
    accessLink = rows[0] ? str(rows[0].access_link) : null;
  } else if (o.listing_type === 'course') {
    const { rows } = await db.execute({ sql: 'SELECT access_link FROM listing_courses WHERE listing_id = ?', args: [o.listing_id] });
    accessLink = rows[0] ? str(rows[0].access_link) : null;
  }
  return {
    ok: true,
    details: { buyerEmail: o.buyer_email, buyerName: o.buyer_name, listingTitle: o.listing_title, listingType: o.listing_type, pickup: o.pickup, accessLink },
  };
}

// New seller link (after the old one expired). Sends the link to the seller's email again.
export async function renewSellerLink(db: DbLike, ref: string, adminId: string): Promise<{ ok: true; token: string; sellerEmail: string; sellerName: string; listingTitle: string; price: number; pickup: string | null; expires: string } | Fail> {
  const o = await findOrder(db, ref);
  if (!o) return { ok: false, status: 404, message: 'Order not found.' };
  if (o.status !== 'sent') return { ok: false, status: 409, message: 'This order is already marked paid or closed.' };
  const token = randomString(32);
  const expires = new Date(Date.now() + SELLER_LINK_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await db.batch(
    [
      { sql: 'UPDATE enquiries SET seller_link_hash = ?, seller_link_expires_at = ?, expired_at = NULL WHERE reference = ?', args: [await hashToken(token), expires, ref] },
      { sql: 'INSERT INTO audit_log (id, actor_user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), adminId, 'order_link_renewed', 'order', ref, null] },
    ],
    'write',
  );
  return { ok: true, token, sellerEmail: o.seller_email, sellerName: o.seller_name, listingTitle: o.listing_title, price: o.price, pickup: o.pickup, expires };
}

export async function listAdminOrders(db: DbLike, view: 'open' | 'expired' | 'paid' | 'completed' | 'all') {
  const where =
    view === 'open' ? "e.status = 'sent' AND (e.seller_link_expires_at IS NULL OR e.seller_link_expires_at > datetime('now'))" :
    view === 'expired' ? "e.status = 'sent' AND e.seller_link_expires_at <= datetime('now')" :
    view === 'paid' ? "e.status IN ('marked_paid', 'handed_over', 'access_released')" :
    view === 'completed' ? "e.status = 'completed'" : '1 = 1';
  const { rows } = await db.execute({ sql: `${ORDER_SELECT} WHERE ${where} ORDER BY e.created_at DESC LIMIT 200`, args: [] });
  const orders = rows.map((r) => ({
    reference: str(r.reference), status: str(r.status), listingId: str(r.listing_id), listingTitle: str(r.listing_title), listingType: str(r.listing_type),
    price: Number(r.price), pickup: str(r.pickup) || null, stockWarning: Number(r.stock_warning) === 1,
    buyerName: str(r.buyer_name), buyerPhone: str(r.buyer_phone), sellerName: str(r.seller_name), sellerWhatsapp: str(r.seller_whatsapp) || null,
    createdAt: str(r.created_at),
    linkExpiresAt: r.seller_link_expires_at ? str(r.seller_link_expires_at) : null,
    imageUrl: null as string | null,
  }));
  const images = await listingImageUrls(db, orders.map((o) => o.listingId));
  for (const o of orders) o.imageUrl = images.get(o.listingId)?.[0] ?? null;
  return orders;
}

export async function listBuyerOrders(db: DbLike, buyerUserId: string) {
  const { rows } = await db.execute({
    sql: `SELECT e.reference, e.status, e.listing_id, l.title, l.type, e.pickup_location_text AS pickup, v.store_name, e.created_at
          FROM enquiries e JOIN listings l ON l.id = e.listing_id JOIN vendors v ON v.id = e.vendor_id
          WHERE e.buyer_user_id = ? ORDER BY e.created_at DESC LIMIT 100`,
    args: [buyerUserId],
  });
  const out = [];
  for (const r of rows) {
    const paid = str(r.status) === 'marked_paid' || str(r.status) === 'handed_over' || str(r.status) === 'access_released' || str(r.status) === 'completed';
    let accessLink: string | null = null;
    if (paid && str(r.type) === 'digital') {
      const { rows: d } = await db.execute({ sql: 'SELECT access_link FROM listing_digital WHERE listing_id = ?', args: [str(r.listing_id)] });
      accessLink = d[0] ? str(d[0].access_link) : null;
    } else if (paid && str(r.type) === 'course') {
      const { rows: c } = await db.execute({ sql: 'SELECT access_link FROM listing_courses WHERE listing_id = ?', args: [str(r.listing_id)] });
      accessLink = c[0] ? str(c[0].access_link) : null;
    }
    out.push({
      reference: str(r.reference), status: str(r.status), title: str(r.title), type: str(r.type),
      pickup: str(r.pickup) || null, sellerName: str(r.store_name), createdAt: str(r.created_at), accessLink,
    });
  }
  return out;
}

export interface OrderViewer {
  role: 'buyer' | 'seller' | 'admin';
  userId?: string;
  vendorId?: string;
}

export interface OrderDetail {
  reference: string;
  status: OrderStatus;
  listing: { id: string; title: string; type: string; price: number; imageUrl: string | null };
  quantity: number;
  total: number;
  pickup: string | null;
  accessLink: string | null;
  createdAt: string;
  markedPaidAt: string | null;
  completedAt: string | null;
  buyer: { name: string; email: string; phone: string } | null;
  seller: { name: string; email: string; whatsapp: string; location: string | null };
}

// Full order details for the buyer/seller dashboard detail view.
// Access is scoped: a buyer sees only their own orders, a seller only their vendor's, admin sees all.
export async function getOrderDetail(db: DbLike, ref: string, viewer: OrderViewer): Promise<OrderDetail | null> {
  const { rows } = await db.execute({
    sql: `SELECT e.reference, e.status, e.listing_id, l.title, l.type, l.price_naira, e.pickup_location_text,
                 e.created_at, e.marked_paid_at, e.completed_at, e.buyer_user_id, e.buyer_phone,
                 bu.name AS buyer_name, bu.email AS buyer_email,
                 v.store_name AS seller_name, su.email AS seller_email, v.whatsapp AS seller_whatsapp, v.location AS seller_location,
                 l.vendor_id
          FROM enquiries e
          JOIN listings l ON l.id = e.listing_id
          JOIN vendors v ON v.id = e.vendor_id
          JOIN users su ON su.id = v.user_id
          LEFT JOIN users bu ON bu.id = e.buyer_user_id
          WHERE e.reference = ?`,
    args: [ref],
  });
  const r = rows[0];
  if (!r) return null;

  const vendorId = str(r.vendor_id);
  if (viewer.role === 'buyer' && str(r.buyer_user_id) !== viewer.userId) return null;
  if (viewer.role === 'seller' && vendorId !== viewer.vendorId) return null;

  let imageUrl: string | null = null;
  const imgs = await listingImageUrls(db, [str(r.listing_id)]);
  imageUrl = imgs.get(str(r.listing_id))?.[0] ?? null;

  let accessLink: string | null = null;
  const paid = str(r.status) === 'marked_paid' || str(r.status) === 'handed_over' || str(r.status) === 'access_released' || str(r.status) === 'completed';
  if (paid) {
    if (str(r.type) === 'digital') {
      const { rows: d } = await db.execute({ sql: 'SELECT access_link FROM listing_digital WHERE listing_id = ?', args: [str(r.listing_id)] });
      accessLink = d[0] ? str(d[0].access_link) : null;
    } else if (str(r.type) === 'course') {
      const { rows: c } = await db.execute({ sql: 'SELECT access_link FROM listing_courses WHERE listing_id = ?', args: [str(r.listing_id)] });
      accessLink = c[0] ? str(c[0].access_link) : null;
    }
  }

  const price = Number(r.price_naira);
  return {
    reference: str(r.reference),
    status: str(r.status) as OrderStatus,
    listing: {
      id: str(r.listing_id),
      title: str(r.title),
      type: str(r.type),
      price,
      imageUrl,
    },
    quantity: 1,
    total: price,
    pickup: str(r.pickup_location_text) || null,
    accessLink,
    createdAt: str(r.created_at),
    markedPaidAt: r.marked_paid_at ? str(r.marked_paid_at) : null,
    completedAt: r.completed_at ? str(r.completed_at) : null,
    buyer: str(r.buyer_user_id) ? { name: str(r.buyer_name), email: str(r.buyer_email), phone: str(r.buyer_phone) } : null,
    seller: {
      name: str(r.seller_name),
      email: str(r.seller_email),
      whatsapp: str(r.seller_whatsapp),
      location: r.seller_location ? str(r.seller_location) : null,
    },
  };
}

// Primary product image URLs keyed by listing id (same storage lookup the catalog uses).
export async function listingImageUrls(db: DbLike, ids: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (ids.length === 0) return map;
  const placeholders = ids.map(() => '?').join(', ');
  const { rows } = await db.execute({
    sql: `SELECT li.listing_id, so.storage_path FROM listing_images li
          JOIN storage_objects so ON so.id = li.storage_object_id
          WHERE li.listing_id IN (${placeholders}) ORDER BY li.position`,
    args: ids,
  });
  for (const r of rows) {
    const id = String(r.listing_id);
    map.set(id, [...(map.get(id) ?? []), String(r.storage_path)]);
  }
  return map;
}
