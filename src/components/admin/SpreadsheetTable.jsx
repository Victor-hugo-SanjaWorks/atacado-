/**
 * Tabela editável estilo Excel — colar TSV, seleção múltipla, salvar em lote.
 */
import { ChevronRight, Plus, Save, Search, Trash2, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { rowsFromPaste } from '../../utils/spreadsheet.js';
import { AdminHelpButton } from './AdminHelpButton.jsx';
import { HelpTip } from '../HelpTip.jsx';
import { ADMIN_TOOLTIPS } from '../../content/adminTooltips.js';

/**
 * @typedef {{ key: string, label: string, type?: 'text'|'number'|'bool', readOnly?: boolean, clickable?: boolean, actionCta?: boolean, sticky?: boolean, stickyLeft?: number, hideOnMobile?: boolean, width?: number }} ColDef
 */

/**
 * @param {object} props
 * @param {ColDef[]} props.columns
 * @param {object[]} props.rows
 * @param {(rows: object[]) => void} props.onRowsChange
 * @param {(row: object) => string} props.rowKey
 * @param {() => object} [props.newRow]
 * @param {() => void} [props.onAddClick] se definido, abre modal em vez de linha vazia
 * @param {string} [props.addButtonLabel]
 * @param {string[]} props.pasteKeys ordem das colunas no Ctrl+V
 * @param {() => Promise<void>} props.onSave
 * @param {(selectedRows: object[]) => Promise<void>} [props.onDeleteSelected]
 * @param {(selectedRows: object[]) => void} [props.onSelectionChange]
 * @param {(row: object, colKey: string) => void} [props.onRowCellClick]
 * @param {boolean} [props.saving]
 * @param {string} [props.hint]
 * @param {import('react').ReactNode} [props.toolbarExtra]
 * @param {(row: object, col: ColDef) => { status?: 'error'|'warn'|'dirty', message?: string }|null} [props.getCellState]
 * @param {(row: object, key: string, value: unknown) => unknown} [props.transformCellValue]
 * @param {boolean} [props.saveDisabled]
 * @param {import('react').ReactNode} [props.validationBanner]
 * @param {object} [props.helpContent]
 */
export function SpreadsheetTable({
  columns,
  rows,
  onRowsChange,
  rowKey,
  newRow,
  onAddClick,
  addButtonLabel = 'Adicionar',
  pasteKeys,
  onSave,
  onDeleteSelected,
  onSelectionChange,
  onRowCellClick,
  saving = false,
  hint = 'Edite as células, cole do Excel com Ctrl+V e clique em Salvar alterações.',
  toolbarExtra = null,
  getCellState = null,
  transformCellValue = null,
  saveDisabled = false,
  validationBanner = null,
  helpContent
}) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [notice, setNotice] = useState('');

  const boolKeys = useMemo(() => columns.filter((c) => c.type === 'bool').map((c) => c.key), [columns]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      columns.some((c) =>
        String(row[c.key] ?? '')
          .toLowerCase()
          .includes(q)
      )
    );
  }, [rows, search, columns]);

  const allFilteredSelected = filtered.length > 0 && filtered.every((r) => selected.has(rowKey(r)));

  const toggleAll = () => {
    const next = new Set(selected);
    if (allFilteredSelected) {
      filtered.forEach((r) => next.delete(rowKey(r)));
    } else {
      filtered.forEach((r) => next.add(rowKey(r)));
    }
    setSelected(next);
  };

  const toggleOne = (id) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const resolveCellValue = (row, col) => {
    let v = row[col.key];
    if ((v == null || String(v).trim() === '') && col.key === 'descricao') {
      v = row.produto ?? '';
    }
    if (v == null) return '';
    return typeof v === 'number' ? String(v) : v;
  };

  const updateCell = (id, key, value) => {
    onRowsChange(
      rows.map((r) => {
        if (rowKey(r) !== id) return r;
        const nextVal = transformCellValue ? transformCellValue(r, key, value) : value;
        return { ...r, [key]: nextVal };
      })
    );
  };

  const addRow = () => {
    if (onAddClick) {
      onAddClick();
      return;
    }
    if (!newRow) return;
    const row = { ...newRow(), _localId: `new_${Date.now()}_${Math.random().toString(36).slice(2, 7)}` };
    onRowsChange([...rows, row]);
    setNotice('Linha nova adicionada — lembre de salvar.');
  };

  const handlePaste = (e) => {
    if (!pasteKeys?.length) return;
    const text = e.clipboardData?.getData('text/plain');
    if (!text || !text.includes('\t')) return;
    e.preventDefault();
    const pasted = rowsFromPaste(text, pasteKeys, { boolKeys });
    const mapped = pasted.map((p) => ({
      ...newRow(),
      ...p,
      _localId: `new_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
    }));
    onRowsChange([...rows, ...mapped]);
    setNotice(`${mapped.length} linha(s) colada(s). Clique em Salvar alterações.`);
  };

  const deleteSelected = async () => {
    const picked = rows.filter((r) => selected.has(rowKey(r)));
    if (!picked.length || !onDeleteSelected) return;
    if (!window.confirm(`Excluir ${picked.length} linha(s)? Esta ação não pode ser desfeita.`)) return;
    await onDeleteSelected(picked);
    setSelected(new Set());
    setNotice('Exclusão concluída.');
  };

  useEffect(() => {
    if (!onSelectionChange) return;
    onSelectionChange(rows.filter((r) => selected.has(rowKey(r))));
  }, [selected, rows, onSelectionChange, rowKey]);

  return (
    <div className="sheet-panel" onPaste={handlePaste}>
      <div className="sheet-toolbar">
        <label className="sheet-search-wrap">
          <Search size={16} aria-hidden />
          <input
            type="search"
            className="sheet-search"
            placeholder="Buscar nesta lista..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="sheet-toolbar-actions">
          {toolbarExtra}
          {(onAddClick || newRow) ? (
            <button type="button" className="duo-btn duo-btn--ghost sheet-tool-btn" onClick={addRow} disabled={saving}>
              <Plus size={16} aria-hidden />
              {addButtonLabel}
              {!onAddClick ? <HelpTip text={ADMIN_TOOLTIPS.novaLinha} label={addButtonLabel} /> : null}
            </button>
          ) : null}
          {onDeleteSelected ? (
            <button
              type="button"
              className="ghost-btn sheet-tool-btn danger-text"
              disabled={!selected.size || saving}
              onClick={deleteSelected}
            >
              <Trash2 size={16} aria-hidden />
              Excluir ({selected.size})
            </button>
          ) : null}
          {helpContent ? <AdminHelpButton content={helpContent} variant="compact" /> : null}
          <button
            type="button"
            className={`confirm-btn sheet-save-btn${saveDisabled ? ' sheet-save-btn--disabled' : ' sheet-save-btn--ready'}`}
            disabled={saving || saveDisabled}
            onClick={onSave}
          >
            <Save size={16} aria-hidden />
            {saving ? 'Salvando…' : 'Salvar alterações'}
            <HelpTip text={ADMIN_TOOLTIPS.salvarAlteracoes} label="Salvar" />
          </button>
        </div>
      </div>

      <div className="sheet-hint-row">
        <p className="form-hint sheet-hint">{hint}</p>
        <span className="sheet-kbd-hint">
          <kbd>Ctrl</kbd>+<kbd>V</kbd> colar do Excel
          <HelpTip text={ADMIN_TOOLTIPS.colarExcel} label="Colar do Excel" />
        </span>
      </div>

      {notice ? <p className="sheet-notice">{notice}</p> : null}
      {validationBanner}

      <div className="sheet-scroll">
        <table className="sheet-table">
          <thead>
            <tr>
              <th className="sheet-check-col">
                <input type="checkbox" checked={allFilteredSelected} onChange={toggleAll} aria-label="Selecionar todos" />
              </th>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={[
                    col.hideOnMobile ? 'sheet-col-hide-mobile' : '',
                    col.sticky ? 'sheet-col-sticky' : ''
                  ]
                    .filter(Boolean)
                    .join(' ') || undefined}
                  style={{
                    ...(col.width ? { minWidth: col.width } : {}),
                    ...(col.sticky && col.stickyLeft != null ? { left: col.stickyLeft } : {})
                  }}
                >
                  {col.actionCta ? (
                    <span className="sheet-th-cta">
                      <span className="sheet-th-label">{col.label}</span>
                      <span className="sheet-th-hint">Toque na célula ↓</span>
                    </span>
                  ) : (
                    <span className="sheet-th-label">{col.label}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="sheet-empty">
                  <strong>Nenhum registro aqui.</strong>
                  <br />
                  Clique em <em>{addButtonLabel}</em> ou cole dados do Excel (Ctrl+V).
                </td>
              </tr>
            ) : (
              filtered.map((row) => {
                const id = rowKey(row);
                return (
                  <tr key={id} className={selected.has(id) ? 'sheet-row-selected' : ''}>
                    <td className="sheet-check-col">
                      <input type="checkbox" checked={selected.has(id)} onChange={() => toggleOne(id)} />
                    </td>
                    {columns.map((col) => {
                      const isAcesso = col.key === 'acessoComprador';
                      const isFuncionarios = col.key === 'funcionarios';
                      const isActionCol = Boolean(col.clickable || isAcesso || isFuncionarios);
                      const isClickable = isActionCol && Boolean(onRowCellClick) && Boolean(row.codigo);
                      const cellState = getCellState ? getCellState(row, col) : null;
                      const cellIssueClass = cellState?.status
                        ? `sheet-cell--${cellState.status}`
                        : '';
                      const statusClass = isAcesso
                        ? row.temSenha
                          ? 'sheet-cell-status sheet-cell-status--ok'
                          : 'sheet-cell-status sheet-cell-status--off'
                        : isFuncionarios
                          ? 'sheet-cell-status sheet-cell-status--func'
                          : '';
                      return (
                        <td
                          key={col.key}
                          className={[
                            statusClass,
                            cellIssueClass,
                            col.hideOnMobile ? 'sheet-col-hide-mobile' : '',
                            col.sticky ? 'sheet-col-sticky' : '',
                            isClickable ? 'sheet-cell-clickable' : ''
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          title={cellState?.message || undefined}
                          style={
                            col.sticky && col.stickyLeft != null ? { left: col.stickyLeft } : undefined
                          }
                        >
                          {col.type === 'bool' ? (
                            <input
                              type="checkbox"
                              checked={Boolean(row[col.key])}
                              disabled={col.readOnly || saving}
                              onChange={(e) => updateCell(id, col.key, e.target.checked)}
                              aria-label={col.label}
                            />
                          ) : isClickable && isFuncionarios ? (
                            <button
                              type="button"
                              className={`sheet-cell-input sheet-cell-action-btn sheet-cell-action-btn--funcionarios${
                                (Number(row.funcionariosCount) || 0) <= 0
                                  ? ' sheet-cell-action-btn--funcionarios-empty'
                                  : ''
                              }`}
                              disabled={saving}
                              onClick={() => onRowCellClick(row, col.key)}
                              aria-label={`${col.label}: ${String(row[col.key] ?? '').replace(/\n/g, ', ')}. Toque para abrir funcionários.`}
                            >
                              <span className="sheet-func-cta">
                                <Users size={15} aria-hidden />
                                <span className="sheet-func-cta-body">
                                  <span className="sheet-func-cta-count">
                                    {Number(row.funcionariosCount) || 0}
                                  </span>
                                  <span className="sheet-func-cta-label">
                                    {(Number(row.funcionariosCount) || 0) <= 0 ? 'Abrir e criar' : 'Ver lista'}
                                  </span>
                                </span>
                                <ChevronRight size={15} className="sheet-func-cta-arrow" aria-hidden />
                              </span>
                            </button>
                          ) : isClickable ? (
                            <button
                              type="button"
                              className={`sheet-cell-input sheet-cell-action-btn${
                                isAcesso ? ' sheet-cell-action-btn--acesso' : ''
                              }`}
                              disabled={saving}
                              onClick={() => onRowCellClick(row, col.key)}
                              aria-label={`${col.label}: ${String(row[col.key] ?? '').replace(/\n/g, ', ')}. Toque para abrir.`}
                            >
                              {row[col.key] ?? ''}
                            </button>
                          ) : (
                            <input
                              type={col.type === 'number' ? 'number' : 'text'}
                              step={col.type === 'number' ? '0.01' : undefined}
                              className={`sheet-cell-input${
                                cellState?.status ? ` sheet-cell-input--${cellState.status}` : ''
                              }`}
                              readOnly={col.readOnly}
                              disabled={saving}
                              value={resolveCellValue(row, col)}
                              onChange={(e) => updateCell(id, col.key, e.target.value)}
                              aria-label={col.label}
                              aria-invalid={cellState?.status === 'error' || undefined}
                              title={cellState?.message || undefined}
                            />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="sheet-footer">
        {filtered.length} de {rows.length} linha(s) visíveis
        {selected.size > 0 ? ` · ${selected.size} selecionada(s)` : ''}
      </p>
    </div>
  );
}
