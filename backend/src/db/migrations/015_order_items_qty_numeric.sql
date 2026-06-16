-- Quantidade fracionada (ex.: 0,5 kg)
ALTER TABLE order_items
  DROP CONSTRAINT IF EXISTS chk_qty;

ALTER TABLE order_items
  ALTER COLUMN qty TYPE numeric(12, 3) USING qty::numeric;

ALTER TABLE order_items
  ADD CONSTRAINT chk_qty CHECK (qty > 0 AND qty <= 999);
