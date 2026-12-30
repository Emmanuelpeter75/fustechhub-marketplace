import type { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import type { Env } from '../env';
import { createDb } from '../db/client';
import type { DbLike } from '../catalog/queries';
import { ADMIN_SESSION_LIFETIME_MS, SESSION_LIFETIME_MS, currentUser } from '../auth/accounts';
import { signInWithPassword } from '../auth/login';
import {
  changeAdminPassword,
  completeBusinessProfile,
  decideVendor,
  listApplications,
  overviewCounts,
  registerBusinessAccount,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  setupFirstAdmin,
  verifyVendorEmail,
} from '../auth/sellers';
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, writeSessionCookie } from './account';
import { notify, sellerForVendor } from '../email/notify';
import { alertAdmin } from '../email/admin-alerts';
import { hideActivity, recentActivities, type ActivityItem } from '../catalog/admin';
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

  // Step 1 of business vendor sign-up: create the auth account only and send the email
  // verification link. No vendor row is created here; email verification alone grants no
  // vendor privileges. The owner completes Step 2 (business profile) after verifying.
  app.post('/api/vendor/register', async (c) => {
    try {
      const input = await c.req.json().catch(() => null);
      const result = await registerBusinessAccount(db(c.env), input);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      const verifyUrl = `${origin(c)}/verify-email?uid=${encodeURIComponent(result.userId)}&token=${encodeURIComponent(result.verifyToken)}`;
      const b = (input ?? {}) as Record<string, unknown>;
      await notify(c.env, String(b.email ?? ''), verifyEmailEmail({ name: result.ownerName, verifyUrl }));
      return c.json({ status: 'pending', step: 1 }, 201);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Step 2 of business vendor sign-up: complete the business profile for an already-verified
  // account. Creates the vendor (status pending) and notifies admin for review. No email is
  // re-requested — the same auth account is used across both steps.
  app.post('/api/vendor/business-profile', async (c) => {
    try {
      const dbc = db(c.env);
      const token = getCookie(c, SESSION_COOKIE);
      const me = token ? await currentUser(dbc, token) : null;
      if (!me) return c.json({ error: 'Sign in to complete your business profile.' }, 401);
      if (me.role !== 'business_vendor') return c.json({ error: 'Only business vendor accounts can do this.' }, 403);
      const input = await c.req.json().catch(() => null);
      const result = await completeBusinessProfile(dbc, me.id, input);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      const { rows: vr } = await dbc.execute({
        sql: `SELECT v.store_name, v.owner_name, v.location, v.whatsapp, bp.line_of_business
              FROM vendors v LEFT JOIN business_profiles bp ON bp.vendor_id = v.id
              WHERE v.id = ?`,
        args: [result.vendorId],
      });
      const v = vr[0];
      await alertAdmin(c.env, {
        kind: 'vendor',
        summary: String(v?.store_name ?? ''),
        lines: [
          ['Business', String(v?.store_name ?? '')],
          ['Owner', String(v?.owner_name ?? '')],
          ['Email', me.email],
          ['Location', String(v?.location ?? '')],
          ['Line of business', String(v?.line_of_business ?? '')],
          ['WhatsApp', String(v?.whatsapp ?? '')],
        ],
        reviewUrl: `${origin(c)}/admin?section=vendors`,
      });
      return c.json({ ok: true, status: 'pending' }, 201);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Confirms a vendor's email (Step 1). Email verification alone grants no vendor privileges;
  // the vendor row is created later in Step 2 (business profile), which is when the admin
  // alert fires. So verification only flips the email-verified flag here.
  app.post('/api/vendor/verify-email', async (c) => {
    try {
      const dbc = db(c.env);
      const body = (await c.req.json().catch(() => ({}))) as { uid?: string; token?: string };
      const result = await verifyVendorEmail(dbc, String(body.uid ?? ''), String(body.token ?? ''));
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true, step: 1 });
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
      const daysRaw = c.req.query('days');
      const days = daysRaw === '7' ? 7 : daysRaw === '30' ? 30 : 30;
      // Counts are the primary Overview content: always load them. The activity feed is a
      // secondary enhancement — if it fails (e.g. a pending migration such as the
      // activity_hidden table has not been applied yet), return an empty feed rather than
      // failing the whole Overview. This keeps the stats cards working while migrations
      // catch up.
      const counts = await overviewCounts(dbc);
      let activities: ActivityItem[] = [];
      try {
        activities = await recentActivities(dbc, 12, days);
      } catch {
        activities = [];
      }
      return c.json({ counts, activities });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Hides one activity entry from the Overview history. Removes only the history entry; the
  // underlying user, order, listing or report is never deleted.
  app.post('/api/admin/activities/:id/hide', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const result = await hideActivity(dbc, c.req.param('id'));
      if (!result.ok) return c.json({ error: 'Invalid activity.' }, result.status);
      return c.json({ ok: true });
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
