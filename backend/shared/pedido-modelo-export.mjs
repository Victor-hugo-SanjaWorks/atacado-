/**
 * Layout do CSV/planilha de pedido (modelo TD Servs / Atacado Jerônimo).
 * Duas blocos: compra+valores e preparo/setorização.
 */

import { normalizeDateKey } from './delivery-date.util.mjs';

export const FORNECEDOR_NOME = 'ATACADO DE FRUTAS E LEGUMES JERONIMO LTDA';

const COLS = 8;

/**
 * @param {number} n
 * @param {number} [decimals]
 */
export function fmtNumBr(n, decimals = 1) {
  const v = Number(n) || 0;
  return v.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

/**
 * @param {number} n
 */
export function fmtMoneyBr(n) {
  const v = Number(n) || 0;
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * @param {string|Date} iso
 */
/**
 * Data dd/mm/aaaa no fuso de São Paulo (alinha com filtros admin).
 * @param {string|Date} iso
 */
export function fmtDateBr(iso) {
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(d);
}

/** Nomes curtos do dia da semana (coluna do modelo — não é valor fixo). */
const WEEKDAY_PT = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

/**
 * Dia da semana do pedido em America/Sao_Paulo (ex.: terça → "terca").
 * @param {string|Date} iso
 */
export function fmtWeekdayPt(iso) {
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short'
  }).format(d);
  const map = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const idx = map[weekday];
  return idx != null ? WEEKDAY_PT[idx] : '';
}

/**
 * @param {string} name
 */
function inferCorte(name) {
  const n = String(name || '');
  if (/picad/i.test(n)) return 'picado';
  if (/higienizad/i.test(n)) return 'Higienizada-o';
  return '';
}

/**
 * @param {string} name
 */
function prepProductLabel(name) {
  const n = String(name || '').trim();
  const cut = n.split(/\s+Higieniz/i)[0];
  return cut.trim() || n;
}

/**
 * @param {object} item
 * @param {number} [priceKgHint] preço/kg do empenho (para calcular peso em pedidos por pacote)
 */
export function mapItemPurchaseRow(item, priceKgHint = 0) {
  const qty = Number(item.qty) || 0;
  const subtotal = Number(item.subtotal) || 0;
  const unitPrice = Number(item.unitPrice) || 0;
  const priceKg = Number(priceKgHint) || 0;
  const packWeightKg = Number(item.packWeightKg) || 0;

  if (item.mode === 'kg') {
    const pesoTotal = qty;
    const priceKgUnit = unitPrice > 0 ? unitPrice : pesoTotal > 0 ? subtotal / pesoTotal : 0;
    return {
      cod: item.id,
      produto: item.name,
      dataEmNumero: fmtNumBr(qty, qty % 1 === 0 ? 0 : 1),
      tipoCol: 'KG',
      pesoPorPacote: fmtNumBr(pesoTotal),
      pesoTotal: fmtNumBr(pesoTotal),
      valorUnitKg: fmtMoneyBr(priceKgUnit),
      pTotal: fmtMoneyBr(subtotal)
    };
  }

  const numPacotes = qty;
  let pesoTotal = numPacotes;
  let pesoPorPacote = 1;
  // Preferir usar packWeightKg armazenado no item; fallback para inferir do preço
  if (packWeightKg > 0) {
    pesoTotal = Math.round(numPacotes * packWeightKg * 1000) / 1000;
    pesoPorPacote = packWeightKg;
  } else if (priceKg > 0 && subtotal > 0) {
    pesoTotal = Math.round((subtotal / priceKg) * 1000) / 1000;
    pesoPorPacote = numPacotes > 0 ? pesoTotal / numPacotes : 0;
  }
  const priceKgUnit = priceKg > 0 ? priceKg : pesoTotal > 0 ? subtotal / pesoTotal : 0;

  return {
    cod: item.id,
    produto: item.name,
    dataEmNumero: String(numPacotes % 1 === 0 ? Math.round(numPacotes) : numPacotes),
    tipoCol: String(item.unitLabel || 'PACOTE').toUpperCase(),
    pesoPorPacote: fmtNumBr(pesoPorPacote),
    pesoTotal: fmtNumBr(pesoTotal),
    valorUnitKg: fmtMoneyBr(priceKgUnit),
    pTotal: fmtMoneyBr(subtotal)
  };
}

/**
 * @param {object} params
 * @param {object} params.order
 * @param {object} params.client
 * @param {boolean} [params.hideContract]
 * @param {Record<string, number>} [params.priceKgByProductId]
 * @param {Record<string, { descricao?: string, corte?: string, espessura?: string, nomeProduto?: string }>} [params.productMetaByProductId]
 * @returns {unknown[][]}
 */
export function buildPedidoModeloMatrix({
  order,
  client,
  hideContract = false,
  priceKgByProductId = {},
  productMetaByProductId = {}
}) {
  const items = order.items || [];
  const created = order.createdAt ? new Date(order.createdAt) : new Date();
  const orderDate = fmtDateBr(created);
  const orderWeekday = fmtWeekdayPt(created);

  const razao = client?.razaoSocial || client?.fantasia || '';
  const refCodigo = client?.refCodigo || '';
  const requisitante = hideContract
    ? [client?.fantasia || razao, refCodigo].filter(Boolean).join(' | ')
    : [razao, refCodigo].filter(Boolean).join(' | ');

  const rows = [];

  const push = (cells) => {
    const row = Array(COLS).fill('');
    cells.forEach((c, i) => {
      if (i < COLS) row[i] = c ?? '';
    });
    rows.push(row);
  };

  push(['FORNECEDOR :', FORNECEDOR_NOME]);
  push(['REQUISITANTE:', requisitante]);
  push(['ENDEREÇO:', client?.endereco || client?.address || '']);
  push(['', '', '-', '--']);
  push(['', '', 'data', orderWeekday]);
  const deliveryDateKey = normalizeDateKey(order.deliveryDate);
  if (deliveryDateKey) {
    const deliveryIso = `${deliveryDateKey}T12:00:00-03:00`;
    push(['', '', 'Entrega prevista', fmtDateBr(deliveryIso), '', '', '', '']);
  }
  push([
    'Cod.',
    'Produto',
    'data_em_numero',
    orderDate,
    'Pacotes (em kg)',
    'Peso em KG (Total)',
    'valor Unintário kg',
    'P. Total'
  ]);

  let sumTotal = 0;
  const prepLines = [];

  for (const item of items) {
    const pid = String(item.id ?? '');
    const hint = priceKgByProductId[item.id] ?? priceKgByProductId[pid] ?? 0;
    const meta = productMetaByProductId[item.id] ?? productMetaByProductId[pid] ?? {};
    const corte =
      String(meta.corte || item.corte || '').trim() || inferCorte(item.name);
    const espessura = String(meta.espessura || item.espessura || '').trim();
    const row = mapItemPurchaseRow(item, hint);
    sumTotal += Number(item.subtotal) || 0;
    push([
      row.cod,
      row.produto,
      row.dataEmNumero,
      row.tipoCol,
      row.pesoPorPacote,
      row.pesoTotal,
      row.valorUnitKg,
      row.pTotal
    ]);
    const descricao = String(meta.descricao || item.name || '').trim();
    const nomeProduto = String(meta.nomeProduto || '').trim();
    prepLines.push({
      cod: row.cod,
      descricao,
      produto: nomeProduto || prepProductLabel(descricao),
      corte,
      espessura,
      qty: row.pesoTotal
    });
  }

  const totalRow = Array(COLS).fill('');
  totalRow[6] = 'Total';
  totalRow[7] = fmtNumBr(sumTotal, 2);
  rows.push(totalRow);

  push(['-', '-', '-', '-', '-', '-', '-', '-']);
  push(['codigo', 'descricao', 'produto', 'corte', 'espessura', 'observação', 'quantidade']);

  const obs = String(order.observation || '').trim();
  for (let i = 0; i < prepLines.length; i++) {
    const p = prepLines[i];
    push([p.cod, p.descricao, p.produto, p.corte, p.espessura, '', p.qty]);
  }
  if (obs) {
    push(['Observação do pedido:', obs, '', '', '', '', '', '']);
  }

  return rows;
}
