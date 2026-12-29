import type { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import type { Env } from '../env';
import { createDb } from '../db/client';
import type { DbLike } from '../catalog/queries';
import { ADMIN_SESSION_LIFETIME_MS, SESSION_LIFETIME_MS, currentUser } from '../auth/accounts';
import { signInWithPassword } from '../auth/login';
import {
  changeAdminPassword,
  decideVendor,
  listApplications,
  overviewCounts,
  registerBusinessVendor,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  setupFirstAdmin,
  verifyVendorEmail,
} from '../auth/sellers';
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, writeSessionCookie } from './account';
import { notify, sellerForVendor } from '../email/notify';
import { alertAdmin } from '../email/admin-alerts';
import { recentActivities } from '../catalog/admin';
import { applicationDecisionEmail, passwordResetEmail, verifyEmailEmail } from '../email/templates';

const UNAVAILABLE = { error: 'The marketplace is unavailable right now. Please try again shortly.' };
// Always the same reply, whether or not the email is registered, so the response can't be used
// to find out which emails exist in the system.
const GENERIC_SENT = { ok: true, message: 'If that email is registered, we have sent you a link.' };

function origin(c: { req: { url: string } }): string {
  return new URL(c.req.url).origin;
}

export function registerSellerRoutes(app: Hono<{ Bindings: Env }>) {
  const db = (env: Env) => createDb(env) as unknown as DbLike;

  // Business vendor sign-up. The account is created, but admin review only begins once the
  // vendor has confirmed their email (see /api/vendor/verify-email below).
  app.post('/api/vendor/register', async (c) => {
    try {
      const input = await c.req.json().catch(() => null);
      const result = await registerBusinessVendor(db(c.env), input);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      const verifyUrl = `${origin(c)}/verify-email?uid=${encodeURIComponent(result.userId)}&token=${encodeURIComponent(result.verifyToken)}`;
      const b = (input ?? {}) as Record<string, unknown>;
      await notify(c.env, String(b.email ?? ''), verifyEmailEmail({ name: result.ownerName, verifyUrl }));
      return c.json({ status: 'pending' }, 201);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Confirms a vendor's email. On first-time signup verification, this is also the moment the
  // application becomes visible to the admin, so the admin alert fires here and not at sign-up.
  app.post('/api/vendor/verify-email', async (c) => {
    try {
      const dbc = db(c.env);
      const body = (await c.req.json().catch(() => ({}))) as { uid?: string; token?: string };
      const result = await verifyVendorEmail(dbc, String(body.uid ?? ''), String(body.token ?? ''));
      if (!result.ok) return c.json({ error: result.message }, result.status);
      if (result.firstTime) {
        const { rows } = await dbc.execute({
          sql: `SELECT v.id, v.store_name, v.owner_name, v.location, v.whatsapp, bp.line_of_business
                FROM vendors v LEFT JOIN business_profiles bp ON bp.vendor_id = v.id
                WHERE v.user_id = (SELECT id FROM users WHERE email = ?)`,
          args: [result.email],
        });
        const v = rows[0];
        if (v) {
          await alertAdmin(c.env, {
            kind: 'vendor',
            summary: String(v.store_name ?? ''),
            lines: [
              ['Business', String(v.store_name ?? '')],
              ['Owner', String(v.owner_name ?? '')],
              ['Email', result.email],
              ['Location', String(v.location ?? '')],
              ['Line of business', String(v.line_of_business ?? '')],
              ['WhatsApp', String(v.whatsapp ?? '')],
            ],
            reviewUrl: `${origin(c)}/admin?section=vendors`,
          });
        }
      }
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Requests a fresh verification link, e.g. if the first one expired. Always a generic reply.
  app.post('/api/vendor/resend-verification', async (c) => {
    try {
      const dbc = db(c.env);
      const body = (await c.req.json().catch(() => ({}))) as { email?: string };
      const email = String(body.email ?? '').trim();
      if (email) {
        const result = await resendVerification(dbc, email);
        if (result) {
          const verifyUrl = `${origin(c)}/verify-email?uid=${encodeURIComponent(result.userId)}&token=${encodeURIComponent(result.token)}`;
          await notify(c.env, email, verifyEmailEmail({ name: result.ownerName, verifyUrl }));
        }
      }
      return c.json(GENERIC_SENT);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/vendor/forgot-password', async (c) => {
    try {
      const dbc = db(c.env);
      const body = (await c.req.json().catch(() => ({}))) as { email?: string };
      const email = String(body.email ?? '').trim();
      if (email) {
        const result = await requestPasswordReset(dbc, email);
        if (result) {
          const resetUrl = `${origin(c)}/reset-password?uid=${encodeURIComponent(result.userId)}&token=${encodeURIComponent(result.token)}`;
          await notify(c.env, email, passwordResetEmail(resetUrl));
        }
      }
      return c.json(GENERIC_SENT);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/vendor/reset-password', async (c) => {
    try {
      const dbc = db(c.env);
      const body = (await c.req.json().catch(() => ({}))) as { uid?: string; token?: string; password?: string };
      const result = await resetPassword(dbc, String(body.uid ?? ''), String(body.token ?? ''), String(body.password ?? ''));
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/vendor/login', async (c) => {
    try {
      const input = (await c.req.json().catch(() => ({}))) as { email?: string; password?: string };
      const result = await signInWithPassword(db(c.env), {
        email: String(input.email ?? ''),
        password: String(input.password ?? ''),
        allowRoles: ['business_vendor'],
        lifetimeMs: SESSION_LIFETIME_MS,
      });
      if (!result.ok) return c.json({ error: result.message }, result.status);
      writeSessionCookie(c, result.token, SESSION_MAX_AGE_SECONDS);
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/setup', async (c) => {
    try {
      const input = await c.req.json().catch(() => null);
      const result = await setupFirstAdmin(db(c.env), c.env.ADMIN_SETUP_TOKEN, input);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true }, 201);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/login', async (c) => {
    try {
      const input = (await c.req.json().catch(() => ({}))) as { email?: string; password?: string };
      const result = await signInWithPassword(db(c.env), {
        email: String(input.email ?? ''),
        password: String(input.password ?? ''),
        allowRoles: ['admin'],
        lifetimeMs: ADMIN_SESSION_LIFETIME_MS,
      });
      if (!result.ok) return c.json({ error: result.message }, result.status);
      writeSessionCookie(c, result.token, Math.floor(ADMIN_SESSION_LIFETIME_MS / 1000));
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Admin-only routes below. Every request checks the session is an admin's.
  async function requireAdmin(c: { env: Env; req: { header: (n: string) => string | undefined } }, dbc: DbLike) {
    const cookie = (c.req.header('cookie') ?? '').split(/;\s*/).find((p) => p.startsWith(`${SESSION_COOKIE}=`));
    const token = cookie ? decodeURIComponent(cookie.slice(SESSION_COOKIE.length + 1)) : '';
    const user = token ? await currentUser(dbc, token) : null;
    return user && user.role === 'admin' ? user : null;
  }

  app.get('/api/admin/overview', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      return c.json({ counts: await overviewCounts(dbc), activities: await recentActivities(dbc) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.get('/api/admin/applications', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const status = c.req.query('status') ?? 'pending';
      const allowed = ['pending', 'approved', 'rejected', 'suspended'];
      if (!allowed.includes(status)) return c.json({ error: 'Unknown status.' }, 400);
      return c.json({ applications: await listApplications(dbc, status) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/vendors/:id/decision', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const body = (await c.req.json().catch(() => ({}))) as { decision?: string; reason?: string };
      if (body.decision !== 'approve' && body.decision !== 'reject') return c.json({ error: 'Decision must be approve or reject.' }, 400);
      const result = await decideVendor(dbc, admin.id, c.req.param('id'), body.decision, body.reason);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      const seller = await sellerForVendor(dbc, c.req.param('id'));
      if (seller) {
        const mail = applicationDecisionEmail({ name: seller.name, approved: body.decision === 'approve', reason: body.reason });
        await notify(c.env, seller.email, mail);
      }
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/change-password', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const body = (await c.req.json().catch(() => ({}))) as { currentPassword?: string; newPassword?: string };
      const result = await changeAdminPassword(dbc, admin.id, String(body.currentPassword ?? ''), String(body.newPassword ?? ''));
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });
}
