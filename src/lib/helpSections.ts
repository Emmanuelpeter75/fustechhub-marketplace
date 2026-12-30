// The canonical list of Help & Support sections. Both the desktop sticky sidebar and
// the mobile dropdown read from this so the two navigations always stay in sync, and
// the IDs stay stable even if headings or content change.

export interface HelpSection {
  id: string;
  label: string;
  icon: string;
}

export const HELP_SECTIONS: HelpSection[] = [
  { id: 'marketplace-guide', label: 'Marketplace Guide', icon: 'storefront' },
  { id: 'buyer-guide', label: 'Buyer Guide', icon: 'shopping_cart' },
  { id: 'seller-guide', label: 'Seller Guide', icon: 'sell' },
  { id: 'marketplace-rules', label: 'Marketplace Rules & Safety', icon: 'gavel' },
  { id: 'user-agreement', label: 'Marketplace User Agreement', icon: 'assignment' },
  { id: 'orders-payments-delivery', label: 'Orders, Payments & Delivery', icon: 'receipt_long' },
  { id: 'digital-products', label: 'Digital Products & Courses', icon: 'play_lesson' },
  { id: 'complaints-and-support', label: 'Complaints & Support', icon: 'support_agent' },
];

// Canonical destination for contextual help icons. Centralised so a question mark
// always points at the right section and the link pattern is consistent.
export const HELP_PATH = '/help-support';

export function helpHref(sectionId: string): string {
  return `${HELP_PATH}#${sectionId}`;
}
