import { describe, expect, it, beforeAll } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { listPublicProducts, type DbLike } from '../server/catalog/queries';

// Builds an in-memory database from the real migrations.
function makeDb() {
  const client = createClient({ url: 'file::memory:' });
  return { client, db: client as unknown as DbLike };
}

async function runMigrations(client: ReturnType<typeof createClient>) {
  await client.execute('PRAGMA foreign_keys = ON');
  const dir = join(process.cwd(), 'migrations');
  for (const file of readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort()) {
    const statements = readFileSync(join(dir, file), 'utf8')
      .split(/;\s*\n/).map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean);
    await client.batch(statements.map((sql) => ({ sql })), 'write');
  }
}

// ---- Full mix: 4 physical, 2 digital, 2 course, all with images ----
describe('public product feed — full mix', () => {
  let db: DbLike;

  beforeAll(async () => {
    const { client, db: d } = makeDb();
    db = d;
    await runMigrations(client);
    await client.batch([
      "INSERT INTO users (id, role) VALUES ('u-biz', 'business_vendor'), ('u-stu', 'student_vendor')",
      "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, location, status, verified) VALUES ('v-biz', 'u-biz', 'business', 'TechPoint', 'techpoint', '2348000000007', 'Junction Plaza', 'approved', 1)",
      "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, status) VALUES ('v-stu', 'u-stu', 'student', 'Tunde Store', 'tunde', '2348000000005', 'approved')",
      // storage objects s1..s11
      `INSERT INTO storage_objects (id, storage_path, mime_type, bytes) VALUES
        ('s1','listings/ph5.webp','image/webp',1),('s2','listings/ph4.webp','image/webp',1),
        ('s3','listings/ph3.webp','image/webp',1),('s4','listings/ph2.webp','image/webp',1),
        ('s5','listings/ph1.webp','image/webp',1),('s6','listings/dig1.webp','image/webp',1),
        ('s7','listings/dig2.webp','image/webp',1),('s8','listings/dig3.webp','image/webp',1),
        ('s9','listings/c1.webp','image/webp',1),('s10','listings/c2.webp','image/webp',1),
        ('s11','listings/c3.webp','image/webp',1)`,
      // 5 physical (newest first), one with no image
      "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, created_at) VALUES ('PH5','v-stu','physical','electronics','PH5','d',100,'approved','2026-01-05')",
      "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, created_at) VALUES ('PH4','v-biz','physical','electronics','PH4','d',100,'approved','2026-01-04')",
      "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, created_at) VALUES ('PH3','v-stu','physical','food','PH3','d',100,'approved','2026-01-03')",
      "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, created_at) VALUES ('PH2','v-biz','physical','food','PH2','d',100,'approved','2026-01-02')",
      "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, created_at) VALUES ('PH1','v-stu','physical','food','PH1','d',100,'approved','2026-01-01')",
      "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, created_at) VALUES ('PHNO','v-biz','physical','food','NoImage','d',100,'approved','2026-01-06')",
      // 3 digital (newest first)
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('DIGNEW','v-stu','digital','Past Questions','d',2500,'approved','2026-01-05')",
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('DIGFILE','v-biz','digital','Notion Template','d',3000,'approved','2026-01-04')",
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('DIGOLD','v-stu','digital','Old Ebook','d',4000,'approved','2026-01-01')",
      "INSERT INTO listing_digital (listing_id, access_link, format) VALUES ('DIGNEW','https://drive.google.com/SECRET-DIGITAL','PDF')",
      "INSERT INTO listing_digital (listing_id, access_link, format) VALUES ('DIGFILE','https://drive.google.com/SECRET-DIGITAL','ZIP')",
      "INSERT INTO listing_digital (listing_id, access_link, format) VALUES ('DIGOLD','https://drive.google.com/SECRET-DIGITAL','EPUB')",
      // 3 courses (newest first)
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('C1','v-stu','course','UI Bootcamp','d',12000,'approved','2026-01-05')",
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('C2','v-biz','course','Design Course','d',13000,'approved','2026-01-04')",
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('C3','v-stu','course','Old Course','d',14000,'approved','2026-01-01')",
      "INSERT INTO listing_courses (listing_id, instructor, access_link, outline) VALUES ('C1','Tolu','https://course.example/SECRET-COURSE','[]')",
      "INSERT INTO listing_courses (listing_id, instructor, access_link, outline) VALUES ('C2','Ibi','https://course.example/SECRET-COURSE','[]')",
      "INSERT INTO listing_courses (listing_id, instructor, access_link, outline) VALUES ('C3','Old','https://course.example/SECRET-COURSE','[]')",
      // images (PHNO intentionally has none)
      "INSERT INTO listing_images (listing_id, storage_object_id, position) VALUES ('PH5','s1',1),('PH4','s2',1),('PH3','s3',1),('PH2','s4',1),('PH1','s5',1),('DIGNEW','s6',1),('DIGFILE','s7',1),('DIGOLD','s8',1),('C1','s9',1),('C2','s10',1),('C3','s11',1)",
    ], 'write');
  });

  it('returns exactly 8 products with the right mix', async () => {
    const products = await listPublicProducts(db);
    expect(products).toHaveLength(8);
    const counts = products.reduce<Record<string, number>>((acc, p) => {
      acc[p.type] = (acc[p.type] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts.physical).toBe(4);
    expect(counts.digital_file + counts.ebook).toBe(2);
    expect(counts.course).toBe(2);
  });

  it('picks the newest of each group', async () => {
    const products = await listPublicProducts(db);
    const ids = products.map((p) => p.id);
    // newest 4 physical: PH5, PH4, PH3, PH2 (PH1 is 5th, PHNO has no image)
    expect(ids).toContain('PH5');
    expect(ids).toContain('PH4');
    expect(ids).toContain('PH3');
    expect(ids).toContain('PH2');
    expect(ids).not.toContain('PH1');
    expect(ids).not.toContain('PHNO');
    // newest 2 digital: DIGNEW, DIGFILE (DIGOLD is 3rd)
    expect(ids).toContain('DIGNEW');
    expect(ids).toContain('DIGFILE');
    expect(ids).not.toContain('DIGOLD');
    // newest 2 courses: C1, C2 (C3 is 3rd)
    expect(ids).toContain('C1');
    expect(ids).toContain('C2');
    expect(ids).not.toContain('C3');
  });

  it('classifies digital items as ebook or digital_file from the format', async () => {
    const products = await listPublicProducts(db);
    const byId = Object.fromEntries(products.map((p) => [p.id, p]));
    expect(byId['DIGNEW'].type).toBe('ebook');      // PDF
    expect(byId['DIGFILE'].type).toBe('digital_file'); // ZIP
  });

  it('returns only id, title, type, price and imagePath — no private data', async () => {
    const products = await listPublicProducts(db);
    const json = JSON.stringify(products);
    for (const p of products) {
      expect(Object.keys(p).sort()).toEqual(['id', 'imagePath', 'price', 'title', 'type']);
    }
    // No seller contact details, locations, or private access links.
    expect(json).not.toContain('2348000000007');
    expect(json).not.toContain('2348000000005');
    expect(json).not.toContain('SECRET');
    expect(json).not.toContain('Junction');
    expect(json).not.toContain('access');
    expect(json).not.toContain('whatsapp');
  });

  it('gives every product a first image path', async () => {
    const products = await listPublicProducts(db);
    for (const p of products) {
      expect(p.imagePath.length).toBeGreaterThan(0);
    }
  });
});

// ---- Filling: a short group is filled with the newest remaining of any type ----
describe('public product feed — filling empty slots', () => {
  let db: DbLike;

  beforeAll(async () => {
    const { client, db: d } = makeDb();
    db = d;
    await runMigrations(client);
    await client.batch([
      "INSERT INTO users (id, role) VALUES ('u-stu', 'student_vendor')",
      "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, status) VALUES ('v-stu', 'u-stu', 'student', 'Tunde', 'tunde', '2348000000005', 'approved')",
      `INSERT INTO storage_objects (id, storage_path, mime_type, bytes) VALUES
        ('s1','listings/a.webp','image/webp',1),('s2','listings/b.webp','image/webp',1),
        ('s3','listings/c.webp','image/webp',1),('s4','listings/d.webp','image/webp',1),
        ('s5','listings/e.webp','image/webp',1),('s6','listings/f.webp','image/webp',1)`,
      // only 2 physical (short by 2)
      "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, created_at) VALUES ('PH1','v-stu','physical','food','PH1','d',100,'approved','2026-01-03')",
      "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, created_at) VALUES ('PH2','v-stu','physical','food','PH2','d',100,'approved','2026-01-01')",
      // 3 digital (2 picked, 1 left over)
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('D1','v-stu','digital','D1','d',100,'approved','2026-01-05')",
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('D2','v-stu','digital','D2','d',100,'approved','2026-01-04')",
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('D3','v-stu','digital','D3','d',100,'approved','2026-01-02')",
      "INSERT INTO listing_digital (listing_id, access_link, format) VALUES ('D1','https://x/SECRET','PDF'),('D2','https://x/SECRET','ZIP'),('D3','https://x/SECRET','EPUB')",
      // 3 courses (2 picked, 1 left over)
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('C1','v-stu','course','C1','d',100,'approved','2026-01-05')",
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('C2','v-stu','course','C2','d',100,'approved','2026-01-04')",
      "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('C3','v-stu','course','C3','d',100,'approved','2026-01-03')",
      "INSERT INTO listing_courses (listing_id, instructor, access_link, outline) VALUES ('C1','x','https://x/SECRET','[]'),('C2','x','https://x/SECRET','[]'),('C3','x','https://x/SECRET','[]')",
      "INSERT INTO listing_images (listing_id, storage_object_id, position) VALUES ('PH1','s1',1),('PH2','s2',1),('D1','s3',1),('D2','s4',1),('D3','s5',1),('C1','s6',1),('C2','s6',2),('C3','s6',3)",
    ], 'write');
  });

  it('fills the short physical group with the newest remaining products', async () => {
    const products = await listPublicProducts(db);
    expect(products).toHaveLength(8);
    const ids = products.map((p) => p.id);
    // both physical picked
    expect(ids).toContain('PH1');
    expect(ids).toContain('PH2');
    // the two leftovers (D3 newest 2026-01-02, C3 2026-01-03) fill the empty slots
    expect(ids).toContain('D3');
    expect(ids).toContain('C3');
    // the already-picked newest digital/course are still there
    expect(ids).toContain('D1');
    expect(ids).toContain('C1');
  });
});
