// Navigateur : SQLite (expo-sqlite) n'est pas disponible sans configuration WebAssembly dédiée.
// Le cache hors ligne et la file de modifications sont donc désactivés sur le web :
//  – les LECTURES renvoient « rien en cache / rien en attente » (aucune fausse alerte hors ligne) ;
//  – les ÉCRITURES échouent avec un message clair, au lieu d'être perdues en silence.
export const OFFLINE_UNSUPPORTED = 'Le mode hors ligne n’est pas disponible dans le navigateur : reconnectez-vous pour enregistrer.';

const unsupported = () => Promise.reject(new Error(OFFLINE_UNSUPPORTED));

const webDb = {
  execAsync: async () => {},
  runAsync: unsupported,
  getAllAsync: async () => [],
  getFirstAsync: async (sql) => (/COUNT\(\*\)/i.test(sql) ? { n: 0 } : null),
};

export function getDb() {
  return Promise.resolve(webDb);
}

export async function clearLocalData() { /* rien à effacer */ }
