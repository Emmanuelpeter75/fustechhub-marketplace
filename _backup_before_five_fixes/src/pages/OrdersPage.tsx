import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';
import { LoadingBlock, ErrorBlock, SkeletonRowList } from '../components/DataState';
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
  marked_paid: 'Paid. Ready for collection or access',
  handed_over: 'Collected',
  cancelled: 'Cancelled',
};

// The buyer's orders. Access links appear once the seller (or admin) marks the order as paid.
export default function OrdersPage() {
  const { session, loading } = useSession();
  const req = useApi<{ orders: BuyerOrder[] }>(session ? '/api/orders' : null);

  if (loading) return <LoadingBlock />;
  if (!session) {
    return <EmptyState icon="person" title="Sign in to see your orders" body="Sign in with your FUSTECHHub account to see your orders." action={<Link to="/login" className="btn-primary">Sign in</Link>} />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="mb-1 font-headline text-[26px] font-semibold md:text-[36px]">My Orders</h1>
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
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{o.title}</p>
                <p className="font-mono text-xs text-on-surface-variant">{o.reference}</p>
              </div>
              <span className="rounded-full bg-sky-tint px-3 py-1 text-xs font-semibold">{STATUS_TEXT[o.status] ?? o.status}</span>
            </div>
            <p className="text-sm text-on-surface-variant">Seller: {o.sellerName}{o.pickup ? ` · Pickup: ${o.pickup}` : ''}</p>
            {o.accessLink && (
              <a href={o.accessLink} target="_blank" rel="noopener noreferrer" className="btn-primary w-full">Open your access link</a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
