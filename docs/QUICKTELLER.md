# Quickteller / Interswitch Web Checkout

This integration uses the official Interswitch Web Checkout Web Redirect flow and server-side transaction requery:
- https://docs.interswitchgroup.com/docs/web-checkout
- https://docs.interswitchgroup.com/docs/quickstart-accept-your-first-payment-in-5-minutes
- https://docs.interswitchgroup.com/docs/getting-integration-credentials

## Cloudflare values
- `QUICKTELLER_MERCHANT_CODE`: Merchant Code from Quickteller Business.
- `QUICKTELLER_PAY_ITEM_ID`: Pay Item ID / payable code.
- `QUICKTELLER_MODE`: `TEST` or `LIVE`.

Keep all credentials in Cloudflare variables/secrets, never in source control.

## Flow
1. A signed-in, email-verified customer submits delivery details and cart items.
2. The server reloads prices and stock from D1, calculates the total, and creates a pending order with a unique `DVLQ-` reference.
3. The browser POSTs the required Web Redirect fields to Interswitch. NGN amount is sent in kobo and currency is `566`.
4. Interswitch sends a browser POST to `/api/quickteller/callback`, including `txnref`. The callback does not trust the posted response code or amount.
5. The callback requeries Interswitch server-to-server using merchant code, reference and expected amount. Only response code `00`, the exact amount and matching merchant reference can mark the order paid.
6. The unique processed-webhook key prevents repeat browser callbacks from reducing inventory twice.

## Endpoints
- Test checkout: `https://newwebpay-sandbox.interswitchng.com/collections/w/pay`
- Live checkout: `https://newwebpay.interswitchng.com/collections/w/pay`
- Test requery base: `https://sandbox.interswitchng.com/collections/api/v1/gettransaction.json`
- Live requery base: `https://webpay.interswitchng.com/collections/api/v1/gettransaction.json`

Do not enable LIVE mode until the merchant account is approved and test transactions, browser POST callback and server-side requery have been validated end-to-end.
