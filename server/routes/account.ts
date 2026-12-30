import type { Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Env } from '../env';
import { createDb } from '../db/client';
import type { DbLike } from '../catalog/queries';
import { AccountError, SESSION_LIFETIME_MS, applyAsStudentSeller, createSession, currentUser, signOut, upsertFustechStudent } from '../auth/accounts';
import { alertAdmin } from '../email/admin-alerts';

export const SESSION_COOKIE = 'fth_auth';
export const SESSION_MAX_AGE_SECONDS = Math.floor(SESSION_LIFETIME_MS / 1000);

export function writeSessionCookie(c: Context<{ Bindings: Env }>, token: string, maxAgeSeconds = SESSION_MAX_AGE_SECONDS) {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: new URL(c.req.url).protocol === 'https:',
    path: '/',
    maxAge: maxAgeSeconds,
  });
}

const UNAVAILABLE = { error: 'The marketplace is unavailable right now. Please try again shortly.' };

export function registerAccountRoutes(app: Hono<{ Bindings: Env }>) {
  const db = (env: Env) => createDb(env) as unknown as DbLike;

  // Who is signed in. Returns { user: null } when nobody is.
  app.get('/api/me', async (c) => {
    try {
      const token = getCookie(c, SESSION_COOKIE);
      const user = token ? await currentUser(db(c.env), token) : null;
      c.header('cache-control', 'no-store');
      return c.json({ user });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/auth/logout', async (c) => {
    try {
      const token = getCookie(c, SESSION_COOKIE);
      if (token) await signOut(db(c.env), token);
      deleteCookie(c, SESSION_COOKIE, { path: '/' });
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Client-side OAuth callback. The browser exchanges the code at the Supabase
  // token endpoint (PKCE flow), then posts the resulting identity here. This
  // route creates/updates the user, creates a session, and sets the session cookie.
  app.post('/api/auth/oauth-callback', async (c) => {
    try {
      const body = (await c.req.json().catch(() => null)) as
        | { sub?: string; email?: string; name?: string; agreed?: boolean; role?: 'seller' }
        | null;
      if (!body || !body.sub || !body.email) {
        return c.json({ error: 'Missing required identity fields.' }, 400);
      }

      const dbc = db(c.env);
      const existing = await dbc.execute({ sql: 'SELECT id FROM users WHERE fustech_sub = ?', args: [body.sub] });

      const userId = await upsertFustechStudent(dbc, {
        sub: body.sub,
        email: body.email,
        name: body.name ?? '',
        agreed: body.agreed,
      });

      if (existing.rows.length === 0) {
        await alertAdmin(c.env, {
          kind: 'account',
          summary: body.name || body.email,
          lines: [
            ['Name', body.name || '-'],
            ['Email', body.email],
            ['Type', 'FUSTECH student (buyer account)'],
          ],
          reviewUrl: `${new URL(c.req.url).origin}/admin`,
        });
      }

      const { token } = await createSession(dbc, userId, SESSION_LIFETIME_MS);
      writeSessionCookie(c, token);
      return c.json({ ok: true });
    } catch (err) {
      if (err instanceof AccountError) return c.json({ error: err.message }, 403);
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Student seller application. Requires a signed-in FUSTECH student. The admin approves it before listing.
  app.post('/api/seller/student-application', async (c) => {
    try {
      const token = getCookie(c, SESSION_COOKIE);
      const user = token ? await currentUser(db(c.env), token) : null;
      if (!user) return c.json({ error: 'Please sign in first.' }, 401);
      const input = await c.req.json().catch(() => null);
      const result = await applyAsStudentSeller(db(c.env), user.id, input);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      const body = (input ?? {}) as { businessName?: string; whatsapp?: string };
      await alertAdmin(c.env, {
        kind: 'seller',
        summary: String(body.businessName ?? result.slug),
        lines: [['Store', String(body.businessName ?? '')], ['Owner', user.name || user.email], ['Email', user.email], ['WhatsApp', String(body.whatsapp ?? '')]],
        reviewUrl: `${new URL(c.req.url).origin}/admin?section=applications`,
      });
      return c.json({ status: 'pending' }, 201);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });
}
