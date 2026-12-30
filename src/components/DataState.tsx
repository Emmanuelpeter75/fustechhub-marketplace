import { ErrorPage } from './ErrorPage';

// Loading and error placeholders. Loading uses shimmer skeletons that mimic the shape of the
// content being fetched, rather than literal "Loading..." text.

// Generic page-level loading: a stack of shimmer bars centered in a card.
export function LoadingBlock({ label }: { label?: string }): null | JSX.Element {
  return (
    <div className="card p-6" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label ?? 'Loading'}…</span>
      <div className="space-y-3">
        <div className="skeleton h-5 w-2/3" />
        <div className="skeleton h-4 w-1/2" />
        <div className="skeleton h-4 w-4/5" />
      </div>
    </div>
  );
}

// A skeleton that mimics a listing card: photo box, vendor/type row, title, description, price.
export function SkeletonCard() {
  return (
    <article className="card group relative flex flex-col overflow-hidden">
      <div className="skeleton aspect-[4/3] w-full" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="skeleton h-5 w-3/4" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-4 w-5/6" />
        <div className="skeleton mt-auto h-5 w-1/3" />
      </div>
    </article>
  );
}

// Renders a grid of skeleton cards, matching the listing-card grids on shop/featured/storefront.
export function SkeletonCardGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

// A skeleton that mimics a store card: avatar circle, title, description, location, count.
export function SkeletonStoreCard() {
  return (
    <div className="card flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="skeleton h-12 w-12 shrink-0 rounded-full" />
        <div className="skeleton h-6 w-16 rounded-full" />
      </div>
      <div className="skeleton h-6 w-3/4" />
      <div className="skeleton h-4 w-full" />
      <div className="skeleton h-4 w-2/3" />
      <div className="skeleton mt-auto h-4 w-16" />
    </div>
  );
}

// Renders a grid of skeleton store cards.
export function SkeletonStoreGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonStoreCard key={i} />
      ))}
    </div>
  );
}

// A skeleton that mimics a stat card: a label line and a large value line.
export function SkeletonStatCard() {
  return (
    <div className="card p-5">
      <div className="skeleton h-4 w-2/3" />
      <div className="skeleton mt-3 h-7 w-1/2" />
      <div className="skeleton mt-2 h-4 w-1/4" />
    </div>
  );
}

// Renders a grid of skeleton stat cards, matching the admin overview grid.
export function SkeletonStatGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonStatCard key={i} />
      ))}
    </div>
  );
}

// A skeleton that mimics a list/table row: a title line, a subtitle line, and a button row.
export function SkeletonRow() {
  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-2">
          <div className="skeleton h-5 w-2/3" />
          <div className="skeleton h-4 w-1/2" />
        </div>
        <div className="skeleton h-6 w-20 rounded-full" />
      </div>
      <div className="skeleton h-10 w-full" />
    </li>
  );
}

// Renders a stack of skeleton rows for list-style loading (admin tables, seller listings, etc.).
export function SkeletonRowList({ count = 3 }: { count?: number }) {
  return (
    <ul className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonRow key={i} />
      ))}
    </ul>
  );
}

// A skeleton that mimics the listing detail page: a large photo box beside a column of lines.
export function SkeletonDetail() {
  return (
    <div className="space-y-10" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="grid gap-8 md:grid-cols-2">
        <div className="skeleton aspect-[4/3] w-full rounded-3xl" />
        <div className="space-y-5">
          <div className="skeleton h-6 w-1/3" />
          <div className="skeleton h-8 w-3/4" />
          <div className="skeleton h-8 w-1/2" />
          <div className="skeleton h-16 w-full" />
          <div className="skeleton h-12 w-full" />
        </div>
      </div>
      <div className="space-y-4">
        <div className="skeleton h-6 w-1/4" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-4 w-5/6" />
      </div>
    </div>
  );
}

// Shown when the API is loading, or when it can't be reached. Uses the global
// ErrorPage so the experience is consistent across the app.
export function ErrorBlock() {
  return (
    <ErrorPage variant="server" message="We couldn't load this right now. Please try again in a moment." />
  );
}
