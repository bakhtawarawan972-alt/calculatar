import { MediaKind, VaultAlbum, VaultMediaItem, VaultScope } from '../types';

const DB_NAME = 'calc_local_cache_v1';
const DB_VERSION = 1;
const MEDIA_STORE = 'media_items';
const ALBUM_STORE = 'albums';

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error || new Error('Could not open local storage.'));
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MEDIA_STORE)) {
        const store = db.createObjectStore(MEDIA_STORE, { keyPath: 'id' });
        store.createIndex('scope', 'scope', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(ALBUM_STORE)) {
        db.createObjectStore(ALBUM_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openVaultDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = executor(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('Storage operation failed.'));
        tx.oncomplete = () => db.close();
      })
  );
}

export async function getAllMedia(scope: VaultScope): Promise<VaultMediaItem[]> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEDIA_STORE, 'readonly');
    const store = tx.objectStore(MEDIA_STORE);
    const req = store.getAll();
    req.onsuccess = () => {
      const all = (req.result as VaultMediaItem[]).filter(
        (item) => (item.scope || 'real') === scope
      );
      all.sort((a, b) => b.createdAt - a.createdAt);
      resolve(all);
    };
    req.onerror = () => reject(req.error || new Error('Failed to load gallery items.'));
    tx.oncomplete = () => db.close();
  });
}

export async function saveMediaItem(item: VaultMediaItem): Promise<void> {
  await runTx(MEDIA_STORE, 'readwrite', (store) => store.put(item));
}

export async function deleteMediaItems(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    const store = tx.objectStore(MEDIA_STORE);
    ids.forEach((id) => store.delete(id));
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => reject(tx.error || new Error('Failed to delete items.'));
  });
}

export async function clearScopeMedia(scope: VaultScope): Promise<void> {
  const items = await getAllMedia(scope);
  await deleteMediaItems(items.map((i) => i.id));
}

export async function getAllAlbums(): Promise<VaultAlbum[]> {
  const albums = await runTx<VaultAlbum[]>(ALBUM_STORE, 'readonly', (store) => store.getAll());
  return albums.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveAlbum(album: VaultAlbum): Promise<void> {
  await runTx(ALBUM_STORE, 'readwrite', (store) => store.put(album));
}

export async function deleteAlbum(albumId: string, scope: VaultScope): Promise<void> {
  const items = await getAllMedia(scope);
  const affected = items.filter((item) => item.albumId === albumId);
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([MEDIA_STORE, ALBUM_STORE], 'readwrite');
    const mediaStore = tx.objectStore(MEDIA_STORE);
    const albumStore = tx.objectStore(ALBUM_STORE);
    affected.forEach((item) => {
      mediaStore.put({ ...item, albumId: null });
    });
    albumStore.delete(albumId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => reject(tx.error || new Error('Failed to delete album.'));
  });
}

function generateImageThumbnail(
  file: Blob
): Promise<{ thumbnailBlob: Blob | null; width?: number; height?: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      const maxDim = 560;
      const scale = Math.min(1, maxDim / Math.max(width, height));
      const tw = Math.max(1, Math.round(width * scale));
      const th = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve({ thumbnailBlob: null, width, height });
        return;
      }
      ctx.drawImage(img, 0, 0, tw, th);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          resolve({ thumbnailBlob: blob, width, height });
        },
        'image/jpeg',
        0.78
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ thumbnailBlob: null });
    };
    img.src = url;
  });
}

function generateVideoMetadataAndPoster(
  file: Blob
): Promise<{ thumbnailBlob: Blob | null; width?: number; height?: number; duration?: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finish = (result: {
      thumbnailBlob: Blob | null;
      width?: number;
      height?: number;
      duration?: number;
    }) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      resolve(result);
    };

    const timeout = window.setTimeout(() => {
      finish({
        thumbnailBlob: null,
        width: video.videoWidth || undefined,
        height: video.videoHeight || undefined,
        duration: Number.isFinite(video.duration) ? video.duration : undefined,
      });
    }, 3500);

    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(0.6, (video.duration || 1) * 0.1);
      } catch {
        window.clearTimeout(timeout);
        finish({
          thumbnailBlob: null,
          width: video.videoWidth || undefined,
          height: video.videoHeight || undefined,
          duration: Number.isFinite(video.duration) ? video.duration : undefined,
        });
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timeout);
      const width = video.videoWidth;
      const height = video.videoHeight;
      const duration = Number.isFinite(video.duration) ? video.duration : undefined;
      if (!width || !height) {
        finish({ thumbnailBlob: null, duration });
        return;
      }
      const maxDim = 560;
      const scale = Math.min(1, maxDim / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        finish({ thumbnailBlob: null, width, height, duration });
        return;
      }
      try {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => finish({ thumbnailBlob: blob, width, height, duration }),
          'image/jpeg',
          0.75
        );
      } catch {
        finish({ thumbnailBlob: null, width, height, duration });
      }
    };

    video.onerror = () => {
      window.clearTimeout(timeout);
      finish({ thumbnailBlob: null });
    };

    video.src = url;
  });
}

export async function createVaultItemFromFile(
  file: File,
  albumId: string | null,
  scope: VaultScope
): Promise<VaultMediaItem | null> {
  const isImage = file.type.startsWith('image/');
  const isVideo = file.type.startsWith('video/');
  if (!isImage && !isVideo) return null;

  const kind: MediaKind = isVideo ? 'video' : 'image';
  const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || (kind === 'video' ? 'Private Video' : 'Private Photo');

  const meta: { thumbnailBlob: Blob | null; width?: number; height?: number; duration?: number } =
    isImage
      ? await generateImageThumbnail(file)
      : await generateVideoMetadataAndPoster(file);

  const item: VaultMediaItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    name: cleanName,
    note: '',
    kind,
    mimeType: file.type,
    size: file.size,
    width: meta.width,
    height: meta.height,
    duration: meta.duration,
    albumId,
    favorite: false,
    createdAt: Date.now(),
    blob: file,
    thumbnailBlob: meta.thumbnailBlob,
    scope,
  };

  await saveMediaItem(item);
  return item;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
