-- Data de entrega escolhida pelo comprador no checkout
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_date date;

CREATE INDEX IF NOT EXISTS idx_orders_delivery_date ON orders (delivery_date);
