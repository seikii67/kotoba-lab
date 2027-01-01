/**
 * Shared IndexedDB adapter for Kotoba Lab's browser caches.
 *
 * Every database gets one handle with the same small API: point reads, one-transaction
 * batch reads, serialized writes and removals. When IndexedDB is unavailable or blocked,
 * reads return null/empty and writes resolve without throwing, so callers can keep their
 * in-memory mirrors working.
 */

export interface IdbAdapter {
  get(store: string, key: string): Promise<unknown>;
  getMany(store: string, keys: readonly string[]): Promise<unknown[]>;
  putMany(store: string, entries: readonly [string, unknown][]): Promise<void>;
  deleteMany(store: string, keys: readonly string[]): Promise<void>;
  clear(stores: readonly string[]): Promise<void>;
  enqueue(task: () => Promise<void>): Promise<void>;
}

export interface IdbOptions {
  /** Injectable backend for tests or non-browser adapters. Omit to use global indexedDB. */
  factory?: IDBFactory | null;
}

function defaultFactory(): IDBFactory | null {
  try {
    return typeof indexedDB === 'undefined' ? null : indexedDB;
  } catch {
    return null;
  }
}

export function openIdbDatabase(
  name: string,
  version: number,
  stores: readonly string[],
  options: IdbOptions = {},
): IdbAdapter {
  const factory = options.factory === undefined ? defaultFactory() : options.factory;
  let dbPromise: Promise<IDBDatabase | null> | null = null;
  let writeQueue: Promise<void> = Promise.resolve();

  function openDb(): Promise<IDBDatabase | null> {
    if (dbPromise) return dbPromise;
    if (!factory || stores.length === 0) {
      dbPromise = Promise.resolve(null);
      return dbPromise;
    }
    const opening = new Promise<IDBDatabase | null>((resolve) => {
      let request: IDBOpenDBRequest;
      try {
        request = factory.open(name, version);
      } catch {
        resolve(null);
        return;
      }
      let settled = false;
      const finish = (db: IDBDatabase | null): void => {
        if (settled) return;
        settled = true;
        resolve(db);
      };
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const store of stores) {
          if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        finish(db);
      };
      request.onerror = () => finish(null);
      request.onblocked = () => finish(null);
    }).then((db) => {
      if (!db) dbPromise = null;
      return db;
    });
    dbPromise = opening;
    return opening;
  }

  function requestResult<T>(request: IDBRequest<T>): Promise<T | null> {
    return new Promise((resolve) => {
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => resolve(null);
    });
  }

  async function get(store: string, key: string): Promise<unknown> {
    const db = await openDb();
    if (!db) return null;
    try {
      const tx = db.transaction(store, 'readonly');
      return await requestResult(tx.objectStore(store).get(key));
    } catch {
      return null;
    }
  }

  async function getMany(store: string, keys: readonly string[]): Promise<unknown[]> {
    if (keys.length === 0) return [];
    const db = await openDb();
    if (!db) return keys.map(() => null);
    try {
      const tx = db.transaction(store, 'readonly');
      const objectStore = tx.objectStore(store);
      const results = await Promise.all(keys.map((key) => requestResult(objectStore.get(key))));
      return results.map((value) => value ?? null);
    } catch {
      return keys.map(() => null);
    }
  }

  async function write(
    store: string,
    action: (objectStore: IDBObjectStore, onDone: () => void) => void,
  ): Promise<void> {
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = (): void => {
        if (settled) return;
        settled = true;
        resolve();
      };
      try {
        const tx = db.transaction(store, 'readwrite');
        action(tx.objectStore(store), finish);
        tx.oncomplete = finish;
        tx.onerror = finish;
        tx.onabort = finish;
      } catch {
        // IndexedDB can be blocked or disabled; callers keep their memory mirror.
        finish();
      }
    });
  }

  async function putMany(store: string, entries: readonly [string, unknown][]): Promise<void> {
    if (entries.length === 0) return;
    await write(store, (objectStore) => {
      for (const [key, value] of entries) objectStore.put(value, key);
    });
  }

  async function deleteMany(store: string, keys: readonly string[]): Promise<void> {
    if (keys.length === 0) return;
    await write(store, (objectStore) => {
      for (const key of keys) objectStore.delete(key);
    });
  }

  async function clear(targetStores: readonly string[]): Promise<void> {
    const db = await openDb();
    if (!db || targetStores.length === 0) return;
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = (): void => {
        if (settled) return;
        settled = true;
        resolve();
      };
      try {
        const tx = db.transaction(targetStores, 'readwrite');
        for (const store of targetStores) tx.objectStore(store).clear();
        tx.oncomplete = finish;
        tx.onerror = finish;
        tx.onabort = finish;
      } catch {
        finish();
      }
    });
  }

  function enqueue(task: () => Promise<void>): Promise<void> {
    const run = writeQueue.then(task, task).catch(() => {});
    writeQueue = run;
    return run;
  }

  return { get, getMany, putMany, deleteMany, clear, enqueue };
}
