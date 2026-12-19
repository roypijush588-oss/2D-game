import type {
  BiomeId,
  ClassDefinition,
  DungeonFloorConfig,
  EnemyKind,
  EnemyPolicy,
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
export const TILE_SIZE = 16;
export const MAP_COLS = 110;
export const MAP_ROWS = 76;
export const WORLD_W = MAP_COLS * TILE_SIZE;
export const WORLD_H = MAP_ROWS * TILE_SIZE;

export const REBIRTH_MIN_LEVEL = 10;
export const HP_POTION_COST = 35;
export const MP_POTION_COST = 28;
export const HP_POTION_HEAL_PCT = 0.45;
export const MP_POTION_RESTORE_PCT = 0.55;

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
    speed: 78,
    attackRange: 30,
    attackCooldown: 0.34,
    critChance: 0.14,
    skills: [
      {
        id: 'whirlwind',
        name: 'Whirlwind',
        role: '360° steel spin',
        keyLabel: '1',
        cooldown: 4.5,
        mpCost: 18,
        color: '#f59e0b',
        damageMultiplier: 1.35,
        range: 42,
        icon: 'whirlwind',
      },
      {
        id: 'flamedash',
        name: 'Flame Dash',
        role: 'Ignited surge',
        keyLabel: '2',
        cooldown: 5.5,
        mpCost: 16,
        color: '#ef4444',
        damageMultiplier: 1.6,
        range: 74,
        icon: 'dash',
      },
      {
        id: 'earthbreaker',
        name: 'Earthbreaker',
        role: 'Shockwave slam',
        keyLabel: '3',
        cooldown: 8.5,
        mpCost: 26,
        color: '#eab308',
        damageMultiplier: 2.35,
        range: 58,
        icon: 'slam',
      },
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
    speed: 75,
    attackRange: 135,
    attackCooldown: 0.42,
    critChance: 0.16,
    skills: [
      {
        id: 'fireball',
        name: 'Fireball Nova',
        role: 'Explosive blast',
        keyLabel: '1',
        cooldown: 3.6,
        mpCost: 20,
        color: '#f97316',
        damageMultiplier: 2.1,
        range: 145,
        icon: 'fireball',
      },
      {
        id: 'frost',
        name: 'Frost Ring',
        role: 'Slows nearby foes',
        keyLabel: '2',
        cooldown: 6.2,
        mpCost: 24,
        color: '#38bdf8',
        damageMultiplier: 1.4,
        range: 64,
        icon: 'frost',
      },
      {
        id: 'thunder',
        name: 'Thunder Storm',
        role: '5 lightning strikes',
        keyLabel: '3',
        cooldown: 9.0,
        mpCost: 34,
        color: '#a855f7',
        damageMultiplier: 2.25,
        range: 120,
        icon: 'thunder',
      },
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
    speed: 90,
    attackRange: 27,
    attackCooldown: 0.24,
    critChance: 0.26,
    skills: [
      {
        id: 'shadowstep',
        name: 'Shadow Step',
        role: 'Blink backstab',
        keyLabel: '1',
        cooldown: 4.0,
        mpCost: 16,
        color: '#10b981',
        damageMultiplier: 2.2,
        range: 96,
        icon: 'shadow',
      },
      {
        id: 'bladefan',
        name: 'Blade Fan',
        role: '5 piercing knives',
        keyLabel: '2',
        cooldown: 4.8,
        mpCost: 20,
        color: '#cbd5e1',
        damageMultiplier: 1.15,
        range: 125,
        icon: 'fan',
      },
      {
        id: 'venom',
        name: 'Venom Tempest',
        role: 'Toxic mist DoT',
        keyLabel: '3',
        cooldown: 8.0,
        mpCost: 28,
        color: '#22c55e',
        damageMultiplier: 1.9,
        range: 52,
        icon: 'venom',
      },
    ],
  },
};

export const OUTFIT_DEFS: Record<OutfitId, OutfitDefinition> = {
  classic: {
    id: 'classic',
    name: 'Clay Adventurer',
    costGold: 0,
    requiredRebirths: 0,
    primary: '#3f72af',
    secondary: '#d6a461',
    trim: '#f5efe1',
    atkBonusPct: 0,
    hpBonusPct: 0,
  },
  crimson: {
    id: 'crimson',
    name: 'Ember Vanguard',
    costGold: 220,
    requiredRebirths: 0,
    primary: '#b9382c',
    secondary: '#4b2c2a',
    trim: '#f5c15d',
    atkBonusPct: 0.08,
    hpBonusPct: 0.05,
  },
  azure: {
    id: 'azure',
    name: 'Spirit Warden',
    costGold: 480,
    requiredRebirths: 0,
    primary: '#1d7874',
    secondary: '#264653',
    trim: '#99f6e4',
    atkBonusPct: 0.12,
    hpBonusPct: 0.14,
  },
  ascendant: {
    id: 'ascendant',
    name: 'Solar Ascendant',
    costGold: 600,
    requiredRebirths: 1,
    primary: '#d99126',
    secondary: '#3c2a4d',
    trim: '#fef3c7',
    atkBonusPct: 0.25,
    hpBonusPct: 0.22,
  },
};

export const BIOME_NAMES: Record<BiomeId, string> = {
  village: 'Clay Village',
  forest: 'Whisper Forest',
  desert: 'Sunfire Desert',
  ruins: 'Obsidian Ruins',
};

export interface EnemyArchetypeConfig {
  kind: EnemyKind;
  name: string;
  policy: EnemyPolicy;
  biome: BiomeId;
  hp: number;
  atk: number;
  speed: number;
  radius: number;
  xp: number;
  gold: number;
  oreChance: number;
  isBoss: boolean;
}

export const ENEMY_CONFIGS: Record<EnemyKind, EnemyArchetypeConfig> = {
  slime: {
    kind: 'slime',
    name: 'Green Slime',
    policy: 'hopper',
    biome: 'forest',
    hp: 46,
    atk: 9,
    speed: 34,
    radius: 7,
    xp: 22,
    gold: 16,
    oreChance: 0.16,
    isBoss: false,
  },
  spore: {
    kind: 'spore',
    name: 'Forest Spore',
    policy: 'kiter',
    biome: 'forest',
    hp: 62,
    atk: 13,
    speed: 36,
    radius: 7,
    xp: 34,
    gold: 24,
    oreChance: 0.25,
    isBoss: false,
  },
  golem: {
    kind: 'golem',
    name: 'Twig Golem',
    policy: 'charger',
    biome: 'forest',
    hp: 135,
    atk: 20,
    speed: 30,
    radius: 10,
    xp: 58,
    gold: 40,
    oreChance: 0.42,
    isBoss: false,
  },
  scorpion: {
    kind: 'scorpion',
    name: 'Ember Scorpion',
    policy: 'flanker',
    biome: 'desert',
    hp: 145,
    atk: 23,
    speed: 48,
    radius: 8,
    xp: 66,
    gold: 48,
    oreChance: 0.45,
    isBoss: false,
  },
  wraith: {
    kind: 'wraith',
    name: 'Flame Wraith',
    policy: 'caster',
    biome: 'desert',
    hp: 185,
    atk: 28,
    speed: 38,
    radius: 8,
    xp: 84,
    gold: 64,
    oreChance: 0.55,
    isBoss: false,
  },
  titan: {
    kind: 'titan',
    name: 'Elemental Titan',
    policy: 'boss',
    biome: 'ruins',
    hp: 920,
    atk: 38,
    speed: 34,
    radius: 16,
    xp: 360,
    gold: 280,
    oreChance: 1.0,
    isBoss: true,
  },
  moss_warden: {
    kind: 'moss_warden',
    name: 'Moss Warden',
    policy: 'boss',
    biome: 'forest',
    hp: 580,
    atk: 26,
    speed: 30,
    radius: 15,
    xp: 240,
    gold: 190,
    oreChance: 1.0,
    isBoss: true,
  },
  ember_monarch: {
    kind: 'ember_monarch',
    name: 'Ember Monarch',
    policy: 'boss',
    biome: 'desert',
    hp: 760,
    atk: 32,
    speed: 38,
    radius: 15,
    xp: 300,
    gold: 235,
    oreChance: 1.0,
    isBoss: true,
  },
};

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

  if (RARITY_RANK[rarity] < RARITY_RANK[minRarity]) {
    rarity = minRarity;
  }

  const slots: GearSlot[] = ['weapon', 'armor', 'ring'];
  const slot = forcedSlot ?? slots[Math.floor(rng() * slots.length) % 3];
  const mult = RARITY_MULT[rarity] * (1 + (safeLv - 1) * 0.18);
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

export function getDungeonFloorConfig(floor: number): DungeonFloorConfig {
  const f = Math.max(1, Math.floor(floor));
  const cycle = (f - 1) % 3;
  if (cycle === 0) {
    return {
      floor: f,
      name: `Floor ${f} · Emerald Sanctum`,
      biome: 'forest',
      enemyCount: Math.min(12, 5 + Math.floor(f * 0.9)),
      enemyKinds: ['slime', 'spore', 'golem'],
      bossKind: 'moss_warden',
      bossName: 'Moss Warden',
      minRarity: f >= 4 ? 'epic' : 'rare',
      rewardGold: 130 + f * 55,
      rewardOre: 3 + Math.floor(f * 1.2),
      rewardXp: 160 + f * 75,
    };
  }
  if (cycle === 1) {
    return {
      floor: f,
      name: `Floor ${f} · Sunfire Vault`,
      biome: 'desert',
      enemyCount: Math.min(13, 6 + Math.floor(f * 0.9)),
      enemyKinds: ['scorpion', 'wraith', 'golem'],
      bossKind: 'ember_monarch',
      bossName: 'Ember Monarch',
      minRarity: f >= 5 ? 'epic' : 'rare',
      rewardGold: 170 + f * 60,
      rewardOre: 4 + Math.floor(f * 1.3),
      rewardXp: 210 + f * 85,
    };
  }
  return {
    floor: f,
    name: `Floor ${f} · Obsidian Core`,
    biome: 'ruins',
    enemyCount: Math.min(14, 7 + Math.floor(f * 0.85)),
    enemyKinds: ['wraith', 'golem', 'scorpion'],
    bossKind: 'titan',
    bossName: 'Elemental Titan',
    minRarity: f >= 6 ? 'mythic' : 'epic',
    rewardGold: 240 + f * 75,
    rewardOre: 5 + Math.floor(f * 1.6),
    rewardXp: 290 + f * 110,
  };
}

export const QUEST_CHAIN: QuestDefinition[] = [
  {
    id: 'q_slimes',
    index: 0,
    title: 'Clear the meadow slimes',
    targetKind: 'slime',
    targetLabel: 'Green Slimes',
    required: 4,
    biome: 'forest',
    rewardGold: 75,
    rewardXp: 85,
    rewardOre: 2,
    targetX: 48 * TILE_SIZE,
    targetY: 24 * TILE_SIZE,
  },
  {
    id: 'q_spores',
    index: 1,
    title: 'Cull wandering spores',
    targetKind: 'spore',
    targetLabel: 'Forest Spores',
    required: 4,
    biome: 'forest',
    rewardGold: 115,
    rewardXp: 130,
    rewardOre: 3,
    targetX: 60 * TILE_SIZE,
    targetY: 20 * TILE_SIZE,
  },
  {
    id: 'q_golems',
    index: 2,
    title: 'Break the twig golems',
    targetKind: 'golem',
    targetLabel: 'Twig Golems',
    required: 3,
    biome: 'forest',
    rewardGold: 170,
    rewardXp: 190,
    rewardOre: 4,
    targetX: 68 * TILE_SIZE,
    targetY: 32 * TILE_SIZE,
  },
  {
    id: 'q_scorpions',
    index: 3,
    title: 'Hunt ember scorpions',
    targetKind: 'scorpion',
    targetLabel: 'Ember Scorpions',
    required: 5,
    biome: 'desert',
    rewardGold: 240,
    rewardXp: 260,
    rewardOre: 5,
    targetX: 56 * TILE_SIZE,
    targetY: 56 * TILE_SIZE,
  },
  {
    id: 'q_wraiths',
    index: 4,
    title: 'Banish flame wraiths',
    targetKind: 'wraith',
    targetLabel: 'Flame Wraiths',
    required: 4,
    biome: 'desert',
    rewardGold: 320,
    rewardXp: 350,
    rewardOre: 6,
    targetX: 76 * TILE_SIZE,
    targetY: 56 * TILE_SIZE,
  },
  {
    id: 'q_titan',
    index: 5,
    title: 'Defeat the Elemental Titan',
    targetKind: 'titan',
    targetLabel: 'Elemental Titan',
    required: 1,
    biome: 'ruins',
    rewardGold: 550,
    rewardXp: 520,
    rewardOre: 10,
    targetX: 93 * TILE_SIZE,
    targetY: 34 * TILE_SIZE,
  },
];

export function xpForLevel(level: number): number {
  const safeLv = Math.max(1, Math.floor(level));
  return Math.round(70 + (safeLv - 1) * 48 + Math.pow(safeLv - 1, 1.55) * 18);
}

export function rebirthMultipliers(rebirths: number): {
  atkMult: number;
  hpMult: number;
  spdMult: number;
} {
  const r = Math.max(0, Math.floor(rebirths));
  return {
    atkMult: 1 + r * 0.35,
    hpMult: 1 + r * 0.28,
    spdMult: Math.min(1.45, 1 + r * 0.06),
  };
}

export function computeHeroStats(
  heroClass: HeroClass,
  level: number,
  gear: GearState,
  rebirths: number,
  outfitId: OutfitId = 'classic',
  equipped?: EquippedGear
): {
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  speed: number;
  critChance: number;
} {
  const cls = CLASS_DEFS[heroClass];
  const outfit = OUTFIT_DEFS[outfitId] ?? OUTFIT_DEFS.classic;
  const rb = rebirthMultipliers(rebirths);
  const lvOffset = Math.max(0, level - 1);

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

  const baseMaxHp = cls.baseHp + lvOffset * 20 + armorHp + eqHp;
  const baseAtk = cls.baseAtk + lvOffset * 4.5 + weaponAtk + ringAtk + eqAtk;

  return {
    maxHp: Math.round(baseMaxHp * rb.hpMult * (1 + outfit.hpBonusPct)),
    maxMp: Math.round(cls.baseMp + lvOffset * 10 + ringMp + eqMp),
    atk: Math.round(baseAtk * rb.atkMult * (1 + outfit.atkBonusPct)),
    def: Math.round(cls.baseDef + lvOffset * 1.4 + armorDef + eqDef),
    speed: Math.round(cls.speed * rb.spdMult),
    critChance: Math.min(0.75, cls.critChance + ringCrit + eqCrit),
  };
}

export function getUpgradeCost(slot: keyof GearState, currentTier: number): {
  gold: number;
  ore: number;
} {
  const tier = Math.max(1, Math.floor(currentTier));
  const base = slot === 'weaponTier' ? 60 : slot === 'armorTier' ? 50 : 55;
  return {
    gold: Math.round(base * Math.pow(1.62, tier - 1)),
    ore: Math.max(1, Math.floor(tier * 1.2)),
  };
}

export function getWeaponTierColor(tier: number): string {
  if (tier >= 7) return '#f5c15d'; // Solar Mythic
  if (tier >= 5) return '#c084fc'; // Arcane Violet
  if (tier >= 3) return '#38bdf8'; // Cobalt Spirit
  return '#cbd5e1'; // Forged Iron
}

export function calculateDamage(
  rawAtk: number,
  multiplier: number,
  targetDef: number,
  critChance: number,
  rngValue: number
): { damage: number; crit: boolean } {
  const variance = 0.92 + (Math.min(0.999, Math.max(0, rngValue)) * 0.16);
  const crit = rngValue > 1 - critChance;
  const raw = rawAtk * multiplier * variance * (crit ? 1.75 : 1);
  const mitigated = raw - targetDef * 0.55;
  return {
    damage: Math.max(2, Math.round(mitigated)),
    crit,
  };
}

export function canReincarnate(level: number, bossDefeats: number): boolean {
  return level >= REBIRTH_MIN_LEVEL || bossDefeats > 0;
}

export function applyLevelUps(level: number, xp: number): {
  level: number;
  xp: number;
  levelsGained: number;
} {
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
  const tx = x / TILE_SIZE;
  const ty = y / TILE_SIZE;

  if (tx <= 35 && ty >= 16 && ty <= 58) {
    return 'village';
  }
  if (tx >= 80 && ty >= 14 && ty <= 52) {
    return 'ruins';
  }
  if (ty >= 44) {
    return 'desert';
  }
  return 'forest';
}

export function createDefaultSave(heroClass: HeroClass = 'warrior'): SaveData {
  return {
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
    gear: {
      weaponTier: 1,
      armorTier: 1,
      ringTier: 1,
    },
    equipped: {
      weapon: null,
      armor: null,
      ring: null,
    },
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
