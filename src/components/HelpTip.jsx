/**
 * Tooltip breve em pt-BR — hover no desktop, toque no celular.
 */
import { HelpCircle } from 'lucide-react';

/**
 * @param {object} props
 * @param {string} props.text Explicação em linguagem natural
 * @param {string} [props.label] Acessibilidade
 */
export function HelpTip({ text, label = 'Como funciona' }) {
  if (!text) return null;
  return (
    <span className="help-tip" tabIndex={0} role="button" aria-label={`${label}: ${text}`}>
      <HelpCircle size={15} aria-hidden className="help-tip-icon" />
      <span className="help-tip-bubble" role="tooltip">
        {text}
      </span>
    </span>
  );
}
