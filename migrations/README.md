# D1 migrations

The existing Davilanco D1 database contains live commerce and AliExpress tables. Never reset, drop, recreate or rename populated tables as part of this project.

Before applying a migration:
1. Export/backup the current D1 database.
2. Capture `PRAGMA table_info(...)` for users, sessions, products, cart_items, orders, order_items, seller_applications, messages, processed_webhooks, stock_requests and all AliExpress tables.
3. Compare the live schema with the SQL assumptions in the API handlers.
4. Test against a copy of the existing database.

## Supplied migrations
- `0001_initial.sql`: idempotent baseline copied from the Davilanco Shop schema. Every table and index is created with `IF NOT EXISTS`; existing tables and rows are left untouched.
- `0002_order_tracking.sql`: additive only; creates missing `cart_items`, `stock_requests`, `order_tracking`, `order_tracking_events` and `aliexpress_webhook_messages` tables with `CREATE TABLE IF NOT EXISTS`. It does not alter existing tables or data.

Apply it only after the backup and schema review. The API expects the existing users/sessions/orders/products schema used by Davilanco Shop. Cart and stock-request table definitions must also be verified against the live database before launch.
