# Davilanco deployment checklist

## Platform
- Frontend: Cloudflare Pages from this repository's root.
- API: same-origin Cloudflare Pages Functions under `/api/*` for this phase. The separate `api.davilanco.com` migration is intentionally deferred.
- Database: bind the existing D1 database as `DB`. Do not run a destructive reset or apply a baseline schema over existing data.
- Static assets: shared frontend files remain at `css/style.css` and `js/script.js`.

## Required environment bindings/secrets
- `DB`: D1 binding.
- `PRODUCT_IMAGES`: R2 bucket binding for seller-uploaded product images. Set the bucket's public access policy only if you intend to serve it directly; this app currently serves uploaded images through `/api/uploads/image`.
- `RESEND_API_KEY`, optional `FROM_EMAIL`: verification email.
- `PAYSTACK_SECRET_KEY`: Paystack server-side initialize and verify.
- `QUICKTELLER_MERCHANT_CODE`, `QUICKTELLER_PAY_ITEM_ID`, `QUICKTELLER_MODE` (`TEST` or `LIVE`): Interswitch Web Checkout.
- `BANK_TRANSFER_BANK_NAME`, `BANK_TRANSFER_ACCOUNT_NAME`, `BANK_TRANSFER_ACCOUNT_NUMBER` (10 digits), optional `BANK_TRANSFER_INSTRUCTIONS`: manual transfer instructions.
- `ALIEXPRESS_APP_KEY`, `ALIEXPRESS_APP_SECRET`, `ALIEXPRESS_TOKEN_ENCRYPTION_KEY`: AliExpress OAuth/API credentials and at-rest token encryption.

Never commit secrets or local `.dev.vars` files.

## Initial administrator
After creating and verifying the owner's account, assign the first administrator role through the protected Cloudflare D1 console. Do not expose a public registration option for the `admin` role. Verify the account identity before changing the role.

## Database safety
1. Back up the existing D1 database.
2. Inspect the live schema for users, sessions, products, orders, order_items, cart_items, seller_applications, messages, processed_webhooks, stock_requests and AliExpress tables.
3. Confirm that the existing schema matches the SQL assumptions in the functions.
4. `migrations/0002_order_tracking.sql` creates cart, stock-request and tracking tables with `IF NOT EXISTS`; it does not alter existing tables or data.
5. Apply that migration only after the backup and schema review.

## Payment testing
- Use Paystack test credentials and Quickteller TEST mode first.
- Confirm exact amount, currency and transaction reference server-side.
- Test duplicate callbacks and browser refreshes.
- For bank transfer, confirm the bank statement before using the admin confirmation action.
- Do not enable live payments until merchant accounts and callbacks are validated end-to-end.

## Pre-launch checks
- Verify registration, resend cooldown and one-time email verification.
- Verify cookie sessions and logout.
- Verify product listing, cart sync across signed-in devices, checkout and order history.
- Verify seller application review, product moderation, stock requests and order tracking.
- Verify admin access controls and all admin actions.
- Verify AliExpress OAuth, token refresh, import, freight quotes, supplier approval and webhooks.
- Review the privacy/terms drafts and add the actual company contact and refund/delivery policies.
- Run browser tests on mobile and desktop and inspect Cloudflare Pages function logs.

No live D1 migration, Cloudflare deployment, merchant configuration or production transaction is performed by these repository changes.
