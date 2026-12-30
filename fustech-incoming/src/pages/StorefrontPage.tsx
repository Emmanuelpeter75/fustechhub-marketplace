import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ListingCard } from '../components/ListingCard';
import { Icon } from '../components/Icon';
import { EmptyState, VendorBadge } from '../components/ui';
import { ErrorBlock, SkeletonCardGrid } from '../components/DataState';
import { useApi, type ApiListing, type ApiVendorPage } from '../lib/api';
import NotFoundPage from './NotFoundPage';

type TypeTab = 'all' | 'physical' | 'digital' | 'course';

export default function StorefrontPage() {
  const { slug = '' } = useParams();
  const req = useApi<{ vendor: ApiVendorPage }>(slug ? `/api/vendors/${encodeURIComponent(slug)}` : null);
  const [tab, setTab] = useState<TypeTab>('all');
  const [q, setQ] = useState('');

  const listings = useMemo<ApiListing[]>(() => {
    const all = req.data?.vendor.listings ?? [];
    const term = q.trim().toLowerCase();
    return all.filter(
      (l) => (tab === 'all' || l.type === tab) && (!term || `${l.title} ${l.description}`.toLowerCase().includes(term)),
    );
  }, [req.data, tab, q]);

  if (req.loading) return <SkeletonCardGrid count={8} />;
  if (req.notFound) return <NotFoundPage />;
  if (req.error || !req.data) return <ErrorBlock />;

  const vendor = req.data.vendor;
  const tabs: { value: TypeTab; label: string }[] = [
    { value: 'all', label: 'All listings' },
    { value: 'physical', label: 'Physical products' },
    { value: 'digital', label: 'Digital products' },
    { value: 'course', label: 'Online courses' },
  ];

  return (
    <div className="space-y-8">
      <section className="card flex flex-col gap-5 p-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-sky-tint font-headline text-2xl font-semibold text-navy-deep">
            {vendor.name.charAt(0)}
          </span>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-headline text-[24px] font-semibold md:text-[30px]">{vendor.name}</h1>
              <VendorBadge vendor={vendor} />
            </div>
            {vendor.description && <p className="max-w-xl text-on-surface-variant">{vendor.description}</p>}
            {vendor.location && (
              <p className="flex items-center gap-1 text-sm text-on-surface-variant">
                <Icon name="location_on" className="text-[16px]" />
                {vendor.location}
              </p>
            )}
          </div>
        </div>
        <p className="text-sm text-on-surface-variant md:max-w-xs md:text-right">
          To order, open any product and use its WhatsApp order button.
        </p>
      </section>

      <div className="space-y-4">
        <label className="block">
          <span className="sr-only">Search in this store</span>
          <input type="search" className="field" placeholder="Search in this store..." value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div role="tablist" aria-label="Listing type" className="flex gap-2 overflow-x-auto">
          {tabs.map((t) => (
            <button key={t.value} type="button" role="tab" aria-selected={tab === t.value} className={`chip shrink-0 ${tab === t.value ? 'chip-active' : ''}`} onClick={() => setTab(t.value)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {listings.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {listings.map((l) => <ListingCard key={l.id} listing={l} />)}
        </div>
      ) : (
        <EmptyState
          icon="search_off"
          title="No matching listings"
          body="Try a different keyword, or choose another listing type."
          action={<button type="button" className="btn-secondary" onClick={() => { setQ(''); setTab('all'); }}>Reset Filters</button>}
        />
      )}
    </div>
  );
}
