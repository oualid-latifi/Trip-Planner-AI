/** État partagé du mode hors ligne (connexion, synchronisation, modifications en attente). */
let state = { online: true, syncing: false, pending: 0, conflicts: 0, failed: 0, lastSync: null };
const listeners = new Set();

export const getOfflineState = () => state;

export function setOfflineState(patch) {
  const next = { ...state, ...patch };
  if (Object.keys(patch).every((k) => state[k] === next[k])) return;
  state = next;
  listeners.forEach((fn) => fn(state));
}

export function subscribeOfflineState(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
