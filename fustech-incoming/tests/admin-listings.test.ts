import { beforeAll, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { applyListingAction, listAdminListings, moveFeatured, categoriesWithCounts } from '../server/catalog/admin';
import { isPublicListing } from './helpers';
import type { DbLike } from '../server/catalog/queries';

const client = createClient({ url: 'file::memory:' });
const db = client as unknown as DbLike;
let admin = '';

beforeAll(async () => {
  await client.execute('PRAGMA foreign_keys = ON');
  const dir = join(process.cwd(), 'migrations');
  for (const file of readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort()) {
    const statements = readFileSync(join(dir, file), 'utf8')
      .split(/;\s*\n/).map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean);
    await client.batch(statements.map((sql) => ({ sql })), 'write');
  }
  await client.batch([
    "INSERT INTO users (id, email, role) VALUES ('admin-1', 'a@x.co', 'admin'), ('vu', 'v@x.co', 'business_vendor')",
    "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, location, status) VALUES ('v1', 'vu', 'business', 'Shop', 'shop', '0800', 'Epe', 'approved')",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status) VALUES ('p1', 'v1', 'physical', 'food', 'Jollof', 'hot', 1000, 'pending')",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status) VALUES ('p2', 'v1', 'physical', 'food', 'Rice', 'hot', 1200, 'approved')",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status) VALUES ('p3', 'v1', 'physical', 'books', 'Notes', 'paper', 900, 'approved')",
  ], 'write');
  admin = 'admin-1';
});

describe('admin listing actions', () => {
  it('approving a pending listing makes it public', async () => {
    expect(await applyListingAction(db, admin, 'p1', 'approve')).toEqual({ ok: true });
    expect(await isPublicListing(client, 'p1')).toBe(true);
  });

  it('rejecting needs a reason, and the reason is stored', async () => {
    await client.execute("UPDATE listings SET status = 'pending' WHERE id = 'p1'");
    expect(await applyListingAction(db, admin, 'p1', 'reject', '')).toMatchObject({ ok: false, status: 400 });
    expect(await applyListingAction(db, admin, 'p1', 'reject', 'Photos are unclear')).toEqual({ ok: true });
    const { rows } = await client.execute("SELECT status, rejection_reason FROM listings WHERE id = 'p1'");
    expect(String(rows[0].status)).toBe('rejected');
    expect(String(rows[0].rejection_reason)).toBe('Photos are unclear');
  });

  it('a removed listing is hidden from buyers and can be restored', async () => {
    await applyListingAction(db, admin, 'p2', 'remove');
    expect(await isPublicListing(client, 'p2')).toBe(false);
    await applyListingAction(db, admin, 'p2', 'restore');
    expect(await isPublicListing(client, 'p2')).toBe(true);
  });

  it('marking sold out hides the listing, and back on sale shows it again', async () => {
    await applyListingAction(db, admin, 'p3', 'sold_out');
    expect(await isPublicListing(client, 'p3')).toBe(false);
    await applyListingAction(db, admin, 'p3', 'available');
    expect(await isPublicListing(client, 'p3')).toBe(true);
  });

  it('only approved listings can be featured', async () => {
    expect(await applyListingAction(db, admin, 'p1', 'feature')).toMatchObject({ ok: false, status: 409 });
  });

  it('featured products keep the order they were given, and can be moved', async () => {
    await applyListingAction(db, admin, 'p2', 'feature');
    await applyListingAction(db, admin, 'p3', 'feature');
    let list = await listAdminListings(db, 'featured', null);
    expect(list.map((l) => l.id)).toEqual(['p2', 'p3']);
    await moveFeatured(db, admin, 'p3', -1);
    list = await listAdminListings(db, 'featured', null);
    expect(list.map((l) => l.id)).toEqual(['p3', 'p2']);
  });

  it('turning Featured off removes the product from the homepage list', async () => {
    await applyListingAction(db, admin, 'p3', 'unfeature');
    const list = await listAdminListings(db, 'featured', null);
    expect(list.map((l) => l.id)).toEqual(['p2']);
  });

  it('archiving hides a live listing', async () => {
    await applyListingAction(db, admin, 'p2', 'archive');
    expect(await isPublicListing(client, 'p2')).toBe(false);
  });

  it('every action is written to the audit log', async () => {
    const { rows } = await client.execute("SELECT COUNT(*) AS n FROM audit_log WHERE target_type = 'listing'");
    expect(Number(rows[0].n)).toBeGreaterThanOrEqual(8);
  });

  it('category lists count the listings that are not removed', async () => {
    const cats = await categoriesWithCounts(db);
    const food = cats.find((c) => c.slug === 'food');
    expect(food?.listingCount).toBeGreaterThan(0);
  });
});
