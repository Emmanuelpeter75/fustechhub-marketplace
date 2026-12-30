import type { ListingType, VendorKind } from '../data/catalog';

// Shop filters, kept in the URL so links can be shared. The server applies them.
export type PriceBand = 'any' | 'under-5000' | '5000-25000' | 'over-25000';
export type SortKey = 'newest' | 'price-asc' | 'price-desc';

export interface ShopFilters {
  q: string;
  cat: string; // physical category slug, or 'all'
  vendor: 'all' | VendorKind;
  price: PriceBand;
  sort: SortKey;
  type: 'all' | ListingType;
}

const PRICE_BANDS: readonly PriceBand[] = ['any', 'under-5000', '5000-25000', 'over-25000'];
const SORTS: readonly SortKey[] = ['newest', 'price-asc', 'price-desc'];
const VENDOR_KINDS = ['all', 'student', 'business'] as const;
const TYPES = ['all', 'physical', 'digital', 'course'] as const;

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function parseFilters(params: URLSearchParams): ShopFilters {
  const type = pick(params.get('type'), TYPES, 'all');
  // Categories are physical only, so they are ignored for digital and course filters.
  const cat = type === 'all' || type === 'physical' ? (params.get('cat') ?? 'all') : 'all';
  return {
    q: (params.get('q') ?? '').trim(),
    cat,
    vendor: pick(params.get('vendor'), VENDOR_KINDS, 'all'),
    price: pick(params.get('price'), PRICE_BANDS, 'any'),
    sort: pick(params.get('sort'), SORTS, 'newest'),
    type,
  };
}

export function filtersToParams(f: ShopFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.cat !== 'all') p.set('cat', f.cat);
  if (f.vendor !== 'all') p.set('vendor', f.vendor);
  if (f.price !== 'any') p.set('price', f.price);
  if (f.sort !== 'newest') p.set('sort', f.sort);
  if (f.type !== 'all') p.set('type', f.type);
  return p;
}

// Applies a change to the filters and returns the new URL parameters.
// Categories are physical only, so switching to digital or courses clears the category.
export function applyFilterPatch(current: ShopFilters, patch: Partial<ShopFilters>): URLSearchParams {
  const next = { ...current, ...patch };
  if (next.type !== 'all' && next.type !== 'physical') next.cat = 'all';
  return filtersToParams(next);
}
