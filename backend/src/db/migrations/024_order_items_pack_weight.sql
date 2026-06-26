-- Armazena o peso do pacote no item do pedido (para cálculos corretos de exportação).
-- Sem isso, a exportação tenta inferir o peso a partir do preço, causando imprecisões.

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS pack_weight_kg numeric(14, 4);
