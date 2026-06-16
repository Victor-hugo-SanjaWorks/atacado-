-- Cadastro de empenhos (contratos) com ativo/inativo.

CREATE TABLE IF NOT EXISTS ref_empenhos (
  id_empenho text PRIMARY KEY,
  nome text NOT NULL DEFAULT '',
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO ref_empenhos (id_empenho, ativo)
SELECT DISTINCT id_empenho, true FROM ref_clientes_empenho
ON CONFLICT (id_empenho) DO NOTHING;

INSERT INTO ref_empenhos (id_empenho, ativo)
SELECT DISTINCT id_empenho, true FROM ref_produtos_empenho
ON CONFLICT (id_empenho) DO NOTHING;
