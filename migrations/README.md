# D1 migrations

The destination repository has not yet been given a destructive or schema-rewriting migration. The existing Davilanco D1 database already contains live commerce and AliExpress tables, and the exact definitions of every existing table must be inspected before adding indexes or changing constraints.

Before the first migration is applied:
1. Export/backup the current D1 database.
2. Capture `PRAGMA table_info(...)` for users, sessions, products, cart_items, orders, order_items, seller_applications, messages, stock_requests and every AliExpress table.
3. Compare the live schema with the SQL assumptions in the copied API handlers.
4. Write only additive, idempotent migrations; do not drop, recreate, rename or reset populated tables.
5. Test migrations against a copy of the existing database before production.

The auth implementation expects the `users` and `sessions` columns defined in the Davilanco Shop schema. Other API handlers must be reconciled with the live table definitions before production deployment.
