import { createDefaultSave, OUTFIT_DEFS } from './rules';
import type { HeroClass, OutfitId, SaveData } from './types';

const STORAGE_KEY = 'elemental_pixel_rpg_save_v1';

function isValidClass(val: unknown): val is HeroClass {
  return val === 'warrior' || val === 'mage' || val === 'rogue';
}

function isValidOutfit(val: unknown): val is OutfitId {
  return typeof val === 'string' && val in OUTFIT_DEFS;
}

export function loadSave(): SaveData {
  const fallback = createDefaultSave('warrior');
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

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
  } catch {
    return fallback;
  }
}

export function writeSave(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export function clearSave(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
