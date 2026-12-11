-- Additive order tracking support. Safe to apply to an existing database:
-- this migration creates new tables only and does not alter or delete existing data.
CREATE TABLE IF NOT EXISTS order_tracking (
  order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  tracking_number TEXT NOT NULL DEFAULT '',
  carrier TEXT NOT NULL DEFAULT '',
  estimated_delivery TEXT NOT NULL DEFAULT '',
  updated_by TEXT REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS order_tracking_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS order_tracking_events_order_idx
  ON order_tracking_events(order_id, created_at DESC);
