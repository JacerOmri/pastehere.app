const DB_NAME = "pastehere";
const DB_VERSION = 3;

export type StoreName = "identity" | "rooms" | "roomAuth";
const STORES: readonly StoreName[] = ["identity", "rooms", "roomAuth"];

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      // Drop the v1 store; its CryptoKey contents can't be migrated
      // (they were non-extractable) and the only data was test data.
      if (db.objectStoreNames.contains("roomKeys")) {
        db.deleteObjectStore("roomKeys");
      }
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name);
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest,
): Promise<T> {
  const db = await openDB();
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction(store, mode);
      const s = t.objectStore(store);
      const r = fn(s);
      r.onsuccess = () => resolve(r.result as T);
      r.onerror = () => reject(r.error);
    });
  } finally {
    db.close();
  }
}

export const idb = {
  get: <T>(store: StoreName, key: IDBValidKey) =>
    run<T | undefined>(store, "readonly", (s) => s.get(key)),
  put: (store: StoreName, key: IDBValidKey, value: unknown) =>
    run<IDBValidKey>(store, "readwrite", (s) => s.put(value, key)),
  /**
   * Atomic insert-if-missing. Throws ConstraintError if `key` already exists
   * in the store. Used by identity-init to detect cross-tab races
   * without overwriting another context's write.
   */
  add: (store: StoreName, key: IDBValidKey, value: unknown) =>
    run<IDBValidKey>(store, "readwrite", (s) => s.add(value, key)),
  delete: (store: StoreName, key: IDBValidKey) =>
    run<undefined>(store, "readwrite", (s) => s.delete(key)),
  keys: (store: StoreName) =>
    run<IDBValidKey[]>(store, "readonly", (s) => s.getAllKeys()),
};
