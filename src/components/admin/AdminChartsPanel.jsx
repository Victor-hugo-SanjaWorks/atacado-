/**
 * Gráficos e resumo por loja — todas as lojas do cadastro, com métricas zeradas quando não houver pedido.
 */
import { BarChart3, KeyRound, Package, Search, ShoppingBag, Store, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import * as adminApi from '../../api/adminApi.js';
import { formatApiError } from '../../utils/apiError.js';
import { describeDateRange } from '../../utils/dateRange.js';
import { AdminTabGuide } from './AdminTabGuide.jsx';
import { ChartsDateFilter } from './ChartsDateFilter.jsx';

const money = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'with_orders', label: 'Com pedido' },
  { id: 'without_orders', label: 'Sem pedido' },
  { id: 'login_no_orders', label: 'Com senha, sem pedido' },
  { id: 'no_login', label: 'Sem acesso' }
];

/**
 * @param {object|null} top
 */
function formatTopProduct(top) {
  if (!top?.name) return '—';
  const qty =
    top.mode === 'kg'
      ? `${Number(top.qty).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} kg`
      : `${Number(top.qty).toLocaleString('pt-BR')} un`;
  return `${top.name} (${qty} · ${money(top.revenue)})`;
}

/**
 * @param {object} s
 */
function matchesFilter(s, filterId) {
  switch (filterId) {
    case 'with_orders':
      return s.orderCount > 0;
    case 'without_orders':
      return s.orderCount === 0;
    case 'login_no_orders':
      return s.hasPassword && s.orderCount === 0;
    case 'no_login':
      return !s.hasPassword;
    default:
      return true;
  }
}

/**
 * @param {object} s
 * @param {string} q
 */
function matchesSearch(s, q) {
  if (!q) return true;
  const hay = `${s.refCodigo} ${s.label} ${s.fantasia} ${s.razaoSocial} ${s.cnpj}`.toLowerCase();
  return hay.includes(q);
}

export function AdminChartsPanel() {
  const [dateFrom, setDateFrom] = useState(/** @type {string|null} */ (null));
  const [dateTo, setDateTo] = useState(/** @type {string|null} */ (null));
  const [data, setData] = useState(
    /** @type {null | { hasData: boolean, allStores?: object[], stores: object[], summary: object }} */ (null)
  );
  const [loadErr, setLoadErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [filterId, setFilterId] = useState('all');
  const [search, setSearch] = useState('');

  const onDateChange = (from, to) => {
    setDateFrom(from);
    setDateTo(to);
  };

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadErr('');
    try {
      const res = await adminApi.fetchOrderAnalytics({ dateFrom, dateTo });
      setData(res);
    } catch (e) {
      setLoadErr(formatApiError(e, 'Erro ao carregar gráficos.'));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    reload();
  }, [reload]);

  const allStores = useMemo(
    () => (Array.isArray(data?.allStores) ? data.allStores : Array.isArray(data?.stores) ? data.stores : []),
    [data]
  );
  const storesWithOrders = useMemo(() => allStores.filter((s) => s.orderCount > 0), [allStores]);
  const summary = data?.summary ?? {
    storeCount: 0,
    orderCount: 0,
    totalRevenue: 0,
    totalRefStores: 0,
    coveragePct: 0,
    storesWithLogin: 0,
    storesWithLoginNoOrders: 0
  };

  const searchNorm = search.trim().toLowerCase();
  const visibleStores = useMemo(
    () => allStores.filter((s) => matchesFilter(s, filterId) && matchesSearch(s, searchNorm)),
    [allStores, filterId, searchNorm]
  );

  const maxRevenue = useMemo(
    () => Math.max(0, ...storesWithOrders.map((s) => Number(s.totalRevenue) || 0)),
    [storesWithOrders]
  );

  const periodLabel = dateFrom ? describeDateRange(dateFrom, dateTo) : 'Todo o histórico';

  return (
    <div className="charts-panel">
      <AdminTabGuide
        title="Gráficos por loja"
        subtitle="Visão do cadastro inteiro: pedidos, faturamento e produto líder por loja no período — inclusive zeros."
        quickSteps={[
          'Escolha o intervalo de datas (ou deixe em “Qualquer data”).',
          'Use os filtros para ver quem comprou, quem tem senha mas não pediu, ou quem ainda não tem acesso.',
          'Busque por nome ou código; abra cada card para ver pedidos, total e item mais vendido.'
        ]}
      />

      <div className="charts-toolbar duo-card">
        <ChartsDateFilter dateFrom={dateFrom} dateTo={dateTo} onChange={onDateChange} />
        <p className="charts-period form-hint">{periodLabel}</p>
      </div>

      {loading ? (
        <p className="form-hint">Carregando dados…</p>
      ) : loadErr ? (
        <p className="form-error">{loadErr}</p>
      ) : (
        <>
          {!data?.hasData ? (
            <div className="charts-empty duo-card" role="status">
              <div className="charts-empty-icon" aria-hidden>
                <BarChart3 size={56} strokeWidth={1.5} />
              </div>
              <h3>Nenhum pedido neste período</h3>
              <p>
                As {summary.totalRefStores} lojas do cadastro aparecem abaixo com pedidos e valor zerados. Ajuste o
                filtro de datas ou use “Com senha, sem pedido” para priorizar cobrança comercial.
              </p>
            </div>
          ) : null}

          <div className="charts-summary-row">
            <div className="charts-kpi duo-card">
              <Store size={22} aria-hidden />
              <span className="charts-kpi-label">Lojas no cadastro</span>
              <strong className="charts-kpi-value">{summary.totalRefStores}</strong>
            </div>
            <div className="charts-kpi duo-card">
              <ShoppingBag size={22} aria-hidden />
              <span className="charts-kpi-label">Com pedido no período</span>
              <strong className="charts-kpi-value">
                {summary.storeCount}
                {summary.totalRefStores > 0 ? (
                  <span className="charts-kpi-sub"> ({summary.coveragePct ?? 0}%)</span>
                ) : null}
              </strong>
            </div>
            <div className="charts-kpi duo-card">
              <TrendingUp size={22} aria-hidden />
              <span className="charts-kpi-label">Pedidos · valor</span>
              <strong className="charts-kpi-value charts-kpi-compact">
                {summary.orderCount} · {money(summary.totalRevenue)}
              </strong>
            </div>
            <div className="charts-kpi duo-card">
              <KeyRound size={22} aria-hidden />
              <span className="charts-kpi-label">Com senha · sem pedido</span>
              <strong className="charts-kpi-value">
                {summary.storesWithLogin ?? 0} · {summary.storesWithLoginNoOrders ?? 0}
              </strong>
            </div>
          </div>

          {data?.hasData ? (
            <section className="duo-card charts-ranking-card">
              <header className="charts-section-head">
                <h3>Ranking — lojas que compraram</h3>
                <p className="form-hint">Somente lojas com pelo menos um pedido no período.</p>
              </header>
              <div className="charts-bar-list" role="list">
                {storesWithOrders.map((s) => {
                  const pct = maxRevenue > 0 ? Math.max(4, (s.totalRevenue / maxRevenue) * 100) : 0;
                  return (
                    <div key={s.refCodigo} className="chart-bar-row" role="listitem">
                      <div className="chart-bar-meta">
                        <strong className="chart-bar-label">{s.label}</strong>
                        <span className="chart-bar-sub">
                          {s.orderCount} pedido(s) · {money(s.totalRevenue)}
                        </span>
                      </div>
                      <div className="chart-bar-track" aria-hidden>
                        <div className="chart-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section className="charts-stores-section">
            <header className="charts-section-head">
              <h3>Todas as lojas</h3>
              <p className="form-hint">
                {visibleStores.length} de {allStores.length} loja(s) exibidas · métricas do período selecionado.
              </p>
            </header>

            <div className="charts-filters duo-card">
              <div className="charts-filter-chips" role="tablist" aria-label="Filtrar lojas">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={filterId === f.id}
                    className={`charts-filter-chip${filterId === f.id ? ' is-active' : ''}`}
                    onClick={() => setFilterId(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <label className="charts-search">
                <Search size={16} aria-hidden />
                <span className="sr-only">Buscar loja</span>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Nome, código ou CNPJ…"
                  autoComplete="off"
                />
              </label>
            </div>

            {visibleStores.length === 0 ? (
              <div className="duo-card">
                <p className="form-hint">Nenhuma loja corresponde ao filtro ou à busca.</p>
              </div>
            ) : (
              <div className="charts-store-grid">
                {visibleStores.map((s) => {
                  const hasOrders = s.orderCount > 0;
                  return (
                    <article
                      key={s.refCodigo}
                      className={`charts-store-card duo-card${hasOrders ? '' : ' charts-store-card--idle'}${
                        s.hasPassword && !hasOrders ? ' charts-store-card--alert' : ''
                      }`}
                    >
                      <header className="charts-store-card-head">
                        <Store size={18} aria-hidden />
                        <div>
                          <h4>{s.label}</h4>
                          <span className="form-hint">Cód. {s.refCodigo}</span>
                          {s.cnpj ? <span className="form-hint">CNPJ {s.cnpj}</span> : null}
                        </div>
                      </header>

                      <div className="charts-store-badges">
                        {s.hasPassword ? (
                          <span className="charts-badge charts-badge--ok">
                            <KeyRound size={12} aria-hidden /> Senha ativa
                          </span>
                        ) : s.hasClient ? (
                          <span className="charts-badge">Conta sem senha</span>
                        ) : (
                          <span className="charts-badge charts-badge--muted">Sem acesso no app</span>
                        )}
                        {!hasOrders ? (
                          <span className="charts-badge charts-badge--warn">Sem pedido no período</span>
                        ) : null}
                      </div>

                      <dl className="charts-store-stats">
                        <div>
                          <dt>
                            <ShoppingBag size={14} aria-hidden /> Pedidos
                          </dt>
                          <dd>{s.orderCount}</dd>
                        </div>
                        <div>
                          <dt>
                            <TrendingUp size={14} aria-hidden /> Total
                          </dt>
                          <dd>{money(s.totalRevenue)}</dd>
                        </div>
                        <div className="charts-store-top">
                          <dt>
                            <Package size={14} aria-hidden /> Mais vendido
                          </dt>
                          <dd>{hasOrders ? formatTopProduct(s.topProduct) : '—'}</dd>
                        </div>
                      </dl>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
