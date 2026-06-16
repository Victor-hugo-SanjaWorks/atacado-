/**
 * Toque/clique confiável em mobile — ignora arraste curto e evita duplo disparo.
 */
import { useCallback, useRef } from 'react';

const MOVE_THRESHOLD_PX = 14;

/**
 * @param {(ev: import('react').PointerEvent<HTMLElement> | import('react').MouseEvent<HTMLElement>) => void} onActivate
 */
export function useTapAction(onActivate) {
  const startRef = useRef(/** @type {{ x: number, y: number, pointerId: number } | null} */ (null));
  const handledByPointerRef = useRef(false);

  const onPointerDown = useCallback((e) => {
    if (e.button !== 0) return;
    startRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    handledByPointerRef.current = false;
  }, []);

  const onPointerUp = useCallback(
    (e) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start || start.pointerId !== e.pointerId) return;

      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (dx * dx + dy * dy > MOVE_THRESHOLD_PX * MOVE_THRESHOLD_PX) return;

      handledByPointerRef.current = true;
      onActivate(e);
    },
    [onActivate]
  );

  const onPointerCancel = useCallback(() => {
    startRef.current = null;
  }, []);

  const onClick = useCallback(
    (e) => {
      if (handledByPointerRef.current) {
        handledByPointerRef.current = false;
        e.preventDefault();
        return;
      }
      onActivate(e);
    },
    [onActivate]
  );

  return { onPointerDown, onPointerUp, onPointerCancel, onClick };
}
