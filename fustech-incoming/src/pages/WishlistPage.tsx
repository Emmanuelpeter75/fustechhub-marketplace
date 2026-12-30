import { Link } from 'react-router-dom';
import { ListingCard } from '../components/ListingCard';
import { EmptyState } from '../components/ui';
import { SkeletonCardGrid } from '../components/DataState';
import { useListingsById } from '../lib/api';
import { useWishlist } from '../lib/wishlist';

export default function WishlistPage() {
  const { ids } = useWishlist();
  const { loading, items } = useListingsById(ids);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="mb-1 font-headline text-[26px] font-semibold md:text-[36px]">My Wishlist</h1>
        <p className="text-on-surface-variant">
          Keep track of products, digital resources and courses you want to order on WhatsApp. Saved on this device.
        </p>
      </header>
      {loading && ids.length > 0 && <SkeletonCardGrid count={4} />}
      {!loading && items.length > 0 && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((l) => <ListingCard key={l.id} listing={l} />)}
        </div>
      )}
      {!loading && items.length === 0 && (
        <EmptyState
          icon="favorite_border"
          title="Your wishlist is empty"
          body="Save products to compare prices or order later on WhatsApp."
          action={<Link to="/shop" className="btn-primary">Browse Products</Link>}
        />
      )}
    </div>
  );
}
