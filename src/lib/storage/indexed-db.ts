import type { ProjectSummary, SavedProjectRecord } from "@/types/music";

const DB_NAME = "mouth2music-local-db";
const DB_VERSION = 1;
const STORE_NAME = "projects";

function isIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open local project database."));
  });
}

export async function saveProjectToIndexedDb(
  project: SavedProjectRecord
): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to save project locally."));
    });
  } finally {
    db.close();
  }
}

export async function listProjectSummariesFromIndexedDb(): Promise<ProjectSummary[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await openDatabase();
  try {
    const records = await new Promise<SavedProjectRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as SavedProjectRecord[]) ?? []);
      req.onerror = () =>
        reject(req.error ?? new Error("Failed to read saved projects."));
    });

    return records
      .map((rec) => ({
        id: rec.id,
        name: rec.name,
        createdAt: rec.createdAt,
        updatedAt: rec.updatedAt,
        mode: rec.mode,
        instrumentId: rec.instrumentId,
        duration: rec.duration,
        eventCount: rec.eventCount,
        tempoBpm: rec.tempoBpm,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } finally {
    db.close();
  }
}

export async function loadProjectFromIndexedDb(
  id: string
): Promise<SavedProjectRecord | null> {
  const db = await openDatabase();
  try {
    return await new Promise<SavedProjectRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as SavedProjectRecord) ?? null);
      req.onerror = () =>
        reject(req.error ?? new Error("Failed to load project."));
    });
  } finally {
    db.close();
  }
}

export async function deleteProjectFromIndexedDb(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to delete project."));
    });
  } finally {
    db.close();
  }
}
