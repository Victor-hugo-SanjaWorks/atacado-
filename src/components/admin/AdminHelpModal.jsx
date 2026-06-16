/**
 * Modal de ajuda — explica como usar uma tela ou aba do admin.
 */
import { motion } from 'framer-motion';
import { CircleHelp, X } from 'lucide-react';
import { useEffect } from 'react';

/**
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {{ title: string, summary: string, steps: string[], tips?: string[], relates?: string }} props.content
 */
export function AdminHelpModal({ open, onClose, content }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open || !content) return null;

  return (
    <div className="admin-help-backdrop" role="presentation" onClick={onClose}>
      <motion.div
        className="admin-help-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-help-title"
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="admin-help-header">
          <motion.div className="admin-help-title-row" layout>
            <CircleHelp size={22} aria-hidden />
            <h2 id="admin-help-title">{content.title}</h2>
          </motion.div>
          <button type="button" className="admin-help-close" onClick={onClose} aria-label="Fechar ajuda">
            <X size={20} />
          </button>
        </header>

        <p className="admin-help-summary">{content.summary}</p>

        <section className="admin-help-section">
          <h3>Passo a passo</h3>
          <ol className="admin-help-steps">
            {content.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </section>

        {content.tips?.length ? (
          <section className="admin-help-section">
            <h3>Dicas</h3>
            <ul className="admin-help-tips">
              {content.tips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {content.relates ? (
          <p className="admin-help-relates">
            <strong>Relacionado:</strong> {content.relates}
          </p>
        ) : null}

        <footer className="admin-help-footer">
          <button type="button" className="confirm-btn" onClick={onClose}>
            Entendi
          </button>
        </footer>
      </motion.div>
    </div>
  );
}
