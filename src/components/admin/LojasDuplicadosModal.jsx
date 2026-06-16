/**
 * Modal para resolver CNPJ ou e-mail duplicados entre lojas.
 */
import { AlertTriangle } from 'lucide-react';
import { formatLojaCellValue } from '../../utils/lojaRowValidation.js';
import { DuoModal } from './DuoModal.jsx';

/**
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {object[]} props.groups
 * @param {(rowId: string, fieldKey: string, value: string) => void} props.onUpdateField
 */
export function LojasDuplicadosModal({ open, onClose, groups, onUpdateField }) {
  if (!groups?.length) return null;

  return (
    <DuoModal
      open={open}
      onClose={onClose}
      title="Dados duplicados entre lojas"
      className="duo-modal--wide"
      footer={
        <button type="button" className="duo-btn duo-btn--primary" onClick={onClose}>
          Continuar editando
        </button>
      }
    >
      <p className="form-hint lojas-dup-intro">
        Corrija os valores abaixo na hora. Cada grupo precisa ficar único — altere ou apague em pelo menos uma
        loja.
      </p>

      <div className="lojas-dup-groups">
        {groups.map((group) => (
          <section key={`${group.kind}-${group.valueRaw}`} className="lojas-dup-group">
            <header className="lojas-dup-group-head">
              <AlertTriangle size={18} aria-hidden />
              <div>
                <strong>
                  {group.kindLabel} duplicado: <span className="lojas-dup-value">{group.valueDisplay}</span>
                </strong>
                <p className="form-hint lojas-dup-hint">{group.hint}</p>
              </div>
            </header>

            <ul className="lojas-dup-list">
              {group.rows.map((r) => (
                <li key={r.id} className="lojas-dup-row">
                  <div className="lojas-dup-row-label">
                    <strong>{r.label}</strong>
                    {r.codigo ? <span className="lojas-dup-codigo">Cód. {r.codigo}</span> : null}
                  </div>
                  <label className="lojas-dup-field">
                    {group.kindLabel}
                    <input
                      className="duo-input lojas-dup-input"
                      value={r.value ?? ''}
                      onChange={(e) => {
                        const formatted = formatLojaCellValue(
                          { codigo: r.codigo },
                          group.fieldKey,
                          e.target.value
                        );
                        onUpdateField(r.id, group.fieldKey, String(formatted ?? ''));
                      }}
                      placeholder={group.kind === 'email' ? 'outro@email.com' : 'Altere ou deixe vazio'}
                    />
                  </label>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </DuoModal>
  );
}
