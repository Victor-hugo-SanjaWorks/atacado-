-- Recupera descrição apagada quando ainda existe nome resumido no cadastro.

UPDATE ref_produtos_empenho
SET descricao = nome_produto
WHERE (descricao IS NULL OR TRIM(descricao) = '')
  AND nome_produto IS NOT NULL
  AND TRIM(nome_produto) <> '';
