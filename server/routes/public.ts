import type { Hono } from 'hono';
import type { Env } from '../env';
import { createDb } from '../db/client';
import type { DbLike } from '../catalog/queries';
import { listPublicProducts } from '../catalog/queries';
import { photoUrl } from '../media/cloudinary';

const UNAVAILABLE = { error: 'The marketplace is unavailable right now. Please try again shortly.' };

// Origins allowed to read this public feed cross-origin.
const ALLOWED_ORIGINS = ['https://fustechhub.com.ng', 'https://fustechhub.enovoxtech.workers.dev'];

export interface PublicProductBody {
  id: string;
  title: string;
  type: string;
  price: number;
  image_url: string;
  url: string;
}

// Builds the JSON body for the public product feed. Extracted so it can be tested directly
// against a database, without standing up the full route. Only the public fields are returned.
export async function publicProductsBody(
  db: DbLike,
  origin: string,
  cloud: string | undefined,
): Promise<{ products: PublicProductBody[] }> {
  const products = await listPublicProducts(db);
  return {
    products: products.map((p) => ({
      id: p.id,
      title: p.title,
      type: p.type,
      price: p.price,
      image_url: p.imagePath
        ? (p.imagePath.startsWith('http') || !cloud ? p.imagePath : photoUrl(cloud, p.imagePath))
        : '',
      url: `${origin}/listing/${p.id}`,
    })),
  };
}

// CORS headers. The Origin header is echoed only when it is one of the allowed origins, so the
// feed stays open to read but is not exposed to arbitrary cross-origin pages.
export function corsHeaders(c: { req: { header: (n: string) => string | undefined } }): Record<string, string> {
  const headers: Record<string, string> = {
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers': 'Content-Type',
    'access-control-max-age': '600',
  };
  const origin = c.req.header('origin');
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    headers['access-control-allow-origin'] = origin;
    headers['vary'] = 'Origin';
  }
  return headers;
}

function applyHeaders(c: { header: (k: string, v: string) => void }, headers: Record<string, string>) {
  for (const [k, v] of Object.entries(headers)) c.header(k, v);
}

export function registerPublicRoutes(app: Hono<{ Bindings: Env }>) {
  const db = (env: Env) => createDb(env) as unknown as DbLike;

  // GET /api/public/products — a read-only feed of up to 8 published products with an image,
  // for FUSTECHHub to fetch. Caches for ~10 minutes. Never returns seller contact details,
  // private data or downloadable files.
  app.get('/api/public/products', async (c) => {
    try {
      const origin = new URL(c.req.url).origin;
      const body = await publicProductsBody(db(c.env), origin, c.env.CLOUDINARY_CLOUD_NAME);

      applyHeaders(c, corsHeaders(c));
      c.header('cache-control', 'public, max-age=600, s-maxage=600');

      return c.json(body);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Preflight for cross-origin requests.
  app.options('/api/public/products', async (c) => {
    return new Response(null, { status: 204, headers: corsHeaders(c) });
  });

  // GET /api/config — non-secret site configuration used by pages (e.g. the Contact page
  // support channels). Returns clearly identifiable placeholders when unset so the page
  // can still render; never exposes secrets.
  app.get('/api/config', async (c) => {
    const whatsapp = (c.env.SUPPORT_WHATSAPP ?? '').trim();
    const email = (c.env.SUPPORT_EMAIL ?? '').trim();
    return c.json({
      supportWhatsapp: whatsapp || null,
      supportEmail: email || null,
    });
  });
}
