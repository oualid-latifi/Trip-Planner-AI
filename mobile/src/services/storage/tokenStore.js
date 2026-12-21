import * as SecureStore from 'expo-secure-store';

/** Stockage du jeton et du profil : Keychain/Keystore sur mobile (expo-secure-store). */
export const tokenStore = {
  getToken: () => SecureStore.getItemAsync('auth_token'),
  setToken: (v) => SecureStore.setItemAsync('auth_token', v),
  getUser: async () => {
    try { return JSON.parse((await SecureStore.getItemAsync('auth_user')) ?? 'null'); } catch { return null; }
  },
  setUser: (u) => SecureStore.setItemAsync('auth_user', JSON.stringify(u)),
  clear: async () => {
    await SecureStore.deleteItemAsync('auth_token');
    await SecureStore.deleteItemAsync('auth_user');
  },
};
