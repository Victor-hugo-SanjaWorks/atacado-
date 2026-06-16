/**
 * Filtro só de data — reutilizado em pedidos e gráficos.
 */
import { Calendar } from 'lucide-react';
import { useState } from 'react';
import { describeDateRange } from '../../utils/dateRange.js';
import { DateRangePickerModal } from './DateRangePickerModal.jsx';

/**
 * @param {object} props
 * @param {string|null} props.dateFrom
 * @param {string|null} props.dateTo
 * @param {(from: string|null, to: string|null) => void} props.onChange
 */
export function ChartsDateFilter({ dateFrom, dateTo, onChange }) {
  const [open, setOpen] = useState(false);
  const label = dateFrom ? describeDateRange(dateFrom, dateTo) : 'Qualquer data';

  return (
    <>
      <button
        type="button"
        className={`order-filter-chip order-filter-chip--date ${dateFrom ? 'is-active' : ''}`}
        onClick={() => setOpen(true)}
      >
        <Calendar size={16} aria-hidden />
        <span className="order-filter-chip-text">{label}</span>
      </button>
      <DateRangePickerModal
        open={open}
        onClose={() => setOpen(false)}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onApply={(from, to) => onChange(from, to)}
      />
    </>
  );
}
