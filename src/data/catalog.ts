// Fixed reference data only: the physical categories and labels.
// Sellers, listings and orders come from the database through the API.

export type ListingType = 'physical' | 'digital' | 'course';
export type VendorKind = 'student' | 'business';

export interface Category {
  slug: string;
  label: string;
  icon: string;
  tone: string;
}

// Physical categories, shared by students and business vendors.
// Mirrors the categories seeded in migrations/0003_categories.sql.
export const CATEGORIES: Category[] = [
  { slug: 'food', label: 'Food & Grocery', icon: 'restaurant', tone: 'bg-[#FFF1E6]' },
  { slug: 'books', label: 'Books', icon: 'menu_book', tone: 'bg-[#EAF6EC]' },
  { slug: 'beauty-fashion', label: 'Beauty & Fashion', icon: 'checkroom', tone: 'bg-[#FCEAF2]' },
  { slug: 'electronics', label: 'Electronics & Gadgets', icon: 'devices', tone: 'bg-sky-tint' },
  { slug: 'other-essentials', label: 'Other Essentials', icon: 'category', tone: 'bg-[#EFEDF0]' },
];

export const TYPE_LABELS: Record<ListingType, string> = {
  physical: 'Physical Products',
  digital: 'Digital Products',
  course: 'Online Courses',
};

// How many featured products the homepage shows. "View all" shows the rest.
export const FEATURED_HOME_LIMIT = 4;

export function categoryBySlug(slug: string | null): Category | undefined {
  return slug ? CATEGORIES.find((c) => c.slug === slug) : undefined;
}
