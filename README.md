# Davilanco Store

Davilanco's responsive Nigerian e-commerce storefront and Cloudflare Pages application.

## Frontend structure
- Root pages: storefront, authentication, product detail, categories, cart, checkout and payment result.
- `dashboard/`: customer overview, orders, referrals and messages.
- `seller/`: seller overview, product management and order fulfilment.
- `admin/`: moderation, orders, users, sellers, messages, analytics and API diagnostics.
- One shared stylesheet: `css/style.css`.
- One shared frontend controller: `js/script.js`.

## Backend
Cloudflare Pages Functions are kept under `functions/api/`; reusable auth, payment and AliExpress logic is under `functions/lib/`. The frontend currently calls same-origin `/api/*` endpoints. The move to `https://api.davilanco.com` is a separate future task and is intentionally not part of this phase.

## Integrations
- D1 for users, sessions, products, carts, orders, messages and supplier data.
- Resend for email verification.
- Paystack for online payments.
- Quickteller / Interswitch Web Checkout for online payments.
- Manual bank transfer with administrator confirmation.
- AliExpress OAuth, product import, freight, supplier orders and tracking.

## Before deployment
Read `docs/DEPLOYMENT.md`, `docs/QUICKTELLER.md`, and `migrations/README.md`. Back up and inspect the existing D1 schema before applying migrations. The supplied migrations are idempotent: `0001_initial.sql` creates baseline tables only when missing, and `0002_order_tracking.sql` creates missing cart, stock-request, tracking and AliExpress webhook-queue tables. Neither alters existing tables or data.

Never commit secrets or local environment files. Do not reset the existing D1 database.
