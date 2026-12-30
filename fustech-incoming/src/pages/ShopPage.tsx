import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ListingCard } from '../components/ListingCard';
import { EmptyState } from '../components/ui';
import { ErrorBlock, SkeletonCardGrid } from '../components/DataState';
import { CATEGORIES, TYPE_LABELS, categoryBySlug } from '../data/catalog';
import { useApi, type ApiListing } from '../lib/api';
import { applyFilterPatch, filtersToParams, parseFilters, type ShopFilters } from '../lib/filters';
import { groupListings } from '../lib/groups';

const selectClass = 'field py-2.5';

export default function ShopPage() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);
  const qs = filtersToParams(filters).toString();
  const req = useApi<{ listings: ApiListing[] }>(`/api/listings${qs ? `?${qs}` : ''}`);
  const results = req.data?.listings ?? [];

  // With no filters set, the shop shows every product grouped by category.
  // Any filter or search shows a flat list.
  const noFilters =
    !filters.q && filters.cat === 'all' && filters.vendor === 'all' && filters.price === 'any' && filters.type === 'all' && filters.sort === 'newest';
  const groups = noFilters ? groupListings(results) : null;

  const update = (patch: Partial<ShopFilters>) => setParams(applyFilterPatch(filters, patch), { replace: true });

  const showCategories = filters.type === 'all' || filters.type === 'physical';
  const title = categoryBySlug(filters.cat)?.label ?? (filters.type !== 'all' ? TYPE_LABELS[filters.type] : 'All Products');

  return (
    <div className="space-y-6">
      <header>
        <h1 className="mb-1 font-headline text-[26px] font-semibold md:text-[36px]">{title}</h1>
        <p className="text-on-surface-variant">
          Discover meals, groceries, products, digital resources and courses from FUSTECH sellers.
        </p>
      </header>

      <div className="space-y-4">
        <label className="block">
          <span className="sr-only">Search products</span>
          <input
            type="search"
            className="field"
            placeholder="Search products, food, services and more..."
            value={filters.q}
            onChange={(e) => update({ q: e.target.value })}
          />
        </label>

        {showCategories && (
          <div role="group" aria-label="Category" className="flex gap-2 overflow-x-auto pb-1">
            <button type="button" className={`chip shrink-0 ${filters.cat === 'all' ? 'chip-active' : ''}`} onClick={() => update({ cat: 'all' })}>
              All
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.slug}
                type="button"
                className={`chip shrink-0 whitespace-nowrap ${filters.cat === c.slug ? 'chip-active' : ''}`}
                onClick={() => update({ cat: c.slug })}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
            Product type
            <select className={selectClass} value={filters.type} onChange={(e) => update({ type: e.target.value as ShopFilters['type'] })}>
              <option value="all">All types</option>
              <option value="physical">Physical products</option>
              <option value="digital">Digital products</option>
              <option value="course">Online courses</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
            Seller
            <select className={selectClass} value={filters.vendor} onChange={(e) => update({ vendor: e.target.value as ShopFilters['vendor'] })}>
              <option value="all">All sellers</option>
              <option value="student">Student Vendors</option>
              <option value="business">Business Vendors</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
            Price
            <select className={selectClass} value={filters.price} onChange={(e) => update({ price: e.target.value as ShopFilters['price'] })}>
              <option value="any">Any price</option>
              <option value="under-5000">Under ₦5,000</option>
              <option value="5000-25000">₦5,000 – ₦25,000</option>
              <option value="over-25000">Above ₦25,000</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
            Sort
            <select className={selectClass} value={filters.sort} onChange={(e) => update({ sort: e.target.value as ShopFilters['sort'] })}>
              <option value="newest">Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </label>
        </div>
      </div>

      {req.loading && <SkeletonCardGrid count={8} />}
      {req.error && <ErrorBlock />}

      {!req.loading && !req.error && (
        <>
          <p className="text-sm text-on-surface-variant" aria-live="polite">
            {results.length} listing{results.length === 1 ? '' : 's'}
          </p>

          {results.length === 0 ? (
            <EmptyState
              icon="search_off"
              title="No matching listings found"
              body="Try clearing one of your filters, or search with a different keyword."
              action={
                <button type="button" className="btn-secondary" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
                  Reset All Filters
                </button>
              }
            />
          ) : groups ? (
            <div className="space-y-10">
              {groups.map((g) => (
                <section key={g.key} aria-labelledby={`group-${g.key}`} className="space-y-4">
                  <div className="flex items-end justify-between gap-3">
                    <h2 id={`group-${g.key}`} className="section-title mb-0">
                      {g.label} <span className="text-base font-normal text-on-surface-variant">({g.items.length})</span>
                    </h2>
                    <Link to={g.href} className="shrink-0 text-sm font-semibold text-electric-blue">Show only this</Link>
                  </div>
                  <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
                    {g.items.map((l) => (
                      <ListingCard key={l.id} listing={l} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {results.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
