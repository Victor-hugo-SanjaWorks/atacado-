-- Arquivar pedidos (oculta da lista) com comentário opcional do admin.

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archive_comment text;

CREATE INDEX IF NOT EXISTS idx_orders_archived ON orders (archived_at) WHERE archived_at IS NOT NULL;
