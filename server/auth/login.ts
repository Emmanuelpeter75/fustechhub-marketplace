import type { DbLike } from '../catalog/queries';
import { createSession } from './accounts';
import { verifyPassword } from './password';

// Email and password sign-in, with a short lock after repeated wrong guesses.
export const MAX_FAILURES = 5;
export const LOCK_MS = 15 * 60 * 1000;

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export type LoginResult =
  | { ok: true; token: string; role: string }
  | { ok: false; status: 401 | 403 | 429; message: string };

export async function signInWithPassword(
  db: DbLike,
  p: { email: string; password: string; allowRoles: string[]; lifetimeMs: number },
): Promise<LoginResult> {
  const email = p.email.trim().toLowerCase();
  const key = `email:${email}`;
  const now = Date.now();

  const { rows: attempts } = await db.execute({ sql: 'SELECT failures, locked_until FROM login_attempts WHERE key = ?', args: [key] });
  const attempt = attempts[0];
  if (attempt && attempt.locked_until) {
    if (new Date(str(attempt.locked_until)).getTime() > now) {
      return { ok: false, status: 429, message: 'Too many attempts. Try again in 15 minutes.' };
    }
    await db.execute({ sql: 'DELETE FROM login_attempts WHERE key = ?', args: [key] });
  }

  const { rows } = await db.execute({ sql: 'SELECT id, role, password_hash, email_verified_at FROM users WHERE email = ?', args: [email] });
  const user = rows[0];

  async function recordFailure() {
    await db.execute({
      sql: `INSERT INTO login_attempts (key, failures, locked_until) VALUES (?, 1, NULL)
            ON CONFLICT(key) DO UPDATE SET failures = failures + 1,
            locked_until = CASE WHEN failures + 1 >= ? THEN ? ELSE locked_until END`,
      args: [key, MAX_FAILURES, new Date(now + LOCK_MS).toISOString()],
    });
  }

  // No account with this email at all.
  if (!user) {
    await recordFailure();
    return { ok: false, status: 401, message: 'No account found with that email.' };
  }
  // The email exists, but not for this kind of sign-in (e.g. a student email typed into the vendor form).
  if (!p.allowRoles.includes(str(user.role))) {
    await recordFailure();
    return { ok: false, status: 401, message: 'This email is not registered as that kind of account.' };
  }
  const passwordOk = user.password_hash ? await verifyPassword(p.password, str(user.password_hash)) : false;
  if (!passwordOk) {
    await recordFailure();
    return { ok: false, status: 401, message: 'Incorrect password.' };
  }

  await db.execute({ sql: 'DELETE FROM login_attempts WHERE key = ?', args: [key] });

  if (str(user.role) === 'business_vendor') {
    if (!user.email_verified_at) {
      return { ok: false, status: 403, message: 'Please verify your email first. Check your inbox (and spam folder) for the verification link.' };
    }
    const { rows: v } = await db.execute({ sql: 'SELECT status FROM vendors WHERE user_id = ?', args: [str(user.id)] });
    const status = str(v[0]?.status);
    if (status === 'pending') return { ok: false, status: 403, message: 'Your account is waiting for approval. We will contact you once it is approved.' };
    if (status !== 'approved') return { ok: false, status: 403, message: 'This account is not active. Contact the FUSTECHHub team.' };
  }

  const { token } = await createSession(db, str(user.id), p.lifetimeMs);
  return { ok: true, token, role: str(user.role) };
}
