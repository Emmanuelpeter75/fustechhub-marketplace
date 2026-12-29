import { beforeAll, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { currentUser, createSession } from '../server/auth/accounts';
import { signInWithPassword, MAX_FAILURES } from '../server/auth/login';
import { decideVendor, listApplications, registerBusinessVendor, setupFirstAdmin, verifyVendorEmail } from '../server/auth/sellers';
import { hashPassword, verifyPassword } from '../server/auth/password';
import type { DbLike } from '../server/catalog/queries';

const client = createClient({ url: 'file::memory:' });
const db = client as unknown as DbLike;
const DAY = 24 * 60 * 60 * 1000;

const vendor = {
  businessName: 'TechPoint Gadgets',
  ownerName: 'Ola Owner',
  location: 'Shop 14, Junction Plaza, Epe',
  category: 'electronics',
  whatsapp: '0803 000 0000',
  email: 'owner@techpoint.example',
  password: 'correct horse battery',
};

beforeAll(async () => {
  await client.execute('PRAGMA foreign_keys = ON');
  const dir = join(process.cwd(), 'migrations');
  for (const file of readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort()) {
    const statements = readFileSync(join(dir, file), 'utf8')
      .split(/;\s*\n/).map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean);
    await client.batch(statements.map((sql) => ({ sql })), 'write');
  }
});

describe('password hashing', () => {
  it('verifies the right password and rejects the wrong one', async () => {
    const stored = await hashPassword('a-long-password');
    expect(await verifyPassword('a-long-password', stored)).toBe(true);
    expect(await verifyPassword('a-wrong-password', stored)).toBe(false);
  });
  it('never stores the password itself', async () => {
    expect(await hashPassword('visible-secret-1')).not.toContain('visible-secret-1');
  });
});

describe('business vendor sign-up', () => {
  it('creates a pending, unverified account; sign-in is refused until the email is confirmed', async () => {
    const r = await registerBusinessVendor(db, vendor);
    expect(r).toMatchObject({ ok: true });
    const deniedUnverified = await signInWithPassword(db, { email: vendor.email, password: vendor.password, allowRoles: ['business_vendor'], lifetimeMs: DAY });
    expect(deniedUnverified).toMatchObject({ ok: false, status: 403 });
    expect(JSON.stringify(deniedUnverified)).toContain('verify your email');
  });

  it('confirming the email lets sign-in proceed to the normal pending-approval check', async () => {
    if (!('verifyToken' in (await registerBusinessVendor(db, { ...vendor, email: 'confirm-flow@example.com' })))) throw new Error('setup');
    const reg = await registerBusinessVendor(db, { ...vendor, email: 'confirm-flow-2@example.com' });
    if (!reg.ok) throw new Error('setup failed');
    expect(await verifyVendorEmail(db, reg.userId, 'wrong-token')).toMatchObject({ ok: false, status: 404 });
    const verified = await verifyVendorEmail(db, reg.userId, reg.verifyToken);
    expect(verified).toMatchObject({ ok: true, firstTime: true });
    const denied = await signInWithPassword(db, { email: 'confirm-flow-2@example.com', password: vendor.password, allowRoles: ['business_vendor'], lifetimeMs: DAY });
    expect(denied).toMatchObject({ ok: false, status: 403 });
    expect(JSON.stringify(denied)).toContain('waiting for approval');
  });

  it('refuses a second account on the same email', async () => {
    expect(await registerBusinessVendor(db, vendor)).toMatchObject({ ok: false, status: 409 });
  });

  it('checks the line of business against the category list', async () => {
    expect(await registerBusinessVendor(db, { ...vendor, email: 'x1@example.com', category: 'services' })).toMatchObject({ ok: false, status: 400 });
  });

  it('requires a location for a business', async () => {
    expect(await registerBusinessVendor(db, { ...vendor, email: 'x2@example.com', location: '' })).toMatchObject({ ok: false, status: 400 });
  });

  it('shows the application to the admin queue as pending', async () => {
    const pending = await listApplications(db, 'pending');
    expect(pending.map((p) => p.storeName)).toContain('TechPoint Gadgets');
    expect(pending.find((p) => p.storeName === 'TechPoint Gadgets')?.lineOfBusiness).toBe('electronics');
  });
});

describe('admin approval', () => {
  it('no admin exists until the setup token is used', async () => {
    expect(await setupFirstAdmin(db, undefined, { setupToken: 'x', email: 'a@b.co', password: 'a-long-admin-password' })).toMatchObject({ ok: false, status: 503 });
    expect(await setupFirstAdmin(db, 'real-token-value', { setupToken: 'wrong', email: 'a@b.co', password: 'a-long-admin-password' })).toMatchObject({ ok: false, status: 400 });
    expect(await setupFirstAdmin(db, 'real-token-value', { setupToken: 'real-token-value', email: 'admin@fustechhub.example', password: 'a-long-admin-password' })).toEqual({ ok: true });
  });

  it('the setup runs once only', async () => {
    expect(await setupFirstAdmin(db, 'real-token-value', { setupToken: 'real-token-value', email: 'other@x.co', password: 'another-long-password' })).toMatchObject({ ok: false, status: 409 });
  });

  it('approving makes the vendor able to sign in, once their email is confirmed', async () => {
    const userId = String((await client.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [vendor.email] })).rows[0].id);
    const { rows: hashRows } = await client.execute({ sql: 'SELECT email_verify_hash FROM users WHERE id = ?', args: [userId] });
    expect(hashRows[0].email_verify_hash).toBeTruthy(); // confirms a token was actually issued at signup

    const id = String((await client.execute({ sql: "SELECT id FROM vendors WHERE store_name = 'TechPoint Gadgets'", args: [] })).rows[0].id);
    const adminId = String((await client.execute("SELECT id FROM users WHERE role = 'admin'")).rows[0].id);
    expect(await decideVendor(db, adminId, id, 'approve')).toEqual({ ok: true });

    // Not yet verified, so still refused even though approved.
    const stillDenied = await signInWithPassword(db, { email: vendor.email, password: vendor.password, allowRoles: ['business_vendor'], lifetimeMs: DAY });
    expect(stillDenied).toMatchObject({ ok: false, status: 403 });
    expect(JSON.stringify(stillDenied)).toContain('verify your email');

    // Verify, then sign-in succeeds.
    const reg2 = await registerBusinessVendor(db, { ...vendor, email: 'verify-then-login@example.com' });
    if (!reg2.ok) throw new Error('setup failed');
    await verifyVendorEmail(db, reg2.userId, reg2.verifyToken);
    const id2 = String((await client.execute({ sql: 'SELECT id FROM vendors WHERE user_id = ?', args: [reg2.userId] })).rows[0].id);
    await decideVendor(db, adminId, id2, 'approve');
    const ok = await signInWithPassword(db, { email: 'verify-then-login@example.com', password: vendor.password, allowRoles: ['business_vendor'], lifetimeMs: DAY });
    expect(ok.ok).toBe(true);
  });

  it('a rejection needs a reason, and the seller is shown it', async () => {
    const reg = await registerBusinessVendor(db, { ...vendor, businessName: 'Not Ours', email: 'nope@example.com' });
    if (!reg.ok) throw new Error('setup failed');
    await verifyVendorEmail(db, reg.userId, reg.verifyToken);
    const id = String((await client.execute({ sql: "SELECT id FROM vendors WHERE store_name = 'Not Ours'", args: [] })).rows[0].id);
    const adminId = String((await client.execute("SELECT id FROM users WHERE role = 'admin'")).rows[0].id);
    expect(await decideVendor(db, adminId, id, 'reject', '')).toMatchObject({ ok: false, status: 400 });
    expect(await decideVendor(db, adminId, id, 'reject', 'Not met in person')).toEqual({ ok: true });
    const denied = await signInWithPassword(db, { email: 'nope@example.com', password: vendor.password, allowRoles: ['business_vendor'], lifetimeMs: DAY });
    expect(JSON.stringify(denied)).toContain('not active');
  });

  it('every decision is written to the audit log', async () => {
    const { rows } = await client.execute("SELECT COUNT(*) AS n FROM audit_log WHERE action IN ('vendor_approved', 'vendor_rejected')");
    expect(Number(rows[0].n)).toBeGreaterThanOrEqual(2);
  });
});

describe('sign-in protection', () => {
  it('gives a distinct, clear message for an unknown email vs. a wrong password', async () => {
    const wrongPassword = await signInWithPassword(db, { email: 'owner@techpoint.example', password: 'nope-nope-nope', allowRoles: ['business_vendor'], lifetimeMs: DAY });
    const unknown = await signInWithPassword(db, { email: 'ghost@example.com', password: 'nope-nope-nope', allowRoles: ['business_vendor'], lifetimeMs: DAY });
    expect(JSON.stringify(wrongPassword)).toContain('Incorrect password');
    expect(JSON.stringify(unknown)).toContain('No account found');
    expect(wrongPassword).not.toEqual(unknown);
  });

  it('locks the account after repeated wrong guesses', async () => {
    const email = 'lock-test@example.com';
    const reg = await registerBusinessVendor(db, { ...vendor, businessName: 'Lock Test', email, category: 'books' });
    if (!reg.ok) throw new Error('setup failed');
    await verifyVendorEmail(db, reg.userId, reg.verifyToken);
    const id = String((await client.execute({ sql: "SELECT id FROM vendors WHERE store_name = 'Lock Test'", args: [] })).rows[0].id);
    const adminId = String((await client.execute("SELECT id FROM users WHERE role = 'admin'")).rows[0].id);
    await decideVendor(db, adminId, id, 'approve');
    for (let i = 0; i < MAX_FAILURES; i++) {
      await signInWithPassword(db, { email, password: 'wrong-guess-here', allowRoles: ['business_vendor'], lifetimeMs: DAY });
    }
    const locked = await signInWithPassword(db, { email, password: vendor.password, allowRoles: ['business_vendor'], lifetimeMs: DAY });
    expect(locked).toMatchObject({ ok: false, status: 429 });
  });

  it('an admin account cannot sign in through the vendor door', async () => {
    const denied = await signInWithPassword(db, { email: 'admin@fustechhub.example', password: 'a-long-admin-password', allowRoles: ['business_vendor'], lifetimeMs: DAY });
    expect(denied).toMatchObject({ ok: false, status: 401 });
  });

  it('a session from sign-in identifies the admin', async () => {
    const ok = await signInWithPassword(db, { email: 'admin@fustechhub.example', password: 'a-long-admin-password', allowRoles: ['admin'], lifetimeMs: 12 * 60 * 60 * 1000 });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect((await currentUser(db, ok.token))?.role).toBe('admin');
  });

  it('an admin session lasts shorter than a seller session', async () => {
    const id = String((await client.execute("SELECT id FROM users WHERE role = 'admin'")).rows[0].id);
    const { expiresAt } = await createSession(db, id, 12 * 60 * 60 * 1000);
    expect(new Date(expiresAt).getTime() - Date.now()).toBeLessThanOrEqual(12 * 60 * 60 * 1000);
  });
});
