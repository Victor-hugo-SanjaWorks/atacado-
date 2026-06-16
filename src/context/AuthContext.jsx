/**
 * Contexto de autenticação — estado vem de GET /auth/me (cookie httpOnly).
 * Compradores: perfil da loja atualizado em polling + ao voltar à aba (sem duplicar /auth/me).
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as authApi from '../api/authApi.js';
import * as buyerApi from '../api/buyerApi.js';
import { STORE_PROFILE_POLL_MS } from '../hooks/useStoreProfile.js';
import { mergeStoreProfileIntoClient } from '../utils/storeProfileKey.js';

/** @typedef {{ loading: boolean, role: string|null, client: object|null, user: object|null, refresh: (opts?: { silent?: boolean }) => Promise<void>, syncStoreProfile: () => Promise<void>, logout: () => Promise<void> }} AuthState */

const AuthContext = createContext(/** @type {AuthState|null} */ (null));

const isStoreRole = (role) => role === 'buyer' || role === 'store_admin' || role === 'store_attendant';

/** Renovação de sessão completa no máximo a cada 3 min (aba visível). */
const SESSION_REFRESH_MS = 3 * 60 * 1000;

/**
 * @param {{ children: import('react').ReactNode }} props
 */
export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState(/** @type {string|null} */ (null));
  const [client, setClient] = useState(/** @type {object|null} */ (null));
  const [user, setUser] = useState(/** @type {object|null} */ (null));
  const roleRef = useRef(role);
  roleRef.current = role;
  const lastSessionRefreshRef = useRef(0);
  const profileSyncInFlightRef = useRef(/** @type {Promise<void>|null} */ (null));

  const refresh = useCallback(async (opts = {}) => {
    const silent = Boolean(opts.silent);
    if (!silent) setLoading(true);
    try {
      const me = await authApi.fetchMe();
      setRole(me.role || null);
      setClient(me.client || null);
      setUser(me.user || null);
      lastSessionRefreshRef.current = Date.now();
    } catch {
      setRole(null);
      setClient(null);
      setUser(null);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const syncStoreProfile = useCallback(async () => {
    if (!isStoreRole(roleRef.current)) return;
    if (document.visibilityState !== 'visible') return;
    if (profileSyncInFlightRef.current) {
      await profileSyncInFlightRef.current;
      return;
    }
    const run = (async () => {
      try {
        const res = await buyerApi.fetchStoreProfile();
        if (!res?.profile) return;
        setClient((prev) => mergeStoreProfileIntoClient(prev, res.profile));
      } catch {
        /* ignora falha pontual */
      }
    })();
    profileSyncInFlightRef.current = run;
    try {
      await run;
    } finally {
      profileSyncInFlightRef.current = null;
    }
  }, []);

  const onAppVisible = useCallback(() => {
    if (document.visibilityState !== 'visible') return;
    const now = Date.now();
    if (isStoreRole(roleRef.current)) {
      syncStoreProfile();
      if (now - lastSessionRefreshRef.current >= SESSION_REFRESH_MS) {
        refresh({ silent: true });
      }
    } else if (roleRef.current === 'admin') {
      if (now - lastSessionRefreshRef.current >= SESSION_REFRESH_MS) {
        refresh({ silent: true });
      }
    }
  }, [refresh, syncStoreProfile]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!isStoreRole(role)) return undefined;

    syncStoreProfile();
    const intervalId = setInterval(syncStoreProfile, STORE_PROFILE_POLL_MS);
    document.addEventListener('visibilitychange', onAppVisible);
    window.addEventListener('focus', onAppVisible);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onAppVisible);
      window.removeEventListener('focus', onAppVisible);
    };
  }, [role, syncStoreProfile, onAppVisible]);

  const logout = useCallback(async () => {
    try {
      await authApi.logoutApi();
    } finally {
      setRole(null);
      setClient(null);
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      loading,
      role,
      client,
      user,
      refresh,
      syncStoreProfile,
      logout
    }),
    [loading, role, client, user, refresh, syncStoreProfile, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth fora de AuthProvider');
  return ctx;
}
