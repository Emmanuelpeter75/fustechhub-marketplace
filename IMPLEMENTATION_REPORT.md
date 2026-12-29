# FUSTECHHub Admin Dashboard — Stitch UI Integration

## Summary

The 8 redesigned Stitch Admin Dashboard screens have been integrated into the existing
FUSTECHHub Marketplace admin dashboard at `src/pages/AdminPage.tsx`, making the Stitch UI
the **actual admin interface**. All existing backend functionality, workflows, database
operations, API integrations, permissions, and business logic are preserved — nothing was
replaced with dummy data or frontend-only interactions.ok

## Files changed (10)

| File | Change |
|------|--------|
| `src/pages/AdminPage.tsx` | **Rewritten** — full Stitch-based admin UI (8 sections, sidebar drawer, all modals). |
| `tailwind.config.ts` | Rewritten with the full Stitch design token set (light-* palette, typography scale, gutter/page-margin spacing). Existing marketplace colours retained. |
| `server/auth/sellers.ts` | `overviewCounts` extended with the 8 required stats; `/api/admin/overview` now also returns `activities`. |
| `server/catalog/admin.ts` | `AdminListing.imageUrl` (via `listingImageUrls`); new `recentActivities(db, limit)` informational feed. |
| `server/catalog/orders.ts` | `listAdminOrders` adds a `completed` view + `imageUrl` + `sellerWhatsapp` + `createdAt`; `ORDER_SELECT` exposes `listing_id` and `seller_whatsapp`. |
| `server/catalog/locations.ts` | New `editLocation` and `removeLocation` (guarded against listings still using the location). |
| `server/catalog/reports.ts` | New `warnReport` (email seller + audit log + mark report `actioned`). |
| `server/routes/reports.ts` | `/api/admin/reports/:id/action` accepts `warn` (with optional note) alongside `dismiss`/`hide`. |
| `server/routes/listings.ts` | New `POST /api/admin/pickup-locations/:id/edit` and `POST /api/admin/pickup-locations/:id/remove`. |
| `server/routes/sellers.ts` | Overview route returns `{ counts, activities }`. |

## What was implemented (per screen)

### Overview
- 8 required statistic cards: **Pending Vendor Approvals, Pending Listing Approvals,
  Approved Sellers, Featured Products, Total Product Listings, Buyer Accounts, Total Orders,
  Completed Orders**. Each links to its management page and a filtered tab
  (e.g. Pending Vendor Approvals → Vendor Management → Pending tab).
- **Correction applied:** the Pending Approvals section with direct approve/reject was
  **removed**. Recent Activities is informational only (registrations, submissions, approvals,
  new orders, completions, reports over 30 days) — no approve/reject actions on the Overview.
- Approval actions remain inside the relevant management section.

### Vendor Management
- Tabs **All / Pending / Approved / Rejected**; student sellers and business vendors together
  with a clear type badge. Search + vendor-type filter.
- Manage modal: **pending → Approve + Close**; **approved → details + Close (no Approve) +
  View Store** (only approved vendors get View Store); rejected → Inspect + Re-approve.
- Approval/rejection logic fully preserved (rejection requires a reason shown to the seller).
- No vendor history (per spec).

### Product Listing
- Tabs **All / Approved / Pending / Rejected / Archived / Removed / Featured**; search +
  category + product-type filters. Product image, detailed inspection modal, View in Store.
- Approved products: **Mark as Sold Out, Archive, Remove**.
- **Featured is a toggle switch** (not a Feature button) that calls `feature`/`unfeature`
  to correctly add/remove featured status. Featured tab shows reorder Up/Down controls.
- Approval/rejection/editing/archiving/removal/featured logic preserved.

### Categories
- Accordion layout with counts. Expanding a category shows **approved products only**
  (`view=approved&category=...`) — pending/rejected/archived/removed do not appear.
- Same product management UI/actions inside the expanded category.

### Pickup Locations
- Add Location form/modal preserved. Campus selection is a **dropdown restricted to exactly
  FUSTECH Epe / LASU Epe / YABATECH / LASUED**, used throughout.
- Location cards with Edit / Remove / Turn on-off. Remove is refused while listings still
  use the location (backend guard).

### Orders
- Tabs **All / Waiting for Payment / Link Expired / Paid / Completed**; All shows every order.
- Order Workspace modal: product image, type, buyer name/phone, seller name/phone, pickup or
  digital delivery, payment status, order timeline.
- Full workflow preserved: order creation (Waiting for Payment), seller email notification,
  admin inspection, seller marks Paid, **7-day payment-confirmation link expiry**, admin
  issues a replacement link (`renew-link`), all status transitions/permissions. No new payment
  gateway.

### Reports & Moderation
- Report cards with reason, evidence, reporter, date. Review modal inspects the reported
  product and details.
- Actions: **Dismiss**, **Warn Seller**, **Hide Product** — all wired to the existing
  `/api/admin/reports/:id/action` endpoint.
- **Warn Seller** (user-approved): emails the seller a moderation warning (optional note),
  records an audit-log entry, and marks the report `actioned` (same status path as Hide).
  End-to-end, not a stub.

### Settings
- Account info card, Change Password (current / new / confirm), Sign Out. Existing
  `/api/admin/change-password` preserved. No unrelated settings added.

### Responsive
- Desktop: persistent left sidebar. Mobile/tablet: hamburger opens a sidebar **drawer**;
  **no horizontal top nav**. Page margins, card grids, and modals are responsive; modals
  scroll on small screens.

## Verification performed

- `tsc -p tsconfig.app.json --noEmit` — clean
- `tsc -p tsconfig.worker.json --noEmit` — clean
- `vitest run` — **162/162 tests pass** (20 files)
- `vite build` — clean (83 modules, production bundle produced)
- Static serve of `dist` — HTTP 200, correct app title

## Notes / limitations

- The Stitch mockup's location "Optional Description" field was not added: the
  `pickup_locations` table has no description column, and adding one would require a
  migration (avoided per constraints). Campus + Location Name are stored as before.
- Vendor "View Store" links to the existing `/stores/:slug` storefront route; product
  "View in Store" links to the existing `/listing/:id` route.
- Overview stat values and the Recent Activities feed come from live backend queries — no
  hardcoded/dummy numbers.
