-- Cofre de senha por funcionário (cópia de credenciais pelo super admin).

ALTER TABLE store_users
  ADD COLUMN IF NOT EXISTS password_copy_enc text;
