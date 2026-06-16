-- Cópia de credenciais pelo admin: senha recuperável (criptografada) + log de auditoria.

ALTER TABLE clients
  ADD COLUMN IF NOT EXISTS password_copy_enc text;

CREATE TABLE IF NOT EXISTS admin_credential_copy_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
  admin_email text NOT NULL,
  cliente_codigo text NOT NULL,
  loja_label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cred_copy_log_created ON admin_credential_copy_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cred_copy_log_cliente ON admin_credential_copy_log (cliente_codigo);
