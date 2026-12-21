/** Minimal promise wrapper over IndexedDB with an in-memory fallback (e.g. private windows that block IDB). */
export type StoreName = 'profiles' | 'sessions' | 'scores' | 'saves' | 'conflicts' | 'kv' | 'games';
const STORES: Record<StoreName, { keyPath?: string; autoIncrement?: boolean }> = {
  profiles: { keyPath: 'id' }, sessions: { keyPath: 'id' }, scores: { keyPath: 'id' }, saves: { keyPath: 'id' },
  conflicts: { autoIncrement: true }, kv: { keyPath: 'key' }, games: { keyPath: 'id' },
};
const DB_NAME = 'gameverse';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memory: Record<StoreName, Map<unknown, unknown>> = {
  profiles: new Map(), sessions: new Map(), scores: new Map(), saves: new Map(), conflicts: new Map(), kv: new Map(), games: new Map(),
};
let memCounter = 1;
export let persistent = true;

export function resetDbForTests(idb?: IDBFactory): void { dbPromise = null; if (idb) (globalThis as { indexedDB?: IDBFactory }).indexedDB = idb; persistent = true; }

function open(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') throw new Error('no indexedDB');
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const [name, opts] of Object.entries(STORES)) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, opts);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { persistent = false; resolve(null); };
      req.onblocked = () => { persistent = false; resolve(null); };
    } catch { persistent = false; resolve(null); }
  });
  return dbPromise;
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
}

export async function get<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  const db = await open();
  if (!db) return memory[store].get(key) as T | undefined;
  return wrap<T | undefined>(db.transaction(store).objectStore(store).get(key));
}
export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await open();
  if (!db) return [...memory[store].values()] as T[];
  return wrap<T[]>(db.transaction(store).objectStore(store).getAll());
}
export async function put<T extends object>(store: StoreName, value: T): Promise<void> {
  const db = await open();
  if (!db) {
    const kp = STORES[store].keyPath;
    const key = kp ? (value as Record<string, unknown>)[kp] : memCounter++;
    memory[store].set(key, structuredClone(value));
    return;
  }
  await new Promise<void>((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(value);
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
  });
}
export async function del(store: StoreName, key: IDBValidKey): Promise<void> {
  const db = await open();
  if (!db) { memory[store].delete(key); return; }
  await new Promise<void>((res, rej) => {
    const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).delete(key);
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
  });
}
export async function clearStore(store: StoreName): Promise<void> {
  const db = await open();
  if (!db) { memory[store].clear(); return; }
  await new Promise<void>((res, rej) => {
    const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).clear();
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
  });
}
export async function approxUsage(): Promise<{ usage: number; quota: number } | null> {
  try { const e = await navigator.storage?.estimate?.(); return e ? { usage: e.usage ?? 0, quota: e.quota ?? 0 } : null; } catch { return null; }
}
