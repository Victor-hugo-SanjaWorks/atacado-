/**
 * Agregações de pedidos por loja (admin / gráficos).
 * Base cadastral: ref_clientes — todas as lojas aparecem no painel (métricas zeradas se sem pedido).
 */
import { getPool } from '../db/pool.js';

/**
 * @param {object} options
 * @param {string|null} [options.dateFrom]
 * @param {string|null} [options.dateTo]
 */
function buildDateWhere(options) {
  const dateFrom = options.dateFrom ? String(options.dateFrom).slice(0, 10) : null;
  const dateTo = options.dateTo ? String(options.dateTo).slice(0, 10) : null;
  const conditions = [];
  const params = [];
  let n = 1;

  if (dateFrom) {
    const end = dateTo || dateFrom;
    if (end === dateFrom) {
      conditions.push(`(o.created_at AT TIME ZONE 'America/Sao_Paulo')::date = $${n}::date`);
      params.push(dateFrom);
      n += 1;
    } else {
      const from = dateFrom <= end ? dateFrom : end;
      const to = dateFrom <= end ? end : dateFrom;
      conditions.push(`(o.created_at AT TIME ZONE 'America/Sao_Paulo')::date >= $${n}::date`);
      params.push(from);
      n += 1;
      conditions.push(`(o.created_at AT TIME ZONE 'America/Sao_Paulo')::date <= $${n}::date`);
      params.push(to);
      n += 1;
    }
  } else if (dateTo) {
    conditions.push(`(o.created_at AT TIME ZONE 'America/Sao_Paulo')::date <= $${n}::date`);
    params.push(dateTo);
    n += 1;
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return { where, params };
}

/**
 * @param {object} [options]
 * @param {string|null} [options.dateFrom]
 * @param {string|null} [options.dateTo]
 */
export async function getStoreOrderAnalytics(options = {}) {
  const pool = getPool();
  const { where, params } = buildDateWhere(options);

  const { rows: orderAggRows } = await pool.query(
    `SELECT c.ref_codigo,
            COUNT(o.id)::int AS order_count,
            COALESCE(SUM(o.total), 0)::numeric AS total_revenue
     FROM orders o
     JOIN clients c ON c.id = o.client_id
     ${where}
     ${where ? 'AND' : 'WHERE'} o.archived_at IS NULL
     AND c.ref_codigo IS NOT NULL
     GROUP BY c.ref_codigo`,
    params
  );

  const orderByRef = new Map(
    orderAggRows.map((r) => [
      r.ref_codigo,
      { orderCount: r.order_count, totalRevenue: Number(r.total_revenue) }
    ])
  );

  const { rows: topProductRows } = await pool.query(
    `WITH totals AS (
       SELECT c.ref_codigo,
              oi.product_name,
              SUM(oi.subtotal)::numeric AS revenue,
              SUM(oi.qty)::numeric AS qty_sum,
              MAX(oi.mode) AS mode
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN clients c ON c.id = o.client_id
       ${where}
       ${where ? 'AND' : 'WHERE'} o.archived_at IS NULL
       AND c.ref_codigo IS NOT NULL
       GROUP BY c.ref_codigo, oi.product_id, oi.product_name
     ),
     ranked AS (
       SELECT *,
              ROW_NUMBER() OVER (PARTITION BY ref_codigo ORDER BY revenue DESC) AS rn
       FROM totals
     )
     SELECT ref_codigo, product_name, revenue, qty_sum, mode
     FROM ranked
     WHERE rn = 1`,
    params
  );

  const topByStore = new Map(
    topProductRows.map((r) => [
      r.ref_codigo,
      {
        name: r.product_name,
        revenue: Number(r.revenue),
        qty: Number(r.qty_sum),
        mode: r.mode
      }
    ])
  );

  const { rows: refRows } = await pool.query(
    `SELECT rc.codigo AS ref_codigo,
            COALESCE(NULLIF(trim(rc.fantasia), ''), NULLIF(trim(rc.razao_social), ''), rc.codigo) AS label,
            rc.razao_social,
            rc.fantasia,
            rc.cnpj_digits AS cnpj,
            EXISTS (
              SELECT 1 FROM clients c
              WHERE c.ref_codigo = rc.codigo AND c.active = true
            ) AS has_client,
            EXISTS (
              SELECT 1 FROM clients c
              WHERE c.ref_codigo = rc.codigo AND c.active = true AND c.password_hash IS NOT NULL
            ) AS has_password
     FROM ref_clientes rc
     ORDER BY COALESCE(NULLIF(trim(rc.fantasia), ''), NULLIF(trim(rc.razao_social), ''), rc.codigo), rc.codigo`
  );

  const allStores = refRows.map((r) => {
    const agg = orderByRef.get(r.ref_codigo);
    const orderCount = agg?.orderCount ?? 0;
    const totalRevenue = agg?.totalRevenue ?? 0;
    return {
      refCodigo: r.ref_codigo,
      label: r.label,
      razaoSocial: r.razao_social || '',
      fantasia: r.fantasia || '',
      cnpj: r.cnpj || '',
      orderCount,
      totalRevenue,
      hasClient: Boolean(r.has_client),
      hasPassword: Boolean(r.has_password),
      topProduct: topByStore.get(r.ref_codigo) || null
    };
  });

  allStores.sort((a, b) => {
    if (b.totalRevenue !== a.totalRevenue) return b.totalRevenue - a.totalRevenue;
    return String(a.label).localeCompare(String(b.label), 'pt-BR');
  });

  const stores = allStores.filter((s) => s.orderCount > 0);
  const storesWithoutOrders = allStores.filter((s) => s.orderCount === 0);
  const storesWithLoginNoOrders = allStores.filter((s) => s.hasPassword && s.orderCount === 0);

  const orderCount = stores.reduce((s, x) => s + x.orderCount, 0);
  const totalRevenue = stores.reduce((s, x) => s + x.totalRevenue, 0);
  const totalRefStores = allStores.length;
  const storeCount = stores.length;
  const storesWithLogin = allStores.filter((s) => s.hasPassword).length;
  const coveragePct =
    totalRefStores > 0 ? Math.round((storeCount / totalRefStores) * 1000) / 10 : 0;

  return {
    hasData: orderCount > 0,
    allStores,
    stores,
    storesWithoutOrders,
    storesWithLoginNoOrders,
    summary: {
      orderCount,
      totalRevenue,
      storeCount,
      totalRefStores,
      storesWithLogin,
      storesWithLoginNoOrders: storesWithLoginNoOrders.length,
      coveragePct
    }
  };
}

/** @deprecated Use getStoreOrderAnalytics — mantido para compatibilidade interna. */
export async function listStoresWithoutOrders(options = {}) {
  const data = await getStoreOrderAnalytics(options);
  return data.storesWithoutOrders;
}
