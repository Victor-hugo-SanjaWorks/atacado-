/**
 * Seleção de fotos/arquivos para pedidos de troca.
 */
import { Camera, FileUp, Paperclip, X } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { formatFileSize, readFilesAsAttachments } from '../utils/trocasMedia.js';

/**
 * @param {object} props
 * @param {object[]} props.items
 * @param {(items: object[]) => void} props.onChange
 * @param {string[]} props.warnings
 * @param {(warnings: string[]) => void} props.onWarningsChange
 */
export function TrocasAttachments({ items, onChange, warnings, onWarningsChange }) {
  const inputId = useId();
  const inputRef = useRef(/** @type {HTMLInputElement|null} */ (null));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const openPicker = () => inputRef.current?.click();

  const onPick = async (e) => {
    const fileList = e.target.files;
    if (!fileList?.length) return;
    setErr('');
    setBusy(true);
    try {
      const { items: nextItems, warnings: nextWarnings } = await readFilesAsAttachments(fileList);
      onChange([...(items || []), ...nextItems]);
      onWarningsChange([...(warnings || []), ...nextWarnings]);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Não foi possível ler os arquivos.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const removeAt = (idx) => {
    onChange((items || []).filter((_, i) => i !== idx));
    onWarningsChange([]);
  };

  return (
    <article className="product-card trocas-attachments-card">
      <div className="product-main" style={{ gridColumn: '1 / -1' }}>
        <div className="product-top">
          <h2>
            <Paperclip size={18} aria-hidden />
            Fotos e arquivos
          </h2>
        </div>
        <p className="form-hint">
          Opcional — anexe uma ou mais fotos ou documentos do produto trocado. Arquivos grandes são aceitos, mas podem demorar mais para enviar.
        </p>

        <input
          ref={inputRef}
          id={inputId}
          type="file"
          className="trocas-file-input"
          accept="image/*,video/*,application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.txt"
          multiple
          onChange={onPick}
        />

        <div className="trocas-attachments-actions">
          <button type="button" className="ghost-btn trocas-attach-btn" disabled={busy} onClick={openPicker}>
            <Camera size={16} aria-hidden />
            Fotos / câmera
          </button>
          <button type="button" className="ghost-btn trocas-attach-btn" disabled={busy} onClick={openPicker}>
            <FileUp size={16} aria-hidden />
            Arquivos
          </button>
        </div>

        {busy ? <p className="form-hint">Lendo arquivos…</p> : null}
        {err ? <p className="form-error">{err}</p> : null}

        {warnings?.length ? (
          <ul className="trocas-attach-warnings">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        ) : null}

        {items?.length ? (
          <ul className="trocas-attach-list">
            {items.map((item, idx) => (
              <li key={`${item.fileName}-${idx}`} className="trocas-attach-item">
                <span>
                  <strong>{item.fileName}</strong>
                  <small>{formatFileSize(item.sizeBytes)}</small>
                </span>
                <button type="button" className="trocas-attach-remove" aria-label={`Remover ${item.fileName}`} onClick={() => removeAt(idx)}>
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </article>
  );
}
