/**
 * Botão "Como usar" que abre o modal de ajuda.
 */
import { CircleHelp } from 'lucide-react';
import { useState } from 'react';
import { AdminHelpModal } from './AdminHelpModal.jsx';

/**
 * @param {object} props
 * @param {{ title: string, summary: string, steps: string[], tips?: string[], relates?: string }} props.content
 * @param {'default'|'compact'} [props.variant]
 */
export function AdminHelpButton({ content, variant = 'default' }) {
  const [open, setOpen] = useState(false);

  if (!content) return null;

  return (
    <>
      <button
        type="button"
        className={variant === 'compact' ? 'admin-help-btn admin-help-btn--compact' : 'admin-help-btn'}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        <CircleHelp size={variant === 'compact' ? 16 : 18} aria-hidden />
        {variant === 'compact' ? 'Ajuda' : 'Como usar esta aba'}
      </button>
      <AdminHelpModal open={open} onClose={() => setOpen(false)} content={content} />
    </>
  );
}
