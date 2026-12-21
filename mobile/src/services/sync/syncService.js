import { Platform } from 'react-native';
import client from '../api/client';
import { clearLocalData } from '../../database/schema';
import { countChanges, enqueue, listChanges, markChange, removeChange, retryForced } from '../../database/pendingChanges';
import { apiCacheKey, cachePut } from './offlineCache';
import { getOfflineState, setOfflineState, subscribeOfflineState } from './offlineState';

export async function refreshCounters() {
  const [pending, conflicts, failed] = await Promise.all([
    countChanges('PENDING'), countChanges('CONFLICT'), countChanges('FAILED'),
  ]);
  setOfflineState({ pending, conflicts, failed });
}

/** Met en file une modification faite sans réseau (appelé par les API itinéraire / dépenses). */
export async function queueChange(change) {
  const clientId = await enqueue(change);
  await refreshCounters();
  return clientId;
}

/** Pré-remplit le cache de lecture avec l'instantané du serveur (voyages, itinéraires, dépenses, budgets). */
async function primeCache(snapshot) {
  const ok = (data) => ({ success: true, message: 'OK', data });
  await cachePut(apiCacheKey('/api/trips'), ok(snapshot.trips.map((t) => t.trip)));
  for (const t of snapshot.trips) {
    const id = t.trip.id;
    await cachePut(apiCacheKey(`/api/trips/${id}`), ok(t.trip));
    await cachePut(apiCacheKey(`/api/trips/${id}/itinerary`), ok(t.itinerary));
    await cachePut(apiCacheKey(`/api/trips/${id}/expenses`), ok(t.expenses));
    await cachePut(apiCacheKey(`/api/trips/${id}/budget`), ok(t.budget));
  }
}

let running = false;

/**
 * Synchronisation : 1) envoie les modifications en attente, 2) télécharge l'instantané à jour.
 * Les conflits restent dans la file pour que l'utilisateur choisisse (écran « Synchronisation »).
 */
export async function syncNow() {
  if (running) return;
  if (Platform.OS === 'web') return;   // pas de file ni de cache local dans le navigateur
  running = true;
  setOfflineState({ syncing: true });
  try {
    const pending = await listChanges('PENDING');
    if (pending.length > 0) {
      const body = {
        changes: pending.map((c) => ({
          clientId: c.clientId, entity: c.entity, op: c.op, tripId: c.tripId, entityId: c.entityId,
          baseUpdatedAt: c.baseUpdatedAt, force: c.force, payload: c.payload,
        })),
      };
      const results = (await client.post('/api/sync/push', body, { timeout: 30000 })).data.data;
      for (const r of results) {
        if (r.status === 'APPLIED' || r.status === 'DUPLICATE') await removeChange(r.clientId);
        else await markChange(r.clientId, r.status, r.message, r.serverState);   // CONFLICT | FAILED
      }
    }
    const snapshot = (await client.get('/api/sync/pull', { skipCache: true, timeout: 60000 })).data.data;
    await primeCache(snapshot);
    setOfflineState({ lastSync: Date.now() });
  } catch (e) {
    // Hors ligne seulement pour une vraie panne réseau (pas pour une erreur de traitement locale).
    if (e?.isAxiosError && !e.response) setOfflineState({ online: false });
  } finally {
    running = false;
    setOfflineState({ syncing: false });
    await refreshCounters();
  }
}

/** Conflit : garder la version du serveur (la modification locale est abandonnée). */
export async function resolveKeepServer(clientId) {
  await removeChange(clientId);
  await refreshCounters();
  if (getOfflineState().online) await syncNow();
}

/** Conflit : écraser la version du serveur avec la modification locale. */
export async function resolveKeepMine(clientId) {
  await retryForced(clientId);
  await refreshCounters();
  await syncNow();
}

export async function discardFailed(clientId) {
  await removeChange(clientId);
  await refreshCounters();
}

export async function wipeLocalData() {
  await clearLocalData();
  await refreshCounters();
}

let monitor = null;
let monitorUsers = 0;
let stopListening = null;

/** Vérifie tout de suite si le serveur répond (bouton « Réessayer » du bandeau hors ligne). */
export async function checkConnection() {
  try { await client.get('/api/notifications/unread-count', { skipCache: true, timeout: 5000 }); } catch { /* toujours hors ligne */ }
  return getOfflineState().online;
}

/** Surveille la connexion : dès que le serveur répond à nouveau, synchronise. */
export function startConnectivityMonitor() {
  monitorUsers += 1;                       // plusieurs écrans peuvent l'activer : un seul moniteur, arrêté par le dernier
  const release = () => {
    monitorUsers = Math.max(0, monitorUsers - 1);
    if (monitorUsers === 0 && monitor) { clearInterval(monitor); monitor = null; stopListening?.(); stopListening = null; }
  };
  if (monitor) return release;
  refreshCounters();
  let wasOnline = true;
  stopListening = subscribeOfflineState((s) => {
    if (s.online && !wasOnline) syncNow();
    wasOnline = s.online;
  });
  monitor = setInterval(async () => {
    const s = getOfflineState();
    if (!s.online) {
      try { await client.get('/api/notifications/unread-count', { skipCache: true, timeout: 4000 }); } catch { /* toujours hors ligne */ }
    } else if (s.pending > 0 && !s.syncing) {
      syncNow();
    }
  }, 10000);
  return release;
}
