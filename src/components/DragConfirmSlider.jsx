/**
 * Controle “arraste para confirmar” — pointer events (mobile/PWA).
 */
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * @param {object} props
 * @param {boolean} props.confirmed
 * @param {(v: boolean) => void} props.onConfirmedChange
 * @param {string} [props.label]
 */
export function DragConfirmSlider({ confirmed, onConfirmedChange, label = 'Arraste para confirmar' }) {
  const trackRef = useRef(/** @type {HTMLDivElement|null} */ (null));
  const draggingRef = useRef(false);
  const confirmedRef = useRef(confirmed);
  const pointerIdRef = useRef(/** @type {number|null} */ (null));
  const [knobX, setKnobX] = useState(0);

  confirmedRef.current = confirmed;

  const maxX = useCallback(() => {
    const track = trackRef.current;
    if (!track) return 0;
    return Math.max(0, track.clientWidth - 48);
  }, []);

  const setFromClientX = useCallback(
    (clientX) => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const x = Math.min(maxX(), Math.max(0, clientX - rect.left - 24));
      setKnobX(x);
      if (x >= maxX() * 0.92) {
        onConfirmedChange(true);
      } else if (confirmedRef.current) {
        onConfirmedChange(false);
      }
    },
    [maxX, onConfirmedChange]
  );

  const endDrag = useCallback(() => {
    draggingRef.current = false;
    pointerIdRef.current = null;
    if (!confirmedRef.current) setKnobX(0);
  }, []);

  const startDrag = useCallback(
    (clientX, pointerId) => {
      if (confirmedRef.current) return;
      draggingRef.current = true;
      pointerIdRef.current = pointerId;
      setFromClientX(clientX);
    },
    [setFromClientX]
  );

  useEffect(() => {
    const onMove = (e) => {
      if (!draggingRef.current) return;
      if (pointerIdRef.current != null && e.pointerId !== pointerIdRef.current) return;
      if (e.cancelable) e.preventDefault();
      setFromClientX(e.clientX);
    };

    const onEnd = (e) => {
      if (pointerIdRef.current != null && e.pointerId !== pointerIdRef.current) return;
      endDrag();
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, [endDrag, setFromClientX]);

  const onPointerDown = (e) => {
    if (confirmedRef.current || e.button !== 0) return;
    if (e.currentTarget.setPointerCapture) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    }
    startDrag(e.clientX, e.pointerId);
  };

  const reset = () => {
    onConfirmedChange(false);
    setKnobX(0);
    draggingRef.current = false;
    pointerIdRef.current = null;
  };

  return (
    <div className="drag-confirm-wrap">
      <div
        ref={trackRef}
        className={`drag-confirm-track ${confirmed ? 'drag-confirm-track--done' : ''}`}
        onPointerDown={onPointerDown}
        role="slider"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={confirmed ? 100 : Math.round((knobX / Math.max(maxX(), 1)) * 100)}
        aria-label={label}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onConfirmedChange(!confirmed);
          }
        }}
      >
        <div className="drag-confirm-label" aria-hidden={confirmed}>
          {confirmed ? 'Confirmado' : label}
        </div>
        <div
          className="drag-confirm-knob"
          style={{ transform: `translateX(${confirmed ? maxX() : knobX}px)` }}
          aria-hidden
        />
      </div>
      {confirmed ? (
        <button type="button" className="drag-confirm-reset text-link-btn" onClick={reset}>
          Desfazer confirmação
        </button>
      ) : null}
    </div>
  );
}
