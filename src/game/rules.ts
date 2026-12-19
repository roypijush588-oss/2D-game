import {
  ALL_ENEMY_CONFIGS,
  BOSS_ORDER,
  CAMPAIGN_QUESTS,
  CHUNK_TILES,
  EMPTY_RESOURCES,
  getRegionAtTile,
  REGION_DEFS,
  SKILL_TREES,
  WORLD_COLS,
  WORLD_ROWS,
  WORLD_TILE_SIZE,
} from './content';
import type {
  BiomeId,
  ClassDefinition,
  DungeonFloorConfig,
  EnemyKind,
  EquippedGear,
  GearItem,
  GearRarity,
  GearSlot,
  GearState,
  HeroClass,
  OutfitDefinition,
  OutfitId,
  QuestDefinition,
  SaveData,
} from './types';

export const CANVAS_W = 480;
export const CANVAS_H = 270;
export const TILE_SIZE = WORLD_TILE_SIZE;
export const MAP_COLS = WORLD_COLS;
export const MAP_ROWS = WORLD_ROWS;
export { CHUNK_TILES };
export const WORLD_W = MAP_COLS * TILE_SIZE;
export const WORLD_H = MAP_ROWS * TILE_SIZE;

export const REBIRTH_MIN_LEVEL = 10;
export const HP_POTION_COST = 35;
export const MP_POTION_COST = 28;
export const HP_POTION_HEAL_PCT = 0.45;
export const MP_POTION_RESTORE_PCT = 0.55;
export const DODGE_COOLDOWN = 2.1;

export const CLASS_DEFS: Record<HeroClass, ClassDefinition> = {
  warrior: {
    id: 'warrior',
    name: 'Warrior',
    role: 'Melee · Sturdy cleave',
    accent: '#e85d3f',
    baseHp: 155,
    baseMp: 75,
    baseAtk: 21,
    baseDef: 7,
    speed: 82,
    attackRange: 30,
    attackCooldown: 0.34,
    critChance: 0.14,
    skills: [
      { id: 'whirlwind', name: 'Whirlwind', role: '360° steel spin', keyLabel: '1', cooldown: 4.5, mpCost: 18, color: '#f59e0b', damageMultiplier: 1.35, range: 42, icon: 'whirlwind' },
      { id: 'flamedash', name: 'Flame Dash', role: 'Ignited surge', keyLabel: '2', cooldown: 5.5, mpCost: 16, color: '#ef4444', damageMultiplier: 1.6, range: 74, status: 'fire', icon: 'dash' },
      { id: 'earthbreaker', name: 'Earthbreaker', role: 'Shockwave slam', keyLabel: '3', cooldown: 8.5, mpCost: 26, color: '#eab308', damageMultiplier: 2.35, range: 58, status: 'root', icon: 'slam' },
    ],
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    role: 'Ranged · Elemental AoE',
    accent: '#38bdf8',
    baseHp: 112,
    baseMp: 130,
    baseAtk: 24,
    baseDef: 4,
    speed: 78,
    attackRange: 135,
    attackCooldown: 0.42,
    critChance: 0.16,
    skills: [
      { id: 'fireball', name: 'Fireball Nova', role: 'Explosive blast', keyLabel: '1', cooldown: 3.6, mpCost: 20, color: '#f97316', damageMultiplier: 2.1, range: 145, status: 'fire', icon: 'fireball' },
      { id: 'frost', name: 'Frost Ring', role: 'Slows nearby foes', keyLabel: '2', cooldown: 6.2, mpCost: 24, color: '#38bdf8', damageMultiplier: 1.4, range: 64, status: 'ice', icon: 'frost' },
      { id: 'thunder', name: 'Thunder Storm', role: '5 lightning strikes', keyLabel: '3', cooldown: 9.0, mpCost: 34, color: '#a855f7', damageMultiplier: 2.25, range: 120, status: 'lightning', icon: 'thunder' },
    ],
  },
  rogue: {
    id: 'rogue',
    name: 'Rogue',
    role: 'Agile · High crit',
    accent: '#34d399',
    baseHp: 124,
    baseMp: 95,
    baseAtk: 22,
    baseDef: 5,
    speed: 94,
    attackRange: 27,
    attackCooldown: 0.24,
    critChance: 0.26,
    skills: [
      { id: 'shadowstep', name: 'Shadow Step', role: 'Blink backstab', keyLabel: '1', cooldown: 4.0, mpCost: 16, color: '#10b981', damageMultiplier: 2.2, range: 96, status: 'shadow', icon: 'shadow' },
      { id: 'bladefan', name: 'Blade Fan', role: '5 piercing knives', keyLabel: '2', cooldown: 4.8, mpCost: 20, color: '#cbd5e1', damageMultiplier: 1.15, range: 125, icon: 'fan' },
      { id: 'venom', name: 'Venom Tempest', role: 'Toxic mist DoT', keyLabel: '3', cooldown: 8.0, mpCost: 28, color: '#22c55e', damageMultiplier: 1.9, range: 52, status: 'poison', icon: 'venom' },
    ],
  },
};

export const OUTFIT_DEFS: Record<OutfitId, OutfitDefinition> = {
  classic: { id: 'classic', name: 'Clay Adventurer', costGold: 0, requiredRebirths: 0, primary: '#3f72af', secondary: '#d6a461', trim: '#f5efe1', atkBonusPct: 0, hpBonusPct: 0 },
  crimson: { id: 'crimson', name: 'Ember Vanguard', costGold: 220, requiredRebirths: 0, primary: '#b9382c', secondary: '#4b2c2a', trim: '#f5c15d', atkBonusPct: 0.08, hpBonusPct: 0.05 },
  azure: { id: 'azure', name: 'Spirit Warden', costGold: 480, requiredRebirths: 0, primary: '#1d7874', secondary: '#264653', trim: '#99f6e4', atkBonusPct: 0.12, hpBonusPct: 0.14 },
  ascendant: { id: 'ascendant', name: 'Solar Ascendant', costGold: 600, requiredRebirths: 1, primary: '#d99126', secondary: '#3c2a4d', trim: '#fef3c7', atkBonusPct: 0.25, hpBonusPct: 0.22 },
};

export const BIOME_NAMES: Record<BiomeId, string> = {
  village: REGION_DEFS.village.name,
  forest: REGION_DEFS.forest.name,
  desert: REGION_DEFS.desert.name,
  ruins: REGION_DEFS.ruins.name,
  frostfall: REGION_DEFS.frostfall.name,
  thunder_coast: REGION_DEFS.thunder_coast.name,
  moonfen: REGION_DEFS.moonfen.name,
  skyforge: REGION_DEFS.skyforge.name,
  rift_heart: REGION_DEFS.rift_heart.name,
};

export const ENEMY_CONFIGS = ALL_ENEMY_CONFIGS;

export const RARITY_COLORS: Record<GearRarity, string> = {
  common: '#cbd5e1',
  rare: '#38bdf8',
  epic: '#c084fc',
  mythic: '#f5c15d',
};

export const RARITY_LABELS: Record<GearRarity, string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  mythic: 'Mythic',
};

export const RARITY_RANK: Record<GearRarity, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  mythic: 3,
};

const RARITY_MULT: Record<GearRarity, number> = {
  common: 1.0,
  rare: 1.45,
  epic: 2.05,
  mythic: 2.9,
};

const GEAR_PREFIXES: Record<GearRarity, string[]> = {
  common: ['Iron', 'Oak', 'Clay', 'Worn'],
  rare: ['Cobalt', 'Sylvan', 'Gilded', 'Zephyr'],
  epic: ['Arcane', 'Crimson', 'Storm', 'Void'],
  mythic: ['Solar', 'Celestial', 'Primeval', 'Eternal'],
};

const GEAR_BASES: Record<GearSlot, string[]> = {
  weapon: ['Blade', 'Staff', 'Edge', 'Cleaver'],
  armor: ['Mail', 'Mantle', 'Plate', 'Brigandine'],
  ring: ['Signet', 'Band', 'Loop', 'Seal'],
};

let lootSeq = 1;

export function rollEquipmentDrop(
  tierLevel: number,
  rng: () => number = Math.random,
  minRarity: GearRarity = 'common',
  forcedSlot?: GearSlot
): GearItem {
  const safeLv = Math.max(1, Math.floor(tierLevel));
  const rRoll = rng();
  let rarity: GearRarity = 'common';
  if (rRoll > 0.94) rarity = 'mythic';
  else if (rRoll > 0.78) rarity = 'epic';
  else if (rRoll > 0.46) rarity = 'rare';
  if (RARITY_RANK[rarity] < RARITY_RANK[minRarity]) rarity = minRarity;

  const slots: GearSlot[] = ['weapon', 'armor', 'ring'];
  const slot = forcedSlot ?? slots[Math.floor(rng() * slots.length) % 3];
  const mult = RARITY_MULT[rarity] * (1 + (safeLv - 1) * 0.16);
  const variance = () => 0.85 + rng() * 0.35;

  const prefixes = GEAR_PREFIXES[rarity];
  const bases = GEAR_BASES[slot];
  const name = `${prefixes[Math.floor(rng() * prefixes.length) % prefixes.length]} ${bases[Math.floor(rng() * bases.length) % bases.length]}`;

  const item: GearItem = {
    id: `g_${Date.now().toString(36)}_${lootSeq++}_${Math.floor(rng() * 999)}`,
    name,
    slot,
    rarity,
    level: safeLv,
    atk: 0,
    hp: 0,
    def: 0,
    mp: 0,
    critPct: 0,
  };

  if (slot === 'weapon') {
    item.atk = Math.max(3, Math.round(9 * mult * variance()));
    if (RARITY_RANK[rarity] >= 1) item.critPct = Math.round((2 + RARITY_RANK[rarity] * 2.5) * variance());
    if (RARITY_RANK[rarity] >= 2) item.mp = Math.round(10 * mult * 0.6);
  } else if (slot === 'armor') {
    item.hp = Math.max(14, Math.round(32 * mult * variance()));
    item.def = Math.max(2, Math.round(3.5 * mult * variance()));
    if (RARITY_RANK[rarity] >= 2) item.atk = Math.round(4 * mult * 0.5);
  } else {
    item.atk = Math.max(2, Math.round(4.5 * mult * variance()));
    item.mp = Math.max(8, Math.round(16 * mult * variance()));
    item.critPct = Math.max(2, Math.round((3 + RARITY_RANK[rarity] * 3) * variance()));
    if (RARITY_RANK[rarity] >= 1) item.hp = Math.round(14 * mult * 0.6);
  }
  return item;
}

export function getGearPower(item: GearItem | null): number {
  if (!item) return 0;
  return Math.round(item.atk * 3.5 + item.hp * 0.55 + item.def * 4 + item.mp * 0.4 + item.critPct * 5);
}

export function getSalvageValue(item: GearItem): { gold: number; ore: number } {
  const rank = RARITY_RANK[item.rarity];
  return {
    gold: Math.round((24 + item.level * 9) * (1 + rank * 1.1)),
    ore: Math.max(1, rank + Math.floor(item.level / 4)),
  };
}

const DUNGEON_BIOMES: Array<{
  biome: BiomeId;
  title: string;
  bossKind: EnemyKind;
  enemies: EnemyKind[];
}> = [
  { biome: 'forest', title: 'Emerald Sanctum', bossKind: 'moss_warden', enemies: ['slime', 'spore', 'thorn_stalker', 'golem'] },
  { biome: 'desert', title: 'Sunfire Vault', bossKind: 'ember_monarch', enemies: ['scorpion', 'sand_burrower', 'dune_raider', 'wraith'] },
  { biome: 'ruins', title: 'Obsidian Core', bossKind: 'titan', enemies: ['rune_sentinel', 'crystal_crawler', 'void_acolyte'] },
  { biome: 'frostfall', title: 'Glacial Spire', bossKind: 'frostbound_colossus', enemies: ['frost_wolf', 'snow_brute', 'frost_wisp'] },
  { biome: 'thunder_coast', title: 'Tempest Depths', bossKind: 'tempest_leviathan', enemies: ['tide_crab', 'storm_harpy', 'sea_raider'] },
  { biome: 'moonfen', title: 'Witchlight Bog', bossKind: 'mire_matriarch', enemies: ['bog_slime', 'lantern_witch', 'mire_leech'] },
  { biome: 'skyforge', title: 'Brass Furnace', bossKind: 'skyforge_wyrm', enemies: ['gearling', 'magma_drake', 'aether_archer'] },
  { biome: 'rift_heart', title: 'Shattered Throne', bossKind: 'malachar', enemies: ['rift_echo', 'corrupted_knight', 'void_priest'] },
];

export function getDungeonFloorConfig(floor: number): DungeonFloorConfig {
  const f = Math.max(1, Math.floor(floor));
  const theme = DUNGEON_BIOMES[(f - 1) % DUNGEON_BIOMES.length];
  const bossCfg = ALL_ENEMY_CONFIGS[theme.bossKind];
  const minRarity: GearRarity = f >= 6 ? 'mythic' : f >= 3 ? 'epic' : 'rare';
  return {
    floor: f,
    name: `Floor ${f} · ${theme.title}`,
    biome: theme.biome,
    enemyCount: Math.min(14, 5 + Math.floor(f * 0.85)),
    enemyKinds: theme.enemies,
    bossKind: theme.bossKind,
    bossName: bossCfg.name,
    minRarity,
    rewardGold: 130 + f * 65,
    rewardOre: 3 + Math.floor(f * 1.4),
    rewardXp: 165 + f * 85,
  };
}

export function getBossRushOrder(): EnemyKind[] {
  return [...BOSS_ORDER];
}

export const QUEST_CHAIN: QuestDefinition[] = CAMPAIGN_QUESTS;

export function xpForLevel(level: number): number {
  const safeLv = Math.max(1, Math.floor(level));
  return Math.round(70 + (safeLv - 1) * 48 + Math.pow(safeLv - 1, 1.55) * 18);
}

export function rebirthMultipliers(rebirths: number): { atkMult: number; hpMult: number; spdMult: number } {
  const r = Math.max(0, Math.floor(rebirths));
  return {
    atkMult: 1 + r * 0.35,
    hpMult: 1 + r * 0.28,
    spdMult: Math.min(1.45, 1 + r * 0.06),
  };
}

export function computeSkillTreeBonuses(
  heroClass: HeroClass,
  skillRanks?: Record<string, number>
): { atkPct: number; hpPct: number; critPct: number; cdrPct: number; lifestealPct: number; statusPowerPct: number } {
  const out = { atkPct: 0, hpPct: 0, critPct: 0, cdrPct: 0, lifestealPct: 0, statusPowerPct: 0 };
  if (!skillRanks) return out;
  for (const node of SKILL_TREES) {
    if (node.heroClass !== heroClass) continue;
    const rank = Math.max(0, Math.min(node.maxRank, Math.floor(skillRanks[node.id] ?? 0)));
    out[node.statKey] += rank * node.amountPerRank;
  }
  return out;
}

export function computeHeroStats(
  heroClass: HeroClass,
  level: number,
  gear: GearState,
  rebirths: number,
  outfitId: OutfitId = 'classic',
  equipped?: EquippedGear,
  skillRanks?: Record<string, number>,
  dawnheartBlessing = false
): {
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  speed: number;
  critChance: number;
  cdrPct: number;
  lifestealPct: number;
  statusPowerPct: number;
} {
  const cls = CLASS_DEFS[heroClass];
  const outfit = OUTFIT_DEFS[outfitId] ?? OUTFIT_DEFS.classic;
  const rb = rebirthMultipliers(rebirths);
  const lvOffset = Math.max(0, level - 1);
  const st = computeSkillTreeBonuses(heroClass, skillRanks);

  const weaponAtk = (gear.weaponTier - 1) * 9 + Math.floor(Math.pow(gear.weaponTier - 1, 1.35) * 2);
  const armorHp = (gear.armorTier - 1) * 34;
  const armorDef = (gear.armorTier - 1) * 3;
  const ringAtk = (gear.ringTier - 1) * 4;
  const ringCrit = Math.min(0.24, (gear.ringTier - 1) * 0.03);
  const ringMp = (gear.ringTier - 1) * 12;

  const eqItems = equipped ? [equipped.weapon, equipped.armor, equipped.ring] : [];
  let eqAtk = 0;
  let eqHp = 0;
  let eqDef = 0;
  let eqMp = 0;
  let eqCrit = 0;
  for (const it of eqItems) {
    if (!it) continue;
    eqAtk += it.atk;
    eqHp += it.hp;
    eqDef += it.def;
    eqMp += it.mp;
    eqCrit += it.critPct / 100;
  }

  const blessMult = dawnheartBlessing ? 1.15 : 1;
  const baseMaxHp = cls.baseHp + lvOffset * 24 + armorHp + eqHp;
  const baseAtk = cls.baseAtk + lvOffset * 5.2 + weaponAtk + ringAtk + eqAtk;

  return {
    maxHp: Math.round(baseMaxHp * rb.hpMult * (1 + outfit.hpBonusPct + st.hpPct) * blessMult),
    maxMp: Math.round(cls.baseMp + lvOffset * 11 + ringMp + eqMp),
    atk: Math.round(baseAtk * rb.atkMult * (1 + outfit.atkBonusPct + st.atkPct) * blessMult),
    def: Math.round(cls.baseDef + lvOffset * 1.6 + armorDef + eqDef),
    speed: Math.round(cls.speed * rb.spdMult),
    critChance: Math.min(0.8, cls.critChance + ringCrit + eqCrit + st.critPct),
    cdrPct: Math.min(0.45, st.cdrPct),
    lifestealPct: st.lifestealPct,
    statusPowerPct: st.statusPowerPct,
  };
}

export function getUpgradeCost(slot: keyof GearState, currentTier: number): { gold: number; ore: number } {
  const tier = Math.max(1, Math.floor(currentTier));
  const base = slot === 'weaponTier' ? 60 : slot === 'armorTier' ? 50 : 55;
  return {
    gold: Math.round(base * Math.pow(1.62, tier - 1)),
    ore: Math.max(1, Math.floor(tier * 1.2)),
  };
}

export function getWeaponTierColor(tier: number): string {
  if (tier >= 7) return '#f5c15d';
  if (tier >= 5) return '#c084fc';
  if (tier >= 3) return '#38bdf8';
  return '#cbd5e1';
}

export function calculateDamage(
  rawAtk: number,
  multiplier: number,
  targetDef: number,
  critChance: number,
  rngValue: number
): { damage: number; crit: boolean } {
  const variance = 0.92 + Math.min(0.999, Math.max(0, rngValue)) * 0.16;
  const crit = rngValue > 1 - critChance;
  const raw = rawAtk * multiplier * variance * (crit ? 1.75 : 1);
  const mitigated = raw - targetDef * 0.55;
  return { damage: Math.max(2, Math.round(mitigated)), crit };
}

export function canReincarnate(level: number, bossDefeats: number): boolean {
  return level >= REBIRTH_MIN_LEVEL || bossDefeats > 0;
}

export function applyLevelUps(level: number, xp: number): { level: number; xp: number; levelsGained: number } {
  let lv = Math.max(1, Math.floor(level));
  let curXp = Math.max(0, Math.floor(xp));
  let gained = 0;
  while (curXp >= xpForLevel(lv)) {
    curXp -= xpForLevel(lv);
    lv += 1;
    gained += 1;
  }
  return { level: lv, xp: curXp, levelsGained: gained };
}

export function getCurrentQuest(questIndex: number): QuestDefinition {
  const idx = ((Math.floor(questIndex) % QUEST_CHAIN.length) + QUEST_CHAIN.length) % QUEST_CHAIN.length;
  return QUEST_CHAIN[idx];
}

export function getBiomeAt(x: number, y: number): BiomeId {
  return getRegionAtTile(x / TILE_SIZE, y / TILE_SIZE);
}

export function createDefaultSave(heroClass: HeroClass = 'warrior'): SaveData {
  return {
    saveVersion: 2,
    heroClass,
    outfit: 'classic',
    unlockedOutfits: ['classic'],
    level: 1,
    xp: 0,
    rebirths: 0,
    gold: 60,
    ore: 1,
    hpPotions: 5,
    mpPotions: 4,
    gear: { weaponTier: 1, armorTier: 1, ringTier: 1 },
    equipped: { weapon: null, armor: null, ring: null },
    inventory: [],
    questIndex: 0,
    questProgress: 0,
    kills: 0,
    bossDefeats: 0,
    highestDungeonFloor: 1,
    bestScore: 0,
    score: 0,
    autoHunt: false,
    muted: false,
    musicMuted: false,
    unlockedRegions: ['village', 'forest', 'desert', 'ruins'],
    fogChunks: ['1,3', '2,3', '1,2'],
    discoveredWaypoints: ['village'],
    completedSideQuests: [],
    skillPoints: 1,
    skillRanks: {},
    resources: { ...EMPTY_RESOURCES },
    activeCompanion: null,
    unlockedCompanions: [],
    bossRelics: [],
    defeatedBosses: [],
    dawnheartCrafted: false,
    storyComplete: false,
    seenCutscenes: [],
    bestSurvivalWave: 0,
    bossRushBest: 0,
    chestsOpened: [],
  };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}
