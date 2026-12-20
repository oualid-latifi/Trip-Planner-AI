import { Platform } from 'react-native';
import { getDb } from './schema';
import {
  addPendingChange,
  countPendingChanges,
  deletePendingChange,
  getCachedResponses,
  getPendingChanges,
  updatePendingChange,
} from './webDatabase';

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Ajoute une modification faite hors ligne. */
export async function enqueue({ entity, op, tripId = null, entityId = null, payload = null }) {
  const clientId = newId();
  if (Platform.OS === 'web') {
    await addPendingChange({
      client_id: clientId,
      entity,
      op,
      trip_id: tripId,
      entity_id: entityId,
      base_updated_at: entityId != null ? await knownWebUpdatedAt(entity, entityId) : null,
      payload: payload ? JSON.stringify(payload) : null,
      status: 'PENDING',
      force: 0,
      message: null,
      server_state: null,
      created_at: Date.now(),
    });
    return clientId;
  }
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO pending_changes (client_id, entity, op, trip_id, entity_id, base_updated_at, payload, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    clientId, entity, op, tripId, entityId,
    entityId != null ? await knownUpdatedAt(db, entity, entityId) : null,
    payload ? JSON.stringify(payload) : null, Date.now(),
  );
  return clientId;
}

async function knownWebUpdatedAt(entity, entityId) {
  const rows = await getCachedResponses();
  const path = entity === 'ACTIVITY' ? '/itinerary' : '/expenses';
  for (const row of rows) {
    if (!row.key.includes(path)) continue;
    try {
      const data = JSON.parse(row.body).data;
      const items = entity === 'ACTIVITY' ? (data.days ?? []).flatMap((d) => d.activities ?? []) : data;
      const found = items.find((item) => item.id === entityId);
      if (found?.updatedAt) return found.updatedAt;
    } catch { /* entrée de cache illisible */ }
  }
  return null;
}

/** Dernière date de mise à jour connue (depuis le cache local) : sert à détecter un conflit. */
async function knownUpdatedAt(db, entity, entityId) {
  const pattern = entity === 'ACTIVITY' ? '%/itinerary' : '%/expenses';
  const rows = await db.getAllAsync('SELECT body FROM cache WHERE key LIKE ?', `GET ${pattern}%`);
  for (const row of rows) {
    try {
      const data = JSON.parse(row.body).data;
      const items = entity === 'ACTIVITY' ? (data.days ?? []).flatMap((d) => d.activities ?? []) : data;
      const found = items.find((i) => i.id === entityId);
      if (found?.updatedAt) return found.updatedAt;
    } catch { /* entrée de cache illisible */ }
  }
  return null;
}

export async function listChanges(status) {
  if (Platform.OS === 'web') {
    const rows = await getPendingChanges(status);
    return rows.map((r) => ({
      clientId: r.client_id, entity: r.entity, op: r.op, tripId: r.trip_id, entityId: r.entity_id,
      baseUpdatedAt: r.base_updated_at, payload: r.payload ? JSON.parse(r.payload) : null,
      force: !!r.force, status: r.status, message: r.message,
      serverState: r.server_state ? JSON.parse(r.server_state) : null,
    }));
  }
  const db = await getDb();
  const rows = status
    ? await db.getAllAsync('SELECT * FROM pending_changes WHERE status = ? ORDER BY created_at', status)
    : await db.getAllAsync('SELECT * FROM pending_changes ORDER BY created_at');
  return rows.map((r) => ({
    clientId: r.client_id, entity: r.entity, op: r.op, tripId: r.trip_id, entityId: r.entity_id,
    baseUpdatedAt: r.base_updated_at, payload: r.payload ? JSON.parse(r.payload) : null,
    force: !!r.force, status: r.status, message: r.message, serverState: r.server_state ? JSON.parse(r.server_state) : null,
  }));
}

export async function countChanges(status) {
  if (Platform.OS === 'web') return countPendingChanges(status);
  const db = await getDb();
  const row = status
    ? await db.getFirstAsync('SELECT COUNT(*) AS n FROM pending_changes WHERE status = ?', status)
    : await db.getFirstAsync('SELECT COUNT(*) AS n FROM pending_changes');
  return row?.n ?? 0;
}

export async function removeChange(clientId) {
  if (Platform.OS === 'web') return deletePendingChange(clientId);
  const db = await getDb();
  await db.runAsync('DELETE FROM pending_changes WHERE client_id = ?', clientId);
}

export async function markChange(clientId, status, message, serverState) {
  if (Platform.OS === 'web') {
    return updatePendingChange(clientId, {
      status, message: message ?? null, server_state: serverState ? JSON.stringify(serverState) : null,
    });
  }
  const db = await getDb();
  await db.runAsync('UPDATE pending_changes SET status = ?, message = ?, server_state = ? WHERE client_id = ?',
    status, message ?? null, serverState ? JSON.stringify(serverState) : null, clientId);
}

/** Conflit résolu en faveur de l'utilisateur : la modification sera renvoyée en forçant l'écrasement. */
export async function retryForced(clientId) {
  if (Platform.OS === 'web') {
    return updatePendingChange(clientId, { status: 'PENDING', force: 1, message: null });
  }
  const db = await getDb();
  await db.runAsync("UPDATE pending_changes SET status = 'PENDING', force = 1, message = NULL WHERE client_id = ?", clientId);
}
