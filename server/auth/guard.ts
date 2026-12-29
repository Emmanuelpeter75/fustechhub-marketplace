import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import type { Env } from '../env';
import type { DbLike } from '../catalog/queries';
import { currentUser, type Me } from './accounts';
import { SESSION_COOKIE } from '../routes/account';

// Returns the signed-in admin, or null. Used by every admin route.
export async function requireAdmin(c: Context<{ Bindings: Env }>, db: DbLike): Promise<Me | null> {
  const token = getCookie(c, SESSION_COOKIE);
  const user = token ? await currentUser(db, token) : null;
  return user && user.role === 'admin' ? user : null;
}

// Returns the signed-in seller whose store is approved, or null.
export async function requireApprovedSeller(c: Context<{ Bindings: Env }>, db: DbLike) {
  const token = getCookie(c, SESSION_COOKIE);
  const user = token ? await currentUser(db, token) : null;
  if (!user || !user.vendor || user.vendor.status !== 'approved') return null;
  const { rows } = await db.execute({ sql: 'SELECT id FROM vendors WHERE user_id = ?', args: [user.id] });
  if (!rows[0]) return null;
  return { userId: user.id, vendorId: String(rows[0].id), kind: user.vendor.kind };
}
