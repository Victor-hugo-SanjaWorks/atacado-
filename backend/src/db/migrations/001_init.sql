-- =============================================================================
-- 001_init.sql — schema inicial Atacado (Postgres)
-- Mantenha migrações pequenas e numeradas; uma preocupação por arquivo ajuda a IA.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Administradores: senha sempre bcrypt no app (nunca texto puro no banco).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Catálogo de produtos (id estável tipo slug para URLs e pedidos legíveis).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id text PRIMARY KEY,
  name text NOT NULL,
  image_url text NOT NULL DEFAULT '',
  price_kg numeric(12, 2) NOT NULL,
  price_pack numeric(12, 2) NOT NULL,
  unit_label text NOT NULL DEFAULT 'pacote',
  active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_active ON products (active) WHERE active = true;

-- ---------------------------------------------------------------------------
-- Clientes (CNPJ só dígitos; validação extra no Node antes de inserir).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cnpj_digits text UNIQUE NOT NULL,
  razao_social text NOT NULL,
  empenho_id text NOT NULL,
  empenho_label text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_cnpj_len CHECK (char_length(cnpj_digits) = 14)
);

CREATE INDEX IF NOT EXISTS idx_clients_cnpj ON clients (cnpj_digits);

-- ---------------------------------------------------------------------------
-- Lista branca: se NENHUMA linha para o client_id = catálogo completo ativo.
-- Se existir ao menos uma linha = apenas esses produtos.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS client_product_whitelist (
  client_id uuid NOT NULL REFERENCES clients (id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  PRIMARY KEY (client_id, product_id)
);

-- ---------------------------------------------------------------------------
-- Pedidos + itens (preços congelados no momento da compra).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES clients (id),
  flow_mode text NOT NULL,
  total numeric(14, 2) NOT NULL,
  observation text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_flow CHECK (flow_mode IN ('comprar', 'trocas'))
);

CREATE INDEX IF NOT EXISTS idx_orders_created ON orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_client ON orders (client_id);

CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  product_id text NOT NULL,
  product_name text NOT NULL,
  mode text NOT NULL,
  qty int NOT NULL,
  unit_label text,
  unit_price numeric(12, 4) NOT NULL,
  subtotal numeric(14, 2) NOT NULL,
  CONSTRAINT chk_mode CHECK (mode IN ('kg', 'pack')),
  CONSTRAINT chk_qty CHECK (qty > 0 AND qty < 10000)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);
