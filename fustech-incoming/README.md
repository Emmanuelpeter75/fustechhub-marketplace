# FUSTECHHub Marketplace

A campus marketplace for FUSTECH students and approved businesses. Built with React, Vite, Cloudflare Pages Functions (Hono), Turso (SQLite), Cloudinary (photos), and Resend (email).

## Setup

1. Install dependencies: `pnpm install`
2. Copy `.dev.vars.example` to `.dev.vars` and fill in the secrets:
   - `SESSION_SECRET`: any long random value (`openssl rand -base64 32`)
   - `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`: from Turso
   - `RESEND_API_KEY`: from Resend
   - `ADMIN_NOTIFY_EMAIL`: the admin address that receives alerts for new accounts, sellers, and products
   - `ADMIN_SETUP_TOKEN`: a one-time token for creating the first admin
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: from Cloudinary
3. Create the database tables: `pnpm db:migrate`
4. Run tests: `pnpm test`
5. Run the app: `pnpm dev`, then open `http://localhost:8788`

Use `localhost`, not `127.0.0.1`, for FUSTECHHub sign-in.

## Create the first admin

Run once, with the setup token from `.dev.vars`. Use a password of at least 12 characters:

```powershell
$body = @{ setupToken = "YOUR_SETUP_TOKEN"; email = "admin@example.com"; password = "a-strong-password" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://localhost:8788/api/admin/setup" -ContentType "application/json" -Body $body
```

After that, sign in at `/admin/login`.

## Scripts

- `pnpm dev`: build and run locally
- `pnpm build`: production build to `dist/`
- `pnpm test`: all tests
- `pnpm typecheck`: TypeScript checks
- `pnpm db:migrate`: apply new database migrations

## Structure

- `src/`: the website (pages, components, and the API client)
- `server/`: API routes and business rules (accounts, catalog, orders, reports, email, media)
- `functions/`: the Cloudflare Pages entry point
- `migrations/`: database schema, applied in order
- `tests/`: automated tests
