-- Usuários por loja (admin da loja e atendente) + melhorias para multi-admin global.

ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS store_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('store_admin', 'store_attendant')),
  name text NOT NULL DEFAULT '',
  email text,
  phone_digits text,
  password_hash text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_store_user_login CHECK (
    (email IS NOT NULL AND length(trim(email)) > 0)
    OR (phone_digits IS NOT NULL AND length(trim(phone_digits)) > 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_store_users_client ON store_users (client_id);
CREATE INDEX IF NOT EXISTS idx_store_users_phone ON store_users (phone_digits);
CREATE INDEX IF NOT EXISTS idx_store_users_email ON store_users ((lower(trim(email))));

CREATE UNIQUE INDEX IF NOT EXISTS uq_store_users_email_active
  ON store_users ((lower(trim(email))))
  WHERE active = true AND email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_store_users_phone_active
  ON store_users (phone_digits)
  WHERE active = true AND phone_digits IS NOT NULL;

-- Backfill: para cada loja que já tinha senha no modelo antigo, cria um admin da loja.
INSERT INTO store_users (client_id, role, name, email, phone_digits, password_hash, active)
SELECT
  c.id AS client_id,
  'store_admin' AS role,
  COALESCE(NULLIF(trim(rc.fantasia), ''), NULLIF(trim(rc.razao_social), ''), 'Admin da loja') AS name,
  CASE
    WHEN rc.email IS NOT NULL AND length(trim(rc.email)) > 0 THEN lower(trim(rc.email))
    ELSE CONCAT('loja_', rc.codigo, '@atacado.local')
  END AS email,
  (
    SELECT t.telefone_digits
    FROM ref_cliente_telefones t
    WHERE t.cliente_codigo = rc.codigo
    ORDER BY CASE WHEN t.tipo = 'principal' THEN 0 ELSE 1 END, t.id
    LIMIT 1
  ) AS phone_digits,
  c.password_hash,
  true AS active
FROM clients c
LEFT JOIN ref_clientes rc ON rc.codigo = c.ref_codigo
WHERE c.active = true
  AND c.password_hash IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM store_users su
    WHERE su.client_id = c.id
      AND su.role = 'store_admin'
  );
