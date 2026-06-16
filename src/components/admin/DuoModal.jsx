/**
 * Modal simples — estilo Duolingo (cartoon, bordas grossas).
 */
import { X } from 'lucide-react';
import { useEffect } from 'react';

/**
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {string} props.title
 * @param {import('react').ReactNode} props.children
 * @param {import('react').ReactNode} [props.footer]
 * @param {string} [props.className]
 */
export function DuoModal({ open, onClose, title, children, footer, className = '' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="duo-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className={`duo-modal${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="duo-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="duo-modal-head">
          <h2 id="duo-modal-title">{title}</h2>
          <button type="button" className="duo-modal-close" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </header>
        <div className="duo-modal-body">{children}</div>
        {footer ? <footer className="duo-modal-foot">{footer}</footer> : null}
      </div>
    </div>
  );
}
