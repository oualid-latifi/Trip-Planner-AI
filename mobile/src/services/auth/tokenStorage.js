import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

function getWebStorage() {
  if (typeof globalThis.localStorage === 'undefined') {
    throw new Error('Browser storage is unavailable');
  }
  return globalThis.localStorage;
}

export async function getToken() {
  return Platform.OS === 'web'
    ? getWebStorage().getItem(TOKEN_KEY)
    : SecureStore.getItemAsync(TOKEN_KEY);
}

export async function setToken(token) {
  if (Platform.OS === 'web') {
    getWebStorage().setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function deleteToken() {
  if (Platform.OS === 'web') {
    getWebStorage().removeItem(TOKEN_KEY);
    getWebStorage().removeItem(USER_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(USER_KEY);
}

/** Dernier profil connu (non secret) : affiché si le serveur est injoignable au démarrage. */
export async function getCachedUser() {
  try {
    const raw = Platform.OS === 'web' ? getWebStorage().getItem(USER_KEY) : await SecureStore.getItemAsync(USER_KEY);
    return JSON.parse(raw ?? 'null');
  } catch { return null; }
}

export async function setCachedUser(user) {
  const raw = JSON.stringify(user);
  if (Platform.OS === 'web') getWebStorage().setItem(USER_KEY, raw);
  else await SecureStore.setItemAsync(USER_KEY, raw);
}
