-- Arquivos de exportação de pedido (link público temporário ou base64 na API).

CREATE TABLE IF NOT EXISTS order_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  access_token text NOT NULL UNIQUE,
  file_name text NOT NULL,
  mime_type text NOT NULL DEFAULT 'text/csv',
  storage_path text NOT NULL,
  file_size int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_exports_token ON order_exports (access_token);
CREATE INDEX IF NOT EXISTS idx_order_exports_expires ON order_exports (expires_at);
