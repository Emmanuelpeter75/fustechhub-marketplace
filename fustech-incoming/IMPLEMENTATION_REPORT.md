# FUSTECHHub Marketplace — Issues 1–11 Implementation Report

Complete updated project delivered as **`fustech-marketplace-issues1-11.zip`** (157 files).
Stack: React + Vite SPA, Hono on Cloudflare Pages Functions/Workers, Turso SQLite, Cloudinary, Resend.

## Verification results
- **Type checks:** `tsc -p tsconfig.app.json --noEmit` ✅ and `tsc -p tsconfig.worker.json --noEmit` ✅
- **Tests:** `vitest run` → **170/170 passing** (20 test files)
- **Build:** `vite build` ✅ (97 modules, no errors)

## Issues implemented

### 1. Admin header redesign (`src/pages/AdminPage.tsx`)
Replaced the constrained hamburger box with a full-width, sticky mobile header. The hamburger is now a larger prominent `h-11 w-11` button at the top-left, paired with the brand. Removed the inline Store link and extra profile sections from this header (they live in the drawer). Desktop sidebar and mobile slide-over drawer + all nav functionality preserved.

### 2. Student Seller badge (`src/components/ui.tsx`, `src/components/ListingCard.tsx`)
Refined the compact `VendorBadge`: `shrink-0`, `whitespace-nowrap`, tighter padding (`px-1.5 py-[1px] text-[9px]`) so it sits cleanly in the fixed-height card row without overflow or overlap. Other seller-type badges and card design preserved.

### 3. Business Vendor registration → two steps (`server/auth/sellers.ts`, `server/routes/sellers.ts`, `src/pages/VendorRegisterPage.tsx`, `src/pages/VendorDashboardPage.tsx`, `server/auth/login.ts`, `src/lib/session.ts`)
- **Step 1** (`/vendor/register` → `POST /api/vendor/register`): Full Name, Email, Password, Confirm Password → creates the auth account only (role `business_vendor`, email verification hash). Sends the verification link. No vendor row → email verification grants no vendor privileges.
- **Step 2** (`POST /api/vendor/business-profile`): after verification + sign-in, collects Business Name, Owner, Phone/WhatsApp, Address/Location, Category, Description → creates the vendor (status `pending`) + business profile. Same auth account across both steps; no duplicate accounts; no email re-request in Step 2. Progress persists (the account exists, user can log back in and continue).
- Admin alert fires at Step 2 submission (not at email verification). Admin approve/reject via existing `decideVendor`. Only approved vendors get vendor privileges (enforced by `requireApprovedSeller`).
- Login gate relaxed: a verified business vendor can sign in regardless of vendor status (needed to complete Step 2 / see status / resubmit); privileges still gated separately.

### 4. Sell on FUSTECHHub CTA redirect (`src/components/SellCTA.tsx`, `src/pages/HomePage.tsx`)
New `SellCTA` component resolves the destination from the real session/seller status: guest → `/login` (account-type chooser); signed-in student/buyer → `/student/register`; existing student seller → `/dashboard`; approved business vendor → `/dashboard`; pending business vendor → `/vendor`; rejected → `/vendor/register`. Replaces the hardcoded `/student/register` link.

### 5. Admin Overview Recent Activity (`server/catalog/admin.ts`, `server/routes/sellers.ts`, `src/pages/AdminPage.tsx`, `migrations/0011_activity_history.sql`)
- New `activity_hidden` table records which activity IDs an admin has hidden — deleting a history entry removes **only** the entry, never the underlying user/order/product.
- `recentActivities` now accepts a `days` range and excludes hidden entries.
- Overview UI: date-range selector (Last 7 Days / Last 30 Days), activities grouped by date (Today/Yesterday/dated), limited initial items per date (3), "Show more" per date, and a delete button per entry (calls `POST /api/admin/activities/:id/hide`). Registrations, seller applications, orders, product submissions/approvals all preserved.

### 6. Warn Seller email failure (`server/catalog/reports.ts`, `server/routes/reports.ts`, `server/email/notify.ts`, `src/pages/AdminPage.tsx`)
**Root cause:** `warnReport` queried `v.email` from the `vendors` table, which has no `email` column (email lives on `users`), so the recipient was empty and the email never sent — yet the endpoint returned success.
- Fixed the SQL to `JOIN users` (correct email retrieval).
- `notify` now returns whether the provider accepted the send; `warnReport` returns `emailSent`; the route returns `{ ok, emailSent }`.
- Frontend shows "Seller warning email sent." only when `emailSent` is true, otherwise an error pointing to `RESEND_API_KEY` / sender domain. Never shows success on provider failure.
- Also fixed a pre-existing bug: `warnReport` referenced a non-existent `actioned_at` column.

### 7. Contact page (`src/pages/ContactPage.tsx`, `server/routes/public.ts`, `server/env.ts`)
Added a "Message Us on WhatsApp" button (opens `https://wa.me/<number>`) and a "Contact Us by Email" button (opens mail app pre-filled). Values come from `GET /api/config`, populated from `SUPPORT_WHATSAPP` / `SUPPORT_EMAIL` env vars. Until provided, clearly identifiable placeholders are shown with a note. All Marketplace Contact links already point to `/contact`.

### 8. Product edit & re-approval (`server/catalog/listings.ts`, `server/routes/listings.ts`, `src/pages/NewListingPage.tsx`)
**Root cause:** `updateListing` never set `status`, so edits kept the prior status.
- `updateListing` now sets `status = 'pending'`, clears `reviewed_at`/`reviewed_by`, and preserves the rejection reason (so the seller can see what to correct). Edit route fires the same admin new-submission alert (marked "Returned to review after seller edit") and returns `{ ok, status: 'pending' }`.
- Frontend toast now says the product is back in the admin review queue. Not publicly visible until re-approved.

### 9. Order Tracking (`src/components/OrderTracking.tsx`, `src/components/OrderDetails.tsx`)
- "Track Order" button on the buyer Order Details view reveals a tracking section that auto-loads from the order's real DB status (already loaded by the existing ownership-checked `GET /api/orders/:ref`).
- Physical timeline: Order Placed → Waiting for Payment → Payment Confirmed → Awaiting Delivery/Collection → Delivered → Order Completed.
- Digital/course timeline: Order Placed → Waiting for Payment → Payment Confirmed → Digital Access Available → Order Completed (no physical stages).
- Current stage highlighted; completed checked; upcoming dimmed. Order reference is visible and copyable. Backend ownership checks already prevent ID/URL tampering. No public tracking page, no manual Order ID entry.

### 10. Footer positioning (`src/components/Chrome.tsx`)
Layout is now a flex column (`flex min-h-dvh flex-col`) with `main` as `flex-1`. Short pages push the footer to the bottom of the viewport; long pages place it after content. No overlap, no excessive fixed positioning.

### 11. Product upload form + digital display (`server/catalog/listings.ts`, `src/pages/NewListingPage.tsx`, `server/catalog/queries.ts`, `src/lib/api.ts`, `src/pages/ListingPage.tsx`)
- **A.** Physical: removed Unit/Quantity (Stock) field; label is now **Product Name** for physical (Title kept for digital/courses). Stock is now optional in the backend (preserved on edit when not sent) — existing records unaffected.
- **B.** Digital file type: free-text → dropdown (PDF, MP4, ZIP, DOCX, Other); "Other" reveals a custom text field. Saved correctly in `listing_digital.format`.
- **C.** Digital access link: added instruction text above the field ("Upload your digital product to Google Drive or another cloud storage service, then paste the shareable link here. Ensure buyers can access the file after purchase."). Works with Google Drive/Dropbox/OneDrive etc.
- **D.** Digital product details page shows a file-type tag (actual saved type, supports custom "Other"); not on cards; handles missing type gracefully.

## Migration files
- **`migrations/0011_activity_history.sql`** — new `activity_hidden` table for Issue 5 history removal.

## Env vars / config to provide
| Variable | Where | Purpose |
|---|---|---|
| `RESEND_API_KEY` | secret (`.dev.vars` / Cloudflare Settings) | Resend email sending (Issue 6). Already required. |
| `EMAIL_FROM` | `wrangler.toml` vars | Resend sender address. **Must use the correct Resend-verified domain.** Current value is `noreply@fustechhub.com.ng` — update to the verified sender domain. I did not invent a new address. |
| `SUPPORT_WHATSAPP` | `wrangler.toml` vars / `.dev.vars` | WhatsApp support number for the Contact page (Issue 7). Unset → placeholder shown. |
| `SUPPORT_EMAIL` | `wrangler.toml` vars / `.dev.vars` | Support email for the Contact page (Issue 7). Unset → placeholder shown. |

## Manual configuration / live-credential notes
- **Email sending (Issue 6):** The SQL/recipient/feedback bug is fixed and tested. Actual delivery requires a valid `RESEND_API_KEY` and a **verified sender domain** in Resend. I could not verify live delivery without credentials — set `EMAIL_FROM` to the verified domain and confirm in Resend.
- **Contact buttons (Issue 7):** Set `SUPPORT_WHATSAPP` and `SUPPORT_EMAIL` to real values; until then the page shows clearly identifiable placeholders.
- **Deploy:** run `pnpm install && pnpm build`, then `npx wrangler deploy` (Node ≥22 on your machine), add secrets, domain `market.fustechhub.com.ng`.
