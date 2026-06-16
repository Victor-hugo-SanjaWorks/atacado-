-- Descrição (nome completo no catálogo) + Produto (nome resumido para prep/export).

ALTER TABLE ref_produtos_empenho RENAME COLUMN produto TO descricao;

ALTER TABLE ref_produtos_empenho
  ADD COLUMN IF NOT EXISTS nome_produto text NOT NULL DEFAULT '';
