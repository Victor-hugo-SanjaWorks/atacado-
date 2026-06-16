-- CNPJ real por loja (comprador pode entrar com CNPJ + senha).

ALTER TABLE ref_clientes ADD COLUMN IF NOT EXISTS cnpj_digits text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_ref_clientes_cnpj
  ON ref_clientes (cnpj_digits)
  WHERE cnpj_digits IS NOT NULL AND char_length(cnpj_digits) = 14;
