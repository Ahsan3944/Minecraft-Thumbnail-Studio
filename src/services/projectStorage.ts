/**
 * IndexedDB-backed autosave ring buffer (audit finding F-02).
 * - Stores the FULL serialized project (including large background worlds),
 *   unlike the localStorage autosave which drops blocks above 4000.
 * - Keeps the last MAX_SNAPSHOTS snapshots; older ones are pruned.
 * - Never swallows errors: callers decide how to surface them.
 */
export const DB_NAME = 'ultraop-studio';
export const STORE_NAME = 'autosaves';
export const MAX_SNAPSHOTS = 5;

export interface SnapshotMeta {
  id: number;
  savedAt: number;
  name: string;
  bytes: number;
}

interface SnapshotRecord extends SnapshotMeta {
  json: string;
}

export class ProjectStorageError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'ProjectStorageError';
  }
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('IndexedDB request failed'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted (quota exceeded?)'));
  });
}

async function openDb(factory?: IDBFactory): Promise<IDBDatabase> {
  const idb = factory ?? (globalThis as { indexedDB?: IDBFactory }).indexedDB;
  if (!idb) throw new ProjectStorageError('IndexedDB is not available in this browser.');
  try {
    const open = idb.open(DB_NAME, 1);
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains(STORE_NAME)) {
        open.result.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
    return await req(open);
  } catch (e) {
    throw new ProjectStorageError('Could not open the autosave database.', e);
  }
}

/** Save a snapshot and prune to the newest MAX_SNAPSHOTS. Throws on any failure. */
export async function saveSnapshot(
  json: string,
  name: string,
  factory?: IDBFactory
): Promise<SnapshotMeta> {
  const db = await openDb(factory);
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const record: Omit<SnapshotRecord, 'id'> = {
      savedAt: Date.now(),
      name: name || 'project',
      bytes: json.length,
      json,
    };
    const id = (await req(store.add(record))) as number;
    const keys = (await req(store.getAllKeys())) as number[];
    const sorted = [...keys].sort((a, b) => a - b);
    for (const k of sorted.slice(0, Math.max(0, sorted.length - MAX_SNAPSHOTS))) {
      store.delete(k);
    }
    await txDone(tx);
    return { id, savedAt: record.savedAt, name: record.name, bytes: record.bytes };
  } catch (e) {
    if (e instanceof ProjectStorageError) throw e;
    throw new ProjectStorageError('Autosave could not be written to IndexedDB.', e);
  } finally {
    db.close();
  }
}

/** Newest first, metadata only. */
export async function listSnapshots(factory?: IDBFactory): Promise<SnapshotMeta[]> {
  const db = await openDb(factory);
  try {
    const all = (await req(db.transaction(STORE_NAME).objectStore(STORE_NAME).getAll())) as SnapshotRecord[];
    return all
      .sort((a, b) => b.id - a.id)
      .map(({ id, savedAt, name, bytes }) => ({ id, savedAt, name, bytes }));
  } catch (e) {
    throw new ProjectStorageError('Could not read autosaves.', e);
  } finally {
    db.close();
  }
}

export async function loadSnapshot(id: number, factory?: IDBFactory): Promise<string | null> {
  const db = await openDb(factory);
  try {
    const rec = (await req(db.transaction(STORE_NAME).objectStore(STORE_NAME).get(id))) as
      | SnapshotRecord
      | undefined;
    return rec?.json ?? null;
  } catch (e) {
    throw new ProjectStorageError('Could not read the autosave.', e);
  } finally {
    db.close();
  }
}

export async function clearSnapshots(factory?: IDBFactory): Promise<void> {
  const db = await openDb(factory);
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    await txDone(tx);
  } finally {
    db.close();
  }
}
