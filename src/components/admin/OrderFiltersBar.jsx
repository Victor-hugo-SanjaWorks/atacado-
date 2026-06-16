/**
 * Filtros de pedidos admin — data (modal), loja e faixa de valor.
 */
import { Calendar, FilterX, Store } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import * as adminRefApi from '../../api/adminRefApi.js';
import { describeDateRange } from '../../utils/dateRange.js';
import { DateRangePickerModal } from './DateRangePickerModal.jsx';

/**
 * @typedef {object} OrderFilters
 * @property {string|null} dateFrom
 * @property {string|null} dateTo
 * @property {string|null} refCodigo
 * @property {string} cnpj
 * @property {string} minTotal
 * @property {string} maxTotal
 */

/**
 * @param {object} props
 * @param {OrderFilters} props.filters
 * @param {(f: OrderFilters) => void} props.onChange
 * @param {number} props.resultCount
 */

export function OrderFiltersBar({ filters, onChange, resultCount }) {
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [lojas, setLojas] = useState(/** @type {object[]} */ ([]));

  useEffect(() => {
    let cancelled = false;
    adminRefApi
      .fetchRefClientes()
      .then((res) => {
        if (!cancelled) setLojas(res.items || []);
      })
      .catch(() => {
        if (!cancelled) setLojas([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const lojaOptions = useMemo(() => {
    return [...lojas]
      .filter((l) => l.codigo)
      .sort((a, b) =>
        String(a.fantasia || a.razaoSocial || a.codigo).localeCompare(
          String(b.fantasia || b.razaoSocial || b.codigo),
          'pt-BR'
        )
      );
  }, [lojas]);

  const hasMin = filters.minTotal !== '' && !Number.isNaN(Number(filters.minTotal));
  const hasMax = filters.maxTotal !== '' && !Number.isNaN(Number(filters.maxTotal));

  const hasActive =
    Boolean(filters.dateFrom) || Boolean(filters.refCodigo) || Boolean(filters.cnpj) || hasMin || hasMax;

  const dateLabel = filters.dateFrom
    ? describeDateRange(filters.dateFrom, filters.dateTo)
    : 'Qualquer data';

  const clearAll = () => {
    onChange({ dateFrom: null, dateTo: null, refCodigo: null, cnpj: '', minTotal: '', maxTotal: '' });
  };

  return (
    <div className="order-filters-bar">
      <div className="order-filters-row">
        <button
          type="button"
          className={`order-filter-chip order-filter-chip--date ${filters.dateFrom ? 'is-active' : ''}`}
          onClick={() => setDateModalOpen(true)}
        >
          <Calendar size={16} aria-hidden />
          <span className="order-filter-chip-text">{dateLabel}</span>
        </button>

        <label className="order-filter-field order-filter-field--loja">
          <Store size={16} aria-hidden />
          <select
            className="order-filter-select"
            value={filters.refCodigo || ''}
            onChange={(e) => onChange({ ...filters, refCodigo: e.target.value || null })}
          >
            <option value="">Todas as lojas</option>
            {lojaOptions.map((l) => (
              <option key={l.codigo} value={String(l.codigo)}>
                {l.fantasia || l.razaoSocial || l.codigo} ({l.codigo})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="order-filters-row order-filters-row--second">
        <label className="order-filter-field">
          <span className="order-filter-label">CNPJ</span>
          <input
            type="text"
            className="order-filter-input"
            inputMode="numeric"
            placeholder="Somente números"
            value={filters.cnpj || ''}
            onChange={(e) => onChange({ ...filters, cnpj: e.target.value.replace(/[^\d]/g, '').slice(0, 14) })}
          />
        </label>

        <fieldset className="order-filter-field order-filter-field--valor-range">
          <legend className="order-filter-label">Valor do pedido (opcional)</legend>
          <div className="order-filter-valor-row">
            <label className="order-filter-valor-item">
              <span className="order-filter-valor-caption">Mínimo</span>
              <div className="order-filter-money">
                <span>R$</span>
                <input
                  type="number"
                  className="order-filter-input"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="Ex.: 50"
                  value={filters.minTotal}
                  onChange={(e) => onChange({ ...filters, minTotal: e.target.value })}
                />
              </div>
            </label>
            <label className="order-filter-valor-item">
              <span className="order-filter-valor-caption">Máximo</span>
              <div className="order-filter-money">
                <span>R$</span>
                <input
                  type="number"
                  className="order-filter-input"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="Ex.: 500"
                  value={filters.maxTotal}
                  onChange={(e) => onChange({ ...filters, maxTotal: e.target.value })}
                />
              </div>
            </label>
          </div>
        </fieldset>

        {hasActive ? (
          <button type="button" className="order-filter-clear-btn" onClick={clearAll}>
            <FilterX size={16} aria-hidden />
            Limpar filtros
          </button>
        ) : null}
      </div>

      <p className="order-filters-meta form-hint">{resultCount} pedido(s) neste filtro</p>

      <DateRangePickerModal
        open={dateModalOpen}
        onClose={() => setDateModalOpen(false)}
        dateFrom={filters.dateFrom}
        dateTo={filters.dateTo}
        onApply={(from, to) => onChange({ ...filters, dateFrom: from, dateTo: to })}
      />
    </div>
  );
}
