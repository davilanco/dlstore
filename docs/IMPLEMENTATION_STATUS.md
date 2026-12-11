# Implementation status

## Added to `davilanco/dlstore`
- Shared storefront landing page, shared `css/style.css`, and shared `js/script.js`.
- Product, category, cart, checkout, payment-return, login, registration and email-verification pages.
- Customer dashboard, seller centre and admin page shells.
- Same-origin Cloudflare Pages functions for account registration/login/logout/session, email verification/resend, product listing, cart, orders, messages, seller applications, analytics, subscriptions and Paystack.
- AliExpress OAuth, product import, freight, supplier-order, tracking and webhook modules copied from the Shop reference, with shared AliExpress crypto/API helpers.
- Quickteller Web Checkout redirect initialization, callback and server-side transaction requery.
- Route metadata, sitemap, robots file and implementation notes.

## Intentionally deferred
- Moving frontend requests to `https://api.davilanco.com`. All frontend API calls remain same-origin `/api/*` until the later central API migration task.
- Database migrations. The live D1 schema must be audited first to avoid damaging existing data.
- Full interactive dashboard/admin/seller feature parity; several pages are currently structural shells.
- Full end-to-end tests, Cloudflare deployment and live payment validation.

## Important integration checks before deployment
- Confirm the D1 `users` and `sessions` columns match the Shop auth schema.
- Reconcile every copied commerce/AliExpress API query with the actual D1 schema and current column names.
- Verify the actual configured Cloudflare binding and secret names, especially `DB`, `RESEND_API_KEY`, `FROM_EMAIL`, `PAYSTACK_SECRET_KEY`, `QUICKTELLER_MERCHANT_CODE`, `QUICKTELLER_PAY_ITEM_ID`, `QUICKTELLER_MODE`, and AliExpress credentials.
- Test email verification, session cookies, stock validation, Paystack verification, Quickteller requery and AliExpress webhooks in sandbox/staging before enabling live checkout.

No production deployment or end-to-end test is claimed by this status file.
