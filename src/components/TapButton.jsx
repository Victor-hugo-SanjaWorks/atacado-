/**
 * Botão com toque estável (sem depender de Framer Motion).
 */
import { useCallback } from 'react';
import { useTapAction } from '../hooks/useTapAction.js';

/**
 * @param {object} props
 * @param {string} [props.className]
 * @param {import('react').ReactNode} props.children
 * @param {() => void} props.onPress
 * @param {'button'|'submit'} [props.type]
 * @param {boolean} [props.disabled]
 */
export function TapButton({ className = '', children, onPress, type = 'button', disabled = false, ...rest }) {
  const tap = useTapAction(
    useCallback(() => {
      if (!disabled) onPress();
    }, [disabled, onPress])
  );

  return (
    <button type={type} className={className} disabled={disabled} {...tap} {...rest}>
      {children}
    </button>
  );
}
