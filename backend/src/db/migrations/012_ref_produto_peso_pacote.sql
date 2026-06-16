-- Campo opcional para informar o peso do pacote (kg) por produto no empenho.

ALTER TABLE ref_produtos_empenho
  ADD COLUMN IF NOT EXISTS peso_pacote_kg numeric(14, 4);
