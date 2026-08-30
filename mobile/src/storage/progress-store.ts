import { storageSyncGet, storageSet } from './platform-storage.ts';

/**
 * What the learner has done.
 *
 * A course needs memory or it is a list of pictures. Three things are worth keeping,
 * and nothing else is: which signs are learned, how many days in a row somebody has
 * shown up, and how far through the current unit they are.
 *
 * Deliberately not a score. Points invite people to optimise the number instead of
 * the skill, and there is nothing here worth gaming.
 */

export type Progress = {
  /** Sign ids the learner has cleared in practice. */
  learned: string[];
  /** Consecutive days with at least one sign practised. */
  streak: number;
  /** ISO date (yyyy-mm-dd) of the last day anything was practised. */
  lastPractisedOn: string | null;
  /** Signs cleared today, for the daily goal. */
  todayCount: number;
};

export const DAILY_GOAL = 5;

const EMPTY: Progress = {
  learned: [],
  streak: 0,
  lastPractisedOn: null,
  todayCount: 0,
};

const STORAGE_KEY = 'eslt_progress';

let current: Progress = { ...EMPTY };
const listeners = new Set<(progress: Progress) => void>();

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterday(): string {
  return new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
}

/**
 * A stored streak is only true until midnight.
 *
 * Reading it back without checking the date is how an app tells somebody they are on
 * a 12-day streak they broke a week ago, and that single lie costs it every other
 * number on the screen.
 */
function reconcile(stored: Progress): Progress {
  const day = today();
  if (stored.lastPractisedOn === day) return stored;
  if (stored.lastPractisedOn === yesterday()) return { ...stored, todayCount: 0 };
  return { ...stored, streak: 0, todayCount: 0 };
}

function loadSync(): Progress {
  const isNative = typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
  if (!isNative) {
    try {
      const raw = storageSyncGet(STORAGE_KEY);
      if (raw) return reconcile({ ...EMPTY, ...JSON.parse(raw) });
    } catch {
      // A corrupt record is not worth a crash on a learning screen.
    }
  }
  return { ...EMPTY };
}

current = loadSync();

function persist(): void {
  void storageSet(STORAGE_KEY, JSON.stringify(current));
  for (const listener of listeners) listener({ ...current });
}

export const ProgressStore = {
  get(): Progress {
    return { ...current };
  },

  async hydrate(): Promise<void> {
    const isNative = typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
    if (!isNative) return;
    try {
      const { storageGet } = await import('./platform-storage.ts');
      const raw = await storageGet(STORAGE_KEY);
      if (raw) {
        current = reconcile({ ...EMPTY, ...JSON.parse(raw) });
        for (const listener of listeners) listener({ ...current });
      }
    } catch {
      // Fall back to an empty record rather than blocking the app.
    }
  },

  /** Called when a sign is cleared in practice. Idempotent per sign. */
  markLearned(signId: string): Progress {
    const day = today();
    const alreadyToday = current.lastPractisedOn === day;

    current = {
      learned: current.learned.includes(signId)
        ? current.learned
        : [...current.learned, signId],
      // A streak counts days shown up, not signs done, so it advances once a day.
      streak: alreadyToday ? current.streak : current.streak + 1,
      lastPractisedOn: day,
      todayCount: alreadyToday ? current.todayCount + 1 : 1,
    };
    persist();
    return { ...current };
  },

  isLearned(signId: string): boolean {
    return current.learned.includes(signId);
  },

  reset(): void {
    current = { ...EMPTY };
    persist();
  },

  subscribe(listener: (progress: Progress) => void): () => void {
    listeners.add(listener);
    listener({ ...current });
    return () => {
      listeners.delete(listener);
    };
  },
};
