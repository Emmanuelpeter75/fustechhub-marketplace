import type { Hono } from 'hono';
import type { Env } from '../env';
import { createDb } from '../db/client';
import {
  listPublicVendors,
  getPublicListing,
  getPublicVendor,
  listCategories,
  listFeatured,
  listPublicListings,
  parseListingFilters,
  type DbLike,
} from '../catalog/queries';

// Public read-only API for the homepage, shop, listing and storefront pages.
// Responses are cached briefly at the edge. Errors never include database details.
import { photoUrl } from '../media/cloudinary';
const CACHE = 'public, max-age=60';

// Turns stored photo ids into full image addresses for the browser.
function withPhotos<T extends { imagePaths: string[] }>(item: T, cloud: string | undefined): T {
  // Full addresses are kept as they are. Older photos stored only an id, which needs the cloud name.
  return {
    ...item,
    imagePaths: item.imagePaths.map((p) => (p.startsWith('http') || !cloud ? p : photoUrl(cloud, p))),
  };
}
const UNAVAILABLE = { error: 'The marketplace is unavailable right now. Please try again shortly.' };

export function registerCatalogRoutes(app: Hono<{ Bindings: Env }>) {
  const db = (env: Env) => createDb(env) as unknown as DbLike;

  app.get('/api/categories', async (c) => {
    try {
      const categories = await listCategories(db(c.env));
      c.header('cache-control', CACHE);
      return c.json({ categories });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.get('/api/listings', async (c) => {
    try {
      const filters = parseListingFilters(c.req.query());
      const listings = await listPublicListings(db(c.env), filters);
      c.header('cache-control', CACHE);
      return c.json({ listings: listings.map((l) => withPhotos(l, c.env.CLOUDINARY_CLOUD_NAME)) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Registered before /api/listings/:id so "featured" is not read as an id.
  app.get('/api/listings/featured', async (c) => {
    try {
      const limit = Number(c.req.query('limit')) || 100;
      const listings = await listFeatured(db(c.env), limit);
      c.header('cache-control', CACHE);
      return c.json({ listings: listings.map((l) => withPhotos(l, c.env.CLOUDINARY_CLOUD_NAME)) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.get('/api/listings/:id', async (c) => {
    const id = c.req.param('id');
    if (!/^[a-zA-Z0-9-]{1,80}$/.test(id)) return c.json({ error: 'Not found' }, 404);
    try {
      const listing = await getPublicListing(db(c.env), id);
      if (!listing) return c.json({ error: 'Not found' }, 404);
      c.header('cache-control', CACHE);
      return c.json({ listing: withPhotos(listing, c.env.CLOUDINARY_CLOUD_NAME) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.get('/api/vendors', async (c) => {
    try {
      const kind = c.req.query('kind') === 'student' || c.req.query('kind') === 'business' ? (c.req.query('kind') as 'student' | 'business') : 'all';
      const vendors = await listPublicVendors(db(c.env), kind);
      c.header('cache-control', CACHE);
      return c.json({ vendors });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.get('/api/vendors/:slug', async (c) => {
    const slug = c.req.param('slug');
    if (!/^[a-z0-9-]{1,80}$/.test(slug)) return c.json({ error: 'Not found' }, 404);
    try {
      const vendor = await getPublicVendor(db(c.env), slug);
      if (!vendor) return c.json({ error: 'Not found' }, 404);
      c.header('cache-control', CACHE);
      return c.json({ vendor: { ...vendor, listings: vendor.listings.map((l) => withPhotos(l, c.env.CLOUDINARY_CLOUD_NAME)) } });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });
}
