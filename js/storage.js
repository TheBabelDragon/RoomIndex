/**
 * RoomIndex v0.1 — IndexedDB Persistence
 * Browser-local only. Not shared multi-user storage.
 */

const DB_NAME = 'RoomIndexDB';
const DB_VERSION = 1;
const STORE_NAME = 'registry';
const META_KEY = 'meta';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
  });
}

/**
 * Save the full registry snapshot.
 * @param {object} jsonData - from registry.toJSON()
 */
async function saveRegistry(jsonData) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put({ key: 'snapshot', data: jsonData, savedAt: new Date().toISOString() });
    store.put({
      key: META_KEY,
      schemaVersion: jsonData.schemaVersion,
      savedAt: new Date().toISOString(),
      totalLocations: jsonData.totalLocations
    });
    tx.oncomplete = () => {
      db.close();
      resolve(true);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

/**
 * Load the registry snapshot.
 * @returns {object|null}
 */
async function loadRegistry() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get('snapshot');
    req.onsuccess = () => {
      db.close();
      const result = req.result;
      resolve(result ? result.data : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

/**
 * Clear all persisted data.
 */
async function clearStorage() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => {
      db.close();
      resolve(true);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

if (typeof window !== 'undefined') {
  window.RoomIndexStorage = {
    saveRegistry,
    loadRegistry,
    clearStorage,
    DB_NAME
  };
}
