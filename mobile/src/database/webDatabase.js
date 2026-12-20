const DB_NAME = 'tripplanner-web-offline';
const DB_VERSION = 1;
const CACHE_STORE = 'cache';
const PENDING_STORE = 'pending_changes';
const dbPromiseKey = Symbol.for('trip-planner-ai.webDatabase.promise');

function openDb() {
  if (!globalThis[dbPromiseKey]) {
    const opening = new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) {
        reject(new Error('IndexedDB is unavailable in this browser.'));
        return;
      }

      const request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(CACHE_STORE)) {
          db.createObjectStore(CACHE_STORE, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(PENDING_STORE)) {
          db.createObjectStore(PENDING_STORE, { keyPath: 'client_id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Could not open offline storage.'));
      request.onblocked = () => reject(new Error('Offline storage upgrade is blocked by another open tab.'));
    });

    globalThis[dbPromiseKey] = opening;
    void opening.catch(() => {
      if (globalThis[dbPromiseKey] === opening) delete globalThis[dbPromiseKey];
    });
  }
  return globalThis[dbPromiseKey];
}

async function read(storeName, createRequest) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const request = createRequest(transaction.objectStore(storeName));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not read offline storage.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Offline storage read was aborted.'));
  });
}

async function write(storeNames, operation) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeNames, 'readwrite');
    try {
      operation(transaction);
    } catch (error) {
      transaction.abort();
      reject(error);
      return;
    }
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not write offline storage.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Offline storage write was aborted.'));
  });
}

export async function getCachedResponse(key) {
  return read(CACHE_STORE, (store) => store.get(key));
}

export async function getCachedResponses() {
  return read(CACHE_STORE, (store) => store.getAll());
}

export async function saveCachedResponse(key, body) {
  const value = typeof body === 'string' ? body : JSON.stringify(body);
  return write(CACHE_STORE, (transaction) => {
    transaction.objectStore(CACHE_STORE).put({ key, body: value, updated_at: Date.now() });
  });
}

export async function addPendingChange(change) {
  return write(PENDING_STORE, (transaction) => {
    transaction.objectStore(PENDING_STORE).put(change);
  });
}

export async function getPendingChanges(status) {
  const rows = await read(PENDING_STORE, (store) => store.getAll());
  return rows
    .filter((row) => status == null || row.status === status)
    .sort((a, b) => a.created_at - b.created_at);
}

export async function countPendingChanges(status) {
  const rows = await getPendingChanges(status);
  return rows.length;
}

export async function deletePendingChange(clientId) {
  return write(PENDING_STORE, (transaction) => {
    transaction.objectStore(PENDING_STORE).delete(clientId);
  });
}

export async function updatePendingChange(clientId, updates) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(PENDING_STORE, 'readwrite');
    const store = transaction.objectStore(PENDING_STORE);
    const request = store.get(clientId);
    request.onsuccess = () => {
      if (request.result) store.put({ ...request.result, ...updates });
    };
    request.onerror = () => transaction.abort();
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not update offline changes.'));
    transaction.onabort = () => reject(transaction.error ?? request.error ?? new Error('Offline change update was aborted.'));
  });
}

export async function clearWebData() {
  return write([CACHE_STORE, PENDING_STORE], (transaction) => {
    transaction.objectStore(CACHE_STORE).clear();
    transaction.objectStore(PENDING_STORE).clear();
  });
}
