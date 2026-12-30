import { Link } from 'react-router-dom';
import type { ApiListing } from '../lib/api';
import { ListingCard } from './ListingCard';

// On phones: two cards show, and the rest swipe in. On larger screens: a grid.
export function ListingCarousel({
  id,
  title,
  description,
  viewAllHref,
  listings,
}: {
  id: string;
  title: string;
  description?: string;
  viewAllHref: string;
  listings: ApiListing[];
}) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id={id} className="section-title mb-1">{title}</h2>
          {description && <p className="text-on-surface-variant">{description}</p>}
        </div>
        <Link to={viewAllHref} className="shrink-0 text-sm font-semibold text-electric-blue">View all</Link>
      </div>
      <ul
        aria-label={`${title} products`}
        className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-4"
      >
        {listings.map((l) => (
          <li key={l.id} className="w-[46%] shrink-0 snap-start md:w-auto">
            <ListingCard listing={l} />
          </li>
        ))}
      </ul>
      {listings.length > 2 && <p className="text-xs text-on-surface-variant md:hidden">Swipe to see more, or tap View all.</p>}
    </section>
  );
}
