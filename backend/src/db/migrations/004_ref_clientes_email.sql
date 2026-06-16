-- E-mail opcional por cliente (login gradual; telefone continua principal).
ALTER TABLE ref_clientes ADD COLUMN IF NOT EXISTS email text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_ref_clientes_email_lower
  ON ref_clientes (lower(trim(email)))
  WHERE email IS NOT NULL AND trim(email) <> '';
