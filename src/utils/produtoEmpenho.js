/**
 * Normaliza linha de produto do empenho (API → tabela admin).
 * descricao = nome completo no catálogo; nomeProduto = nome curto (sem corte).
 */

/**
 * @param {object} p
 * @param {string} [idEmpenho]
 */
export function normalizeProdutoEmpenhoRow(p, idEmpenho) {
  const descricao = String(p.descricao ?? p.produto ?? '').trim();
  const nomeProduto = String(p.nomeProduto ?? '').trim();
  return {
    idEmpenho: String(idEmpenho ?? p.idEmpenho ?? ''),
    codigoProduto: String(p.codigoProduto ?? '').trim(),
    descricao,
    nomeProduto,
    valorKg: p.valorKg !== '' && p.valorKg != null ? String(p.valorKg) : '',
    valorPacote: p.valorPacote !== '' && p.valorPacote != null ? String(p.valorPacote) : '',
    unidadePacote: p.unidadePacote || 'CX',
    pesoPacoteKg: p.pesoPacoteKg !== '' && p.pesoPacoteKg != null ? String(p.pesoPacoteKg) : '',
    corte: p.corte || '',
    espessura: p.espessura || ''
  };
}

/**
 * @param {object} r
 * @param {string} idEmpenho
 */
export function produtoEmpenhoToSave(r, idEmpenho) {
  return {
    idEmpenho,
    codigoProduto: String(r.codigoProduto || '').trim(),
    descricao: String(r.descricao ?? r.produto ?? '').trim(),
    nomeProduto: String(r.nomeProduto ?? '').trim(),
    valorKg: r.valorKg,
    valorPacote: r.valorPacote,
    unidadePacote: r.unidadePacote || 'CX',
    pesoPacoteKg: r.pesoPacoteKg,
    corte: r.corte || '',
    espessura: r.espessura || ''
  };
}
