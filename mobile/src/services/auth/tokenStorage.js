import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'auth_token';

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
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}
