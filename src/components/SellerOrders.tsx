import { useState } from 'react';
import { ErrorBlock, SkeletonRowList } from './DataState';
import { OrderDetails } from './OrderDetails';
import { useApi } from '../lib/api';
import { formatNaira } from '../lib/format';

interface SellerOrder {
  reference: string;
  status: string;
  title: string;
  price: number;
  pickup: string | null;
  stockWarning: boolean;
  createdAt: string;
}

const LABEL: Record<string, string> = {
  sent: 'Waiting for payment',
  marked_paid: 'Paid',
  handed_over: 'Delivered',
  access_released: 'Payment Approved',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

// The seller's orders on their dashboard. Each order opens a detail view where the seller
// can mark it as paid or delivered. Sellers cannot mark an order as collected — that is the
// buyer's action once the order has been delivered.
export function SellerOrders() {
  const req = useApi<{ orders: SellerOrder[] }>('/api/seller/orders');
  const [openRef, setOpenRef] = useState<string | null>(null);

  return (
    <section aria-labelledby="seller-orders" className="space-y-3">
      <h2 id="seller-orders" className="font-headline text-[20px] font-semibold">Orders</h2>
      {req.loading && <SkeletonRowList count={3} />}
      {req.error && <ErrorBlock />}
      {!req.loading && !req.error && (req.data?.orders ?? []).length === 0 && (
        <p className="text-on-surface-variant">No orders yet. They appear here and in your email as soon as a buyer orders.</p>
      )}
      <ul className="space-y-3">
        {(req.data?.orders ?? []).map((o) => (
          <li key={o.reference} className="card space-y-1 p-4">
            <button
              onClick={() => setOpenRef(o.reference)}
              className="block w-full rounded-xl text-left transition-colors hover:bg-surface-low"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-semibold">{o.title}</p>
                <span className="rounded-full bg-sky-tint px-3 py-1 text-xs font-semibold">{LABEL[o.status] ?? o.status}</span>
              </div>
              <p className="font-mono text-xs text-on-surface-variant">{o.reference} · {formatNaira(o.price)}</p>
              {o.pickup && <p className="text-sm text-on-surface-variant">Pickup: {o.pickup}</p>}
              {o.stockWarning && <p className="text-sm text-error">Stock warning</p>}
            </button>
          </li>
        ))}
      </ul>
      <OrderDetails reference={openRef} role="seller" onClose={() => setOpenRef(null)} />
    </section>
  );
}
