import { Link } from 'react-router-dom';
import type { ApiListing } from '../lib/api';
import { categoryBySlug } from '../data/catalog';
import { formatNaira } from '../lib/format';
import { Icon } from './Icon';
import { VendorBadge } from './ui';
import { WishlistButton } from './WishlistButton';

// Every card is the same size, whatever the photo's own dimensions or how long the title
// and description are. The photo box has a fixed ratio and is cropped to fill it (object-cover).
// The title and description are each clamped to a fixed two-line height, so a short title or a
// missing description leaves blank space rather than shrinking the card. Full details, and the
// full-size photo, are only on the product page.
export function ListingCard({ listing }: { listing: ApiListing }) {
  const category = categoryBySlug(listing.categorySlug);
  const icon = category?.icon ?? (listing.type === 'course' ? 'play_lesson' : 'download');
  const tone = category?.tone ?? 'bg-[#EEE9FB]';
  return (
    <article className="card group relative flex flex-col overflow-hidden transition-shadow duration-[120ms] hover:shadow-md">
      <Link to={`/listing/${listing.id}`} className="flex flex-1 flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue">
        <div className={`relative flex aspect-[4/3] shrink-0 items-center justify-center overflow-hidden ${tone}`}>
          {listing.imagePaths[0] ? (
            <img src={listing.imagePaths[0]} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <Icon name={icon} className="text-[48px] text-navy-deep/50" />
          )}
          {listing.featured && (
            <span className="absolute left-3 top-3 rounded-full bg-navy-deep px-2.5 py-1 text-[12px] font-semibold text-white">Featured</span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex h-6 flex-nowrap items-center gap-1.5 overflow-hidden">
            <VendorBadge vendor={listing.vendor} size="sm" />
            {listing.type !== 'physical' && (
              <span className="shrink-0 rounded-full bg-[#EEE9FB] px-2.5 py-1 text-[12px] font-semibold text-[#3B2A7A]">Digital</span>
            )}
          </div>
          <h3 className="line-clamp-2 h-10 text-[15px] font-semibold leading-snug">{listing.title}</h3>
          {listing.description && (
            <p className="line-clamp-2 h-9 text-xs leading-normal text-on-surface-variant">{listing.description}</p>
          )}
          <div className="mt-auto flex items-center gap-2">
            {listing.slashPrice != null && (
              <span className="text-sm text-on-surface-variant line-through tabular-nums">{formatNaira(listing.slashPrice)}</span>
            )}
            <span className="font-semibold tabular-nums text-electric-blue">{formatNaira(listing.price)}</span>
          </div>
        </div>
      </Link>
      <WishlistButton listingId={listing.id} className="absolute right-3 top-3" />
    </article>
  );
}
