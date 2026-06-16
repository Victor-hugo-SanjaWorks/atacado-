-- Remove catálogo legado (CNPJ demo). Pedidos usam ref_produtos_empenho + order_items.

DROP TABLE IF EXISTS client_product_whitelist;
DROP TABLE IF EXISTS products;
