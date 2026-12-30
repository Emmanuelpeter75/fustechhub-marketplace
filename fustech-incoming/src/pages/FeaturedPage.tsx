import { Link } from 'react-router-dom';
import { ListingCard } from '../components/ListingCard';
import { EmptyState } from '../components/ui';
import { ErrorBlock, SkeletonCardGrid } from '../components/DataState';
import { useApi, type ApiListing } from '../lib/api';

export default function FeaturedPage() {
  const req = useApi<{ listings: ApiListing[] }>('/api/listings/featured');
  const items = req.data?.listings ?? [];
  return (
    <div className="space-y-6">
      <header>
        <h1 className="mb-1 font-headline text-[26px] font-semibold md:text-[36px]">Featured</h1>
        <p className="text-on-surface-variant">Top picks from FUSTECH student stores and verified campus partners.</p>
      </header>
      {req.loading && <SkeletonCardGrid count={4} />}
      {req.error && <ErrorBlock />}
      {!req.loading && !req.error && (items.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((l) => <ListingCard key={l.id} listing={l} />)}
        </div>
      ) : (
        <EmptyState
          icon="star"
          title="No featured products yet"
          body="Featured products will appear here."
          action={<Link to="/shop" className="btn-primary">Browse Products</Link>}
        />
      ))}
    </div>
  );
}
