-- =============================================================================
-- 002_reference_spreadsheets.sql
-- Espelha as 4 planilhas em "documentos de referencia/" para consulta
-- (telefone → cliente → empenho → produtos/preços → dia de entrega).
-- =============================================================================

-- Relação de clientes — pedido mínimo e contato
CREATE TABLE IF NOT EXISTS ref_clientes (
  codigo text PRIMARY KEY,
  data_atualizacao date,
  razao_social text NOT NULL DEFAULT '',
  fantasia text NOT NULL DEFAULT '',
  identificacao text NOT NULL DEFAULT '',
  pedido_minimo text NOT NULL DEFAULT ''
);

-- Telefones normalizados (várias colunas da planilha viram linhas aqui)
CREATE TABLE IF NOT EXISTS ref_cliente_telefones (
  id bigserial PRIMARY KEY,
  cliente_codigo text NOT NULL REFERENCES ref_clientes (codigo) ON DELETE CASCADE,
  telefone_digits text NOT NULL,
  tipo text NOT NULL DEFAULT 'contato',
  coluna_origem text NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_ref_telefones_digits ON ref_cliente_telefones (telefone_digits);
CREATE INDEX IF NOT EXISTS idx_ref_telefones_cliente ON ref_cliente_telefones (cliente_codigo);

-- ClientesEmpenho — vínculo cliente ↔ número do empenho
CREATE TABLE IF NOT EXISTS ref_clientes_empenho (
  id_empenho text NOT NULL,
  cliente_codigo text NOT NULL,
  razao_nome text NOT NULL DEFAULT '',
  PRIMARY KEY (id_empenho, cliente_codigo)
);

CREATE INDEX IF NOT EXISTS idx_ref_clientes_empenho_cliente ON ref_clientes_empenho (cliente_codigo);
CREATE INDEX IF NOT EXISTS idx_ref_clientes_empenho_empenho ON ref_clientes_empenho (id_empenho);

-- ProdutosEmpenho — catálogo e preço por empenho
CREATE TABLE IF NOT EXISTS ref_produtos_empenho (
  id_empenho text NOT NULL,
  codigo_produto text NOT NULL,
  produto text NOT NULL,
  valor numeric(14, 4) NOT NULL,
  un_medida text NOT NULL DEFAULT 'KG',
  PRIMARY KEY (id_empenho, codigo_produto)
);

CREATE INDEX IF NOT EXISTS idx_ref_produtos_empenho_empenho ON ref_produtos_empenho (id_empenho);

-- Dia de entrega por cliente (código)
CREATE TABLE IF NOT EXISTS ref_dias_entrega (
  cliente_codigo text PRIMARY KEY,
  segunda boolean NOT NULL DEFAULT false,
  terca boolean NOT NULL DEFAULT false,
  quarta boolean NOT NULL DEFAULT false,
  quinta boolean NOT NULL DEFAULT false,
  sexta boolean NOT NULL DEFAULT false,
  sabado boolean NOT NULL DEFAULT false,
  observacao text NOT NULL DEFAULT ''
);
