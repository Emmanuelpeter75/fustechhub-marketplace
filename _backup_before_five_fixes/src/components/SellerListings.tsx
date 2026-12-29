import { Link } from 'react-router-dom';
import { ErrorBlock, SkeletonRowList } from './DataState';
import { useApi } from '../lib/api';
import { TYPE_LABELS, type ListingType } from '../data/catalog';interface MyListing {
  id: string;
  title: string;
  type: string;
  price: number;
  status: string;
  rejectionReason: string | null;
  soldOut: boolean;
}

const STATUS: Record<string, string> = {
  pending: 'Waiting for approval',
  approved: 'Live',
  rejected: 'Not approved',
  archived: 'Archived',
};

// The seller's own products, with their status, on the dashboard.
export function SellerListings() {
  const req = useApi<{ listings: MyListing[] }>('/api/seller/listings');
  return (
    <section aria-labelledby="my-products" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="my-products" className="font-headline text-[20px] font-semibold">My products</h2>
        <Link to="/sell/listing/new" className="btn-primary px-4 py-2 text-sm">Add a product</Link>
      </div>
      {req.loading && <SkeletonRowList count={3} />}
      {req.error && <ErrorBlock />}
      {!req.loading && !req.error && (req.data?.listings ?? []).length === 0 && (
        <p className="text-on-surface-variant">You have no products yet. Add one to send it for approval.</p>
      )}
      <ul className="space-y-3">
        {(req.data?.listings ?? []).map((l) => (
          <li key={l.id} className="card space-y-1 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-semibold">{l.title}</p>
              <span className="rounded-full bg-sky-tint px-3 py-1 text-xs font-semibold">
                {l.soldOut && l.status === 'approved' ? 'Sold out' : STATUS[l.status] ?? l.status}
              </span>
            </div>
            <p className="text-sm text-on-surface-variant">{TYPE_LABELS[l.type as ListingType] ?? l.type} · ₦{l.price.toLocaleString('en-US')}</p>
            {l.rejectionReason && <p className="text-sm text-error">Reason: {l.rejectionReason}</p>}
            <div className="mt-1">
              <Link to={`/sell/listing/edit/${encodeURIComponent(l.id)}`} className="text-sm font-semibold text-electric-blue hover:underline">Edit</Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
