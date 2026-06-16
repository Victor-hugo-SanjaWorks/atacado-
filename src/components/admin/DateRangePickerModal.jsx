/**
 * Modal com calendário — um dia ou intervalo (inclusive), com resumo claro.
 */
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  MONTHS,
  WEEKDAYS,
  addDaysKey,
  buildMonthGrid,
  describeDateRange,
  formatDateKeyBr,
  isKeyInRange,
  parseDateKey,
  todayKey,
  toDateKey
} from '../../utils/dateRange.js';
import { DuoModal } from './DuoModal.jsx';

/**
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {string|null} props.dateFrom
 * @param {string|null} props.dateTo
 * @param {(from: string|null, to: string|null) => void} props.onApply
 */
export function DateRangePickerModal({ open, onClose, dateFrom, dateTo, onApply }) {
  const [mode, setMode] = useState(/** @type {'single'|'range'} */ ('range'));
  const [draftFrom, setDraftFrom] = useState(/** @type {string|null} */ (null));
  const [draftTo, setDraftTo] = useState(/** @type {string|null} */ (null));
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  useEffect(() => {
    if (!open) return;
    setDraftFrom(dateFrom);
    setDraftTo(dateTo);
    setMode(dateFrom && dateTo && dateFrom !== dateTo ? 'range' : 'single');
    const anchor = dateFrom || dateTo || todayKey();
    const d = parseDateKey(anchor);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }, [open, dateFrom, dateTo]);

  const grid = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const shiftMonth = (delta) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const pickDay = (key) => {
    if (mode === 'single') {
      setDraftFrom(key);
      setDraftTo(key);
      return;
    }
    if (!draftFrom || (draftFrom && draftTo)) {
      setDraftFrom(key);
      setDraftTo(null);
      return;
    }
    if (key < draftFrom) {
      setDraftTo(draftFrom);
      setDraftFrom(key);
    } else {
      setDraftTo(key);
    }
  };

  const applyPreset = (from, to) => {
    setDraftFrom(from);
    setDraftTo(to);
    if (from === to) setMode('single');
    else setMode('range');
    const d = parseDateKey(from);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const summary = describeDateRange(draftFrom, draftTo || draftFrom);

  const footer = (
    <>
      <button type="button" className="duo-btn duo-btn--ghost" onClick={onClose}>
        Cancelar
      </button>
      <button
        type="button"
        className="duo-btn duo-btn--primary"
        onClick={() => {
          if (!draftFrom) {
            onApply(null, null);
          } else if (mode === 'single') {
            onApply(draftFrom, draftFrom);
          } else {
            onApply(draftFrom, draftTo || draftFrom);
          }
          onClose();
        }}
      >
        Aplicar filtro
      </button>
    </>
  );

  return (
    <DuoModal open={open} onClose={onClose} title="Filtrar por data" footer={footer}>
      <div className="date-filter-modal">
        <p className="date-filter-summary" role="status">
          {draftFrom ? summary : 'Nenhuma data selecionada — mostra todos os pedidos.'}
        </p>

        <div className="date-filter-mode" role="tablist" aria-label="Tipo de filtro">
          <button
            type="button"
            className={`date-filter-mode-btn ${mode === 'single' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('single');
              if (draftFrom) setDraftTo(draftFrom);
            }}
          >
            Um dia
          </button>
          <button
            type="button"
            className={`date-filter-mode-btn ${mode === 'range' ? 'is-active' : ''}`}
            onClick={() => setMode('range')}
          >
            Intervalo
          </button>
        </div>

        <div className="date-filter-presets">
          <button type="button" className="date-preset-chip" onClick={() => applyPreset(todayKey(), todayKey())}>
            Hoje
          </button>
          <button
            type="button"
            className="date-preset-chip"
            onClick={() => applyPreset(addDaysKey(todayKey(), -1), addDaysKey(todayKey(), -1))}
          >
            Ontem
          </button>
          <button
            type="button"
            className="date-preset-chip"
            onClick={() => applyPreset(addDaysKey(todayKey(), -6), todayKey())}
          >
            Últimos 7 dias
          </button>
        </div>

        <div className="date-cal-nav">
          <button type="button" className="date-cal-nav-btn" onClick={() => shiftMonth(-1)} aria-label="Mês anterior">
            <ChevronLeft size={20} />
          </button>
          <strong>
            {MONTHS[viewMonth]} {viewYear}
          </strong>
          <button type="button" className="date-cal-nav-btn" onClick={() => shiftMonth(1)} aria-label="Próximo mês">
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="date-cal-weekdays">
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>

        <div className="date-cal-grid" role="grid">
          {grid.map((key, idx) =>
            key ? (
              <button
                key={key}
                type="button"
                role="gridcell"
                className={[
                  'date-cal-day',
                  key === todayKey() ? 'is-today' : '',
                  key === draftFrom ? 'is-start' : '',
                  key === (draftTo || draftFrom) ? 'is-end' : '',
                  isKeyInRange(key, draftFrom, draftTo || draftFrom) ? 'in-range' : ''
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => pickDay(key)}
              >
                {parseDateKey(key).getDate()}
              </button>
            ) : (
              <span key={`empty-${idx}`} className="date-cal-day date-cal-day--empty" aria-hidden />
            )
          )}
        </div>

        {draftFrom ? (
          <p className="date-filter-hint">
            {mode === 'single'
              ? `Inclui todo o dia ${formatDateKeyBr(draftFrom)}.`
              : draftTo
                ? `Inclui cada dia entre ${formatDateKeyBr(draftFrom)} e ${formatDateKeyBr(draftTo)}.`
                : `Toque no último dia do intervalo (começou em ${formatDateKeyBr(draftFrom)}).`}
          </p>
        ) : null}

        <button
          type="button"
          className="date-filter-clear"
          onClick={() => {
            setDraftFrom(null);
            setDraftTo(null);
          }}
        >
          Limpar datas
        </button>
      </div>
    </DuoModal>
  );
}
