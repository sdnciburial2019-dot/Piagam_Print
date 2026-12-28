import type { BackgroundAsset, BatchDataset, LayoutSettings, OverlayLayer } from '../types';

const WORKSPACE_STORAGE_KEY = 'piagamprint_workspace_v1';
const DB_NAME = 'piagamprint_assets_db';
const DB_VERSION = 1;
const STORE_ASSETS = 'assets';
const STORE_FONTS = 'fonts';

export interface PersistedWorkspace {
  layout?: LayoutSettings;
  layers?: OverlayLayer[];
  batchData?: BatchDataset;
  activeRowIndex?: number;
}

export function loadPersistedWorkspace(): PersistedWorkspace | null {
  try {
    const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedWorkspace;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function savePersistedWorkspace(data: PersistedWorkspace): void {
  try {
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Quota exceeded (e.g., very large embedded signature PNG); fail silently without crashing
  }
}

function openAssetDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ASSETS)) {
        db.createObjectStore(STORE_ASSETS);
      }
      if (!db.objectStoreNames.contains(STORE_FONTS)) {
        db.createObjectStore(STORE_FONTS, { keyPath: 'family' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveBackgroundAsset(asset: BackgroundAsset | null): Promise<void> {
  try {
    const db = await openAssetDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ASSETS, 'readwrite');
      const store = tx.objectStore(STORE_ASSETS);
      if (!asset || asset.type === 'sample') {
        store.delete('blank_background');
      } else {
        store.put(asset, 'blank_background');
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IndexedDB unavailability
  }
}

export async function loadBackgroundAsset(): Promise<BackgroundAsset | null> {
  try {
    const db = await openAssetDb();
    const result = await new Promise<BackgroundAsset | null>((resolve, reject) => {
      const tx = db.transaction(STORE_ASSETS, 'readonly');
      const req = tx.objectStore(STORE_ASSETS).get('blank_background');
      req.onsuccess = () => resolve((req.result as BackgroundAsset | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export interface StoredCustomFont {
  family: string;
  buffer: ArrayBuffer;
}

export async function saveCustomFont(family: string, buffer: ArrayBuffer): Promise<void> {
  try {
    const db = await openAssetDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FONTS, 'readwrite');
      tx.objectStore(STORE_FONTS).put({ family, buffer });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IndexedDB errors
  }
}

export async function loadAllCustomFonts(): Promise<StoredCustomFont[]> {
  try {
    const db = await openAssetDb();
    const result = await new Promise<StoredCustomFont[]>((resolve, reject) => {
      const tx = db.transaction(STORE_FONTS, 'readonly');
      const req = tx.objectStore(STORE_FONTS).getAll();
      req.onsuccess = () => resolve((req.result as StoredCustomFont[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return [];
  }
}
