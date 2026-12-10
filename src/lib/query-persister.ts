import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";

const DB_NAME = "query-cache";
const STORE = "cache";
const CACHE_KEY = "gym-app-query-cache";

/**
 * Signed-in pages wait for the cache restore (see HydrationGate), and
 * indexedDB.open can hang without firing success or error (a WebKit bug,
 * or storage locked by the browser). Past this, reads and deletes give up so
 * pages load from the network instead of showing a skeleton forever.
 */
export const IDB_TIMEOUT_MS = 3000;

function withTimeout<T>(promise: Promise<T>, fallback: T, what: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      console.warn(`[query cache] IndexedDB ${what} timed out`);
      resolve(fallback);
    }, IDB_TIMEOUT_MS);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Opens the database and settles with what `run` resolves inside one transaction. */
function inStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore, tx: IDBTransaction, resolve: (value: T) => void, reject: (error: unknown) => void) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      const tx = request.result.transaction(STORE, mode);
      run(tx.objectStore(STORE), tx, resolve, reject);
    };
    request.onerror = () => reject(request.error);
  });
}

export const idbStorage = {
  getItem: (key: string) =>
    withTimeout(
      inStore<string | null>("readonly", (store, _tx, resolve, reject) => {
        const get = store.get(key);
        get.onsuccess = () => resolve(get.result ?? null);
        get.onerror = () => reject(get.error);
      }),
      null,
      "read",
    ),
  setItem: (key: string, value: string) =>
    inStore<void>("readwrite", (store, tx, resolve, reject) => {
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }),
  removeItem: (key: string) =>
    withTimeout(
      inStore<void>("readwrite", (store, tx, resolve, reject) => {
        store.delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }),
      undefined,
      "delete",
    ),
};

export const queryPersister = createAsyncStoragePersister({
  storage: idbStorage,
  key: CACHE_KEY,
});

/**
 * Drops the cache saved on this device, so the next person to sign in here
 * doesn't see the last user's data. Never rejects: signing out must not fail
 * because storage did.
 */
export async function clearPersistedQueryCache(): Promise<void> {
  try {
    await idbStorage.removeItem(CACHE_KEY);
  } catch (error) {
    console.warn("[query cache] couldn't clear the saved cache", error);
  }
}
