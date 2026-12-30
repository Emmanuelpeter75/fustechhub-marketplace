import type { Context, Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import type { Env } from '../env';
import { createDb } from '../db/client';
import type { DbLike } from '../catalog/queries';
import { currentUser } from '../auth/accounts';
import { SESSION_COOKIE } from './account';
import { requireAdmin, requireApprovedSeller } from '../auth/guard';
import { SELLER_LINK_DAYS, advanceOrder, createOrder, getOrderDetail, listAdminOrders, listBuyerOrders, openSellerOrder, renewSellerLink } from '../catalog/orders';
import { buyerPaidEmail, renewedLinkEmail, sellerOrderEmail } from '../email/order-templates';
import { notify } from '../email/notify';

const UNAVAILABLE = { error: 'The marketplace is unavailable right now. Please try again shortly.' };
const digits = (n: string) => n.replace(/\D/g, '');

function origin(c: Context<{ Bindings: Env }>) {
  return new URL(c.req.url).origin;
}

function expiresOn(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function registerOrderRoutes(app: Hono<{ Bindings: Env }>) {
  const db = (env: Env) => createDb(env) as unknown as DbLike;

  // A signed-in buyer taps "Order on WhatsApp". The order is recorded, the seller gets an email
  // with the private order link, and WhatsApp opens with the message filled in.
  app.post('/api/orders', async (c) => {
    try {
      const dbc = db(c.env);
      const token = getCookie(c, SESSION_COOKIE);
      const user = token ? await currentUser(dbc, token) : null;
      if (!user) return c.json({ error: 'Sign in with your FUSTECHHub account to place an order.' }, 401);
      const body = (await c.req.json().catch(() => ({}))) as { listingId?: string; buyerPhone?: string };
      const result = await createOrder(dbc, user.id, { listingId: String(body.listingId ?? ''), buyerPhone: String(body.buyerPhone ?? '') });
      if (!result.ok) return c.json({ error: result.message }, result.status);
      const o = result.order;

      const priceText = `₦${o.price.toLocaleString('en-US')}`;
      const lines = [
        `Hi ${o.sellerName}, I'd like to order from FUSTECHHub Marketplace.`,
        `Item: ${o.listingTitle} (${priceText})`,
        `Reference: ${o.reference}`,
        o.pickup ? `Pickup: ${o.pickup}` : null,
        'Is this still available?',
      ].filter(Boolean);
      const whatsappUrl = `https://wa.me/${digits(o.sellerWhatsapp)}?text=${encodeURIComponent(lines.join('\n'))}`;

      const orderUrl = `${origin(c)}/seller-order?ref=${encodeURIComponent(o.reference)}&token=${encodeURIComponent(o.token)}`;
      const expires = new Date(Date.now() + SELLER_LINK_DAYS * 24 * 60 * 60 * 1000).toISOString();
      await notify(c.env, o.sellerEmail, sellerOrderEmail({
        sellerName: o.sellerName, reference: o.reference, listingTitle: o.listingTitle, price: o.price,
        buyerName: o.buyerName || 'A FUSTECH student', buyerPhone: o.buyerPhone, pickup: o.pickup,
        stockWarning: o.stockWarning, orderUrl, expiresOn: expiresOn(expires), whatsappUrl,
      }));

      return c.json({ reference: o.reference, whatsappUrl, status: 'sent' }, 201);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // The seller's private order page. Works with the reference and the token from the email.
  app.get('/api/seller-order', async (c) => {
    try {
      const result = await openSellerOrder(db(c.env), c.req.query('ref') ?? '', c.req.query('token') ?? '');
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ order: result.order });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/seller-order/:step', async (c) => {
    try {
      const step = c.req.param('step');
      if (step !== 'mark-paid' && step !== 'handed-over') return c.json({ error: 'Unknown step.' }, 404);
      const dbc = db(c.env);
      const body = (await c.req.json().catch(() => ({}))) as { ref?: string; token?: string };
      const opened = await openSellerOrder(dbc, String(body.ref ?? ''), String(body.token ?? ''));
      if (!opened.ok) return c.json({ error: opened.message }, opened.status);
      const result = await advanceOrder(dbc, String(body.ref), step === 'mark-paid' ? 'paid' : 'handed_over', {});
      if (!result.ok) return c.json({ error: result.message }, result.status);
      if (step === 'mark-paid') {
        await notify(c.env, result.details.buyerEmail, buyerPaidEmail({
          buyerName: result.details.buyerName || 'there', reference: String(body.ref), listingTitle: result.details.listingTitle,
          listingType: result.details.listingType, pickup: result.details.pickup, accessLink: result.details.accessLink,
          ordersUrl: `${origin(c)}/orders`,
        }));
      }
      return c.json({ ok: true, status: step === 'mark-paid' ? (result.details.listingType === 'physical' ? 'marked_paid' : 'access_released') : 'handed_over' });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // The seller's link has expired. This emails the admin, who can renew the link or mark the order.
  app.post('/api/seller-order/request-link', async (c) => {
    try {
      const body = (await c.req.json().catch(() => ({}))) as { ref?: string };
      const ref = String(body.ref ?? '');
      if (!/^FTH-\d{4}-\d{4}$/.test(ref)) return c.json({ error: 'Enter the order reference from the email.' }, 400);
      if (c.env.ADMIN_NOTIFY_EMAIL) {
        await notify(c.env, c.env.ADMIN_NOTIFY_EMAIL, {
          subject: `Seller asked for a new link: ${ref}`,
          html: `<p>A seller asked for a new link for order ${ref}. Renew it from the admin Orders page.</p>`,
          text: `A seller asked for a new link for order ${ref}. Renew it from the admin Orders page.`,
        });
      }
      return c.json({ ok: true, message: 'Your request was sent. The FUSTECHHub team will send you a new link.' });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Buyers: their own orders, with the access link once the order is paid.
  app.get('/api/orders', async (c) => {
    try {
      const dbc = db(c.env);
      const token = getCookie(c, SESSION_COOKIE);
      const user = token ? await currentUser(dbc, token) : null;
      if (!user) return c.json({ error: 'Sign in to see your orders.' }, 401);
      c.header('cache-control', 'no-store');
      return c.json({ orders: await listBuyerOrders(dbc, user.id) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Order detail view for the buyer/seller dashboard. Scopes access to the viewer's own orders.
  app.get('/api/orders/:ref', async (c) => {
    try {
      const dbc = db(c.env);
      const token = getCookie(c, SESSION_COOKIE);
      const me = token ? await currentUser(dbc, token) : null;
      if (!me) return c.json({ error: 'Sign in to view this order.' }, 401);
      const role = me.role === 'admin' ? 'admin'
        : me.role === 'student_vendor' || me.role === 'business_vendor' ? 'seller'
        : 'buyer';
      const detail = await getOrderDetail(dbc, c.req.param('ref'), {
        role, userId: me.id, vendorId: me.vendor?.id,
      });
      if (!detail) return c.json({ error: 'Order not found.' }, 404);
      c.header('cache-control', 'no-store');
      return c.json({ order: detail });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Buyer confirms receipt of a delivered order -> completes it. Session-gated to buyers only.
  app.post('/api/orders/:ref/collect', async (c) => {
    try {
      const dbc = db(c.env);
      const token = getCookie(c, SESSION_COOKIE);
      const me = token ? await currentUser(dbc, token) : null;
      if (!me) return c.json({ error: 'Sign in to confirm collection.' }, 401);
      const ref = c.req.param('ref');
      // Only the buyer who placed this order may confirm collection. This is an ownership
      // check (not a role check), so a student seller who ordered as a buyer can confirm too,
      // while a seller can never confirm an order they are selling.
      const detail = await getOrderDetail(dbc, ref, { role: 'buyer', userId: me.id });
      if (!detail) return c.json({ error: 'Order not found.' }, 404);
      const result = await advanceOrder(dbc, ref, 'collected', { actorUserId: me.id });
      if (!result.ok) return c.json({ error: result.message }, result.status);
      return c.json({ ok: true, status: 'completed' });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Seller dashboard: mark an order as paid or delivered. Session-gated to the vendor.
  // Note: sellers cannot mark an order as collected — that is the buyer's action.
  app.post('/api/seller/orders/:ref/:step', async (c) => {
    try {
      const dbc = db(c.env);
      const seller = await requireApprovedSeller(c, dbc);
      if (!seller) return c.json({ error: 'Seller sign-in required.' }, 401);
      const ref = c.req.param('ref');
      const step = c.req.param('step');
      if (step !== 'mark-paid' && step !== 'handed-over') return c.json({ error: 'Unknown step.' }, 404);
      // Verify the order belongs to this vendor before advancing it.
      const detail = await getOrderDetail(dbc, ref, { role: 'seller', vendorId: seller.vendorId });
      if (!detail) return c.json({ error: 'Order not found.' }, 404);
      const result = await advanceOrder(
        dbc, ref,
        step === 'mark-paid' ? 'paid' : 'handed_over',
        { actorUserId: seller.userId },
      );
      if (!result.ok) return c.json({ error: result.message }, result.status);
      if (step === 'mark-paid') {
        await notify(c.env, result.details.buyerEmail, buyerPaidEmail({
          buyerName: result.details.buyerName || 'there', reference: ref, listingTitle: result.details.listingTitle,
          listingType: result.details.listingType, pickup: result.details.pickup, accessLink: result.details.accessLink,
          ordersUrl: `${origin(c)}/orders`,
        }));
      }
      return c.json({ ok: true, status: step === 'mark-paid' ? (result.details.listingType === 'physical' ? 'marked_paid' : 'access_released') : 'handed_over' });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Admin: the order list, marking paid or handed over, and renewing expired links.
  app.get('/api/admin/orders', async (c) => {
    try {
      const dbc = db(c.env);
      if (!(await requireAdmin(c, dbc))) return c.json({ error: 'Admin sign-in required.' }, 401);
      const v = c.req.query('view');
      const view = v === 'open' || v === 'expired' || v === 'paid' || v === 'all' ? v : 'open';
      return c.json({ orders: await listAdminOrders(dbc, view) });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  app.post('/api/admin/orders/:ref/:step', async (c) => {
    try {
      const dbc = db(c.env);
      const admin = await requireAdmin(c, dbc);
      if (!admin) return c.json({ error: 'Admin sign-in required.' }, 401);
      const ref = c.req.param('ref');
      const step = c.req.param('step');

      if (step === 'mark-paid' || step === 'handed-over' || step === 'mark-collected') {
        const result = await advanceOrder(
          dbc, ref,
          step === 'mark-paid' ? 'paid' : step === 'handed-over' ? 'handed_over' : 'collected',
          { adminId: admin.id },
        );
        if (!result.ok) return c.json({ error: result.message }, result.status);
        if (step === 'mark-paid') {
          await notify(c.env, result.details.buyerEmail, buyerPaidEmail({
            buyerName: result.details.buyerName || 'there', reference: ref, listingTitle: result.details.listingTitle,
            listingType: result.details.listingType, pickup: result.details.pickup, accessLink: result.details.accessLink,
            ordersUrl: `${origin(c)}/orders`,
          }));
        }
        return c.json({ ok: true });
      }

      if (step === 'renew-link') {
        const result = await renewSellerLink(dbc, ref, admin.id);
        if (!result.ok) return c.json({ error: result.message }, result.status);
        const orderUrl = `${origin(c)}/seller-order?ref=${encodeURIComponent(ref)}&token=${encodeURIComponent(result.token)}`;
        await notify(c.env, result.sellerEmail, renewedLinkEmail({
          sellerName: result.sellerName, reference: ref, listingTitle: result.listingTitle, orderUrl, expiresOn: expiresOn(result.expires),
        }));
        return c.json({ ok: true });
      }
      return c.json({ error: 'Unknown step.' }, 404);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });
}
