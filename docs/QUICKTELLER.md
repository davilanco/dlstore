# Quickteller / Interswitch Web Checkout

Implementation is based on Interswitch's official Web Checkout documentation:
- https://docs.interswitchgroup.com/docs/web-checkout
- https://docs.interswitchgroup.com/docs/quickteller-business

## Required Cloudflare environment values

- `QUICKTELLER_MERCHANT_CODE`: Merchant Code from Quickteller Business.
- `QUICKTELLER_PAY_ITEM_ID`: Pay Item ID / payable code from Developer Tools.
- `QUICKTELLER_MODE`: `TEST` or `LIVE`.

These values must be configured as Cloudflare environment variables/secrets, not committed to Git.

## Flow

1. The signed-in, email-verified customer submits delivery details and cart items.
2. The server reloads product prices and stock from D1, calculates the total, and creates a pending order with a unique `DVLQ-` transaction reference.
3. The server returns the official Web Checkout redirect URL and required form fields. NGN amounts are sent in kobo (minor units), currency numeric code `566`.
4. The browser posts the form to Interswitch.
5. Interswitch posts the browser back to `/api/quickteller/callback`. The callback does not trust the browser's response fields; it calls the server-side transaction requery endpoint.
6. The verification endpoint confirms response code `00`, exact amount and merchant reference before marking the order paid. Already-paid orders are idempotent.

## Environments

- Test checkout: `https://sandbox.interswitchng.com/collections/w/pay`
- Live checkout: `https://newwebpay.interswitchng.com/collections/w/pay`
- Test requery: `https://sandbox.interswitchng.com/collections/api/v1/gettransaction.json`
- Live requery: `https://webpay.interswitchng.com/collections/api/v1/gettransaction.json`

Do not enable LIVE mode until Interswitch has approved the merchant account and the test transactions, callback and requery have been validated end-to-end.
