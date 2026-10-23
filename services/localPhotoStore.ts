import type { Photo } from '../types';

const DB_NAME = 'rays-photograph-local';
const STORE_NAME = 'photos';

interface StoredPhoto extends Omit<Photo, 'url'> {
  image: Blob;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadLocalPhotos(): Promise<Photo[]> {
  const db = await openDatabase();
  try {
    const entries = await new Promise<StoredPhoto[]>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const request = transaction.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result as StoredPhoto[]);
      request.onerror = () => reject(request.error);
    });
    return entries.map(({ image, ...data }) => ({
      ...data,
      mimeType: data.mimeType || image.type,
      url: URL.createObjectURL(image),
    })).sort((a, b) => b.timestamp - a.timestamp);
  } finally {
    db.close();
  }
}

export async function saveLocalPhotos(photos: Photo[]): Promise<void> {
  // Obtain blobs before opening the write transaction, which cannot survive awaits.
  const entries: StoredPhoto[] = await Promise.all(photos.map(async ({ url, ...data }) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Unable to read a photo for local storage');
    return { ...data, image: await response.blob() };
  }));
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      store.clear();
      entries.forEach((entry) => store.put(entry));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}
