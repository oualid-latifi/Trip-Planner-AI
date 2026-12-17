import * as SQLite from 'expo-sqlite';

let dbPromise = null;

/** Base locale (Expo SQLite) : cache de lecture + file des modifications hors ligne. */
export function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('tripplanner.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS cache (
          key        TEXT PRIMARY KEY NOT NULL,
          body       TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS pending_changes (
          client_id       TEXT PRIMARY KEY NOT NULL,
          entity          TEXT NOT NULL,          -- ACTIVITY | EXPENSE
          op              TEXT NOT NULL,          -- CREATE | UPDATE | DELETE
          trip_id         INTEGER,
          entity_id       INTEGER,
          base_updated_at TEXT,
          payload         TEXT,
          status          TEXT NOT NULL DEFAULT 'PENDING',   -- PENDING | CONFLICT | FAILED
          force           INTEGER NOT NULL DEFAULT 0,
          message         TEXT,
          server_state    TEXT,
          created_at      INTEGER NOT NULL
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

/** Efface toutes les données locales (déconnexion). */
export async function clearLocalData() {
  const db = await getDb();
  await db.execAsync('DELETE FROM cache; DELETE FROM pending_changes;');
}
