import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Env } from './env';
import { AuthStepError } from './auth/errors';
import { ALLOWED_REDIRECT_URIS, completeLogin, startLogin, type OAuthConfig, type PendingLogin } from './auth/oauth';
import { AccountError, SESSION_LIFETIME_MS, createSession, signOut, upsertFustechStudent } from './auth/accounts';
import { seal, unseal } from './lib/seal';
import { createDb } from './db/client';
import type { DbLike } from './catalog/queries';
import { registerCatalogRoutes } from './routes/catalog';
import { registerAccountRoutes, SESSION_COOKIE, writeSessionCookie } from './routes/account';
import { registerSellerRoutes } from './routes/sellers';
import { registerAdminRoutes } from './routes/admin';
import { registerListingRoutes } from './routes/listings';
import { registerOrderRoutes } from './routes/orders';
import { registerReportRoutes } from './routes/reports';
import { registerPublicRoutes } from './routes/public';
import { alertAdmin } from './email/admin-alerts';

const PENDING_COOKIE = 'fth_oauth';

export const app = new Hono<{ Bindings: Env }>();

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
body{font-family:system-ui,sans-serif;max-width:560px;margin:48px auto;padding:0 20px;color:#1B1B1E}
a{color:#295BFF}
.step{font-size:13px;color:#666;font-family:ui-monospace,monospace}
</style></head>
<body>${body}</body></html>`;
}

function errorPage(step: string, message: string, status: 400 | 500 = 400) {
  // The step is shown so the exact failure point is visible to the user and easy to report
  // back — it distinguishes a missing cookie, a bad redirect, a state mismatch, etc.
  const html = page(
    'Sign-in failed',
    `<h1>Sign-in failed</h1><p>${esc(message)}</p><p class="step">Step: ${esc(step)}</p><p><a href="/login">Back to sign in</a></p>`,
  );
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

function isSecure(url: string): boolean {
  return new URL(url).protocol === 'https:';
}

function oauthConfig(env: Env): OAuthConfig {
  return { base: env.OAUTH_ISSUER_BASE, clientId: env.OAUTH_CLIENT_ID };
}

// FUSTECHHub sign-in. Only the identity (name, email, FUSTECHHub id) is used. Tokens are not stored.
// A ?role=seller query marks a student-seller sign-in: the callback sends them to /student/register.
app.get('/auth/login', async (c) => {
  const redirectUri = `${new URL(c.req.url).origin}/auth/callback`;
  if (!ALLOWED_REDIRECT_URIS.includes(redirectUri)) {
    return c.text('This host is not an allowed redirect origin.', 400);
  }
  const role = c.req.query('role') === 'seller' ? 'seller' : undefined;
  const { url, pending } = await startLogin(oauthConfig(c.env), redirectUri, role);
  setCookie(c, PENDING_COOKIE, await seal(pending, c.env.SESSION_SECRET), {
    httpOnly: true,
    sameSite: 'Lax',
    secure: isSecure(c.req.url),
    // Root path: the cookie is then sent on every path, including /auth/callback, with no
    // path-matching ambiguity. It is short-lived and httpOnly, so scoping to / is safe.
    path: '/',
    // Generous window: a sign-in can involve several provider steps and the callback may
    // arrive well after the authorize redirect. 30 minutes avoids "the sign-in attempt
    // expired" on slow or repeated flows, while still bounding the stale-callback window.
    maxAge: 1800,
  });
  return c.redirect(url, 302);
});

app.get('/auth/callback', async (c) => {
  const raw = getCookie(c, PENDING_COOKIE);
  deleteCookie(c, PENDING_COOKIE, { path: '/' });

  // Distinguish the failure modes so the exact problem is visible (the step is shown on the
  // error page and logged for `npx wrangler tail`). A missing cookie and a cookie that fails
  // to unseal (e.g. SESSION_SECRET mismatch) previously both read as a generic "expired".
  if (!raw) {
    console.warn('[auth/callback] No pending-login cookie present on the callback.');
    return errorPage('no_pending_cookie', 'The sign-in attempt could not be found. Please try signing in again.');
  }
  const pending = await unseal<PendingLogin>(raw, c.env.SESSION_SECRET);
  if (!pending) {
    console.warn('[auth/callback] Pending-login cookie present but could not be verified (SESSION_SECRET mismatch or corrupted cookie).');
    return errorPage('bad_pending_cookie', 'The sign-in session could not be verified. Please try signing in again.');
  }
  if (!ALLOWED_REDIRECT_URIS.includes(pending.redirectUri)) {
    console.warn('[auth/callback] Redirect URI not allowed:', pending.redirectUri);
    return errorPage('redirect_uri', 'The redirect address is not allowed.');
  }

  const providerError = c.req.query('error');
  if (providerError) {
    const description = c.req.query('error_description');
    return errorPage('authorize', `${providerError}${description ? `: ${description}` : ''}`);
  }

  try {
    const identity = await completeLogin(oauthConfig(c.env), pending, {
      code: c.req.query('code'),
      state: c.req.query('state'),
    });
    if (!identity.email) return errorPage('profile', 'FUSTECHHub did not return your email address.');

    const db = createDb(c.env) as unknown as DbLike;
    const existing = await db.execute({ sql: 'SELECT id FROM users WHERE fustech_sub = ?', args: [identity.sub] });
    const userId = await upsertFustechStudent(db, {
      sub: identity.sub,
      email: identity.email,
      name: identity.name ?? '',
    });
    if (existing.rows.length === 0) {
      await alertAdmin(c.env, {
        kind: 'account',
        summary: identity.name || identity.email,
        lines: [['Name', identity.name || '-'], ['Email', identity.email], ['Type', 'FUSTECH student (buyer account)']],
        reviewUrl: `${new URL(c.req.url).origin}/admin`,
      });
    }
    const { token } = await createSession(db, userId, SESSION_LIFETIME_MS);
    writeSessionCookie(c, token);
    // Student-seller sign-ins go straight to registration; normal buyers to the homepage.
    return c.redirect(pending.role === 'seller' ? '/student/register' : '/account', 302);
  } catch (err) {
    if (err instanceof AuthStepError) return errorPage(err.step, err.message);
    if (err instanceof AccountError) return errorPage('account', err.message);
    return errorPage('unexpected', 'We could not finish sign-in. Please try again.', 500);
  }
});

app.get('/auth/logout', async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  try {
    if (token) await signOut(createDb(c.env) as unknown as DbLike, token);
  } catch {
    // Still clear the cookie in the browser.
  }
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.redirect('/', 302);
});

registerCatalogRoutes(app);
registerAccountRoutes(app);
registerSellerRoutes(app);
registerAdminRoutes(app);
registerListingRoutes(app);
registerOrderRoutes(app);
registerReportRoutes(app);
registerPublicRoutes(app);

// Confirms the server can reach the Turso database and that migrations have run.
// Returns no secrets and no database details.
app.get('/api/db-check', async (c) => {
  try {
    const db = createDb(c.env);
    const result = await db.execute('SELECT COUNT(*) AS n FROM schema_migrations');
    return c.json({ ok: true, migrations: Number(result.rows[0].n) });
  } catch {
    return c.json(
      {
        ok: false,
        step: 'connect',
        message: 'Could not read the database. Check TURSO_DATABASE_URL and TURSO_AUTH_TOKEN, then run pnpm db:migrate.',
      },
      500,
    );
  }
});
