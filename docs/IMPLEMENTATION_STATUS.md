# Implementation status

## Implemented in this repository
- Shared storefront using one `css/style.css` and one `js/script.js`, with the Davilanco black-and-gold theme.
- Home, category, product detail, cart, checkout, payment return, login, registration and email verification pages.
- Customer dashboard, order history, referrals, messaging and order tracking UI.
- Seller application, seller overview, product submission, R2 image upload, stock adjustment requests, order fulfilment and tracking UI.
- Admin pages for products, stock requests, orders, bank-transfer confirmation, users/roles, seller applications, messages, analytics and integrations.
- Cookie-based auth with the Davilanco Shop PBKDF2-SHA256 password scheme, email verification tokens that remain valid until used/replaced, and a five-minute resend cooldown.
- Same-origin Pages Functions for auth, products, cart, orders, messages, seller applications, user administration, referrals, analytics, subscription, uploads and tracking.
- Paystack initialize/verify/webhook flow with server-side amount, currency and reference checks.
- Quickteller Web Checkout redirect, browser POST callback, server-side requery and order status lookup.
- Manual bank-transfer order creation and admin confirmation.
- AliExpress OAuth, product search/import, freight quotes, webhook queue processing, supplier-order review records and admin approval history.
- Idempotent baseline and additive D1 migrations, SEO files, legal-page drafts and deployment documentation.

## Explicitly deferred
- Moving frontend requests to `https://api.davilanco.com`. The frontend remains on same-origin `/api/*` until the separate central API migration task.
- AliExpress supplier order placement and supplier payment. The current Davilanco Shop reference deliberately disables direct placement until the partner API/merchant workflow is verified. The current UI prepares and approves review records only; it does not place a supplier order or send supplier money.
- Production deployment, applying D1 migrations, configuring R2/Resend/payment/AliExpress bindings, and live transaction testing.

## Required before production
1. Back up the existing D1 database and inspect all live table columns. In particular verify `cart_items`, `stock_requests`, `orders`, `order_items`, `seller_applications`, `messages`, `processed_webhooks` and AliExpress tables. The `IF NOT EXISTS` migrations will not alter an existing table whose columns differ from the expected schema.
2. Apply `migrations/0001_initial.sql` and `migrations/0002_order_tracking.sql` only after the schema review.
3. Configure the D1 binding, R2 `PRODUCT_IMAGES` binding, Resend, Paystack, Quickteller, bank-transfer details and AliExpress secrets as described in `docs/DEPLOYMENT.md`.
4. Create and verify the owner's account, then promote that account to admin through the protected D1 console.
5. Test registration, email verification/resend, sessions/logout, product listing, guest/account cart sync, image upload, stock requests, all payment callbacks, admin confirmation, tracking and AliExpress webhooks in staging.
6. Review the privacy/terms drafts and add the business's actual contact, delivery, returns and refund policies.

## Verification performed
- JavaScript syntax checks have been run on the main frontend and selected backend modules.
- No production Cloudflare deployment, live D1 migration, live email delivery, live payment, or end-to-end browser test is claimed.
