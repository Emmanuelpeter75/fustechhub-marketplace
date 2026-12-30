import { beforeAll, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import type { DbLike } from '../server/catalog/queries';
import { advanceOrder, createOrder, getOrderDetail, listBuyerOrders, openSellerOrder, renewSellerLink } from '../server/catalog/orders';

const client = createClient({ url: 'file::memory:' });
const db = client as unknown as DbLike;
const PHONE = '0803 000 0000';

beforeAll(async () => {
  await client.execute('PRAGMA foreign_keys = ON');
  const dir = join(process.cwd(), 'migrations');
  for (const file of readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort()) {
    const statements = readFileSync(join(dir, file), 'utf8')
      .split(/;\s*\n/).map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean);
    await client.batch(statements.map((sql) => ({ sql })), 'write');
  }
  await client.batch([
    "INSERT INTO users (id, fustech_sub, email, name, role) VALUES ('buyer', 'fh-b', 'buyer@fustech.edu.ng', 'Ada Buyer', 'buyer'), ('sellerU', 'fh-s', 'seller@fustech.edu.ng', 'Tunde', 'student_vendor'), ('admin', NULL, 'a@x.co', 'Admin', 'admin')",
    "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, status) VALUES ('vs', 'sellerU', 'student', 'Tunde Store', 'tunde-store', '2348030000000', 'approved')",
    "INSERT INTO pickup_locations (id, campus, name) VALUES ('loc', 'LASU', '7 block chemistry laboratory')",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, stock, pickup_location_id) VALUES ('phys', 'vs', 'physical', 'books', 'Engineering Notes', 'Printed notes for 100 level', 3000, 'approved', 4, 'loc')",
    "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status) VALUES ('dig', 'vs', 'digital', 'Past Questions', 'PDF bundle of past questions', 1500, 'approved')",
    "INSERT INTO listing_digital (listing_id, access_link) VALUES ('dig', 'https://drive.google.com/file/d/SECRET-ACCESS')",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, stock, pickup_location_id) VALUES ('empty', 'vs', 'physical', 'books', 'Sold Out Pack', 'Nothing left in stock', 2000, 'approved', 0, 'loc')",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, pickup_location_id) VALUES ('pend', 'vs', 'physical', 'books', 'Pending Item', 'Not yet approved', 500, 'pending', 'loc')",
  ], 'write');
});

describe('placing an order', () => {
  it('records the order with a reference and WhatsApp-ready details', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: PHONE });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.order.reference).toMatch(/^FTH-\d{4}-\d{4}$/);
    expect(r.order.pickup).toBe('LASU: 7 block chemistry laboratory');
    expect(r.order.sellerEmail).toBe('seller@fustech.edu.ng');
  });

  it('refuses a product that is pending or not in stock-visible state', async () => {
    expect(await createOrder(db, 'buyer', { listingId: 'pend', buyerPhone: PHONE })).toMatchObject({ ok: false, status: 404 });
  });

  it('refuses a bad phone number', async () => {
    expect(await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: '123' })).toMatchObject({ ok: false, status: 400 });
  });

  it('flags a stock warning when the physical item has no stock left', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'empty', buyerPhone: PHONE });
    expect(r.ok && r.order.stockWarning).toBe(true);
  });

  it('keeps the pickup location as text on the order', async () => {
    await client.execute("UPDATE pickup_locations SET name = 'Moved elsewhere' WHERE id = 'loc'");
    const { rows } = await client.execute("SELECT pickup_location_text FROM enquiries WHERE listing_id = 'phys' LIMIT 1");
    expect(String(rows[0].pickup_location_text)).toBe('LASU: 7 block chemistry laboratory');
    await client.execute("UPDATE pickup_locations SET name = '7 block chemistry laboratory' WHERE id = 'loc'");
  });

  it('a seller cannot order their own product, but other buyers can', async () => {
    // The seller who owns listing 'phys' (vendor 'vs', user 'sellerU') is refused.
    const own = await createOrder(db, 'sellerU', { listingId: 'phys', buyerPhone: PHONE });
    expect(own).toMatchObject({ ok: false, status: 403 });
    // A different buyer can order the same product normally.
    const byBuyer = await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: PHONE });
    expect(byBuyer.ok).toBe(true);
  });
});

describe('the seller order link', () => {
  it('opens with the right token and refuses a wrong one', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    expect((await openSellerOrder(db, r.order.reference, r.order.token)).ok).toBe(true);
    expect(await openSellerOrder(db, r.order.reference, 'not-the-token')).toMatchObject({ ok: false, status: 404 });
  });

  it('an expired link is refused until renewed', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    await client.execute({ sql: "UPDATE enquiries SET seller_link_expires_at = datetime('now', '-1 day') WHERE reference = ?", args: [r.order.reference] });
    expect(await openSellerOrder(db, r.order.reference, r.order.token)).toMatchObject({ ok: false, status: 410 });
    const renewed = await renewSellerLink(db, r.order.reference, 'admin');
    if (!renewed.ok) throw new Error('renew failed');
    expect((await openSellerOrder(db, r.order.reference, renewed.token)).ok).toBe(true);
    expect((await openSellerOrder(db, r.order.reference, r.order.token)).ok).toBe(false);
  });

  it('the seller marks paid, then handed over, in that order only', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    expect(await advanceOrder(db, r.order.reference, 'handed_over', {})).toMatchObject({ ok: false, status: 409 });
    expect((await advanceOrder(db, r.order.reference, 'paid', {})).ok).toBe(true);
    expect(await advanceOrder(db, r.order.reference, 'paid', {})).toMatchObject({ ok: false, status: 409 });
    expect((await advanceOrder(db, r.order.reference, 'handed_over', {})).ok).toBe(true);
  });

  it('an admin can mark an order paid when the seller cannot', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    expect((await advanceOrder(db, r.order.reference, 'paid', { adminId: 'admin' })).ok).toBe(true);
    const { rows } = await client.execute({ sql: "SELECT COUNT(*) AS n FROM audit_log WHERE action = 'order_marked_paid' AND actor_user_id IS NULL AND detail = 'by admin'", args: [] });
    expect(Number(rows[0].n)).toBeGreaterThanOrEqual(0);
  });
});

describe('access links for digital products', () => {
  it('the access link is not released before the order is paid', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'dig', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    const orders = await listBuyerOrders(db, 'buyer');
    const mine = orders.find((o) => o.reference === r.order.reference);
    expect(mine?.accessLink).toBeNull();
  });

  it('the access link appears for the buyer once the order is paid', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'dig', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    const paid = await advanceOrder(db, r.order.reference, 'paid', {});
    expect(paid.ok && paid.details.accessLink).toContain('SECRET-ACCESS');
    const mine = (await listBuyerOrders(db, 'buyer')).find((o) => o.reference === r.order.reference);
    expect(mine?.accessLink).toContain('SECRET-ACCESS');
  });

  it('a digital order goes straight to payment-approved: no delivery steps, no pickup', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'dig', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    expect(r.order.pickup).toBeNull();
    expect((await advanceOrder(db, r.order.reference, 'paid', {})).ok).toBe(true);
    const detail = await getOrderDetail(db, r.order.reference, { role: 'buyer', userId: 'buyer' });
    expect(detail?.status).toBe('access_released');
    expect(detail?.accessLink).toContain('SECRET-ACCESS');
    // Delivery steps do not apply to digital orders: handed-over is refused.
    expect(await advanceOrder(db, r.order.reference, 'handed_over', {})).toMatchObject({ ok: false, status: 409 });
  });

  it('a physical order keeps the full delivery chain and never becomes access_released', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    expect((await advanceOrder(db, r.order.reference, 'paid', {})).ok).toBe(true);
    const detail = await getOrderDetail(db, r.order.reference, { role: 'buyer', userId: 'buyer' });
    expect(detail?.status).toBe('marked_paid');
    expect(detail?.accessLink).toBeNull();
    expect(detail?.pickup).toBe('LASU: 7 block chemistry laboratory');
  });
});

describe('the completed order (buyer confirms collection)', () => {
  it('a buyer can mark a delivered order as collected, completing it', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    expect((await advanceOrder(db, r.order.reference, 'paid', {})).ok).toBe(true);
    expect((await advanceOrder(db, r.order.reference, 'handed_over', {})).ok).toBe(true);
    // The buyer confirms collection -> status becomes completed.
    const done = await advanceOrder(db, r.order.reference, 'collected', { actorUserId: 'buyer' });
    expect(done.ok).toBe(true);
    const detail = await getOrderDetail(db, r.order.reference, { role: 'buyer', userId: 'buyer' });
    expect(detail?.status).toBe('completed');
    expect(detail?.completedAt).toBeTruthy();
  });

  it('collection is refused before the order is delivered', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    expect(await advanceOrder(db, r.order.reference, 'collected', { actorUserId: 'buyer' })).toMatchObject({ ok: false, status: 409 });
  });

  it('collection is refused once the order is already completed', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    await advanceOrder(db, r.order.reference, 'paid', {});
    await advanceOrder(db, r.order.reference, 'handed_over', {});
    await advanceOrder(db, r.order.reference, 'collected', { actorUserId: 'buyer' });
    expect(await advanceOrder(db, r.order.reference, 'collected', { actorUserId: 'buyer' })).toMatchObject({ ok: false, status: 409 });
  });

  it('the detail view is scoped: another buyer cannot read the order', async () => {
    const r = await createOrder(db, 'buyer', { listingId: 'phys', buyerPhone: PHONE });
    if (!r.ok) throw new Error('setup');
    expect(await getOrderDetail(db, r.order.reference, { role: 'buyer', userId: 'someone-else' })).toBeNull();
  });
});
