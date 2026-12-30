import { HelpIcon } from '../components/HelpIcon';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { postJson } from '../lib/api';
import { LoadingBlock } from '../components/DataState';

interface SellerOrder {
  reference: string;
  status: string;
  listingTitle: string;
  listingType: string;
  price: number;
  pickup: string | null;
  stockWarning: boolean;
  buyerName: string;
  buyerPhone: string;
}

// The seller's private order page, opened from the order email. No sign-in is needed.
export default function SellerOrderPage() {
  const [params] = useSearchParams();
  const ref = params.get('ref') ?? '';
  const token = params.get('token') ?? '';
  const [order, setOrder] = useState<SellerOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setExpired(false);
    fetch(`/api/seller-order?ref=${encodeURIComponent(ref)}&token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as { order?: SellerOrder; error?: string };
        if (cancelled) return;
        if (res.status === 410) return setExpired(true);
        if (!res.ok || !json.order) return setError(json.error ?? 'This order link is not valid.');
        setOrder(json.order);
      })
      .catch(() => !cancelled && setError('We could not reach the marketplace. Try again.'));
    return () => {
      cancelled = true;
    };
  }, [ref, token, tick]);

  async function step(which: 'mark-paid' | 'handed-over') {
    setMessage(null);
    const listingType = order?.listingType;
    const res = await postJson(`/api/seller-order/${which}`, { ref, token });
    if (!res.ok) return setMessage(res.data.error ?? 'Could not save. Try again.');
    setMessage(which === 'mark-paid'
      ? (listingType === 'physical'
        ? 'Marked as paid. The buyer has been emailed.'
        : 'Payment approved. The buyer has been emailed their access link.')
      : 'Marked as delivered.');
    setTick((t) => t + 1);
  }

  async function requestNewLink() {
    const res = await postJson('/api/seller-order/request-link', { ref });
    const text = (res.data as { message?: string }).message;
    setMessage(res.ok ? text ?? 'Request sent.' : res.data.error ?? 'Could not send the request.');
  }

  if (error) return <div className="mx-auto max-w-md space-y-3 text-center"><p role="alert" className="text-error">{error}</p></div>;
  if (expired) {
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <h1 className="font-headline text-[22px] font-semibold">This link has expired</h1>
        <p className="text-on-surface-variant">Order links work for 7 days. Ask for a new one.</p>
        <button type="button" className="btn-primary" onClick={requestNewLink}>Request a new link</button>
        {message && <p role="status" className="text-sm">{message}</p>}
      </div>
    );
  }
  if (!order) return <LoadingBlock label="Loading order" />;

  const paid = order.status !== 'sent';
  return (
    <div className="mx-auto max-w-md space-y-6">
      <header>
        <p className="font-mono text-xs text-on-surface-variant">{order.reference}</p>
        <h1 className="flex items-center gap-2 font-headline text-[22px] font-semibold">{order.listingTitle}<HelpIcon to="seller-order-fulfilment" label="Seller order workflow" /></h1>
      </header>
      <dl className="card space-y-2 p-5 text-sm">
        <div className="flex justify-between"><dt className="text-on-surface-variant">Price</dt><dd className="font-semibold">₦{order.price.toLocaleString('en-US')}</dd></div>
        <div className="flex justify-between"><dt className="text-on-surface-variant">Buyer</dt><dd>{order.buyerName || 'FUSTECH student'}</dd></div>
        <div className="flex justify-between"><dt className="text-on-surface-variant">Phone</dt><dd><a className="font-semibold text-electric-blue" href={`tel:${order.buyerPhone}`}>{order.buyerPhone}</a></dd></div>
        {order.pickup && <div className="flex justify-between gap-4"><dt className="text-on-surface-variant">Pickup</dt><dd className="text-right">{order.pickup}</dd></div>}
      </dl>
      {order.stockWarning && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">This item may be out of stock. Check before you confirm.</p>}
      <p className="text-sm">Status: <strong>{order.status === 'sent' ? 'Waiting for payment' : order.status === 'marked_paid' ? 'Paid' : order.status === 'handed_over' ? 'Delivered' : order.status === 'access_released' ? 'Payment Approved' : order.status === 'completed' ? 'Completed' : 'Cancelled'}</strong></p>
      {order.status === 'sent' && <button type="button" className="btn-primary w-full">Mark as paid<HelpIcon to="seller-payment-confirmation" label="When to mark paid" className="!ml-auto" /></button>}
      {order.status === 'marked_paid' && order.listingType === 'physical' && <button type="button" className="btn-primary w-full">Mark as delivered<HelpIcon to="seller-order-fulfilment" label="Order fulfilment help" className="!ml-auto" /></button>}
      {order.status === 'sent' && order.listingType !== 'physical' && <p className="text-xs text-on-surface-variant">Approving the payment releases the buyer's access link — no delivery needed.</p>}
      {!paid && <p className="text-xs text-on-surface-variant">Mark the order as paid only after you have received payment.</p>}
      {message && <p role="status" className="rounded-md bg-sky-tint p-3 text-sm">{message}</p>}
    </div>
  );
}
