import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { authApi, UserDto } from '../services/api/authApi';

interface AuthState {
  token: string | null;
  user: UserDto | null;
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  register: (firstName: string, lastName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ token: null, user: null, loading: true });

  useEffect(() => {
    (async () => {
      const token = await SecureStore.getItemAsync('auth_token');
      if (token) {
        try {
          const res = await authApi.getMe();
          setState({ token, user: res.data.data, loading: false });
        } catch {
          await SecureStore.deleteItemAsync('auth_token');
          setState({ token: null, user: null, loading: false });
        }
      } else {
        setState(s => ({ ...s, loading: false }));
      }
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    const { token, user } = res.data.data;
    await SecureStore.setItemAsync('auth_token', token);
    setState({ token, user, loading: false });
  };

  const register = async (firstName: string, lastName: string, email: string, password: string) => {
    const res = await authApi.register({ firstName, lastName, email, password });
    const { token, user } = res.data.data;
    await SecureStore.setItemAsync('auth_token', token);
    setState({ token, user, loading: false });
  };

  const logout = async () => {
    await SecureStore.deleteItemAsync('auth_token');
    setState({ token: null, user: null, loading: false });
  };

  const refreshUser = async () => {
    const res = await authApi.getMe();
    setState(s => ({ ...s, user: res.data.data }));
  };

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
