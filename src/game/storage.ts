import { createDefaultSave, OUTFIT_DEFS } from './rules';
import type { HeroClass, OutfitId, SaveData } from './types';

const STORAGE_KEY = 'elemental_pixel_rpg_save_v1';
const DB_NAME = 'elemental_pixel_rpg_db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const RECORD_KEY = 'primary';

interface StoredRecord {
  data: SaveData;
  updatedAt: number;
}

function isValidClass(val: unknown): val is HeroClass {
  return val === 'warrior' || val === 'mage' || val === 'rogue';
}

function isValidOutfit(val: unknown): val is OutfitId {
  return typeof val === 'string' && val in OUTFIT_DEFS;
}

export function sanitizeSave(parsed: Partial<SaveData> | null | undefined): SaveData {
  const fallback = createDefaultSave('warrior');
  if (!parsed || typeof parsed !== 'object') return fallback;

  const heroClass = isValidClass(parsed.heroClass) ? parsed.heroClass : 'warrior';
  const unlockedRaw: OutfitId[] = Array.isArray(parsed.unlockedOutfits)
    ? parsed.unlockedOutfits.filter(isValidOutfit)
    : ['classic'];
  const unlockedOutfits: OutfitId[] = unlockedRaw.includes('classic')
    ? unlockedRaw
    : ['classic', ...unlockedRaw];
  const outfit =
    isValidOutfit(parsed.outfit) && unlockedOutfits.includes(parsed.outfit)
      ? parsed.outfit
      : 'classic';

  const num = (v: unknown, def: number, min = 0) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : def;

  return {
    heroClass,
    outfit,
    unlockedOutfits,
    level: num(parsed.level, 1, 1),
    xp: num(parsed.xp, 0, 0),
    rebirths: num(parsed.rebirths, 0, 0),
    gold: num(parsed.gold, 60, 0),
    ore: num(parsed.ore, 1, 0),
    hpPotions: num(parsed.hpPotions, 5, 0),
    mpPotions: num(parsed.mpPotions, 4, 0),
    gear: {
      weaponTier: num(parsed.gear?.weaponTier, 1, 1),
      armorTier: num(parsed.gear?.armorTier, 1, 1),
      ringTier: num(parsed.gear?.ringTier, 1, 1),
    },
    equipped: {
      weapon: parsed.equipped?.weapon ?? null,
      armor: parsed.equipped?.armor ?? null,
      ring: parsed.equipped?.ring ?? null,
    },
    inventory: Array.isArray(parsed.inventory) ? parsed.inventory.slice(0, 24) : [],
    questIndex: num(parsed.questIndex, 0, 0),
    questProgress: num(parsed.questProgress, 0, 0),
    kills: num(parsed.kills, 0, 0),
    bossDefeats: num(parsed.bossDefeats, 0, 0),
    highestDungeonFloor: num(parsed.highestDungeonFloor, 1, 1),
    bestScore: num(parsed.bestScore, 0, 0),
    score: num(parsed.score, 0, 0),
    autoHunt: Boolean(parsed.autoHunt),
    muted: Boolean(parsed.muted),
    musicMuted: Boolean(parsed.musicMuted),
  };
}

function openSaveDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdbRecord(): Promise<StoredRecord | null> {
  const db = await openSaveDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => {
        const val = req.result as StoredRecord | SaveData | undefined;
        if (!val || typeof val !== 'object') {
          resolve(null);
          return;
        }
        if ('data' in val && val.data && typeof val.updatedAt === 'number') {
          resolve({ data: sanitizeSave(val.data), updatedAt: val.updatedAt });
        } else {
          resolve({ data: sanitizeSave(val as Partial<SaveData>), updatedAt: 0 });
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIdbRecord(save: SaveData): Promise<void> {
  const db = await openSaveDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: StoredRecord = { data: save, updatedAt: Date.now() };
      store.put(record, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function deleteIdbRecord(): Promise<void> {
  const db = await openSaveDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave('warrior');
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return sanitizeSave(parsed);
  } catch {
    return createDefaultSave('warrior');
  }
}

export async function loadSaveAsync(): Promise<SaveData | null> {
  const idbRecord = await readIdbRecord();
  let localSave: SaveData | null = null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) localSave = sanitizeSave(JSON.parse(raw) as Partial<SaveData>);
  } catch {
    localSave = null;
  }

  if (idbRecord) {
    // Prefer IndexedDB when localStorage is empty or clearly behind
    const idbScore =
      idbRecord.data.level * 10000 +
      idbRecord.data.rebirths * 1000000 +
      idbRecord.data.kills * 10 +
      idbRecord.data.gold;
    const localScore = localSave
      ? localSave.level * 10000 + localSave.rebirths * 1000000 + localSave.kills * 10 + localSave.gold
      : -1;
    if (idbScore >= localScore) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(idbRecord.data));
      } catch {
        // Ignore quota errors
      }
      return idbRecord.data;
    }
  }

  // Migrate existing localStorage save into IndexedDB for resilient offline durability
  if (localSave) {
    void writeIdbRecord(localSave);
  }
  return localSave;
}

export function writeSave(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
  void writeIdbRecord(save);
}

export function clearSave(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  void deleteIdbRecord();
}
