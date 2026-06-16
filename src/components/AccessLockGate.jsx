/**
 * Consulta /public/app-status e bloqueia o app durante manutenção (exceto bypass temporário).
 */
import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import * as authApi from '../api/authApi.js';
import * as publicApi from '../api/publicApi.js';
import MaintenancePage from '../pages/MaintenancePage.jsx';

/**
 * @param {{ children: import('react').ReactNode }} props
 */
export function AccessLockGate({ children }) {
  const location = useLocation();
  const isMaintRoute = location.pathname === '/acesso-manutencao';

  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [message, setMessage] = useState(/** @type {string|null} */ (null));
  const [showMaintLink, setShowMaintLink] = useState(false);
  const [bypassActive, setBypassActive] = useState(false);

  const evaluate = useCallback(async () => {
    setLoading(true);
    try {
      const status = await publicApi.fetchAppStatus();
      const isLocked = Boolean(status.accessLocked);
      setLocked(isLocked);
      setMessage(status.message || null);
      setShowMaintLink(Boolean(status.maintBypassEnabled));

      if (!isLocked) {
        setBypassActive(false);
        return;
      }

      try {
        const me = await authApi.fetchMe();
        setBypassActive(Boolean(me.maintBypass && me.role));
      } catch {
        setBypassActive(false);
      }
    } catch {
      setLocked(false);
      setBypassActive(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    evaluate();
  }, [evaluate, location.pathname]);

  if (loading) {
    return (
      <div className="maintenance-page maintenance-page--loading">
        <p className="maintenance-text">Carregando…</p>
      </div>
    );
  }

  if (locked && !bypassActive && !isMaintRoute) {
    return <MaintenancePage message={message} showMaintLink={showMaintLink} />;
  }

  return children;
}
