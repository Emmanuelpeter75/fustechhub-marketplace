import { CATEGORIES } from '../data/catalog';

export interface ListingGroup<T> {
  key: string;
  label: string;
  href: string; // link to show only this group
  items: T[];
}

// Groups listings by category, then digital products and courses. Empty groups are left out.
export function groupListings<T extends { type: string; categorySlug: string | null }>(listings: T[]): ListingGroup<T>[] {
  const physical: ListingGroup<T>[] = CATEGORIES.map((c) => ({
    key: c.slug,
    label: c.label,
    href: `/shop?cat=${c.slug}`,
    items: listings.filter((l) => l.categorySlug === c.slug),
  }));
  const extra: ListingGroup<T>[] = [
    { key: 'digital', label: 'Digital Products', href: '/shop?type=digital', items: listings.filter((l) => l.type === 'digital') },
    { key: 'course', label: 'Online Courses', href: '/shop?type=course', items: listings.filter((l) => l.type === 'course') },
  ];
  return [...physical, ...extra].filter((g) => g.items.length > 0);
}
