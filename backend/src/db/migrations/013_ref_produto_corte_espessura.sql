-- Campos nativos de produto para corte e espessura (exportação CSV e cadastro admin).

ALTER TABLE ref_produtos_empenho
  ADD COLUMN IF NOT EXISTS corte text,
  ADD COLUMN IF NOT EXISTS espessura text;
