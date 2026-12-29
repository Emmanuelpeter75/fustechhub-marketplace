import { describe, expect, it, beforeAll } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import {
  getPublicListing,
  getPublicVendor,
  listCategories,
  listFeatured,
  listPublicListings,
  parseListingFilters,
  type DbLike,
} from '../server/catalog/queries';

// A temporary database built from the real migrations, with sample rows that cover every public rule.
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
    "INSERT INTO users (id, role) VALUES ('u-biz', 'business_vendor'), ('u-stu', 'student_vendor'), ('u-pend', 'student_vendor')",
    "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, location, status, verified) VALUES ('v-biz', 'u-biz', 'business', 'TechPoint', 'techpoint', '2348000000007', 'Junction Plaza', 'approved', 1)",
    "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, status) VALUES ('v-stu', 'u-stu', 'student', 'Tunde Store', 'tunde', '2348000000005', 'approved')",
    "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, status) VALUES ('v-pend', 'u-pend', 'student', 'Pending Store', 'pending-store', '2348000000099', 'pending')",
    "INSERT INTO storage_objects (id, storage_path, mime_type, bytes) VALUES ('s1', 'listings/oraimo.webp', 'image/webp', 180000)",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, featured, featured_order, condition, stock) VALUES ('L1', 'v-biz', 'physical', 'electronics', 'Oraimo Earbuds', 'Noise cancelling', 28500, 'approved', 1, 1, 'New', 8)",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, sold_out) VALUES ('L2', 'v-stu', 'physical', 'food', 'Sold Jollof', 'Gone', 2800, 'approved', 1)",
    "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status) VALUES ('L3', 'v-stu', 'digital', 'Past Questions', 'PDF bundle', 2500, 'approved')",
    "INSERT INTO listing_digital (listing_id, access_link, format) VALUES ('L3', 'https://drive.google.com/SECRET-DIGITAL-LINK', 'PDF')",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status) VALUES ('L4', 'v-biz', 'physical', 'books', 'Pending Item', 'Not yet reviewed', 100, 'pending')",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status) VALUES ('L5', 'v-pend', 'physical', 'food', 'Seller Not Approved', 'Hidden', 500, 'approved')",
    "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, featured, featured_order) VALUES ('L6', 'v-stu', 'course', 'UI Bootcamp', 'Learn Figma', 12000, 'approved', 1, 2)",
    "INSERT INTO listing_courses (listing_id, instructor, access_link, outline) VALUES ('L6', 'Toluwanimi', 'https://course.example/SECRET-COURSE-LINK', '[\"Module 1\",\"Module 2\"]')",
    "INSERT INTO listing_images (listing_id, storage_object_id, position) VALUES ('L1', 's1', 1)",
  ], 'write');
});

describe('public listing rules', () => {
  it('returns only approved, unsold listings from approved sellers', async () => {
    const ids = (await listPublicListings(db, parseListingFilters({}))).map((l) => l.id).sort();
    expect(ids).toEqual(['L1', 'L3', 'L6']);
  });

  it('filters by category and type separately', async () => {
    expect((await listPublicListings(db, parseListingFilters({ cat: 'electronics' }))).map((l) => l.id)).toEqual(['L1']);
    expect((await listPublicListings(db, parseListingFilters({ type: 'digital' }))).map((l) => l.id)).toEqual(['L3']);
    expect((await listPublicListings(db, parseListingFilters({ type: 'course' }))).map((l) => l.id)).toEqual(['L6']);
  });

  it('ignores a category when the type is digital or course', async () => {
    const f = parseListingFilters({ type: 'digital', cat: 'electronics' });
    expect(f.category).toBeNull();
  });

  it('searches titles and descriptions', async () => {
    expect((await listPublicListings(db, parseListingFilters({ q: 'figma' }))).map((l) => l.id)).toEqual(['L6']);
  });

  it('sorts by price in both directions', async () => {
    const asc = await listPublicListings(db, parseListingFilters({ sort: 'price-asc' }));
    expect(asc[0].price).toBeLessThanOrEqual(asc[asc.length - 1].price);
    const desc = await listPublicListings(db, parseListingFilters({ sort: 'price-desc' }));
    expect(desc[0].price).toBeGreaterThanOrEqual(desc[desc.length - 1].price);
  });

  it('returns the admin featured order', async () => {
    expect((await listFeatured(db)).map((l) => l.id)).toEqual(['L1', 'L6']);
  });

  it('attaches photos and vendor info, but no seller WhatsApp number', async () => {
    const [first] = await listPublicListings(db, parseListingFilters({ cat: 'electronics' }));
    expect(first.imagePaths).toEqual(['listings/oraimo.webp']);
    expect(first.vendor).toEqual({ slug: 'techpoint', name: 'TechPoint', kind: 'business', verified: true });
    expect(JSON.stringify(first)).not.toContain('2348000000007');
  });
});

describe('private links stay private', () => {
  it('never includes a digital or course access link in lists', async () => {
    const all = JSON.stringify(await listPublicListings(db, parseListingFilters({})));
    expect(all).not.toContain('SECRET');
    expect(all).not.toContain('access');
  });

  it('never includes an access link on the listing page', async () => {
    const digital = JSON.stringify(await getPublicListing(db, 'L3'));
    const course = JSON.stringify(await getPublicListing(db, 'L6'));
    expect(digital).not.toContain('SECRET');
    expect(course).not.toContain('SECRET');
    expect(course).toContain('Module 1');
  });
});

describe('single listing and storefront', () => {
  it('returns the WhatsApp number only on the listing page', async () => {
    const detail = await getPublicListing(db, 'L1');
    expect(detail?.whatsapp).toBe('2348000000007');
    expect(detail?.location).toBe('Junction Plaza');
  });

  it('hides pending, sold out and unapproved-seller listings', async () => {
    expect(await getPublicListing(db, 'L4')).toBeNull();
    expect(await getPublicListing(db, 'L2')).toBeNull();
    expect(await getPublicListing(db, 'L5')).toBeNull();
  });

  it('hides storefronts that are not approved', async () => {
    expect(await getPublicVendor(db, 'pending-store')).toBeNull();
  });

  it('shows an approved storefront with its listings', async () => {
    const vendor = await getPublicVendor(db, 'tunde');
    expect(vendor?.name).toBe('Tunde Store');
    expect(vendor?.listings.map((l) => l.id).sort()).toEqual(['L3', 'L6']);
  });

  it('lists categories in order', async () => {
    const cats = await listCategories(db);
    expect(cats.map((c) => c.slug)).toEqual(['food', 'books', 'beauty-fashion', 'electronics', 'other-essentials']);
  });
});

describe('query parsing', () => {
  it('falls back to safe defaults for bad input', () => {
    const f = parseListingFilters({ type: 'drop table', sort: 'random', price: 'free', vendor: 'hacker', cat: "x' OR 1=1", limit: '9999' });
    expect(f.type).toBe('all');
    expect(f.sort).toBe('newest');
    expect(f.priceBand).toBe('any');
    expect(f.vendorKind).toBe('all');
    expect(f.category).toBeNull();
    expect(f.limit).toBe(60);
  });
});
