import { beforeAll, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createClient } from '@libsql/client';
import type { DbLike } from '../server/catalog/queries';
import { createListing, listSellerListings, updateListing } from '../server/catalog/listings';
import { addLocation, listLocations, setLocationActive } from '../server/catalog/locations';
import { cloudinarySignature, photoProblem } from '../server/media/cloudinary';

const client = createClient({ url: 'file::memory:' });
const db = client as unknown as DbLike;
let adminId = '';
let locationId = '';
let offLocationId = '';

const physical = {
  type: 'physical',
  title: 'Canvas Tote Bag',
  description: 'Heavy canvas tote for books and laptops.',
  price: 4500,
  categorySlug: 'beauty-fashion',
  condition: 'New',
  stock: 5,
  pickupLocationId: '',
  photoIds: ['ph1'],
};

beforeAll(async () => {
  await client.execute('PRAGMA foreign_keys = ON');
  const dir = join(process.cwd(), 'migrations');
  for (const file of readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort()) {
    const statements = readFileSync(join(dir, file), 'utf8')
      .split(/;\s*\n/).map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean);
    await client.batch(statements.map((sql) => ({ sql })), 'write');
  }
  await client.batch([
    "INSERT INTO users (id, fustech_sub, email, role) VALUES ('stu', 'fh-stu', 's@fustech.edu.ng', 'student_vendor'), ('biz', NULL, 'b@x.co', 'business_vendor'), ('admin', NULL, 'a@x.co', 'admin'), ('other', NULL, 'o@x.co', 'student_vendor')",
    "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, status) VALUES ('vs', 'stu', 'student', 'Tunde Store', 'tunde-store', '0803', 'approved')",
    "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, location, status) VALUES ('vb', 'biz', 'business', 'TechPoint', 'techpoint', '0800', 'Junction Plaza', 'approved')",
    "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, status) VALUES ('vo', 'other', 'student', 'Other', 'other', '0804', 'approved')",
    "INSERT INTO storage_objects (id, storage_path, mime_type, bytes, uploaded_by) VALUES ('ph1', 'fustechhub/listings/a', 'image/jpeg', 1000, 'stu'), ('ph-other', 'fustechhub/listings/b', 'image/jpeg', 1000, 'other')",
  ], 'write');
  adminId = 'admin';
  const loc = await addLocation(db, adminId, { campus: 'LASU', name: '7 block chemistry laboratory beside the VC office' });
  const off = await addLocation(db, adminId, { campus: 'YABATECH', name: 'Main gate, near the bookshop' });
  if (!loc.ok || !off.ok) throw new Error('setup failed');
  locationId = loc.id;
  offLocationId = off.id;
  await setLocationActive(db, adminId, offLocationId, false);
});

const seller = (vendorId: string, kind: 'student' | 'business', userId: string) => ({ vendorId, kind, userId });

describe('pickup locations', () => {
  it('admin adds a location with campus and name', async () => {
    const r = await addLocation(db, adminId, { campus: '', name: 'x' });
    expect(r).toMatchObject({ ok: false, status: 400 });
  });

  it('only active locations are offered to sellers', async () => {
    const active = await listLocations(db, true);
    expect(active.map((l) => l.id)).toContain(locationId);
    expect(active.map((l) => l.id)).not.toContain(offLocationId);
  });
});

describe('physical listings', () => {
  it('needs a pickup location from the list', async () => {
    const r = await createListing(db, seller('vs', 'student', 'stu'), { ...physical, pickupLocationId: '' });
    expect(r).toMatchObject({ ok: false, status: 400 });
    expect(JSON.stringify(r)).toContain('pickup location');
  });

  it('a disabled location cannot be chosen', async () => {
    const r = await createListing(db, seller('vs', 'student', 'stu'), { ...physical, pickupLocationId: offLocationId });
    expect(r).toMatchObject({ ok: false, status: 400 });
  });

  it('creates a pending listing with the chosen pickup location', async () => {
    const r = await createListing(db, seller('vs', 'student', 'stu'), { ...physical, pickupLocationId: locationId });
    expect(r).toMatchObject({ ok: true });
    const { rows } = await client.execute({ sql: 'SELECT status, pickup_location_id FROM listings WHERE id = ?', args: [r.ok ? r.id : ''] });
    expect(String(rows[0].status)).toBe('pending');
    expect(String(rows[0].pickup_location_id)).toBe(locationId);
  });

  it('a pending listing is not visible to buyers', async () => {
    const { rows } = await client.execute("SELECT COUNT(*) AS n FROM listings l JOIN vendors v ON v.id = l.vendor_id WHERE l.title = 'Canvas Tote Bag' AND l.status = 'approved' AND v.status = 'approved'");
    expect(Number(rows[0].n)).toBe(0);
  });

  it('a seller cannot attach another seller\'s photo', async () => {
    const r = await createListing(db, seller('vs', 'student', 'stu'), { ...physical, pickupLocationId: locationId, photoIds: ['ph-other'] });
    expect(r).toMatchObject({ ok: false, status: 400 });
  });

  it('needs between one and three photos', async () => {
    const none = await createListing(db, seller('vs', 'student', 'stu'), { ...physical, pickupLocationId: locationId, photoIds: [] });
    const four = await createListing(db, seller('vs', 'student', 'stu'), { ...physical, pickupLocationId: locationId, photoIds: ['ph1', 'ph1', 'ph1', 'ph1'] });
    expect(none).toMatchObject({ ok: false, status: 400 });
    expect(four).toMatchObject({ ok: false, status: 400 });
  });
});

describe('digital and course listings', () => {
  it('a student can add a digital product with a private link, and no pickup location', async () => {
    const r = await createListing(db, seller('vs', 'student', 'stu'), {
      type: 'digital', title: 'Past Questions 300L', description: 'Solved past questions for 300 level.', price: 1500,
      accessLink: 'https://drive.google.com/file/d/abc123', photoIds: ['ph1'],
    });
    expect(r).toMatchObject({ ok: true });
    const { rows } = await client.execute({ sql: 'SELECT pickup_location_id FROM listings WHERE id = ?', args: [r.ok ? r.id : ''] });
    expect(rows[0].pickup_location_id).toBeNull();
  });

  it('the access link must be https', async () => {
    const r = await createListing(db, seller('vs', 'student', 'stu'), {
      type: 'digital', title: 'Notes', description: 'Notes for the whole semester.', price: 1500,
      accessLink: 'http://insecure.example/file', photoIds: ['ph1'],
    });
    expect(r).toMatchObject({ ok: false, status: 400 });
  });

  it('a business vendor cannot list digital products or courses', async () => {
    const r = await createListing(db, seller('vb', 'business', 'biz'), {
      type: 'course', title: 'Excel Course', description: 'Learn Excel from the basics.', price: 9000,
      accessLink: 'https://course.example/x', photoIds: [],
    });
    expect(r).toMatchObject({ ok: false, status: 403 });
  });

  it('the seller sees their own listings with their status', async () => {
    const mine = await listSellerListings(db, 'vs');
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((l) => ['pending', 'approved', 'rejected', 'archived'].includes(l.status))).toBe(true);
  });
});

describe('editing a listing (Issue 8)', () => {
  it('editing an approved listing returns it to Pending Approval', async () => {
    // Create and approve a listing first.
    const r = await createListing(db, seller('vs', 'student', 'stu'), {
      type: 'digital', title: 'Editable Notes', description: 'Notes to be edited later.', price: 1500,
      accessLink: 'https://drive.google.com/file/d/edit1', photoIds: ['ph1'],
    });
    if (!r.ok) throw new Error('setup failed');
    await client.execute("UPDATE listings SET status = 'approved', reviewed_at = datetime('now') WHERE id = ?", [r.id]);

    // Edit it: the status must reset to pending and review fields clear.
    const edit = await updateListing(db, seller('vs', 'student', 'stu'), r.id, {
      type: 'digital', title: 'Editable Notes (Updated)', description: 'Updated notes description.', price: 1600,
      accessLink: 'https://drive.google.com/file/d/edit1', photoIds: ['ph1'],
    });
    expect(edit).toMatchObject({ ok: true, status: 'pending' });
    const { rows } = await client.execute({ sql: 'SELECT status, reviewed_at FROM listings WHERE id = ?', args: [r.id] });
    expect(String(rows[0].status)).toBe('pending');
    expect(rows[0].reviewed_at).toBeNull();
  });

  it('editing preserves the rejection reason and does not change stock when not sent', async () => {
    const r = await createListing(db, seller('vs', 'student', 'stu'), {
      type: 'physical', title: 'Tote Bag', description: 'A sturdy canvas tote bag.', price: 900,
      categorySlug: 'books', pickupLocationId: locationId, condition: 'New', stock: 5, photoIds: ['ph1'],
    });
    if (!r.ok) throw new Error('setup failed');
    await client.execute("UPDATE listings SET status = 'rejected', rejection_reason = 'Photos too dark' WHERE id = ?", [r.id]);

    // Edit without sending stock — stock must be preserved.
    const edit = await updateListing(db, seller('vs', 'student', 'stu'), r.id, {
      type: 'physical', title: 'Tote Bag v2', description: 'A sturdy canvas tote bag, updated.', price: 1000,
      categorySlug: 'books', pickupLocationId: locationId, condition: 'New', photoIds: ['ph1'],
    });
    expect(edit).toMatchObject({ ok: true, status: 'pending' });
    const { rows } = await client.execute({ sql: 'SELECT stock, rejection_reason FROM listings WHERE id = ?', args: [r.id] });
    expect(Number(rows[0].stock)).toBe(5);
    expect(String(rows[0].rejection_reason)).toBe('Photos too dark');
  });
});

describe('photos', () => {
  it('accepts JPEG, PNG and WebP up to 2 MB', () => {
    expect(photoProblem('image/jpeg', 300_000)).toBeNull();
    expect(photoProblem('image/png', 1_000_000)).toBeNull();
    expect(photoProblem('image/webp', 200_000)).toBeNull();
  });
  it('refuses other file types and oversized photos', () => {
    expect(photoProblem('application/pdf', 1000)).not.toBeNull();
    expect(photoProblem('image/gif', 1000)).not.toBeNull();
    expect(photoProblem('image/jpeg', 3 * 1024 * 1024)).not.toBeNull();
    expect(photoProblem('image/jpeg', 0)).not.toBeNull();
  });
  it('signs Cloudinary requests the documented way', async () => {
    const expected = createHash('sha1').update('folder=fustechhub/listings&timestamp=1700000000SECRET').digest('hex');
    expect(await cloudinarySignature({ timestamp: '1700000000', folder: 'fustechhub/listings' }, 'SECRET')).toBe(expected);
  });
});
