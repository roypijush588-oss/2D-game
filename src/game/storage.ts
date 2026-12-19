import { EMPTY_RESOURCES } from './content';
import { createDefaultSave, OUTFIT_DEFS } from './rules';
import type { BiomeId, CompanionId, EnemyKind, HeroClass, OutfitId, ResourceBag, SaveData } from './types';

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

function num(v: unknown, def: number, min = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : def;
}

function sanitizeResources(raw: unknown): ResourceBag {
  const src = raw && typeof raw === 'object' ? (raw as Partial<ResourceBag>) : {};
  return {
    herb: num(src.herb, 0, 0),
    crystal: num(src.crystal, 0, 0),
    frost_shard: num(src.frost_shard, 0, 0),
    moon_spore: num(src.moon_spore, 0, 0),
    aether_core: num(src.aether_core, 0, 0),
  };
}

/**
 * Safely migrates v1 saves into v2 schema while keeping every existing item,
 * level, gold, ore, outfit, dungeon floor, and audio preference intact.
 */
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

  const unlockedRegions: BiomeId[] = Array.isArray(parsed.unlockedRegions) && parsed.unlockedRegions.length > 0
    ? parsed.unlockedRegions
    : ['village', 'forest', 'desert', 'ruins'];
  if (!unlockedRegions.includes('village')) unlockedRegions.unshift('village');

  const discoveredWaypoints: BiomeId[] = Array.isArray(parsed.discoveredWaypoints) && parsed.discoveredWaypoints.length > 0
    ? parsed.discoveredWaypoints
    : ['village'];
  if (!discoveredWaypoints.includes('village')) discoveredWaypoints.unshift('village');

  const level = num(parsed.level, 1, 1);
  const existingRanks = parsed.skillRanks && typeof parsed.skillRanks === 'object' ? parsed.skillRanks : {};
  const spentPoints = Object.values(existingRanks).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0);
  const computedSkillPoints =
    typeof parsed.skillPoints === 'number'
      ? Math.max(0, Math.floor(parsed.skillPoints))
      : Math.max(0, level - spentPoints);

  return {
    saveVersion: 2,
    heroClass,
    outfit,
    unlockedOutfits,
    level,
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
    inventory: Array.isArray(parsed.inventory) ? parsed.inventory.slice(0, 36) : [],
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
    // v2 expansion fields with safe migration defaults
    unlockedRegions,
    fogChunks: Array.isArray(parsed.fogChunks) ? parsed.fogChunks.slice(0, 128) : ['1,3', '2,3', '1,2'],
    discoveredWaypoints,
    completedSideQuests: Array.isArray(parsed.completedSideQuests) ? parsed.completedSideQuests : [],
    skillPoints: computedSkillPoints,
    skillRanks: { ...existingRanks },
    resources: parsed.resources ? sanitizeResources(parsed.resources) : { ...EMPTY_RESOURCES },
    activeCompanion: (parsed.activeCompanion as CompanionId | null) ?? null,
    unlockedCompanions: Array.isArray(parsed.unlockedCompanions) ? parsed.unlockedCompanions : [],
    bossRelics: Array.isArray(parsed.bossRelics) ? parsed.bossRelics : [],
    defeatedBosses: Array.isArray(parsed.defeatedBosses) ? (parsed.defeatedBosses as EnemyKind[]) : [],
    dawnheartCrafted: Boolean(parsed.dawnheartCrafted),
    storyComplete: Boolean(parsed.storyComplete),
    seenCutscenes: Array.isArray(parsed.seenCutscenes) ? parsed.seenCutscenes : [],
    bestSurvivalWave: num(parsed.bestSurvivalWave, 0, 0),
    bossRushBest: num(parsed.bossRushBest, 0, 0),
    chestsOpened: Array.isArray(parsed.chestsOpened) ? parsed.chestsOpened : [],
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
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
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
      tx.objectStore(STORE_NAME).put({ data: save, updatedAt: Date.now() }, RECORD_KEY);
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
    return sanitizeSave(JSON.parse(raw) as Partial<SaveData>);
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

  if (localSave) void writeIdbRecord(localSave);
  return localSave;
}

export function writeSave(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota errors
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
