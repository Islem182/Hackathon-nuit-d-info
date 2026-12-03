/**
 * Tiny IndexedDB key-value store (falls back to localStorage).
 * Used for collections that may hold photos (too big for localStorage).
 */
const DB_NAME = 'ocean-watch';
const STORE = 'kv';
let dbPromise = null;

function openDb() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB unavailable'));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(req?.result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error || new Error('Transaction aborted'));
      })
  );
}

export async function kvGet(key, fallback = null) {
  try {
    const v = await tx('readonly', (s) => s.get(key));
    return v ?? fallback;
  } catch {
    try { const raw = localStorage.getItem(`${DB_NAME}:${key}`); return raw ? JSON.parse(raw) : fallback; }
    catch { return fallback; }
  }
}

export async function kvSet(key, value) {
  try {
    await tx('readwrite', (s) => s.put(value, key));
  } catch (err) {
    try { localStorage.setItem(`${DB_NAME}:${key}`, JSON.stringify(value)); }
    catch { throw new Error('Storage is full or unavailable on this device.', { cause: err }); }
  }
}
