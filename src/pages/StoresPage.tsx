import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { VendorBadge, EmptyState } from '../components/ui';
import { ErrorBlock, SkeletonStoreGrid } from '../components/DataState';
import { useApi } from '../lib/api';

interface StoreSummary {
  slug: string;
  storeName: string;
  kind: 'student' | 'business';
  verified: boolean;
  description: string | null;
  location: string | null;
  listingCount: number;
}

const TABS = [
  { value: 'all', label: 'All sellers' },
  { value: 'student', label: 'Student Vendors' },
  { value: 'business', label: 'Business Vendors' },
] as const;

export default function StoresPage() {
  const [params] = useSearchParams();
  const kind = params.get('kind') === 'student' || params.get('kind') === 'business' ? params.get('kind') : 'all';
  const req = useApi<{ vendors: StoreSummary[] }>(`/api/vendors${kind === 'all' ? '' : `?kind=${kind}`}`);
  const vendors = req.data?.vendors ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="mb-1 font-headline text-[26px] font-semibold md:text-[36px]">Stores</h1>
        <p className="text-on-surface-variant">Discover FUSTECH student stores and verified campus businesses.</p>
      </header>

      <div role="tablist" aria-label="Seller type" className="flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <Link key={t.value} to={t.value === 'all' ? '/stores' : `/stores?kind=${t.value}`} role="tab" aria-selected={kind === t.value} className={`chip shrink-0 ${kind === t.value ? 'chip-active' : ''}`}>
            {t.label}
          </Link>
        ))}
      </div>

      {req.loading && <SkeletonStoreGrid count={6} />}
      {req.error && <ErrorBlock />}
      {!req.loading && !req.error && vendors.length === 0 && (
        <EmptyState icon="storefront" title="No stores yet" body="Approved stores will appear here." />
      )}

      {vendors.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {vendors.map((v) => (
            <Link key={v.slug} to={`/stores/${v.slug}`} className="card flex flex-col gap-3 p-5 transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-sky-tint font-headline text-lg font-semibold text-navy-deep">
                  {v.storeName.charAt(0)}
                </span>
                <VendorBadge vendor={{ kind: v.kind }} />
              </div>
              <h2 className="font-headline text-[18px] font-semibold">{v.storeName}</h2>
              {v.description && <p className="line-clamp-2 text-sm text-on-surface-variant">{v.description}</p>}
              {v.location && (
                <p className="mt-auto flex items-center gap-1 text-sm text-on-surface-variant">
                  <Icon name="location_on" className="text-[16px]" />
                  {v.location}
                </p>
              )}
              <p className="text-sm font-semibold text-electric-blue">{v.listingCount} listing{v.listingCount === 1 ? '' : 's'}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
