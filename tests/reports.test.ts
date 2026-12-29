import { beforeAll, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import type { DbLike } from '../server/catalog/queries';
import { actionReport, createReport, listReports, listSellerOrders } from '../server/catalog/reports';

const client = createClient({ url: 'file::memory:' });
const db = client as unknown as DbLike;

beforeAll(async () => {
  await client.execute('PRAGMA foreign_keys = ON');
  const dir = join(process.cwd(), 'migrations');
  for (const file of readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort()) {
    const statements = readFileSync(join(dir, file), 'utf8')
      .split(/;\s*\n/).map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean);
    await client.batch(statements.map((sql) => ({ sql })), 'write');
  }
  await client.batch([
    "INSERT INTO users (id, email, role) VALUES ('buyer', 'b@fustech.edu.ng', 'buyer'), ('buyer2', 'c@fustech.edu.ng', 'buyer'), ('admin', 'a@x.co', 'admin'), ('su', 's@x.co', 'student_vendor')",
    "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, status) VALUES ('vs', 'su', 'student', 'Shop', 'shop', '0803', 'approved')",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, stock) VALUES ('L1', 'vs', 'physical', 'books', 'Notes', 'printed notes', 900, 'approved', 2)",
  ], 'write');
});

describe('buyer reports', () => {
  it('a report needs a reason from the list', async () => {
    expect(await createReport(db, 'buyer', 'L1', { reason: 'Because' })).toMatchObject({ ok: false, status: 400 });
  });

  it('the message is limited to 500 characters', async () => {
    expect(await createReport(db, 'buyer', 'L1', { reason: 'Other', details: 'x'.repeat(501) })).toMatchObject({ ok: false, status: 400 });
  });

  it('a signed-in buyer can report a live product', async () => {
    expect(await createReport(db, 'buyer', 'L1', { reason: 'Misleading price or description', details: 'Price changed' })).toEqual({ ok: true });
  });

  it('the same buyer cannot report the same product twice while it is open', async () => {
    expect(await createReport(db, 'buyer', 'L1', { reason: 'Other' })).toMatchObject({ ok: false, status: 409 });
  });

  it('a second buyer can report too', async () => {
    expect(await createReport(db, 'buyer2', 'L1', { reason: 'Other' })).toEqual({ ok: true });
  });

  it('a product that is not live cannot be reported', async () => {
    await client.execute("INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status) VALUES ('L9', 'vs', 'physical', 'books', 'Draft', 'not live', 100, 'pending')");
    expect(await createReport(db, 'buyer', 'L9', { reason: 'Other' })).toMatchObject({ ok: false, status: 404 });
  });
});

describe('admin reports', () => {
  it('the admin list shows open reports with the reporter', async () => {
    const open = await listReports(db, 'open');
    expect(open.length).toBe(2);
    expect(open[0].reporterEmail).toBeTruthy();
  });

  it('dismissing keeps the product live', async () => {
    const [first] = await listReports(db, 'open');
    expect(await actionReport(db, 'admin', first.id, 'dismiss')).toEqual({ ok: true });
    const { rows } = await client.execute("SELECT status FROM listings WHERE id = 'L1'");
    expect(String(rows[0].status)).toBe('approved');
  });

  it('hiding archives the product so buyers no longer see it', async () => {
    const [next] = await listReports(db, 'open');
    expect(await actionReport(db, 'admin', next.id, 'hide')).toEqual({ ok: true });
    const { rows } = await client.execute("SELECT status FROM listings WHERE id = 'L1'");
    expect(String(rows[0].status)).toBe('archived');
  });

  it('every report action is recorded', async () => {
    const { rows } = await client.execute("SELECT COUNT(*) AS n FROM audit_log WHERE action LIKE 'report_%'");
    expect(Number(rows[0].n)).toBe(2);
  });
});

describe('seller orders', () => {
  it('lists a seller\'s orders with status but no buyer login details', async () => {
    await client.execute("INSERT INTO enquiries (id, reference, listing_id, vendor_id, buyer_phone, status) VALUES ('e1', 'FTH-2026-1111', 'L1', 'vs', '0803', 'sent')");
    const orders = await listSellerOrders(db, 'vs');
    expect(orders[0].reference).toBe('FTH-2026-1111');
    expect(JSON.stringify(orders)).not.toContain('@');
  });
});
