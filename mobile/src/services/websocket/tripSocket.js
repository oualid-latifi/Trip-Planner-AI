import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../api/client';

/**
 * Connexion WebSocket temps réel à un voyage partagé. Se reconnecte automatiquement.
 * Retourne une fonction de fermeture.
 */
export function connectTripSocket(tripId, onEvent) {
  let socket = null;
  let closed = false;
  let retry = 0;
  let timer = null;

  const open = async () => {
    const token = await SecureStore.getItemAsync('auth_token');
    if (closed || !token) return;
    const url = `${API_URL.replace(/^http/, 'ws')}/ws/trips?token=${encodeURIComponent(token)}`;
    socket = new WebSocket(url);
    socket.onopen = () => {
      retry = 0;
      socket.send(JSON.stringify({ action: 'subscribe', tripId: Number(tripId) }));
    };
    socket.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type && data.tripId != null && data.message) onEvent(data);
      } catch {
        /* message non JSON ignoré */
      }
    };
    socket.onclose = () => {
      if (closed) return;
      retry = Math.min(retry + 1, 6);
      timer = setTimeout(open, 1000 * 2 ** retry);   // 2s, 4s ... 64s
    };
    socket.onerror = () => socket?.close();
  };

  open();
  return () => {
    closed = true;
    clearTimeout(timer);
    try {
      socket?.send(JSON.stringify({ action: 'unsubscribe', tripId: Number(tripId) }));
    } catch { /* déjà fermé */ }
    socket?.close();
  };
}
