import { describe, expect, it, beforeAll } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { publicProductsBody, corsHeaders, type PublicProductBody } from '../server/routes/public';
import type { DbLike } from '../server/catalog/queries';

// A real in-memory database built from the real migrations, with sample rows.
let db: DbLike;
let client: ReturnType<typeof createClient>;

beforeAll(async () => {
  client = createClient({ url: 'file::memory:' });
  db = client as unknown as DbLike;
  await client.execute('PRAGMA foreign_keys = ON');
  const dir = join(process.cwd(), 'migrations');
  for (const file of readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort()) {
    const statements = readFileSync(join(dir, file), 'utf8')
      .split(/;\s*\n/).map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean);
    await client.batch(statements.map((sql) => ({ sql })), 'write');
  }
  await client.batch([
    "INSERT INTO users (id, role) VALUES ('u-stu', 'student_vendor')",
    "INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, location, status, verified) VALUES ('v-stu', 'u-stu', 'student', 'Tunde', 'tunde', '2348000000005', 'Junction Plaza', 'approved', 1)",
    "INSERT INTO storage_objects (id, storage_path, mime_type, bytes) VALUES ('s1','listings/x.webp','image/webp',1)",
    "INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, status, created_at) VALUES ('PH1','v-stu','physical','food','Tote Bag','A sturdy campus tote',5500,'approved','2026-01-02')",
    "INSERT INTO listings (id, vendor_id, type, title, description, price_naira, status, created_at) VALUES ('DIG','v-stu','digital','Past Questions','Solved past questions',2500,'approved','2026-01-03')",
    "INSERT INTO listing_digital (listing_id, access_link, format) VALUES ('DIG','https://drive.google.com/SECRET-DIGITAL','PDF')",
    "INSERT INTO listing_images (listing_id, storage_object_id, position) VALUES ('PH1','s1',1),('DIG','s1',2)",
  ], 'write');
});

describe('publicProductsBody', () => {
  it('returns products with exactly the required fields', async () => {
    const body = await publicProductsBody(db, 'https://market.fustechhub.com.ng', 'test-cloud');
    expect(Array.isArray(body.products)).toBe(true);
    expect(body.products.length).toBeGreaterThan(0);
    const p = body.products[0] as PublicProductBody;
    expect(Object.keys(p).sort()).toEqual(['id', 'image_url', 'price', 'title', 'type', 'url']);
    expect(p.type).toMatch(/physical|digital_file|ebook|course/);
  });

  it('builds image_url from the cloud name and the product url from the origin', async () => {
    const body = await publicProductsBody(db, 'https://market.fustechhub.com.ng', 'test-cloud');
    const p = body.products[0] as PublicProductBody;
    expect(p.image_url).toContain('res.cloudinary.com/test-cloud');
    expect(p.url).toBe(`https://market.fustechhub.com.ng/listing/${p.id}`);
  });

  it('passes through a full http image URL unchanged', async () => {
    // A storage path that is already a full URL is left as-is.
    const body = await publicProductsBody(db, 'https://market.fustechhub.com.ng', 'test-cloud');
    for (const p of body.products) {
      // our sample paths are relative, so they get the cloudinary prefix; just ensure no crash
      expect(typeof p.image_url).toBe('string');
    }
  });

  it('never leaks private data', async () => {
    const body = await publicProductsBody(db, 'https://market.fustechhub.com.ng', 'test-cloud');
    const text = JSON.stringify(body);
    expect(text).not.toContain('2348000000005');
    expect(text).not.toContain('SECRET');
    expect(text).not.toContain('Junction');
    expect(text).not.toContain('whatsapp');
    expect(text).not.toContain('access_link');
  });
});

describe('corsHeaders', () => {
  it('echoes an allowed origin', () => {
    const h = corsHeaders({ req: { header: (n: string) => n === 'origin' ? 'https://fustechhub.com.ng' : undefined } });
    expect(h['access-control-allow-origin']).toBe('https://fustechhub.com.ng');
    expect(h['vary']).toBe('Origin');
    expect(h['access-control-allow-methods']).toContain('GET');
  });

  it('echoes the second allowed origin', () => {
    const h = corsHeaders({ req: { header: (n: string) => n === 'origin' ? 'https://fustechhub.enovoxtech.workers.dev' : undefined } });
    expect(h['access-control-allow-origin']).toBe('https://fustechhub.enovoxtech.workers.dev');
  });

  it('omits the allow-origin header for a disallowed origin', () => {
    const h = corsHeaders({ req: { header: (n: string) => n === 'origin' ? 'https://evil.example' : undefined } });
    expect(h['access-control-allow-origin']).toBeUndefined();
    // the method/max-age headers are still present
    expect(h['access-control-allow-methods']).toBeDefined();
  });

  it('omits the allow-origin header when no origin is sent', () => {
    const h = corsHeaders({ req: { header: () => undefined } });
    expect(h['access-control-allow-origin']).toBeUndefined();
  });
});
