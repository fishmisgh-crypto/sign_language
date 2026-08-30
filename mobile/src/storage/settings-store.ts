/**
 * Settings and user preferences store.
 *
 * Web: synchronous localStorage backed.
 * Native: asynchronous AsyncStorage backed (hydrated at startup).
 */
import type { CameraFacing } from '@/vision/recognizer';
import type { GateSpeed } from '@/vision/letter-gate';
import type { SpeechLanguage } from '@/speech/policy';
import { storageSyncGet, storageSet } from './platform-storage.ts';

export type AppSettings = {
  speechEnabled: boolean;
  speechLanguage: SpeechLanguage;
  speechRate: number;
  /** How long a shape must be held before it lands. See `GATE_SPEEDS`. */
  readingSpeed: GateSpeed;
  cameraFacing: CameraFacing;
  hapticsEnabled: boolean;
  onboardingCompleted: boolean;
  autoSpeakOnDrop: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = {
  speechEnabled: true,
  speechLanguage: 'am',
  speechRate: 0.92,
  readingSpeed: 'steady',
  cameraFacing: 'front',
  hapticsEnabled: true,
  onboardingCompleted: false,
  autoSpeakOnDrop: true,
};

const STORAGE_KEY = 'handsign_app_settings';
let currentSettings: AppSettings = { ...DEFAULT_SETTINGS };
const listeners = new Set<(settings: AppSettings) => void>();

function loadSync(): AppSettings {
  const isNative = typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
  if (!isNative) {
    try {
      const raw = storageSyncGet(STORAGE_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // Ignore parse errors
    }
  }
  return { ...DEFAULT_SETTINGS };
}

currentSettings = loadSync();

function persistAsync(): void {
  void storageSet(STORAGE_KEY, JSON.stringify(currentSettings));
  for (const listener of listeners) {
    listener({ ...currentSettings });
  }
}

export const SettingsStore = {
  get(): AppSettings {
    return { ...currentSettings };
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
          currentSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
          for (const listener of listeners) {
            listener({ ...currentSettings });
          }
        }
      } catch {
        // Non-blocking; fall back to defaults
      }
    }
  },

  update(patch: Partial<AppSettings>): AppSettings {
    currentSettings = { ...currentSettings, ...patch };
    persistAsync();
    return { ...currentSettings };
  },

  reset(): void {
    currentSettings = { ...DEFAULT_SETTINGS };
    persistAsync();
  },

  subscribe(listener: (settings: AppSettings) => void): () => void {
    listeners.add(listener);
    listener({ ...currentSettings });
    return () => {
      listeners.delete(listener);
    };
  },
};
