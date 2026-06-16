-- Vincula sessão de comprador (telefone) ao cadastro de referência por código numérico.
ALTER TABLE clients ADD COLUMN IF NOT EXISTS ref_codigo text UNIQUE;

CREATE INDEX IF NOT EXISTS idx_clients_ref_codigo ON clients (ref_codigo) WHERE ref_codigo IS NOT NULL;
