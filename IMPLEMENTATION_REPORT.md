# FUSTECHHub Marketplace — Help & Support System

A complete, integrated Help & Support system, buyer/seller guides, Marketplace User
Agreement, FAQ, Terms of Use, Privacy Policy, a redesigned compact footer, and a favicon
built from the existing logo. Everything is wired into the existing project — no standalone
demo, no invented contact details or guarantees.

## New routes

| Route | Page |
|-------|------|
| `/help-support` | Central Help & Support page (8 sections, sidebar + mobile dropdown, scroll-spy, hash navigation) |
| `/faq` | Searchable, expandable FAQ with categories and Read More links |
| `/contact` | Honest contact page using the real support channels |
| `/terms` | Terms of Use |
| `/privacy` | Privacy Policy (grounded in the actual data practices) |

## What was built

### Help & Support page (`/help-support`)
- Clean, app-like interface with 8 sections, each with a stable kebab-case HTML id:
  `marketplace-guide`, `buyer-guide`, `seller-guide`, `marketplace-rules`,
  `user-agreement`, `orders-payments-delivery`, `digital-products`,
  `complaints-and-support`.
- **Desktop:** compact, sticky left sidebar listing all sections; highlights the active
  section as you scroll; main content at a comfortable reading width.
- **Mobile / PWA:** compact "Navigate to a section ▼" dropdown at the top that expands to
  the full list, navigates and closes on selection, and indicates the current section. No
  permanent sidebar, no bottom link list. Desktop sidebar and mobile dropdown share the
  same section list and IDs (always in sync).
- Sub-sections also carry stable ids (`buyer-order-placement`, `buyer-payment`,
  `buyer-delivery`, `buyer-cancellation`, `buyer-digital-access`,
  `seller-listing-approval`, `seller-responsibilities`, `seller-order-fulfilment`,
  `seller-payment-confirmation`, `prohibited-products`, `reporting-a-seller`, etc.).
- **Hash navigation:** clicking a section (sidebar, dropdown, or a contextual help link)
  scrolls to it, briefly emphasizes it, offsets for the sticky header, preserves the URL
  hash, works on refresh, and supports keyboard + back navigation.

### Content (all grounded in the confirmed Marketplace workflow)
- **Marketplace Guide** — what it does / who can use it / does vs does-not, plus the
  confirmed facts (student focus, listing types, admin approval, WhatsApp, no payments,
  no delivery, verified seller identity, digital links reviewed).
- **Buyer Guide** — step-by-step order placement, payment, delivery/collection,
  cancellation, and digital access.
- **Seller Guide** — unified for Student Sellers and Business Vendors (with the
  difference highlighted), listing approval, responsibilities, order workflow, payment
  confirmation, and problems.
- **Marketplace Rules & Safety** — prohibited products/practices and reporting & moderation
  (no promise that every report leads to a ban/refund).
- **Marketplace User Agreement** — responsibilities of buyers, student sellers and
  business vendors; no invented guarantees.
- **Orders, Payments & Delivery** — a dedicated does/does-not section making the
  Marketplace's limits clear.
- **Digital Products & Courses** — how access links are reviewed and auto-released.
- **Complaints, Disputes & Support** — how to get help and what to expect.

### FAQ (`/faq`)
- Searchable (matches question + answer text) with expandable answers.
- Categories: General, Buying, Digital products, Selling, Safety and support — covering
  all the required questions.
- Each answer can link **Read More** to the relevant Help & Support section.

### Contact (`/contact`)
- No pre-existing Contact page existed. This page routes users to the **real** support
  channels (the report feature on listings, seller WhatsApp, admin support) and links to
  Help & Support and FAQ. No contact details were invented.

### Terms of Use (`/terms`) & Privacy Policy (`/privacy`)
- Separate, readable legal pages (not part of the guide).
- **Privacy Policy** reflects the actual project: FUSTECHHub OAuth identity (sub/email/name,
  tokens not stored), hashed passwords and session tokens, email verification, seller &
  listing data, order data, reports, image uploads, Resend emails, Cloudinary, Turso,
  Cloudflare; no payment data (the Marketplace doesn't process payments); no data selling.
  Unconfirmed operational details (exact retention periods, formal security audit, data
  access/deletion procedures) are explicitly flagged **"For review"** rather than invented.

### Footer redesign (`src/components/Chrome.tsx`)
- Compact, app-style footer: small typography, subtle top border, minimal padding,
  horizontal link layout that wraps on mobile.
- Links: **FAQ · Contact · Help & Support · Terms of Use · Privacy Policy**.
- Visible disclaimer beneath: *"FUSTECHHub Marketplace is an independent student marketplace
  and is not officially affiliated with FUSTECH or LASU."*
- No large columns or graphic sections. The mobile bottom navigation is untouched.

### Contextual help icons
A reusable `HelpIcon` (question-mark link) was added and placed on real surfaces, each
linking to the most relevant section:
- Buyer order page header → `buyer-order-placement`
- Order payment status → `buyer-payment` (buyer) / `seller-payment-confirmation` (seller)
- Order delivery/pickup → `buyer-delivery` / `seller-order-fulfilment`
- Digital access link areas → `buyer-digital-access` / `digital-products`
- Seller "Mark as Paid" / "Mark as Delivered" → `seller-payment-confirmation` / `seller-order-fulfilment`
- Seller listing form → `seller-listing-approval`
- Report a product → `reporting-a-seller` + `prohibited-products`

All are real anchor links (`/help-support#<section>`), keyboard accessible, bookmarkable.

### Favicon & PWA
- Generated favicon sizes from the **existing** `public/logo.png` (no new logo): 16, 32,
  48 px PNGs, an 180px apple-touch-icon, and 192/512 PWA icons.
- Added `<link rel="icon">`, `apple-touch-icon`, and `<link rel="manifest">` to
  `index.html`, plus a new `public/manifest.webmanifest` (theme/background colours and
  icons). The main logo and branding are unchanged.

## Files changed (27)

**New:** `src/components/HelpIcon.tsx`, `Accordion.tsx`, `HelpParts.tsx`, `HelpNav.tsx`,
`LegalLayout.tsx`, `src/lib/helpSections.ts`, `useHelpScroll.ts`,
`src/pages/HelpSupportPage.tsx`, `FaqPage.tsx`, `ContactPage.tsx`, `TermsPage.tsx`,
`PrivacyPage.tsx`, `public/manifest.webmanifest`, `public/favicon-*.png`,
`public/apple-touch-icon.png`, `public/pwa-*.png`.

**Modified:** `src/App.tsx` (routes + imports), `src/components/Chrome.tsx` (footer),
`src/components/OrderDetails.tsx`, `src/pages/OrdersPage.tsx`, `SellerOrderPage.tsx`,
`NewListingPage.tsx`, `ReportListing.tsx` (contextual help icons), `index.html`
(favicon refs).

## Verification

- `tsc` (app + worker) — clean
- `vitest` — 162/162 pass
- `vite build` — clean (95 modules); new routes and content confirmed in the bundle
- Static serve — root, favicons, and manifest all return HTTP 200

## Apply on your machine

1. Extract the ZIP to a folder named `fustech-help-support`.
2. In PowerShell:
   ```powershell
   powershell -ExecutionPolicy Bypass -File "C:\Users\HomePC\Downloads\fustech-help-support\apply-help-support.ps1"
   ```
3. Verify and deploy: `pnpm typecheck && pnpm test && pnpm build` then `pnpm deploy`.

## Testing checklist (run after deploy)

- Footer links (FAQ, Contact, Help & Support, Terms, Privacy)
- Help & Support sidebar + mobile dropdown navigation
- FAQ search and expand
- Section anchor navigation + highlight (e.g. `/help-support#buyer-payment`)
- Question-mark help icons on order/listing/report pages
- Direct links with section IDs after refresh
- Mobile layout and bottom navigation
- Terms and Privacy routes
- Existing buying/selling flows unaffected
