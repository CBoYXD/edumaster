import { isWorldMode } from '../types/curriculum';
import type { OfflineSyncItem, PlayerProfile, SrsMap, WorldMode } from '../types/curriculum';
import { STARTING_ONLINE_RATING } from '../engine/scoring';

// These identifiers belong to existing installations, including their unsynced offline progress.
const DB_NAME = 'formularium_uk_db';
const DB_VERSION = 2;
const STORE_KV = 'kv';

const LS_PROFILE = 'formularium_profile_v2';
const LS_SRS = 'formularium_srs_v1';
const LS_SYNC = 'formularium_sync_queue_v2';
const LS_PREFS = 'formularium_prefs_v2';

export interface UserPrefs {
  world: WorldMode;
  soundEnabled: boolean;
  selectedTopicIds: string[];
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readonly');
      const req = tx.objectStore(STORE_KV).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function createDefaultProfile(): PlayerProfile {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const id = `guest-${Date.now().toString(36)}-${rand}`;
  return {
    id,
    uid: null,
    callsign: `Гравець_${rand}`,
    isAuthenticated: false,
    offlineTotalScore: 0,
    offlineBestScore: 0,
    offlineGamesPlayed: 0,
    offlineTotalCorrect: 0,
    offlineTotalAnswered: 0,
    offlineBestStreak: 0,
    onlineRatingPoints: STARTING_ONLINE_RATING,
    onlineTotalScore: 0,
    onlineWins: 0,
    onlineMatchesPlayed: 0,
    createdAt: Date.now(),
  };
}

export function loadProfileSync(): PlayerProfile {
  try {
    const raw = localStorage.getItem(LS_PROFILE);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed && parsed.id && parsed.callsign) {
        return {
          ...createDefaultProfile(),
          ...parsed,
        };
      }
    }
  } catch {
    // ignore
  }
  const fresh = createDefaultProfile();
  saveProfile(fresh);
  return fresh;
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(LS_PROFILE, JSON.stringify(profile));
  } catch {
    // ignore
  }
  void idbSet(LS_PROFILE, profile);
}

export function loadSrsSync(): SrsMap {
  try {
    const raw = localStorage.getItem(LS_SRS);
    if (raw) return JSON.parse(raw) as SrsMap;
  } catch {
    // ignore
  }
  return {};
}

export function saveSrs(srs: SrsMap): void {
  try {
    localStorage.setItem(LS_SRS, JSON.stringify(srs));
  } catch {
    // ignore
  }
  void idbSet(LS_SRS, srs);
}

export async function hydrateFromIndexedDb(): Promise<{
  profile: PlayerProfile | null;
  srs: SrsMap | null;
  syncQueue: OfflineSyncItem[] | null;
}> {
  const [profile, srs, syncQueue] = await Promise.all([
    idbGet<PlayerProfile>(LS_PROFILE),
    idbGet<SrsMap>(LS_SRS),
    idbGet<OfflineSyncItem[]>(LS_SYNC),
  ]);
  return { profile, srs, syncQueue };
}

export function loadSyncQueue(): OfflineSyncItem[] {
  try {
    const raw = localStorage.getItem(LS_SYNC);
    if (raw) return JSON.parse(raw) as OfflineSyncItem[];
  } catch {
    // ignore
  }
  return [];
}

export function saveSyncQueue(items: OfflineSyncItem[]): void {
  try {
    localStorage.setItem(LS_SYNC, JSON.stringify(items));
  } catch {
    // ignore
  }
  void idbSet(LS_SYNC, items);
}

export function loadPrefs(): UserPrefs {
  try {
    const raw = localStorage.getItem(LS_PREFS);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserPrefs>;
      const w = isWorldMode(parsed.world) ? parsed.world : 'sapper';
      return {
        world: w,
        soundEnabled: parsed.soundEnabled ?? true,
        selectedTopicIds: Array.isArray(parsed.selectedTopicIds) ? parsed.selectedTopicIds : [],
      };
    }
  } catch {
    // ignore
  }
  return {
    world: 'sapper',
    soundEnabled: true,
    selectedTopicIds: [],
  };
}

export function savePrefs(prefs: UserPrefs): void {
  try {
    localStorage.setItem(LS_PREFS, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
