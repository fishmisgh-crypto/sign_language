/**
 * Async-safe platform storage wrapper.
 *
 * On Web (and Node.js test environments): delegates to localStorage when available.
 * On Android/iOS native: delegates to AsyncStorage (async, file-backed).
 *
 * Does NOT import react-native at module level so Node.js test suites can
 * import the stores without a native environment.
 */

type AsyncStorageType = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

function isNative(): boolean {
  // navigator.product is 'ReactNative' in RN runtime, undefined in Node.js / browser
  return (
    typeof navigator !== 'undefined' &&
    navigator.product === 'ReactNative'
  );
}

let _asyncStorage: AsyncStorageType | null = null;

async function getStore(): Promise<AsyncStorageType> {
  if (!isNative()) {
    // Web or Node.js: wrap localStorage in a Promise interface
    return {
      getItem: async (key) => {
        try {
          return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
        } catch {
          return null;
        }
      },
      setItem: async (key, value) => {
        try {
          if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
        } catch {
          // Non-blocking
        }
      },
      removeItem: async (key) => {
        try {
          if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
        } catch {
          // Non-blocking
        }
      },
    };
  }

  // Native: lazy-load AsyncStorage
  if (!_asyncStorage) {
    const mod = await import('@react-native-async-storage/async-storage');
    _asyncStorage = mod.default;
  }
  return _asyncStorage;
}

/**
 * Cross-platform read: returns null if missing or on error.
 */
export async function storageGet(key: string): Promise<string | null> {
  try {
    const store = await getStore();
    return await store.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Cross-platform write: fire-and-forget on failure.
 */
export async function storageSet(key: string, value: string): Promise<void> {
  try {
    const store = await getStore();
    await store.setItem(key, value);
  } catch {
    // Non-blocking
  }
}

/**
 * Cross-platform delete.
 */
export async function storageRemove(key: string): Promise<void> {
  try {
    const store = await getStore();
    await store.removeItem(key);
  } catch {
    // Non-blocking
  }
}

/**
 * Synchronous read from localStorage (web / Node.js only).
 * Returns null on native — native stores should hydrate from storageGet() in an async effect.
 */
export function storageSyncGet(key: string): string | null {
  if (!isNative()) {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }
  return null;
}
