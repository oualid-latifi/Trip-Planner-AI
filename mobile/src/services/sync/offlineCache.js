import client, { API_URL } from '../api/client';
import { Platform } from 'react-native';
import { getDb } from '../../database/schema';
import { getCachedResponse, saveCachedResponse } from '../../database/webDatabase';
import { getOfflineState, setOfflineState } from './offlineState';

const cacheKey = (method, url) => `${method.toUpperCase()} ${url}`;

export async function cachePut(key, body) {
  try {
    if (Platform.OS === 'web') {
      await saveCachedResponse(key, body);
      return;
    }
    const db = await getDb();
    await db.runAsync('INSERT OR REPLACE INTO cache (key, body, updated_at) VALUES (?, ?, ?)',
      key, typeof body === 'string' ? body : JSON.stringify(body), Date.now());
  } catch { /* le cache est facultatif */ }
}

async function cacheGet(key) {
  try {
    if (Platform.OS === 'web') {
      const row = await getCachedResponse(key);
      return row ? JSON.parse(row.body) : null;
    }
    const db = await getDb();
    const row = await db.getFirstAsync('SELECT body FROM cache WHERE key = ?', key);
    return row ? JSON.parse(row.body) : null;
  } catch {
    return null;
  }
}

/** Clé de cache d'une requête GET de l'API (identique à celle calculée par les intercepteurs). */
export const apiCacheKey = (path) => cacheKey('GET', `${API_URL}${path}`);

let installed = false;

/**
 * Mode hors ligne en lecture : chaque GET réussi est mémorisé dans SQLite ; sans réseau,
 * la dernière réponse mémorisée est servie. Les fonctions Internet (ex. l'assistant IA) échouent normalement.
 */
export function installOfflineCache() {
  if (installed) return;
  installed = true;
  client.defaults.timeout = client.defaults.timeout || 12000;

  client.interceptors.request.use((config) => {
    // hors ligne : ne pas attendre longtemps avant de se rabattre sur le cache
    if (!getOfflineState().online && (config.method ?? 'get') === 'get') config.timeout = 3000;
    return config;
  });

  client.interceptors.response.use(
    (response) => {
      setOfflineState({ online: true });
      if ((response.config.method ?? 'get') === 'get' && !response.config.skipCache) {
        cachePut(cacheKey('get', client.getUri(response.config)), response.data);
      }
      return response;
    },
    async (error) => {
      if (error.response) {                       // le serveur a répondu (401, 403…) : on est en ligne
        setOfflineState({ online: true });
        return Promise.reject(error);
      }
      setOfflineState({ online: false });         // pas de réponse : réseau coupé ou serveur injoignable
      const config = error.config;
      if (config && (config.method ?? 'get') === 'get' && !config.skipCache) {
        const cached = await cacheGet(cacheKey('get', client.getUri(config)));
        if (cached) {
          return { data: cached, status: 200, statusText: 'OK (cache)', headers: {}, config, fromCache: true };
        }
      }
      return Promise.reject(error);
    },
  );
}

/** Vrai si l'erreur correspond à une absence de réseau (et non à un refus du serveur). */
export const isNetworkError = (error) => !error?.response;
