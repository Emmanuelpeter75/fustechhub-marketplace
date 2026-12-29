# FUSTECHHub Marketplace — handoff notes

Stack: React + Vite (frontend) + Hono on Cloudflare Pages Functions (server) + Turso (SQLite)
+ Cloudinary (photos) + Resend (email). Tests: Vitest (141 tests, all passing).
Run `pnpm test`, `pnpm typecheck`, `pnpm build`. Dev: `pnpm dev` (http://localhost:8788,
bind 0.0.0.0 — FUSTECHHub sign-in only allows `localhost` origin).like everything

**Working root: `/home/user/fustech-incoming/`** (extracted from the user's Drive zip
`fustech-send-to-agent.zip`). Stray root duplicate files from a bad prior extraction were
removed; canonical layout is `src/`, `server/`, `tests/`, `migrations/`, `functions/`,
`public/`, `scripts/`.

## Verified baseline (run this session, not trusted from notes)
- `pnpm test` → **141/141 passing, 18 files** (one flaky vitest-worker fetch timeout on the
  first run; clean on re-run — infrastructure, not a test failure).
- `pnpm typecheck` → clean (tsc app + worker, exit 0).
- `pnpm build` → succeeds (80 modules, dist JS 286 KB / CSS 24 KB).
- pnpm via `corepack pnpm` with `XDG_CONFIG_HOME=/home/user/.pnpm-home` +
  `PNPM_HOME=/home/user/.pnpm-home`; `pnpm approve-builds --all` required once for
  esbuild/workerd.

## Fixes applied this session (all verified by reading code + running tests)

1. **Digital/course `format`/`outline` round-trip on edit — FIXED.** Previously
   `getSellerListing` did not return `format` (digital) or `outline` (course), the frontend
   `EditListing` interface omitted them, and `updateListing` wrote them as `null`, silently
   clearing these fields on every edit. Now:
   - `server/catalog/listings.ts`: `getSellerListing` returns `format` (from `listing_digital`)
     and `outline` (parsed JSON array from `listing_courses`); `SellerListingDetail` interface
     extended; `updateListing` keeps them.
   - `src/pages/NewListingPage.tsx`: `EditListing` adds `format` + `outline`; state + pre-fill
     added; submit sends `format` (digital) and `outline` (course, one topic per line); new
     form fields added for both. **Added inline price validation** (100–5,000,000 naira) before
     submit.

2. **Loading states → skeleton/shimmer placeholders — DONE.** The checklist's "replace every
   plain Loading… with skeleton/shimmer" request is implemented across the whole codebase:
   - `src/index.css`: `.skeleton` utility with a shimmer animation (`skeleton-shimmer` sweep).
   - `src/components/DataState.tsx`: `LoadingBlock` now renders shimmer bars (not "Loading..."
     text); added `SkeletonCard`/`SkeletonCardGrid` (listing cards), `SkeletonStoreCard`/
     `SkeletonStoreGrid` (store cards), `SkeletonRow`/`SkeletonRowList` (list/table rows),
     `SkeletonDetail` (listing detail), `SkeletonStatCard`/`SkeletonStatGrid` (admin stats).
   - Converted every content-loading caller to the shape-matched skeleton: Shop, Featured,
     Storefront, Wishlist (card grids); Stores (store grid); Orders, SellerOrders,
     SellerListings, NewListingPage "My products", Admin listings/categories/locations/orders/
     reports (row lists); ListingPage (detail); Admin Overview (stat grid). Session-loading
     checks (Account, Dashboard, VendorDashboard, NewListingPage, SellerProfilePage,
     SellerOrderPage, Admin session) use the generic `LoadingBlock` shimmer.
   - `SellerOrderPage.tsx` inline "Loading order..." replaced with `LoadingBlock` shimmer.
   - Updated `tests/render.test.tsx` and `tests/entry-points.test.tsx` assertions from
     "Loading..." to "skeleton" to match the new behavior.

3. **Rejected vendor applications can be re-approved — FIXED.** `AdminPage.tsx`
   `VendorManagement`: the Approve button now renders for `status === 'pending'` **and**
   `status === 'rejected'` (label "Re-approve" when rejected); the Reject button still only
   shows for pending. Switching to the "Rejected" tab now offers re-approval.

4. **Resend-verification on vendor sign-in "please verify" message — DONE.**
   `src/pages/SellerLoginPage.tsx`: detects the 403 "Please verify your email" error from
   `/api/vendor/login` and renders a "Resend verification email" button that POSTs to
   `/api/vendor/resend-verification {email}`, with a success/error notice.

5. **Vendor sign-up confirmation tells user to check email — DONE.**
   `src/pages/VendorRegisterPage.tsx`: the post-submit screen now instructs the user to check
   their email and click the verification link before the account is visible to admin, with
   links to `/verify-email` and back to sign-in.

6. **Stray `AdminApplicationsPage.tsx` deleted** — already absorbed into `AdminPage.tsx`
   (route `/admin/applications` redirects to `/admin?section=vendors`).

## Checklist verification — confirmed working (read this session, not just name-searched)

**Account & auth:** business vendor sign-up sends a Resend verification email before the
account is visible to admin (`/api/vendor/register` emails a verify link; admin "new vendor"
alert fires at verify time, not signup). Sign-in blocked until verified (`signInWithPassword`
returns 403 "Please verify your email first…"). Vendor confirmation screen now tells them to
check email. `VerifyEmailPage` works end-to-end (link → confirm → admin queue) with resend.
Forgot/reset password works end-to-end (`/api/vendor/forgot-password`,
`/api/vendor/reset-password`). Sign-in shows distinct messages for "no account," "wrong
password," "wrong account type." Seller sign-in defaults to the Student tab with
color-differentiated active tab. **Unified identity:** a signed-in FUSTECHHub student with no
vendor profile reaches "Start your store"/apply-to-sell from both buyer and seller entry
points (one identity = one account); `/dashboard` does not redirect them away.

**Listings:** sellers edit own listings (physical/digital/course) with no admin re-approval
and no admin email (only brand-new listings alert admin). Digital/course edits now correctly
keep/update `format`+`outline` (fix #1). Product cards are fixed size (cropped photo box,
clamped title/desc). Tapping a card opens a working detail page with full description + all
photos; the previous blank-page hooks-order bug is fixed (`useState` declared before early
returns in `ListingPage.tsx`).

**Seller profile:** one store/profile page (`/seller/profile`) from the dashboard edits store
name, WhatsApp, description, and (business only) location + line of business — saves
immediately, no re-approval. Business vendor email change stores `pending_email` and requires
verification before effect; old email keeps working until then.

**Admin:** sidebar grouped Overview / Vendor Management (Student/Business × Pending/Approved/
Rejected) / Products & Listings (Pending/Approved/Rejected/Archived/Removed + Featured as a
tab with Up/Down reordering) / Categories / Pickup Locations / Reports / Settings (admin
change-password only — no dark/light mode). Overview shows plain numbers (pending approvals,
approved student sellers, approved business vendors, live listings, featured count, buyer
accounts) each linking to the right section. Rejected vendors can be re-approved (fix #3).
Admin can change own password.

**Branding:** header uses `/logo.png` with `onError` fallback to an "FH" text badge.
Transactional emails (verification, reset, order, admin alerts) include logo + light styling
(`esc()` escaping + `shell()` in `server/email/templates.ts`, `order-templates.ts`,
`admin-alerts.ts`).

**General UX polish:** inline form validation (WhatsApp format via `isValidNigerianWhatsApp`,
password match/length, listing price) before submit. Success actions show auto-dismissing
toasts (`useToast`, 4s). Session-expiry mid-action shows "Your session has expired. Please
sign in again." (distinct from store/listing status changes).

## Secrets needed in `.dev.vars` (not included in the zip)
`SESSION_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `RESEND_API_KEY`,
`ADMIN_NOTIFY_EMAIL`, `ADMIN_SETUP_TOKEN`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
`CLOUDINARY_API_SECRET`. Migration `0009_verification.sql` needs `pnpm db:migrate` run once
after pulling this update.

## User-side paths (for reference)
Project: `C:\Users\HomePC\Downloads\fustechhub-marketplace-pages\fustechhub-marketplace`;
backup `...\fustechhub-marketplace-backup-20261228-1127`.
