import type { EntryInput } from "./model";
export type PendingEntry = {
  id: string;
  userId: string;
  input: EntryInput;
  photo?: Blob;
};
export const openPrivateDatabase = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("daily-dump-private", 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("pending"))
        db.createObjectStore("pending", { keyPath: "id" });
      if (!db.objectStoreNames.contains("draft-photos"))
        db.createObjectStore("draft-photos");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error("Offline storage is unavailable on this device."));
  });
export async function queued(userId: string): Promise<PendingEntry[]> {
  const db = await openPrivateDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("pending", "readonly");
    const req = tx.objectStore("pending").getAll();
    req.onsuccess = () =>
      resolve(req.result.filter((e: PendingEntry) => e.userId === userId));
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}
export async function queue(entry: PendingEntry) {
  const db = await openPrivateDatabase();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("pending", "readwrite");
    tx.objectStore("pending").put(entry);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
export async function dequeue(id: string) {
  const db = await openPrivateDatabase();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("pending", "readwrite");
    tx.objectStore("pending").delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
export async function clearQueue(userId: string) {
  const entries = await queued(userId);
  for (const e of entries) await dequeue(e.id);
}
