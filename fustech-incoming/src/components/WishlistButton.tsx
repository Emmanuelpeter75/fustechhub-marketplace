import { useWishlist } from '../lib/wishlist';
import { Icon } from './Icon';

export function WishlistButton({ listingId, className = '' }: { listingId: string; className?: string }) {
  const { has, toggle } = useWishlist();
  const saved = has(listingId);
  return (
    <button
      type="button"
      onClick={() => toggle(listingId)}
      aria-pressed={saved}
      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
      className={`grid h-10 w-10 place-items-center rounded-full bg-surface-lowest/95 shadow-sm transition-colors duration-[120ms] hover:bg-white ${className}`}
    >
      <Icon name="favorite" filled={saved} className={`text-[20px] ${saved ? 'text-error' : 'text-on-surface-variant'}`} />
    </button>
  );
}
