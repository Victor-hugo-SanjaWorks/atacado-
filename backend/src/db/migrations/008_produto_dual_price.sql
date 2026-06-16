-- Preço por kg e por pacote no mesmo produto/empenho (visão clara no admin e no app).

ALTER TABLE ref_produtos_empenho ADD COLUMN IF NOT EXISTS valor_kg numeric(14, 4);
ALTER TABLE ref_produtos_empenho ADD COLUMN IF NOT EXISTS valor_pacote numeric(14, 4);
ALTER TABLE ref_produtos_empenho ADD COLUMN IF NOT EXISTS unidade_pacote text NOT NULL DEFAULT 'CX';

UPDATE ref_produtos_empenho
SET valor_kg = valor
WHERE valor_kg IS NULL AND (un_medida IS NULL OR upper(un_medida) = 'KG');

UPDATE ref_produtos_empenho
SET valor_pacote = valor,
    unidade_pacote = COALESCE(NULLIF(trim(un_medida), ''), 'CX')
WHERE valor_pacote IS NULL AND upper(COALESCE(un_medida, '')) <> 'KG';
