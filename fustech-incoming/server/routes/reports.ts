import type { Hono } from 'hono';
import type { Env } from '../env';
import { createDb } from '../db/client';
import type { DbLike } from '../catalog/queries';
import { requireAdmin, requireApprovedSeller } from '../auth/guard';
import { currentUser } from '../auth/accounts';
import { getCookie } from 'hono/cookie';
import { SESSION_COOKIE } from './account';
import { actionReport, createReport, listReports, listSellerOrders, warnReport } from '../catalog/reports';
import { notify } from '../email/notify';

const UNAVAILABLE = { error: 'The marketplace is unavailable right now. Please try again shortly.' };

export function registerReportRoutes(app: Hono<{ Bindings: Env }>) {
  const db = (env: Env) => createDb(env) as unknown as DbLike;

  // Buyers: report a product. Must be signed in.
  app.post('/api/listings/:id/report', async (c) => {
    try {
      const dbc = db(c.env);
      const token = getCookie(c, SESSION_COOKIE);
      const user = token ? await currentUser(dbc, token) : null;
      if (!user) return c.json({ error: 'Sign in to report a product.' }, 401);
      const body = (await c.req.json().catch(() => ({}))) as { reason?: unknown; details?: unknown };
      const result = await createReport(dbc, user.id, c.req.param('id'), body);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true }, 201);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Admins: read and act on reports. Buyers never see these.
  app.get('/api/admin/reports', async (c) => {
    try {
      const dbc = db(c.env);
      if (!(await requireAdmin(c, dbc))) return c.json({ error: 'Admin sign-in required.' }, 401);
      const s = c.req.query('status');
      const status = s === 'dismissed' || s === 'actioned' ? s : 'open';
      return c.json({ reports: await listReports(dbc, status) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/reports/:id/action', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const body = (await c.req.json().catch(() => ({}))) as { action?: string; note?: string };
      if (body.action === 'warn') {
        const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : null;
        const result = await warnReport(dbc, admin.id, c.req.param('id'), note, notify, c.env);
        if (!result.ok) return c.json({ error: result.message }, result.status);
        return c.json({ ok: true, emailSent: result.emailSent });
      }
      if (body.action !== 'dismiss' && body.action !== 'hide') return c.json({ error: 'Choose dismiss, warn or hide.' }, 400);
      const result = await actionReport(dbc, admin.id, c.req.param('id'), body.action);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Sellers: their orders, shown on the dashboard.
  app.get('/api/seller/orders', async (c) => {
    try {
      const dbc = db(c.env);
      const seller = await requireApprovedSeller(c, dbc);
      if (!seller) return c.json({ error: 'Only approved sellers can do this.' }, 403);
      return c.json({ orders: await listSellerOrders(dbc, seller.vendorId) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });
}
