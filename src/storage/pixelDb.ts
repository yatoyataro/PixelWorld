export interface SnakeProgress {
  bestScore: number;
  bestLength: number;
  wins: number;
}

export interface RunnerProgress {
  bestScore: number;
  maxBiome: number;
  bestKills?: number;
}

export interface LogicProgress {
  highestStage: number; // 1..50 unlocked
  bestScore: number;
  clearedStages: number[];
}

export interface PolicyAckRecord {
  acknowledgedAt: number;
}

export interface AchievementRecord {
  unlocked: Record<string, number>; // achievementId -> timestamp ms
  seenHiddenToys: string[];
  petCount: number;
  bowlRefilled: boolean;
  yarnKicks: number;
  curtainPhasesSeen: string[];
  cliThemesSeen: string[];
  cliNeofetchDone: boolean;
}

export interface PixelDbSchema {
  snake: SnakeProgress;
  runner: RunnerProgress;
  logic: LogicProgress;
  policyAck: PolicyAckRecord;
  achievements: AchievementRecord;
}

export const DEFAULT_SNAKE_PROGRESS: SnakeProgress = {
  bestScore: 0,
  bestLength: 3,
  wins: 0,
};

export const DEFAULT_RUNNER_PROGRESS: RunnerProgress = {
  bestScore: 0,
  maxBiome: 1,
};

export const DEFAULT_LOGIC_PROGRESS: LogicProgress = {
  highestStage: 1,
  bestScore: 0,
  clearedStages: [],
};

export const DEFAULT_ACHIEVEMENTS: AchievementRecord = {
  unlocked: {},
  seenHiddenToys: [],
  petCount: 0,
  bowlRefilled: false,
  yarnKicks: 0,
  curtainPhasesSeen: [],
  cliThemesSeen: [],
  cliNeofetchDone: false,
};

const DB_NAME = 'pixelworld_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

const memoryFallback = new Map<string, unknown>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    dbPromise = Promise.resolve(null);
    return dbPromise;
  }
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function dbGet<K extends keyof PixelDbSchema>(
  key: K
): Promise<PixelDbSchema[K] | null> {
  const db = await openDb();
  if (!db) {
    return (memoryFallback.get(key) as PixelDbSchema[K] | undefined) ?? null;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as PixelDbSchema[K] | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function dbSet<K extends keyof PixelDbSchema>(
  key: K,
  value: PixelDbSchema[K]
): Promise<void> {
  memoryFallback.set(key, value);
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function dbClearGames(): Promise<void> {
  memoryFallback.delete('snake');
  memoryFallback.delete('runner');
  memoryFallback.delete('logic');
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete('snake');
      store.delete('runner');
      store.delete('logic');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
