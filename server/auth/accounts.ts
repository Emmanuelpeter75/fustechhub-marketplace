import { randomString, sha256 } from '../lib/encoding';
import type { DbLike } from '../catalog/queries';

// Accounts and sessions. Only a hash of each session token is stored.
export const SESSION_LIFETIME_MS = 3 * 24 * 60 * 60 * 1000; // buyers and sellers: 3 days
export const ADMIN_SESSION_LIFETIME_MS = 12 * 60 * 60 * 1000; // admins: 12 hours

export class AccountError extends Error {}

export interface MeVendor {
  id: string;
  kind: 'student' | 'business';
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  storeName: string;
  slug: string;
}

export interface Me {
  id: string;
  role: string;
  name: string;
  email: string;
  fustechLinked: boolean;
  vendor: MeVendor | null;
}

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export async function hashToken(token: string): Promise<string> {
  const bytes = await sha256(token);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function createSession(db: DbLike, userId: string, lifetimeMs: number): Promise<{ token: string; expiresAt: string }> {
  const token = randomString(32);
  const expiresAt = new Date(Date.now() + lifetimeMs).toISOString();
  await db.execute({
    sql: 'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    args: [await hashToken(token), userId, expiresAt],
  });
  return { token, expiresAt };
}

// Returns the signed-in user for a session token, or null if the token is unknown or expired.
export async function currentUser(db: DbLike, token: string): Promise<Me | null> {
  const hash = await hashToken(token);
  const { rows } = await db.execute({
    sql: `SELECT u.id, u.role, u.name, u.email, u.fustech_sub, s.expires_at
          FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
    args: [hash],
  });
  const row = rows[0];
  if (!row) return null;
  if (new Date(str(row.expires_at)).getTime() <= Date.now()) {
    await db.execute({ sql: 'DELETE FROM sessions WHERE token_hash = ?', args: [hash] });
    return null;
  }
  const { rows: vendorRows } = await db.execute({
    sql: 'SELECT id, kind, status, store_name, slug FROM vendors WHERE user_id = ?',
    args: [str(row.id)],
  });
  const v = vendorRows[0];
  return {
    id: str(row.id),
    role: str(row.role),
    name: str(row.name),
    email: str(row.email),
    fustechLinked: row.fustech_sub !== null && row.fustech_sub !== undefined,
    vendor: v
      ? { id: str(v.id), kind: str(v.kind) as MeVendor['kind'], status: str(v.status) as MeVendor['status'], storeName: str(v.store_name), slug: str(v.slug) }
      : null,
  };
}

export async function signOut(db: DbLike, token: string): Promise<void> {
  await db.execute({ sql: 'DELETE FROM sessions WHERE token_hash = ?', args: [await hashToken(token)] });
}

// Creates or updates the buyer account for a FUSTECHHub user. Their password never reaches us.
// Consent (Terms, Privacy, Rules) is required only when creating a new account, not for
// returning users who are simply signing in again.
export async function upsertFustechStudent(
  db: DbLike,
  p: { sub: string; email: string; name: string; agreed?: boolean },
): Promise<string> {
  const { rows } = await db.execute({ sql: 'SELECT id FROM users WHERE fustech_sub = ?', args: [p.sub] });
  if (rows[0]) {
    await db.execute({
      sql: "UPDATE users SET name = ?, email = ?, updated_at = datetime('now') WHERE id = ?",
      args: [p.name, p.email, str(rows[0].id)],
    });
    return str(rows[0].id);
  }
  const taken = await db.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [p.email] });
  if (taken.rows[0]) {
    throw new AccountError('This email is already used by another FUSTECHHub Marketplace account. Contact the FUSTECHHub team.');
  }
  if (p.agreed !== true) {
    throw new AccountError('Please accept the Terms of Use, Privacy Policy and Marketplace Rules to continue.');
  }
  const id = crypto.randomUUID();
  // FUSTECHHub already confirmed this identity, so the email is verified from the start.
  await db.execute({
    sql: "INSERT INTO users (id, fustech_sub, email, name, role, email_verified_at) VALUES (?, ?, ?, ?, ?, datetime('now'))",
    args: [id, p.sub, p.email, p.name, 'buyer'],
  });
  return id;
}

export type ApplyResult = { ok: true; slug: string } | { ok: false; status: 400 | 403 | 409; message: string };

function fail(status: 400 | 403 | 409, message: string): ApplyResult {
  return { ok: false, status, message };
}

function storeSlug(name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'store';
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${base}-${suffix}`;
}

// A FUSTECH student registers as a seller. Student sellers are auto-approved (no admin
// review) — only external vendor sellers go through the admin approval workflow.
export async function applyAsStudentSeller(db: DbLike, userId: string, input: unknown): Promise<ApplyResult> {
  const { rows: userRows } = await db.execute({ sql: 'SELECT fustech_sub FROM users WHERE id = ?', args: [userId] });
  if (!userRows[0] || userRows[0].fustech_sub === null || userRows[0].fustech_sub === undefined) {
    return fail(403, 'Only FUSTECH students with a FUSTECHHub account can apply here.');
  }

  const { rows: existing } = await db.execute({ sql: 'SELECT id FROM vendors WHERE user_id = ?', args: [userId] });
  if (existing[0]) return fail(409, 'You have already applied. Check your dashboard for the status.');

  const body = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const businessName = str(body.businessName).trim();
  const location = str(body.location).trim();
  const whatsapp = str(body.whatsapp).replace(/[\s()-]/g, '');
  const description = str(body.description).trim();

  if (businessName.length < 2 || businessName.length > 80) return fail(400, 'Business name must be 2 to 80 characters.');
  if (location.length > 120) return fail(400, 'Business location must be 120 characters or fewer.');
  if (!/^(\+?234|0)\d{9,10}$/.test(whatsapp)) return fail(400, 'Enter a valid Nigerian WhatsApp number, for example 0803 000 0000.');
  if (description.length > 500) return fail(400, 'Description must be 500 characters or fewer.');
  if (body.agreed !== true) return fail(400, 'Please accept the Terms of Use, Privacy Policy and Marketplace Rules to continue.');

  const slug = storeSlug(businessName);
  await db.execute({
    sql: `INSERT INTO vendors (id, user_id, kind, store_name, slug, location, description, whatsapp, status)
          VALUES (?, ?, 'student', ?, ?, ?, ?, ?, 'approved')`,
    args: [crypto.randomUUID(), userId, businessName, slug, location || null, description || null, whatsapp],
  });
  await db.execute({
    sql: "UPDATE users SET role = 'student_vendor', updated_at = datetime('now') WHERE id = ?",
    args: [userId],
  });
  return { ok: true, slug };
}
