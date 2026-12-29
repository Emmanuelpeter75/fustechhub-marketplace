import { esc } from './templates';

// Email wording is a draft for review. Every value is escaped before it goes into HTML.
const LOGO_URL = 'https://market.fustechhub.com.ng/logo.png';

function shell(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#EEF1F6;font-family:Arial,sans-serif;color:#1B1B1E">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#0E1726;color:#fff;padding:18px 20px;border-radius:12px 12px 0 0;display:flex;align-items:center;gap:10px">
<img src="${LOGO_URL}" width="28" height="28" alt="" style="border-radius:6px;display:block" />
<span style="font-weight:600;font-size:15px">FUSTECHHub Marketplace</span>
</div>
<div style="background:#fff;border:1px solid #C4C6CF;border-top:3px solid #295BFF;border-radius:0 0 16px 16px;padding:24px">
<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>${body}
</div>
<p style="font-size:12px;color:#44474E;margin-top:16px">FUSTECHHub does not process payments. Orders are arranged directly between buyer and seller.</p>
</div></body></html>`;
}

const button = (url: string, label: string) =>
  `<p><a href="${esc(url)}" style="display:inline-block;background:#295BFF;color:#fff;padding:12px 18px;border-radius:12px;text-decoration:none;font-weight:600">${esc(label)}</a></p>`;

export function sellerOrderEmail(d: {
  sellerName: string; reference: string; listingTitle: string; price: number; buyerName: string; buyerPhone: string;
  pickup: string | null; stockWarning: boolean; orderUrl: string; expiresOn: string; whatsappUrl: string;
}) {
  const price = `₦${d.price.toLocaleString('en-US')}`;
  const warn = d.stockWarning ? `<p style="color:#BA1A1A"><strong>Stock warning:</strong> this item may be out of stock. Check before you confirm.</p>` : '';
  const pickup = d.pickup ? `<p><strong>Pickup:</strong> ${esc(d.pickup)}</p>` : '';
  return {
    subject: `New order ${d.reference}: ${d.listingTitle}`,
    html: shell('New order placed', `<p>Hi ${esc(d.sellerName)}, a buyer has placed an order.</p>
      <p><strong>Item:</strong> ${esc(d.listingTitle)} (${esc(price)})<br><strong>Buyer:</strong> ${esc(d.buyerName)}, ${esc(d.buyerPhone)}<br><strong>Reference:</strong> ${esc(d.reference)}</p>
      ${pickup}${warn}
      <p>Open the order to mark it as paid once you have received payment. This link works until ${esc(d.expiresOn)}.</p>
      ${button(d.orderUrl, 'Open order')}
      ${button(d.whatsappUrl, 'Message buyer on WhatsApp')}`),
    text: `New order ${d.reference}: ${d.listingTitle} (${price}). Buyer: ${d.buyerName}, ${d.buyerPhone}.${d.pickup ? ` Pickup: ${d.pickup}.` : ''}${d.stockWarning ? ' Stock warning: check before confirming.' : ''}\nOpen the order: ${d.orderUrl}\nThe link works until ${d.expiresOn}.`,
  };
}

export function buyerPaidEmail(d: { buyerName: string; reference: string; listingTitle: string; listingType: string; pickup: string | null; accessLink: string | null; ordersUrl: string }) {
  const digital = d.listingType === 'digital' || d.listingType === 'course';
  const access = d.accessLink ? `<p><strong>Your access link:</strong> <a href="${esc(d.accessLink)}">${esc(d.accessLink)}</a></p>` : '';
  const pickup = d.pickup ? `<p><strong>Pickup:</strong> ${esc(d.pickup)}. The seller will confirm when it's ready.</p>` : '';
  const intro = digital
    ? 'the seller has confirmed your payment and your access link is ready.'
    : 'the seller has marked your order as paid.';
  return {
    subject: `Your order ${d.reference} is ready`,
    html: shell('Your order is ready', `<p>Hi ${esc(d.buyerName)}, ${intro}</p>
      <p><strong>Item:</strong> ${esc(d.listingTitle)}<br><strong>Reference:</strong> ${esc(d.reference)}</p>${pickup}${access}
      ${button(d.ordersUrl, 'View my orders')}`),
    text: `Your order ${d.reference} for ${d.listingTitle} is ready.${d.pickup ? ` Pickup: ${d.pickup}.` : ''}${d.accessLink ? ` Access link: ${d.accessLink}` : ''}\nMy orders: ${d.ordersUrl}`,
  };
}

export function renewedLinkEmail(d: { sellerName: string; reference: string; listingTitle: string; orderUrl: string; expiresOn: string }) {
  return {
    subject: `New order link for ${d.reference}`,
    html: shell('New order link', `<p>Hi ${esc(d.sellerName)}, here is a new link for order ${esc(d.reference)} (${esc(d.listingTitle)}). It works until ${esc(d.expiresOn)}.</p>${button(d.orderUrl, 'Open order')}`),
    text: `New link for order ${d.reference}: ${d.orderUrl}. Works until ${d.expiresOn}.`,
  };
}
