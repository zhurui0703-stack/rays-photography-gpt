import { useCallback, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

const storageKey = (key: string) => `rays:v1:${key}`;
export function hasSavedState(key: string): boolean {
  try { return localStorage.getItem(storageKey(key)) !== null; } catch { return false; }
}

// Keep small preferences and studio drafts local; image blobs live in IndexedDB.
export function usePersistentState<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const fallback = typeof initial === 'function' ? (initial as () => T)() : initial;
    try {
      const raw = localStorage.getItem(storageKey(key));
      if (!raw) return fallback;
      const saved = JSON.parse(raw);
      if (saved.version !== 1) return fallback;
      if (fallback instanceof Set) return new Set(saved.value) as T;
      return saved.value as T;
    } catch { return fallback; }
  });
  const current = useRef(value);
  const update = useCallback((action: SetStateAction<T>) => {
    const next = typeof action === 'function' ? (action as (previous: T) => T)(current.current) : action;
    current.current = next;
    try {
      localStorage.setItem(storageKey(key), JSON.stringify({ version: 1, value: next instanceof Set ? [...next] : next }));
    } catch {
      window.dispatchEvent(new Event('rays-draft-save-error'));
    }
    setValue(next);
  }, [key]);
  return [value, update];
}
