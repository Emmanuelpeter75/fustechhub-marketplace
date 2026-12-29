import type { Hono } from 'hono';
import type { Env } from '../env';
import { createDb } from '../db/client';
import type { DbLike } from '../catalog/queries';
import { requireAdmin } from '../auth/guard';
import { notify, sellerForListing } from '../email/notify';
import { listingDecisionEmail } from '../email/templates';
import {
  LISTING_ACTIONS,
  LISTING_VIEWS,
  applyListingAction,
  categoriesWithCounts,
  listAdminListings,
  moveFeatured,
  type ListingAction,
  type ListingView,
} from '../catalog/admin';

const UNAVAILABLE = { error: 'The marketplace is unavailable right now. Please try again shortly.' };

export function registerAdminRoutes(app: Hono<{ Bindings: Env }>) {
  const db = (env: Env) => createDb(env) as unknown as DbLike;

  app.get('/api/admin/listings', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const view = (LISTING_VIEWS as readonly string[]).includes(c.req.query('view') ?? '') ? (c.req.query('view') as ListingView) : 'pending';
      const cat = c.req.query('category');
      const category = cat && /^[a-z-]{1,40}$/.test(cat) ? cat : null;
      return c.json({ listings: await listAdminListings(dbc, view, category) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.get('/api/admin/categories', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      return c.json({ categories: await categoriesWithCounts(dbc) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/listings/:id/action', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const body = (await c.req.json().catch(() => ({}))) as { action?: string; reason?: string };
      if (!(LISTING_ACTIONS as readonly string[]).includes(body.action ?? '')) return c.json({ error: 'Unknown action.' }, 400);
      const result = await applyListingAction(dbc, admin.id, c.req.param('id'), body.action as ListingAction, body.reason);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      if (body.action === 'approve' || body.action === 'reject') {
        const seller = await sellerForListing(dbc, c.req.param('id'));
        if (seller) {
          await notify(c.env, seller.email, listingDecisionEmail({ title: seller.title, approved: body.action === 'approve', reason: body.reason }));
        }
      }
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/listings/:id/move', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const body = (await c.req.json().catch(() => ({}))) as { direction?: number };
      if (body.direction !== -1 && body.direction !== 1) return c.json({ error: 'Direction must be up or down.' }, 400);
      const result = await moveFeatured(dbc, admin.id, c.req.param('id'), body.direction);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });
}
