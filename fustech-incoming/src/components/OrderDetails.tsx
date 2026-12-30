import { useEffect, useState } from 'react';
import { useApi, postJson } from '../lib/api';
import { formatNaira } from '../lib/format';
import { Icon } from './Icon';
import { LoadingBlock, ErrorBlock } from './DataState';
import { HelpIcon } from './HelpIcon';
import { OrderTracking } from './OrderTracking';

interface OrderDetail {
  reference: string;
  status: string;
  listing: { id: string; title: string; type: string; price: number; imageUrl: string | null };
  quantity: number;
  total: number;
  pickup: string | null;
  accessLink: string | null;
  createdAt: string;
  markedPaidAt: string | null;
  completedAt: string | null;
  buyer: { name: string; email: string; phone: string } | null;
  seller: { name: string; email: string; whatsapp: string; location: string | null };
}

// Digital products and courses have no delivery: once the seller confirms payment the
// order is approved and the access link is released. Physical orders keep the full
// delivery / collection chain.
const BUYER_STATUS: Record<string, string> = {
  sent: 'Waiting for the seller to confirm payment',
  marked_paid: 'Payment Confirmed — Waiting for Delivery',
  handed_over: 'Order Delivered — Waiting for Collection',
  access_released: 'Payment Approved',
  completed: 'Order Completed',
  cancelled: 'Cancelled',
};

const SELLER_STATUS: Record<string, string> = {
  sent: 'Waiting for payment',
  marked_paid: 'Paid',
  handed_over: 'Delivered',
  access_released: 'Payment Approved',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const TYPE_LABEL: Record<string, string> = {
  physical: 'Physical product',
  digital: 'Digital product',
  course: 'Course',
};

function statusLabel(status: string, role: 'buyer' | 'seller') {
  return (role === 'buyer' ? BUYER_STATUS : SELLER_STATUS)[status] ?? status;
}

function statusTone(status: string) {
  if (status === 'completed' || status === 'access_released') return 'bg-sky-tint text-navy-deep';
  if (status === 'cancelled') return 'bg-error/10 text-error';
  if (status === 'handed_over') return 'bg-sky-tint text-navy-deep';
  if (status === 'marked_paid') return 'bg-sky-tint text-navy-deep';
  return 'bg-surface-low text-on-surface-variant';
}

function fmtDate(iso: string | null) {
  if (!iso) return '—';
  try {
    return new Date(iso.replace(' ', 'T') + 'Z').toLocaleString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

// Click-through order detail view shared by the buyer and seller dashboards.
// Shows the product, totals, order/delivery details, and the actions that role can take.
export function OrderDetails({
  reference,
  role,
  onClose,
}: {
  reference: string | null;
  role: 'buyer' | 'seller';
  onClose: () => void;
}) {
  const req = useApi<{ order: OrderDetail }>(reference ? `/api/orders/${encodeURIComponent(reference)}` : null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [showTracking, setShowTracking] = useState(false);

  useEffect(() => {
    setFeedback(null);
    setCopied(false);
    setShowTracking(false);
  }, [reference]);

  const copyAccessLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setFeedback({ kind: 'ok', text: 'Access link copied!' });
    } catch {
      // Fallback for browsers that block the clipboard API.
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setFeedback({ kind: 'ok', text: 'Access link copied!' });
      } catch {
        setFeedback({ kind: 'err', text: 'Could not copy. Open the link instead.' });
      }
      document.body.removeChild(ta);
    }
  };

  useEffect(() => {
    if (!reference) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reference, onClose]);

  if (!reference) return null;

  const order = req.data?.order;
  const runAction = async (path: string) => {
    setBusy(true);
    setFeedback(null);
    const r = await postJson(path, {});
    setBusy(false);
    if (r.ok) {
      setFeedback({ kind: 'ok', text: 'Order updated.' });
      req.reload();
    } else {
      setFeedback({ kind: 'err', text: r.data.error ?? 'Something went wrong.' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Order details"
    >
      <div
        className="card flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-b-none sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant p-4">
          <div className="min-w-0">
            <h2 className="font-headline text-[18px] font-semibold">Order details</h2>
            <p className="font-mono text-xs text-on-surface-variant">{reference}</p>
          </div>
          <button onClick={onClose} className="btn-secondary !px-2 !py-2" aria-label="Close">
            <Icon name="close" className="text-[18px]" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {req.loading && <LoadingBlock />}
          {req.error && <ErrorBlock />}
          {order && (
            <>
              {/* Product */}
              <div className="flex items-start gap-3">
                <div className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-xl bg-surface-low">
                  {order.listing.imageUrl ? (
                    <img src={order.listing.imageUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Icon name="receipt_long" className="text-3xl text-on-surface-variant" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">{order.listing.title}</p>
                  <p className="text-sm text-on-surface-variant">{TYPE_LABEL[order.listing.type] ?? order.listing.type}</p>
                  <p className="mt-1 text-sm font-semibold">{formatNaira(order.total)}</p>
                </div>
              </div>

              <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${statusTone(order.status)}`}>
                {statusLabel(order.status, role)}
              </span>

              {/* Order ID (visible and copyable) + Track Order — buyers only */}
              {role === 'buyer' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { navigator.clipboard?.writeText(order.reference).catch(() => {}); }}
                    className="inline-flex items-center gap-1 rounded-md bg-surface-low px-2 py-1 text-xs font-medium"
                    aria-label="Copy order reference"
                  >
                    <Icon name="content_copy" className="text-[14px]" />
                    {order.reference}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTracking((v) => !v)}
                    className="btn-secondary !py-1.5"
                  >
                    <Icon name="track_changes" className="text-[16px]" />
                    {showTracking ? 'Hide tracking' : 'Track Order'}
                  </button>
                </div>
              )}

              {role === 'buyer' && showTracking && (
                <OrderTracking
                  order={{
                    reference: order.reference,
                    status: order.status,
                    listingType: order.listing.type as 'physical' | 'digital' | 'course',
                    createdAt: order.createdAt,
                    markedPaidAt: order.markedPaidAt,
                    completedAt: order.completedAt,
                  }}
                />
              )}

              {/* Totals */}
              <dl className="grid grid-cols-2 gap-y-1 text-sm">
                <dt className="text-on-surface-variant">Quantity</dt>
                <dd className="text-right font-medium">{order.quantity}</dd>
                <dt className="text-on-surface-variant">Unit price</dt>
                <dd className="text-right font-medium">{formatNaira(order.listing.price)}</dd>
                <dt className="text-on-surface-variant">Total</dt>
                <dd className="text-right font-semibold">{formatNaira(order.total)}</dd>
              </dl>

              {/* Order details — delivery/pickup only applies to physical products */}
              <div className="card space-y-2 p-3">
                <h3 className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                  {order.listing.type === 'physical' ? 'Order &amp; delivery' : 'Order details'}
                  <HelpIcon
                    to={role === 'buyer' ? 'buyer-delivery' : 'seller-order-fulfilment'}
                    label={role === 'buyer' ? 'Delivery help' : 'Order fulfilment help'}
                  />
                </h3>
                <Row icon="schedule" label="Placed" value={fmtDate(order.createdAt)} />
                <Row icon="payment" label="Payment" value={order.status === 'sent' ? 'Not confirmed' : 'Confirmed'} helpTo={role === 'buyer' ? 'buyer-payment' : 'seller-payment-confirmation'} />
                {order.listing.type === 'physical' && <Row icon="location_on" label="Pickup" value={order.pickup ?? '—'} helpTo={role === 'buyer' ? 'buyer-delivery' : 'seller-order-fulfilment'} />}
                {order.markedPaidAt && <Row icon="verified" label="Marked paid" value={fmtDate(order.markedPaidAt)} />}
                {order.completedAt && <Row icon="verified" label="Completed" value={fmtDate(order.completedAt)} />}
              </div>

              {/* People */}
              {role === 'buyer' ? (
                <div className="card space-y-2 p-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Seller</h3>
                  <Row icon="storefront" label="Name" value={order.seller.name} />
                  <Row icon="email" label="Email" value={order.seller.email} />
                  <Row icon="whatsapp" label="WhatsApp" value={order.seller.whatsapp || '—'} />
                  {order.seller.location && <Row icon="location_on" label="Location" value={order.seller.location} />}
                </div>
              ) : (
                order.buyer && (
                  <div className="card space-y-2 p-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Buyer</h3>
                    <Row icon="person" label="Name" value={order.buyer.name} />
                    <Row icon="email" label="Email" value={order.buyer.email} />
                    <Row icon="whatsapp" label="Phone" value={order.buyer.phone} />
                  </div>
                )
              )}

              {/* Buyer access link */}
              {role === 'buyer' && order.accessLink && (
                <div className="flex items-center gap-2">
                  <HelpIcon to="buyer-digital-access" label="Digital access help" className="!mr-auto" />
                  <a href={order.accessLink} target="_blank" rel="noopener noreferrer" className="btn-secondary flex-1">
                    <Icon name="link" className="text-[16px]" /> Open access link
                  </a>
                  <button
                    type="button"
                    onClick={() => copyAccessLink(order.accessLink as string)}
                    className="btn-secondary flex-1"
                    aria-label="Copy access link"
                  >
                    <Icon name="content_copy" className="text-[16px]" /> {copied ? 'Copied' : 'Copy access link'}
                  </button>
                </div>
              )}

              {feedback && (
                <p className={`text-sm font-medium ${feedback.kind === 'ok' ? 'text-success' : 'text-error'}`}>
                  {feedback.text}
                </p>
              )}
            </>
          )}
        </div>

        {/* Footer actions */}
        {order && (
          <div className="border-t border-outline-variant p-4">
            {role === 'buyer' && order.status === 'handed_over' && (
              <button disabled={busy} onClick={() => runAction(`/api/orders/${encodeURIComponent(reference)}/collect`)} className="btn-primary w-full">
                <Icon name="verified" className="text-[16px]" /> Mark as Collected
                <HelpIcon to="buyer-delivery" label="When to confirm receipt" className="!ml-auto" />
              </button>
            )}
            {role === 'seller' && order.status === 'sent' && (
              <button disabled={busy} onClick={() => runAction(`/api/seller/orders/${encodeURIComponent(reference)}/mark-paid`)} className="btn-primary w-full">
                <Icon name="payment" className="text-[16px]" /> Mark as Paid
                <HelpIcon to="seller-payment-confirmation" label="When to mark an order paid" className="!ml-auto" />
              </button>
            )}
            {role === 'seller' && order.status === 'marked_paid' && (
              <button disabled={busy} onClick={() => runAction(`/api/seller/orders/${encodeURIComponent(reference)}/handed-over`)} className="btn-primary w-full">
                <Icon name="inventory_2" className="text-[16px]" /> Mark as Delivered
                <HelpIcon to="seller-order-fulfilment" label="Order fulfilment help" className="!ml-auto" />
              </button>
            )}
            {!busy && !(role === 'buyer' && order.status === 'handed_over') && !(role === 'seller' && (order.status === 'sent' || order.status === 'marked_paid')) && (
              <p className="text-center text-sm text-on-surface-variant">No actions available for this order.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ icon, label, value, helpTo }: { icon: string; label: string; value: string; helpTo?: string }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <Icon name={icon} className="mt-0.5 text-[16px] text-on-surface-variant" />
      <div className="min-w-0 flex-1">
        <span className="flex items-center gap-1">
          <span className="block text-xs text-on-surface-variant">{label}</span>
          {helpTo && <HelpIcon to={helpTo} label={label} className="!ml-0" />}
        </span>
        <span className="block font-medium">{value}</span>
      </div>
    </div>
  );
}
