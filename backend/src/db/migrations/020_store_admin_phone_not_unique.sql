-- Telefone do gerente (store_admin) é só contato — login do gerente é por CNPJ.
-- Unicidade de telefone permanece apenas para atendentes (login por telefone).

DROP INDEX IF EXISTS uq_store_users_phone_active;

CREATE UNIQUE INDEX IF NOT EXISTS uq_store_users_phone_attendant_active
  ON store_users (phone_digits)
  WHERE active = true
    AND phone_digits IS NOT NULL
    AND role = 'store_attendant';
