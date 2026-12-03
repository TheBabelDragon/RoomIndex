/**
 * RoomIndex v0.2 — IndexedDB Persistence
 * Browser-local only. Not shared multi-user storage.
 * Export JSON/CSV/XLSX for backups.
 */

const DB_NAME = 'RoomIndexDB';
const DB_VERSION = 2;
const STORE_NAME = 'registry';
const META_KEY = 'meta';

function openDB() {
  return new Promise(function (resolve, reject) {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment'));
      return;
    }
    var req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = function () {
      reject(req.error || new Error('Failed to open IndexedDB'));
    };
    req.onsuccess = function () {
      resolve(req.result);
    };
    req.onupgradeneeded = function (event) {
      var db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onblocked = function () {
      console.warn('RoomIndexDB open blocked — close other tabs using RoomIndex');
    };
  });
}

async function saveRegistry(jsonData) {
  var db = await openDB();
  return new Promise(function (resolve, reject) {
    var finished = false;
    function fail(err) {
      if (finished) return;
      finished = true;
      try { db.close(); } catch (e) { /* ignore */ }
      reject(err || new Error('IndexedDB write failed'));
    }
    function ok() {
      if (finished) return;
      finished = true;
      try { db.close(); } catch (e) { /* ignore */ }
      resolve(true);
    }
    try {
      var tx = db.transaction(STORE_NAME, 'readwrite');
      var store = tx.objectStore(STORE_NAME);
      store.put({ key: 'snapshot', data: jsonData, savedAt: new Date().toISOString() });
      store.put({
        key: META_KEY,
        schemaVersion: jsonData.schemaVersion,
        savedAt: new Date().toISOString(),
        totalLocations: jsonData.totalLocations
      });
      tx.oncomplete = function () { ok(); };
      tx.onerror = function () { fail(tx.error); };
      tx.onabort = function () { fail(tx.error || new Error('IndexedDB transaction aborted')); };
    } catch (e) {
      fail(e);
    }
  });
}

async function loadRegistry() {
  var db = await openDB();
  return new Promise(function (resolve, reject) {
    var finished = false;
    function fail(err) {
      if (finished) return;
      finished = true;
      try { db.close(); } catch (e) { /* ignore */ }
      reject(err || new Error('IndexedDB read failed'));
    }
    try {
      var tx = db.transaction(STORE_NAME, 'readonly');
      var store = tx.objectStore(STORE_NAME);
      var req = store.get('snapshot');
      req.onsuccess = function () {
        finished = true;
        try { db.close(); } catch (e) { /* ignore */ }
        var result = req.result;
        resolve(result && result.data ? result.data : null);
      };
      req.onerror = function () { fail(req.error); };
      tx.onabort = function () { fail(tx.error || new Error('IndexedDB read aborted')); };
    } catch (e) {
      fail(e);
    }
  });
}

async function clearStorage() {
  var db = await openDB();
  return new Promise(function (resolve, reject) {
    var finished = false;
    function fail(err) {
      if (finished) return;
      finished = true;
      try { db.close(); } catch (e) { /* ignore */ }
      reject(err || new Error('IndexedDB clear failed'));
    }
    try {
      var tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = function () {
        finished = true;
        try { db.close(); } catch (e) { /* ignore */ }
        resolve(true);
      };
      tx.onerror = function () { fail(tx.error); };
      tx.onabort = function () { fail(tx.error || new Error('IndexedDB clear aborted')); };
    } catch (e) {
      fail(e);
    }
  });
}

if (typeof window !== 'undefined') {
  window.RoomIndexStorage = {
    saveRegistry: saveRegistry,
    loadRegistry: loadRegistry,
    clearStorage: clearStorage,
    DB_NAME: DB_NAME,
    DB_VERSION: DB_VERSION
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    DB_NAME: DB_NAME,
    DB_VERSION: DB_VERSION,
    saveRegistry: saveRegistry,
    loadRegistry: loadRegistry,
    clearStorage: clearStorage
  };
}
