import type { SpotifyHistoryDataset } from '../../types/spotify';

const DB_NAME = 'wrapped-wrapper-db';
const DB_VERSION = 1;
const STORE_NAME = 'datasets';
const SPOTIFY_KEY = 'spotify';

export interface SavedSpotifySummary {
  updatedAt: string;
  recordCount: number;
  packageTypes: SpotifyHistoryDataset['packageTypes'];
  isDemo: boolean;
  sourceFileNames: string[];
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no está disponible en este navegador.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('No se pudo abrir IndexedDB.'));
  });
}

export async function saveSpotifyDataset(
  dataset: SpotifyHistoryDataset,
): Promise<void> {
  if (dataset.isDemo) return;
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(dataset, SPOTIFY_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error('Error guardando historial en IndexedDB.'));
    });
  } finally {
    db.close();
  }
}

export async function loadSpotifyDataset(): Promise<SpotifyHistoryDataset | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openDatabase();
    try {
      return await new Promise<SpotifyHistoryDataset | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(SPOTIFY_KEY);
        req.onsuccess = () =>
          resolve((req.result as SpotifyHistoryDataset | undefined) ?? null);
        req.onerror = () =>
          reject(req.error ?? new Error('Error leyendo IndexedDB.'));
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function getSavedSpotifySummary(): Promise<SavedSpotifySummary | null> {
  const dataset = await loadSpotifyDataset();
  if (!dataset) return null;
  return {
    updatedAt: dataset.updatedAt,
    recordCount: dataset.records.length,
    packageTypes: dataset.packageTypes,
    isDemo: dataset.isDemo,
    sourceFileNames: dataset.sourceFileNames,
  };
}

export async function clearSpotifyDataset(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(SPOTIFY_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error('Error borrando datos de IndexedDB.'));
    });
  } finally {
    db.close();
  }
}
