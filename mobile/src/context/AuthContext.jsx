import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api/authApi';
import { deleteToken, getToken, setToken } from '../services/auth/tokenStorage';
import { unregisterPush } from '../services/notifications/pushNotifications';
import { wipeLocalData } from '../services/sync/syncService';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
    const [state, setState] = useState({ token: null, user: null, loading: true });
    useEffect(() => {
        (async () => {
            const token = await getToken();
            if (token) {
                try {
                    const res = await authApi.getMe();
                    setState({ token, user: res.data.data, loading: false });
                }
                catch {
                    await deleteToken();
                    setState({ token: null, user: null, loading: false });
                }
            }
            else {
                setState(s => ({ ...s, loading: false }));
            }
        })();
    }, []);
    const login = async (email, password) => {
        const res = await authApi.login({ email, password });
        const { token, user } = res.data.data;
        await setToken(token);
        setState({ token, user, loading: false });
    };
    const register = async (firstName, lastName, email, password) => {
        const res = await authApi.register({ firstName, lastName, email, password });
        const { token, user } = res.data.data;
        await setToken(token);
        setState({ token, user, loading: false });
    };
    const logout = async () => {
        await unregisterPush();
        await wipeLocalData().catch(() => { });
        await deleteToken();
        setState({ token: null, user: null, loading: false });
    };
    const refreshUser = async () => {
        const res = await authApi.getMe();
        setState(s => ({ ...s, user: res.data.data }));
    };
    return (<AuthContext.Provider value={{ ...state, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>);
}
export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx)
        throw new Error('useAuth doit être utilisé dans AuthProvider');
    return ctx;
}
