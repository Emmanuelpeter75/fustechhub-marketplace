import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorBlock, SkeletonRowList } from './DataState';
import { useApi } from '../lib/api';
import { TYPE_LABELS, type ListingType } from '../data/catalog';
import { Icon } from './Icon';

interface MyListing {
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

// The seller's own products, with their status, on the dashboard. Each product has inline
// Edit and Delete actions (no dropdown, so nothing is clipped on mobile). Delete asks for
// confirmation before removing the product from the marketplace.
export function SellerListings() {
  const req = useApi<{ listings: MyListing[] }>('/api/seller/listings');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const confirmDelete = async () => {
    if (!confirmId) return;
    setDeleting(true);
    setFeedback(null);
    const res = await fetch(`/api/seller/listings/${encodeURIComponent(confirmId)}`, { method: 'DELETE' });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setDeleting(false);
    if (res.ok) {
      setFeedback({ kind: 'ok', text: 'Product deleted.' });
      setConfirmId(null);
      req.reload();
    } else {
      setFeedback({ kind: 'err', text: data.error ?? 'Could not delete the product.' });
    }
  };

  return (
    <section aria-labelledby="my-products" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="my-products" className="font-headline text-[20px] font-semibold">My products</h2>
        <Link to="/sell/listing/new" className="btn-primary px-4 py-2 text-sm">Add a product</Link>
      </div>
      {req.loading && <SkeletonRowList count={3} />}
      {req.error && <ErrorBlock />}
      {feedback && <p className={`text-sm font-medium ${feedback.kind === 'ok' ? 'text-success' : 'text-error'}`}>{feedback.text}</p>}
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
            <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-outline-variant pt-2">
              <Link
                to={`/sell/listing/edit/${encodeURIComponent(l.id)}`}
                className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-lowest px-3 py-1.5 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-low"
              >
                <Icon name="edit" className="text-[14px]" /> Edit
              </Link>
              <button
                onClick={() => setConfirmId(l.id)}
                className="inline-flex items-center gap-1 rounded-md border border-error/30 bg-surface-lowest px-3 py-1.5 text-sm font-semibold text-error transition-colors hover:bg-error/5"
              >
                <Icon name="delete" className="text-[14px]" /> Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      {confirmId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={() => !deleting && setConfirmId(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Delete product"
        >
          <div
            className="card w-full max-w-sm space-y-4 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <Icon name="delete" className="text-2xl text-error" />
              <div>
                <h2 className="font-headline text-[18px] font-semibold">Delete this product?</h2>
                <p className="text-sm text-on-surface-variant">
                  Are you sure you want to delete this product? It will be removed from the marketplace and no longer available to buyers.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button disabled={deleting} onClick={() => setConfirmId(null)} className="btn-secondary flex-1">
                Cancel
              </button>
              <button disabled={deleting} onClick={confirmDelete} className="btn-primary flex-1 !bg-error hover:!bg-error">
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
