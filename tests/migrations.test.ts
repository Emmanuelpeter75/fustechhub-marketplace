import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';

const dir = join(process.cwd(), 'migrations');
const files = readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();

describe('migration files', () => {
  it('are numbered in sequence from 0001 with no gaps', () => {
    const numbers = files.map((f) => Number(f.slice(0, 4)));
    numbers.forEach((n, i) => expect(n).toBe(i + 1));
  });

  it('apply in order to an empty database', async () => {
    const db = createClient({ url: 'file::memory:' });
    await db.execute('PRAGMA foreign_keys = ON');
    for (const file of files) {
      const sql = readFileSync(join(dir, file), 'utf8');
      const statements = sql
        .split(/;\s*\n/)
        .map((s) => s.replace(/--.*$/gm, '').trim())
        .filter((s) => s.length > 0);
      await db.batch(statements.map((s) => ({ sql: s })), 'write');
    }
    const tables = (await db.execute("SELECT name FROM sqlite_master WHERE type = 'table'")).rows.map((r) => String(r.name));
    for (const t of ['users', 'sessions', 'vendors', 'categories', 'storage_objects', 'listings', 'listing_images', 'enquiries', 'audit_log', 'settings']) {
      expect(tables).toContain(t);
    }
  });

  it('rejects a physical listing with no category', async () => {
    const db = createClient({ url: 'file::memory:' });
    await db.execute('PRAGMA foreign_keys = ON');
    for (const file of files) {
      const sql = readFileSync(join(dir, file), 'utf8');
      const statements = sql.split(/;\s*\n/).map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean);
      await db.batch(statements.map((s) => ({ sql: s })), 'write');
    }
    await db.execute("INSERT INTO users (id, role) VALUES ('u1', 'business_vendor')");
    await db.execute("INSERT INTO vendors (id, user_id, kind, store_name, slug, whatsapp, location) VALUES ('v1', 'u1', 'business', 'Test', 'test', '0800', 'Epe')");
    await expect(
      db.execute("INSERT INTO listings (id, vendor_id, type, title, description, price_naira) VALUES ('l1', 'v1', 'physical', 'Bag', 'x', 100)"),
    ).rejects.toThrow();
  });
});

describe('db-check route without credentials', () => {
  it('reports a connection failure without leaking details', async () => {
    const { app } = await import('../server/app');
    const res = await app.request('/api/db-check', {}, { SESSION_SECRET: 'x', DEV_AUTH_TEST: '0', EMAIL_FROM: 'x', OAUTH_CLIENT_ID: 'x', OAUTH_ISSUER_BASE: 'x' } as never);
    expect(res.status).toBe(500);
    const body = (await res.json()) as { ok: boolean; step: string; message: string };
    expect(body.ok).toBe(false);
    expect(body.step).toBe('connect');
    expect(JSON.stringify(body)).not.toMatch(/libsql:\/\/|eyJ|re_[a-zA-Z0-9]{8,}/);
  });
});
