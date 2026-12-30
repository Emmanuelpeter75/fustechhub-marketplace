import type { Hono } from 'hono';
import type { Env } from '../env';
import { createDb } from '../db/client';
import type { DbLike } from '../catalog/queries';
import { requireAdmin, requireApprovedSeller } from '../auth/guard';
import { addLocation, editLocation, listLocations, removeLocation, setLocationActive } from '../catalog/locations';
import { createListing, deleteListing, getSellerListing, listSellerListings, updateListing } from '../catalog/listings';
import { getSellerProfile, updateSellerProfile } from '../catalog/profile';
import { notify } from '../email/notify';
import { verifyEmailEmail } from '../email/templates';
import { MediaError, photoProblem, uploadPhoto } from '../media/cloudinary';
import { alertAdmin } from '../email/admin-alerts';

const UNAVAILABLE = { error: 'The marketplace is unavailable right now. Please try again shortly.' };

export function registerListingRoutes(app: Hono<{ Bindings: Env }>) {
  const db = (env: Env) => createDb(env) as unknown as DbLike;

  // Sellers: pickup locations to choose from, and their own listings.
  app.get('/api/seller/pickup-locations', async (c) => {
    try {
      const dbc = db(c.env);
      const seller = await requireApprovedSeller(c, dbc);
      if (!seller) return c.json({ error: 'Only approved sellers can do this.' }, 403);
      return c.json({ locations: await listLocations(dbc, true) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.get('/api/seller/listings', async (c) => {
    try {
      const dbc = db(c.env);
      const seller = await requireApprovedSeller(c, dbc);
      if (!seller) return c.json({ error: 'Only approved sellers can do this.' }, 403);
      return c.json({ listings: await listSellerListings(dbc, seller.vendorId) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // One photo per request. The server checks it, uploads it to Cloudinary, and records it for this seller.
  app.post('/api/seller/photos', async (c) => {
    try {
      const dbc = db(c.env);
      const seller = await requireApprovedSeller(c, dbc);
      if (!seller) return c.json({ error: 'Only approved sellers can do this.' }, 403);
      const body = await c.req.parseBody();
      const file = body.file;
      if (!(file instanceof File)) return c.json({ error: 'Choose a photo to upload.' }, 400);
      const problem = photoProblem(file.type, file.size);
      if (problem) return c.json({ error: problem }, 400);
      const uploaded = await uploadPhoto(c.env, file, 'fustechhub/listings');
      const id = crypto.randomUUID();
      // The full address is stored, so photos display without any extra configuration.
      await dbc.execute({
        sql: 'INSERT INTO storage_objects (id, storage_path, mime_type, bytes, uploaded_by) VALUES (?, ?, ?, ?, ?)',
        args: [id, uploaded.url, file.type, uploaded.bytes, seller.userId],
      });
      return c.json({ id, url: uploaded.url }, 201);
    } catch (err: unknown) {
      if (err instanceof MediaError) return c.json({ error: err.message }, 400);
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/seller/listings', async (c) => {
    try {
      const dbc = db(c.env);
      const seller = await requireApprovedSeller(c, dbc);
      if (!seller) return c.json({ error: 'Only approved sellers can do this.' }, 403);
      const input = await c.req.json().catch(() => null);
      const result = await createListing(dbc, { vendorId: seller.vendorId, kind: seller.kind, userId: seller.userId }, input);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      const { rows: vr } = await dbc.execute({ sql: 'SELECT store_name FROM vendors WHERE id = ?', args: [seller.vendorId] });
      const b = (input ?? {}) as Record<string, unknown>;
      await alertAdmin(c.env, {
        kind: 'listing',
        summary: String(b.title ?? ''),
        lines: [['Product', String(b.title ?? '')], ['Seller', String(vr[0]?.store_name ?? '')], ['Type', String(b.type ?? '')], ['Price', `₦${String(b.price ?? '')}`]],
        reviewUrl: `${new URL(c.req.url).origin}/admin?section=products`,
      });
      return c.json({ id: result.id, status: 'pending' }, 201);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // One of the seller's own listings, with enough detail to pre-fill the edit form.
  app.get('/api/seller/listings/:id', async (c) => {
    try {
      const dbc = db(c.env);
      const seller = await requireApprovedSeller(c, dbc);
      if (!seller) return c.json({ error: 'Only approved sellers can do this.' }, 403);
      const listing = await getSellerListing(dbc, seller.vendorId, c.req.param('id'));
      if (!listing) return c.json({ error: 'Listing not found.' }, 404);
      return c.json({ listing });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Editing a product returns it to Pending Approval and notifies admin, just like a new
  // submission. The updated product is not publicly visible until approved again.
  app.post('/api/seller/listings/:id', async (c) => {
    try {
      const dbc = db(c.env);
      const seller = await requireApprovedSeller(c, dbc);
      if (!seller) return c.json({ error: 'Only approved sellers can do this.' }, 403);
      const input = await c.req.json().catch(() => null);
      const result = await updateListing(dbc, { vendorId: seller.vendorId, kind: seller.kind, userId: seller.userId }, c.req.param('id'), input);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      const { rows: vr } = await dbc.execute({ sql: 'SELECT store_name FROM vendors WHERE id = ?', args: [seller.vendorId] });
      const b = (input ?? {}) as Record<string, unknown>;
      await alertAdmin(c.env, {
        kind: 'listing',
        summary: `Updated: ${String(b.title ?? '')}`,
        lines: [['Product', String(b.title ?? '')], ['Seller', String(vr[0]?.store_name ?? '')], ['Type', String(b.type ?? '')], ['Price', `₦${String(b.price ?? '')}`], ['Note', 'Returned to review after seller edit']],
        reviewUrl: `${new URL(c.req.url).origin}/admin?section=products`,
      });
      return c.json({ ok: true, status: 'pending' });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Delete a product (soft delete). Removed from the marketplace; order history is kept.
  app.delete('/api/seller/listings/:id', async (c) => {
    try {
      const dbc = db(c.env);
      const seller = await requireApprovedSeller(c, dbc);
      if (!seller) return c.json({ error: 'Only approved sellers can do this.' }, 403);
      const result = await deleteListing(dbc, { vendorId: seller.vendorId }, c.req.param('id'));
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // The seller's own store details: name, WhatsApp, description, and (for business vendors)
  // location, line of business, and sign-in email.
  app.get('/api/seller/profile', async (c) => {
    try {
      const dbc = db(c.env);
      const seller = await requireApprovedSeller(c, dbc);
      if (!seller) return c.json({ error: 'Only approved sellers can do this.' }, 403);
      const profile = await getSellerProfile(dbc, seller.vendorId, seller.userId);
      if (!profile) return c.json({ error: 'Profile not found.' }, 404);
      return c.json({ profile });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/seller/profile', async (c) => {
    try {
      const dbc = db(c.env);
      const seller = await requireApprovedSeller(c, dbc);
      if (!seller) return c.json({ error: 'Only approved sellers can do this.' }, 403);
      const input = await c.req.json().catch(() => null);
      const origin = new URL(c.req.url).origin;
      const result = await updateSellerProfile(
        dbc,
        seller.vendorId,
        seller.userId,
        seller.kind,
        input,
        async (email, verifyUrl) => {
          const { rows } = await dbc.execute({ sql: 'SELECT store_name FROM vendors WHERE id = ?', args: [seller.vendorId] });
          await notify(c.env, email, verifyEmailEmail({ name: String(rows[0]?.store_name ?? 'there'), verifyUrl }));
        },
        (userId, token) => `${origin}/verify-email?uid=${encodeURIComponent(userId)}&token=${encodeURIComponent(token)}`,
      );
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true, emailChangeRequested: result.emailChangeRequested });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Admins: manage the pickup locations list.
  app.get('/api/admin/pickup-locations', async (c) => {
    try {
      const dbc = db(c.env);
      if (!(await requireAdmin(c, dbc))) return c.json({ error: 'Admin sign-in required.' }, 401);
      return c.json({ locations: await listLocations(dbc, false) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/pickup-locations', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const input = await c.req.json().catch(() => null);
      const result = await addLocation(dbc, admin.id, input);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ id: result.id }, 201);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/pickup-locations/:id/active', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const body = (await c.req.json().catch(() => ({}))) as { active?: boolean };
      if (typeof body.active !== 'boolean') return c.json({ error: 'Say whether the location is on or off.' }, 400);
      const result = await setLocationActive(dbc, admin.id, c.req.param('id'), body.active);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/pickup-locations/:id/edit', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const input = await c.req.json().catch(() => null);
      const result = await editLocation(dbc, admin.id, c.req.param('id'), input);
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/pickup-locations/:id/remove', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const result = await removeLocation(dbc, admin.id, c.req.param('id'));
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });
}
