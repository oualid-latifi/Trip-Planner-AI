import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api/authApi';
import { isAuthRejected } from '../utils/authErrors';
import { tokenStore } from '../services/storage/tokenStore';
import { unregisterPush } from '../services/notifications/pushNotifications';
import { wipeLocalData } from '../services/sync/syncService';

const AuthContext = createContext(null);


export function AuthProvider({ children }) {
  const [state, setState] = useState({ token: null, user: null, loading: true });
  /** Vrai quand le profil affiché vient de la mémoire locale faute de réseau. */
  const [offlineSession, setOfflineSession] = useState(false);

  useEffect(() => {
    (async () => {
      const token = await tokenStore.getToken().catch(() => null);
      if (!token) {
        setState((s) => ({ ...s, loading: false }));
        return;
      }
      try {
        const res = await authApi.getMe();
        await tokenStore.setUser(res.data.data).catch(() => {});
        setState({ token, user: res.data.data, loading: false });
      } catch (e) {
        if (isAuthRejected(e)) {
          // Session réellement expirée ou révoquée : on efface les identifiants.
          await tokenStore.clear().catch(() => {});
          setState({ token: null, user: null, loading: false });
        } else {
          // Réseau coupé / serveur indisponible : on garde la session et le dernier profil connu.
          const user = await tokenStore.getUser();
          setOfflineSession(true);
          setState({ token, user, loading: false });
        }
      }
    })();
  }, []);

  const startSession = async (data) => {
    const { token, user } = data;
    await tokenStore.setToken(token);
    await tokenStore.setUser(user).catch(() => {});
    setOfflineSession(false);
    setState({ token, user, loading: false });
  };

  const login = async (email, password) => startSession((await authApi.login({ email, password })).data.data);
  const register = async (firstName, lastName, email, password) =>
    startSession((await authApi.register({ firstName, lastName, email, password })).data.data);

  const logout = async () => {
    await unregisterPush();
    await wipeLocalData().catch(() => {});
    await tokenStore.clear();
    setOfflineSession(false);
    setState({ token: null, user: null, loading: false });
  };

  const refreshUser = async () => {
    try {
      const res = await authApi.getMe();
      await tokenStore.setUser(res.data.data).catch(() => {});
      setOfflineSession(false);
      setState((s) => ({ ...s, user: res.data.data }));
    } catch (e) {
      // Une session rejetée par le serveur pendant l'utilisation ramène à la connexion ; le reste est signalé à l'appelant.
      if (isAuthRejected(e)) {
        await tokenStore.clear().catch(() => {});
        setState({ token: null, user: null, loading: false });
      }
      throw e;
    }
  };

  return (
    <AuthContext.Provider value={{ ...state, offlineSession, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
