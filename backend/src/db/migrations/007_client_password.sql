-- Senha opcional por loja (comprador). Admin define; login alternativo com código + senha.

ALTER TABLE clients ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS password_updated_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_clients_password_set ON clients (ref_codigo) WHERE password_hash IS NOT NULL;
