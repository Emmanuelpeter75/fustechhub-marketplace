import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { EmptyState } from '../components/ui';
import { LoadingBlock, ErrorBlock, SkeletonRowList } from '../components/DataState';
import { OrderDetails } from '../components/OrderDetails';
import { HelpIcon } from '../components/HelpIcon';
import { useApi } from '../lib/api';
import { useSession } from '../lib/session';

interface BuyerOrder {
  reference: string;
  status: string;
  title: string;
  type: string;
  pickup: string | null;
  sellerName: string;
  createdAt: string;
  accessLink: string | null;
}

const STATUS_TEXT: Record<string, string> = {
  sent: 'Waiting for the seller to confirm payment',
  marked_paid: 'Payment Confirmed — Waiting for Delivery',
  handed_over: 'Order Delivered — Waiting for Collection',
  access_released: 'Payment Approved',
  completed: 'Order Completed',
  cancelled: 'Cancelled',
};

// The buyer's orders. Access links appear once the seller (or admin) marks the order as paid.
// Each order opens a detail view; buyers can confirm collection once an order is delivered.
export default function OrdersPage() {
  const { session, loading } = useSession();
  const req = useApi<{ orders: BuyerOrder[] }>(session ? '/api/orders' : null);
  const [openRef, setOpenRef] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  const copyAccessLink = async (ref: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedRef(ref);
      setTimeout(() => setCopiedRef((cur) => (cur === ref ? null : cur)), 2500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopiedRef(ref);
        setTimeout(() => setCopiedRef((cur) => (cur === ref ? null : cur)), 2500);
      } catch {
        /* ignore — the Open button remains available */
      }
      document.body.removeChild(ta);
    }
  };

  if (loading) return <LoadingBlock />;
  if (!session) {
    return <EmptyState icon="person" title="Sign in to see your orders" body="Sign in with your FUSTECHHub account to see your orders." action={<Link to="/login" className="btn-primary">Sign in</Link>} />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="flex items-center gap-2 font-headline text-[26px] font-semibold md:text-[36px]">
          My Orders
          <HelpIcon to="buyer-order-placement" label="How to place an order" />
        </h1>
        <p className="text-on-surface-variant">Keep your order reference. Digital and course access links appear here once the order is paid.</p>
      </header>
      {req.loading && <SkeletonRowList count={3} />}
      {req.error && <ErrorBlock />}
      {!req.loading && !req.error && (req.data?.orders ?? []).length === 0 && (
        <EmptyState icon="receipt_long" title="No orders yet" body="Orders you place will appear here." action={<Link to="/shop" className="btn-primary">Browse Products</Link>} />
      )}
      <ul className="space-y-3">
        {(req.data?.orders ?? []).map((o) => (
          <li key={o.reference} className="card space-y-2 p-4">
            <button
              onClick={() => setOpenRef(o.reference)}
              className="block w-full rounded-xl text-left transition-colors hover:bg-surface-low"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{o.title}</p>
                  <p className="font-mono text-xs text-on-surface-variant">{o.reference}</p>
                </div>
                <span className="rounded-full bg-sky-tint px-3 py-1 text-xs font-semibold">{STATUS_TEXT[o.status] ?? o.status}</span>
              </div>
              <p className="text-sm text-on-surface-variant">Seller: {o.sellerName}{o.pickup ? ` · Pickup: ${o.pickup}` : ''}</p>
            </button>
            {o.accessLink && (
              <div className="flex items-center gap-2">
                <HelpIcon to="buyer-digital-access" label="How digital access works" className="!mr-auto" />
                <a href={o.accessLink} target="_blank" rel="noopener noreferrer" className="btn-primary flex-1">Open your access link</a>
                <button
                  type="button"
                  onClick={() => copyAccessLink(o.reference, o.accessLink as string)}
                  className="btn-secondary flex-1"
                  aria-label="Copy access link"
                >
                  <Icon name="content_copy" className="text-[16px]" /> {copiedRef === o.reference ? 'Copied!' : 'Copy access link'}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <OrderDetails reference={openRef} role="buyer" onClose={() => setOpenRef(null)} />
    </div>
  );
}
