/**
 * Local translation history storage.
 *
 * Persists recognized words, translations, and timestamps.
 * Web: synchronous localStorage backed.
 * Native: asynchronous AsyncStorage backed (hydrated at startup).
 * Provides subscription listeners so UI components automatically update.
 */
import type { Match } from '@/text/translator';
import { storageSyncGet, storageSet } from './platform-storage.ts';

export type HistoryEntry = {
  id: string;
  text: string;
  match: Match | null;
  timestamp: number;
};

const STORAGE_KEY = 'handsign_translation_history';
let inMemoryHistory: HistoryEntry[] = [];
const listeners = new Set<(entries: HistoryEntry[]) => void>();

/** Load synchronously on Web/Node; returns empty on native (hydration happens separately). */
function loadSync(): HistoryEntry[] {
  const isNative = typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
  if (!isNative) {
    try {
      const raw = storageSyncGet(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as HistoryEntry[];
    } catch {
      // Ignore parse errors
    }
  }
  return [];
}

inMemoryHistory = loadSync();

function notify(): void {
  for (const listener of listeners) {
    listener([...inMemoryHistory]);
  }
}

function persistAsync(): void {
  void storageSet(STORAGE_KEY, JSON.stringify(inMemoryHistory));
  notify();
}

export const HistoryStore = {
  getEntries(): HistoryEntry[] {
    return [...inMemoryHistory];
  },

  /**
   * Hydrate in-memory state from async storage on native.
   * Call once from a root layout useEffect on Android/iOS.
   */
  async hydrate(): Promise<void> {
    const isNative = typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
    if (isNative) {
      try {
        const { storageGet } = await import('./platform-storage.ts');
        const raw = await storageGet(STORAGE_KEY);
        if (raw) {
          inMemoryHistory = JSON.parse(raw) as HistoryEntry[];
          notify();
        }
      } catch {
        // Non-blocking; start with empty history if storage fails
      }
    }
  },

  addEntry(text: string, match: Match | null = null): HistoryEntry {
    const trimmed = text.trim();
    if (!trimmed) {
      throw new Error('Cannot save empty translation');
    }

    const entry: HistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: trimmed,
      match,
      timestamp: Date.now(),
    };

    // Prepend so latest appears first
    inMemoryHistory = [entry, ...inMemoryHistory].slice(0, 100);
    persistAsync();
    return entry;
  },

  deleteEntry(id: string): void {
    inMemoryHistory = inMemoryHistory.filter((item) => item.id !== id);
    persistAsync();
  },

  clear(): void {
    inMemoryHistory = [];
    persistAsync();
  },

  subscribe(listener: (entries: HistoryEntry[]) => void): () => void {
    listeners.add(listener);
    listener([...inMemoryHistory]);
    return () => {
      listeners.delete(listener);
    };
  },
};
