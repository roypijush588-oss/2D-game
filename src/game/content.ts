import type {
  BiomeId,
  BossRelicDef,
  CompanionDef,
  EnemyKind,
  EnemyPolicy,
  GearRarity,
  QuestDefinition,
  RecipeDef,
  RegionDefinition,
  ResourceBag,
  ResourceKind,
  SkillNodeDef,
  StatusEffectId,
  StoryCutscene,
} from './types';

export const WORLD_TILE_SIZE = 16;
export const WORLD_COLS = 264;
export const WORLD_ROWS = 216;
export const CHUNK_TILES = 32;
export const REGION_COLS = 88;
export const REGION_ROWS = 72;

export const RESOURCE_LABELS: Record<ResourceKind, string> = {
  herb: 'Sunleaf Herb',
  crystal: 'Elemental Crystal',
  frost_shard: 'Frost Shard',
  moon_spore: 'Moonfen Spore',
  aether_core: 'Aether Core',
};

export const RESOURCE_COLORS: Record<ResourceKind, string> = {
  herb: '#4ade80',
  crystal: '#38bdf8',
  frost_shard: '#a5f3fc',
  moon_spore: '#c084fc',
  aether_core: '#f5c15d',
};

export const STATUS_COLORS: Record<StatusEffectId, string> = {
  fire: '#f97316',
  ice: '#38bdf8',
  poison: '#22c55e',
  lightning: '#eab308',
  root: '#65a30d',
  shadow: '#a855f7',
};

export const EMPTY_RESOURCES: ResourceBag = {
  herb: 0,
  crystal: 0,
  frost_shard: 0,
  moon_spore: 0,
  aether_core: 0,
};

/**
 * 3 x 3 Kingdom of Aetheria layout (each region is 88 x 72 tiles = 1408 x 1152 px):
 *   (0,0) Frostfall Highlands   (1,0) Thunder Coast    (2,0) Skyforge Citadel
 *   (0,1) Clay Village (Hub)    (1,1) Whisper Forest   (2,1) The Rift Heart
 *   (0,2) Moonfen Marsh         (1,2) Sunfire Desert   (2,2) Obsidian Ruins
 */
export const REGION_DEFS: Record<BiomeId, RegionDefinition> = {
  village: {
    id: 'village',
    name: 'Clay Village',
    subtitle: 'Heart of Aetheria · Safe Hub',
    levelRange: [1, 2],
    gridX: 0,
    gridY: 1,
    shrineTx: 44,
    shrineTy: 108,
    bossArenaTx: 44,
    bossArenaTy: 108,
    weather: 'none',
    ambientColor: 'rgba(255,235,190,0.0)',
    mapColor: '#6b9460',
  },
  forest: {
    id: 'forest',
    name: 'Whisper Forest',
    subtitle: 'Ancient Canopy of Thorns',
    levelRange: [3, 6],
    gridX: 1,
    gridY: 1,
    bossKind: 'moss_warden',
    bossName: 'Moss Warden',
    bossArenaTx: 146,
    bossArenaTy: 104,
    shrineTx: 112,
    shrineTy: 106,
    weather: 'leaves',
    ambientColor: 'rgba(34,85,44,0.08)',
    mapColor: '#3f7342',
  },
  desert: {
    id: 'desert',
    name: 'Sunfire Desert',
    subtitle: 'Scorched Dunes & Buried Kings',
    levelRange: [7, 10],
    gridX: 1,
    gridY: 2,
    bossKind: 'ember_monarch',
    bossName: 'Ember Monarch',
    bossArenaTx: 136,
    bossArenaTy: 184,
    shrineTx: 112,
    shrineTy: 164,
    weather: 'sand',
    ambientColor: 'rgba(217,119,6,0.08)',
    mapColor: '#c79a5a',
  },
  ruins: {
    id: 'ruins',
    name: 'Obsidian Ruins',
    subtitle: 'Fallen Sanctum of the Titan',
    levelRange: [11, 14],
    gridX: 2,
    gridY: 2,
    bossKind: 'titan',
    bossName: 'Elemental Titan',
    bossArenaTx: 224,
    bossArenaTy: 182,
    shrineTx: 196,
    shrineTy: 166,
    weather: 'ash',
    ambientColor: 'rgba(56,36,80,0.12)',
    mapColor: '#4a4158',
  },
  frostfall: {
    id: 'frostfall',
    name: 'Frostfall Highlands',
    subtitle: 'Frozen Peaks & Glacial Spirits',
    levelRange: [15, 18],
    gridX: 0,
    gridY: 0,
    bossKind: 'frostbound_colossus',
    bossName: 'Frostbound Colossus',
    bossArenaTx: 44,
    bossArenaTy: 30,
    shrineTx: 56,
    shrineTy: 56,
    weather: 'snow',
    unlockBoss: 'moss_warden',
    ambientColor: 'rgba(147,197,253,0.1)',
    mapColor: '#a6c6d9',
  },
  thunder_coast: {
    id: 'thunder_coast',
    name: 'Thunder Coast',
    subtitle: 'Storm-Lashed Cliffs & Tides',
    levelRange: [19, 22],
    gridX: 1,
    gridY: 0,
    bossKind: 'tempest_leviathan',
    bossName: 'Tempest Leviathan',
    bossArenaTx: 132,
    bossArenaTy: 32,
    shrineTx: 122,
    shrineTy: 58,
    weather: 'rain',
    unlockBoss: 'ember_monarch',
    ambientColor: 'rgba(30,64,115,0.12)',
    mapColor: '#3f7694',
  },
  moonfen: {
    id: 'moonfen',
    name: 'Moonfen Marsh',
    subtitle: 'Mist-Veiled Bogs & Lantern Witches',
    levelRange: [23, 26],
    gridX: 0,
    gridY: 2,
    bossKind: 'mire_matriarch',
    bossName: 'Mire Matriarch',
    bossArenaTx: 42,
    bossArenaTy: 184,
    shrineTx: 54,
    shrineTy: 158,
    weather: 'mist',
    unlockBoss: 'titan',
    ambientColor: 'rgba(65,35,92,0.14)',
    mapColor: '#40544e',
  },
  skyforge: {
    id: 'skyforge',
    name: 'Skyforge Citadel',
    subtitle: 'Brass Towers of the Wyrm',
    levelRange: [27, 30],
    gridX: 2,
    gridY: 0,
    bossKind: 'skyforge_wyrm',
    bossName: 'Skyforge Wyrm',
    bossArenaTx: 222,
    bossArenaTy: 32,
    shrineTx: 196,
    shrineTy: 56,
    weather: 'embers',
    unlockBoss: 'tempest_leviathan',
    ambientColor: 'rgba(180,83,9,0.1)',
    mapColor: '#8c694a',
  },
  rift_heart: {
    id: 'rift_heart',
    name: 'The Rift Heart',
    subtitle: "Malachar's Shattered Throne",
    levelRange: [31, 35],
    gridX: 2,
    gridY: 1,
    bossKind: 'malachar',
    bossName: 'Malachar, Rift Sovereign',
    bossArenaTx: 224,
    bossArenaTy: 108,
    shrineTx: 192,
    shrineTy: 108,
    weather: 'void',
    unlockBoss: 'skyforge_wyrm',
    ambientColor: 'rgba(88,28,135,0.18)',
    mapColor: '#3b1e54',
  },
};

export const REGION_LIST: RegionDefinition[] = Object.values(REGION_DEFS);

export interface EnemyArchetypeExtended {
  kind: EnemyKind;
  name: string;
  policy: EnemyPolicy;
  biome: BiomeId;
  hp: number;
  atk: number;
  def: number;
  speed: number;
  radius: number;
  xp: number;
  gold: number;
  oreChance: number;
  resourceDrop?: ResourceKind;
  statusOnHit?: StatusEffectId;
  isBoss: boolean;
}

export const ALL_ENEMY_CONFIGS: Record<EnemyKind, EnemyArchetypeExtended> = {
  // === Preserved Original 8 ===
  slime: { kind: 'slime', name: 'Green Slime', policy: 'hopper', biome: 'forest', hp: 46, atk: 9, def: 1, speed: 34, radius: 7, xp: 24, gold: 16, oreChance: 0.16, resourceDrop: 'herb', isBoss: false },
  spore: { kind: 'spore', name: 'Forest Spore', policy: 'kiter', biome: 'forest', hp: 62, atk: 13, def: 2, speed: 36, radius: 7, xp: 34, gold: 24, oreChance: 0.25, resourceDrop: 'herb', statusOnHit: 'poison', isBoss: false },
  golem: { kind: 'golem', name: 'Twig Golem', policy: 'charger', biome: 'forest', hp: 135, atk: 20, def: 5, speed: 30, radius: 10, xp: 58, gold: 40, oreChance: 0.42, resourceDrop: 'herb', statusOnHit: 'root', isBoss: false },
  scorpion: { kind: 'scorpion', name: 'Ember Scorpion', policy: 'flanker', biome: 'desert', hp: 145, atk: 23, def: 5, speed: 48, radius: 8, xp: 66, gold: 48, oreChance: 0.45, resourceDrop: 'crystal', statusOnHit: 'fire', isBoss: false },
  wraith: { kind: 'wraith', name: 'Flame Wraith', policy: 'caster', biome: 'desert', hp: 185, atk: 28, def: 4, speed: 38, radius: 8, xp: 84, gold: 64, oreChance: 0.55, resourceDrop: 'crystal', statusOnHit: 'fire', isBoss: false },
  moss_warden: { kind: 'moss_warden', name: 'Moss Warden', policy: 'boss', biome: 'forest', hp: 620, atk: 26, def: 6, speed: 30, radius: 15, xp: 260, gold: 210, oreChance: 1.0, resourceDrop: 'herb', statusOnHit: 'root', isBoss: true },
  ember_monarch: { kind: 'ember_monarch', name: 'Ember Monarch', policy: 'boss', biome: 'desert', hp: 860, atk: 34, def: 8, speed: 38, radius: 15, xp: 360, gold: 280, oreChance: 1.0, resourceDrop: 'crystal', statusOnHit: 'fire', isBoss: true },
  titan: { kind: 'titan', name: 'Elemental Titan', policy: 'boss', biome: 'ruins', hp: 1180, atk: 42, def: 10, speed: 34, radius: 17, xp: 480, gold: 380, oreChance: 1.0, resourceDrop: 'crystal', statusOnHit: 'lightning', isBoss: true },

  // === 21 New Region Monsters ===
  // Whisper Forest
  thorn_stalker: { kind: 'thorn_stalker', name: 'Thorn Stalker', policy: 'flanker', biome: 'forest', hp: 96, atk: 18, def: 3, speed: 52, radius: 8, xp: 48, gold: 34, oreChance: 0.3, resourceDrop: 'herb', statusOnHit: 'root', isBoss: false },
  // Sunfire Desert
  sand_burrower: { kind: 'sand_burrower', name: 'Sand Burrower', policy: 'burrower', biome: 'desert', hp: 165, atk: 26, def: 6, speed: 44, radius: 9, xp: 76, gold: 56, oreChance: 0.42, resourceDrop: 'crystal', statusOnHit: 'fire', isBoss: false },
  dune_raider: { kind: 'dune_raider', name: 'Dune Raider', policy: 'charger', biome: 'desert', hp: 175, atk: 29, def: 5, speed: 54, radius: 8, xp: 82, gold: 60, oreChance: 0.38, resourceDrop: 'crystal', isBoss: false },
  // Obsidian Ruins
  rune_sentinel: { kind: 'rune_sentinel', name: 'Rune Sentinel', policy: 'turret', biome: 'ruins', hp: 260, atk: 34, def: 10, speed: 24, radius: 10, xp: 110, gold: 80, oreChance: 0.58, resourceDrop: 'crystal', statusOnHit: 'lightning', isBoss: false },
  crystal_crawler: { kind: 'crystal_crawler', name: 'Crystal Crawler', policy: 'hopper', biome: 'ruins', hp: 215, atk: 31, def: 8, speed: 48, radius: 8, xp: 98, gold: 72, oreChance: 0.52, resourceDrop: 'crystal', isBoss: false },
  void_acolyte: { kind: 'void_acolyte', name: 'Void Acolyte', policy: 'caster', biome: 'ruins', hp: 205, atk: 36, def: 5, speed: 36, radius: 8, xp: 115, gold: 84, oreChance: 0.48, resourceDrop: 'aether_core', statusOnHit: 'shadow', isBoss: false },
  // Frostfall Highlands
  frost_wolf: { kind: 'frost_wolf', name: 'Frost Wolf', policy: 'flanker', biome: 'frostfall', hp: 270, atk: 38, def: 7, speed: 60, radius: 9, xp: 135, gold: 98, oreChance: 0.42, resourceDrop: 'frost_shard', statusOnHit: 'ice', isBoss: false },
  snow_brute: { kind: 'snow_brute', name: 'Snow Brute', policy: 'charger', biome: 'frostfall', hp: 410, atk: 46, def: 12, speed: 32, radius: 11, xp: 165, gold: 120, oreChance: 0.55, resourceDrop: 'frost_shard', statusOnHit: 'ice', isBoss: false },
  frost_wisp: { kind: 'frost_wisp', name: 'Frost Wisp', policy: 'kiter', biome: 'frostfall', hp: 235, atk: 40, def: 5, speed: 44, radius: 7, xp: 142, gold: 106, oreChance: 0.46, resourceDrop: 'frost_shard', statusOnHit: 'ice', isBoss: false },
  // Thunder Coast
  tide_crab: { kind: 'tide_crab', name: 'Tide Crab', policy: 'charger', biome: 'thunder_coast', hp: 360, atk: 45, def: 14, speed: 38, radius: 9, xp: 170, gold: 128, oreChance: 0.52, resourceDrop: 'frost_shard', isBoss: false },
  storm_harpy: { kind: 'storm_harpy', name: 'Storm Harpy', policy: 'harpy', biome: 'thunder_coast', hp: 300, atk: 49, def: 7, speed: 58, radius: 8, xp: 185, gold: 138, oreChance: 0.45, resourceDrop: 'crystal', statusOnHit: 'lightning', isBoss: false },
  sea_raider: { kind: 'sea_raider', name: 'Sea Raider', policy: 'archer', biome: 'thunder_coast', hp: 315, atk: 47, def: 9, speed: 44, radius: 8, xp: 178, gold: 134, oreChance: 0.44, resourceDrop: 'crystal', statusOnHit: 'lightning', isBoss: false },
  // Moonfen Marsh
  bog_slime: { kind: 'bog_slime', name: 'Bog Slime', policy: 'hopper', biome: 'moonfen', hp: 420, atk: 50, def: 10, speed: 36, radius: 9, xp: 205, gold: 155, oreChance: 0.48, resourceDrop: 'moon_spore', statusOnHit: 'poison', isBoss: false },
  lantern_witch: { kind: 'lantern_witch', name: 'Lantern Witch', policy: 'caster', biome: 'moonfen', hp: 375, atk: 58, def: 8, speed: 38, radius: 8, xp: 225, gold: 168, oreChance: 0.56, resourceDrop: 'moon_spore', statusOnHit: 'shadow', isBoss: false },
  mire_leech: { kind: 'mire_leech', name: 'Mire Leech', policy: 'leech', biome: 'moonfen', hp: 350, atk: 52, def: 8, speed: 54, radius: 8, xp: 210, gold: 158, oreChance: 0.42, resourceDrop: 'moon_spore', statusOnHit: 'poison', isBoss: false },
  // Skyforge Citadel
  gearling: { kind: 'gearling', name: 'Gearling', policy: 'turret', biome: 'skyforge', hp: 490, atk: 58, def: 16, speed: 36, radius: 9, xp: 255, gold: 195, oreChance: 0.72, resourceDrop: 'aether_core', isBoss: false },
  magma_drake: { kind: 'magma_drake', name: 'Magma Drake', policy: 'harpy', biome: 'skyforge', hp: 540, atk: 68, def: 13, speed: 52, radius: 11, xp: 290, gold: 220, oreChance: 0.65, resourceDrop: 'aether_core', statusOnHit: 'fire', isBoss: false },
  aether_archer: { kind: 'aether_archer', name: 'Aether Archer', policy: 'archer', biome: 'skyforge', hp: 450, atk: 64, def: 11, speed: 46, radius: 8, xp: 270, gold: 205, oreChance: 0.58, resourceDrop: 'aether_core', statusOnHit: 'lightning', isBoss: false },
  // The Rift Heart
  rift_echo: { kind: 'rift_echo', name: 'Rift Echo', policy: 'flanker', biome: 'rift_heart', hp: 620, atk: 72, def: 14, speed: 62, radius: 9, xp: 340, gold: 255, oreChance: 0.68, resourceDrop: 'aether_core', statusOnHit: 'shadow', isBoss: false },
  corrupted_knight: { kind: 'corrupted_knight', name: 'Corrupted Knight', policy: 'charger', biome: 'rift_heart', hp: 760, atk: 78, def: 20, speed: 44, radius: 10, xp: 380, gold: 280, oreChance: 0.72, resourceDrop: 'aether_core', statusOnHit: 'shadow', isBoss: false },
  void_priest: { kind: 'void_priest', name: 'Void Priest', policy: 'caster', biome: 'rift_heart', hp: 590, atk: 82, def: 12, speed: 38, radius: 9, xp: 365, gold: 270, oreChance: 0.7, resourceDrop: 'aether_core', statusOnHit: 'shadow', isBoss: false },

  // === 5 New Major Bosses ===
  frostbound_colossus: { kind: 'frostbound_colossus', name: 'Frostbound Colossus', policy: 'boss', biome: 'frostfall', hp: 1680, atk: 54, def: 14, speed: 28, radius: 18, xp: 640, gold: 520, oreChance: 1.0, resourceDrop: 'frost_shard', statusOnHit: 'ice', isBoss: true },
  tempest_leviathan: { kind: 'tempest_leviathan', name: 'Tempest Leviathan', policy: 'boss', biome: 'thunder_coast', hp: 2150, atk: 62, def: 15, speed: 40, radius: 18, xp: 780, gold: 640, oreChance: 1.0, resourceDrop: 'crystal', statusOnHit: 'lightning', isBoss: true },
  mire_matriarch: { kind: 'mire_matriarch', name: 'Mire Matriarch', policy: 'boss', biome: 'moonfen', hp: 2680, atk: 68, def: 16, speed: 32, radius: 18, xp: 940, gold: 760, oreChance: 1.0, resourceDrop: 'moon_spore', statusOnHit: 'poison', isBoss: true },
  skyforge_wyrm: { kind: 'skyforge_wyrm', name: 'Skyforge Wyrm', policy: 'boss', biome: 'skyforge', hp: 3300, atk: 78, def: 19, speed: 42, radius: 19, xp: 1150, gold: 920, oreChance: 1.0, resourceDrop: 'aether_core', statusOnHit: 'fire', isBoss: true },
  malachar: { kind: 'malachar', name: 'Malachar, Rift Sovereign', policy: 'boss', biome: 'rift_heart', hp: 4600, atk: 92, def: 22, speed: 44, radius: 18, xp: 2000, gold: 1600, oreChance: 1.0, resourceDrop: 'aether_core', statusOnHit: 'shadow', isBoss: true },
};

export const BOSS_ORDER: EnemyKind[] = [
  'moss_warden',
  'ember_monarch',
  'titan',
  'frostbound_colossus',
  'tempest_leviathan',
  'mire_matriarch',
  'skyforge_wyrm',
  'malachar',
];

export const BOSS_RELICS: Record<string, BossRelicDef> = {
  relic_moss: { id: 'relic_moss', bossKind: 'moss_warden', name: 'Heartroot Talisman', slot: 'ring', element: 'root', effectText: 'Regenerates HP and roots nearby attackers', atk: 12, hp: 90, def: 6, mp: 20, critPct: 6 },
  relic_ember: { id: 'relic_ember', bossKind: 'ember_monarch', name: 'Crown of Embers', slot: 'armor', element: 'fire', effectText: 'Ignites strikes with scorching flame', atk: 18, hp: 130, def: 10, mp: 15, critPct: 5 },
  relic_titan: { id: 'relic_titan', bossKind: 'titan', name: 'Obsidian Coreblade', slot: 'weapon', element: 'lightning', effectText: 'Shocks foes with chained elemental arcs', atk: 34, hp: 60, def: 4, mp: 25, critPct: 10 },
  relic_frost: { id: 'relic_frost', bossKind: 'frostbound_colossus', name: 'Glacial Aegis', slot: 'armor', element: 'ice', effectText: 'Chills attackers and boosts armor strongly', atk: 20, hp: 220, def: 18, mp: 30, critPct: 6 },
  relic_leviathan: { id: 'relic_leviathan', bossKind: 'tempest_leviathan', name: 'Stormtide Fang', slot: 'weapon', element: 'lightning', effectText: 'Crackling storm strikes & rapid crit', atk: 48, hp: 70, def: 6, mp: 35, critPct: 14 },
  relic_mire: { id: 'relic_mire', bossKind: 'mire_matriarch', name: 'Witchlight Signet', slot: 'ring', element: 'poison', effectText: 'Inflicts lingering bog venom & mana surge', atk: 30, hp: 140, def: 10, mp: 65, critPct: 12 },
  relic_wyrm: { id: 'relic_wyrm', bossKind: 'skyforge_wyrm', name: 'Skyforge Dragonmail', slot: 'armor', element: 'fire', effectText: 'Forged scales granting huge HP & power', atk: 36, hp: 320, def: 24, mp: 40, critPct: 9 },
  relic_malachar: { id: 'relic_malachar', bossKind: 'malachar', name: 'Crown of the Rift', slot: 'ring', element: 'shadow', effectText: 'Mythic royal crown purifying Aetheria', atk: 65, hp: 300, def: 20, mp: 90, critPct: 18 },
};

export const SKILL_TREES: SkillNodeDef[] = [
  // Warrior
  { id: 'w_might', heroClass: 'warrior', name: 'Iron Might', description: 'Heavy steel mastery boosts melee power.', maxRank: 3, bonusPerRank: '+10% ATK', statKey: 'atkPct', amountPerRank: 0.1 },
  { id: 'w_bulwark', heroClass: 'warrior', name: 'Royal Bulwark', description: 'Hardened guard increases maximum health.', maxRank: 3, bonusPerRank: '+12% HP', statKey: 'hpPct', amountPerRank: 0.12 },
  { id: 'w_blood', heroClass: 'warrior', name: 'Siphon Strike', description: 'Recover a portion of damage dealt on hits.', maxRank: 3, bonusPerRank: '+3% Lifesteal', statKey: 'lifestealPct', amountPerRank: 0.03 },
  // Mage
  { id: 'm_arcane', heroClass: 'mage', name: 'Crystal Focus', description: 'Channels Elemental Crystals for raw spell damage.', maxRank: 3, bonusPerRank: '+12% ATK', statKey: 'atkPct', amountPerRank: 0.12 },
  { id: 'm_haste', heroClass: 'mage', name: 'Tempo Weave', description: 'Shortens cooldowns on all elemental skills.', maxRank: 3, bonusPerRank: '-8% Cooldowns', statKey: 'cdrPct', amountPerRank: 0.08 },
  { id: 'm_catalyst', heroClass: 'mage', name: 'Elemental Surge', description: 'Amplifies fire, ice, and lightning status potency.', maxRank: 3, bonusPerRank: '+18% Status', statKey: 'statusPowerPct', amountPerRank: 0.18 },
  // Rogue
  { id: 'r_lethal', heroClass: 'rogue', name: 'Lethal Precision', description: 'Sharpens ambush timing for deadly crits.', maxRank: 3, bonusPerRank: '+6% Crit', statKey: 'critPct', amountPerRank: 0.06 },
  { id: 'r_phantom', heroClass: 'rogue', name: 'Phantom Agility', description: 'Faster recovery across shadow skills and roll.', maxRank: 3, bonusPerRank: '-9% Cooldowns', statKey: 'cdrPct', amountPerRank: 0.09 },
  { id: 'r_venom', heroClass: 'rogue', name: 'Nightshade Edge', description: 'Deepens poison and shadow strikes.', maxRank: 3, bonusPerRank: '+20% Status', statKey: 'statusPowerPct', amountPerRank: 0.2 },
];

export const COMPANIONS: CompanionDef[] = [
  { id: 'ember_fox', name: 'Ember Fox', role: 'Ignites enemies with fiery bolts', color: '#f97316', accent: '#fde68a', costGold: 120, attackElement: 'fire', atkMult: 0.45 },
  { id: 'sylph_wisp', name: 'Sylph Wisp', role: 'Mends hero HP & fires root sparks', color: '#4ade80', accent: '#dcfce7', costGold: 180, unlockBoss: 'moss_warden', attackElement: 'root', atkMult: 0.35, healPct: 0.05 },
  { id: 'frost_owl', name: 'Frost Owl', role: 'Slows packs with glacial shards', color: '#38bdf8', accent: '#e0f2fe', costGold: 320, unlockBoss: 'frostbound_colossus', attackElement: 'ice', atkMult: 0.55 },
  { id: 'aether_drake', name: 'Aether Drake', role: 'Mythic hatchling hurling void lightning', color: '#c084fc', accent: '#f5c15d', costGold: 520, unlockBoss: 'skyforge_wyrm', attackElement: 'lightning', atkMult: 0.78 },
];

export const CRAFTING_RECIPES: RecipeDef[] = [
  { id: 'craft_hp_bundle', name: 'Crimson Draught x3', description: 'Brew 3 HP potions from Sunleaf Herbs.', category: 'potion', costGold: 55, costOre: 0, costResources: { herb: 2 }, resultPotions: { kind: 'hp', count: 3 } },
  { id: 'craft_mp_bundle', name: 'Azure Draught x3', description: 'Distill 3 MP potions from Crystals.', category: 'potion', costGold: 45, costOre: 0, costResources: { crystal: 2 }, resultPotions: { kind: 'mp', count: 3 } },
  { id: 'craft_sylvan_blade', name: 'Sylvan Edge', description: 'Forged weapon infused with root magic.', category: 'weapon', costGold: 140, costOre: 4, costResources: { herb: 4 }, resultSlot: 'weapon', resultRarity: 'rare', resultLevel: 6, resultElement: 'root' },
  { id: 'craft_sunfire_plate', name: 'Sunfire Brigandine', description: 'Scorch-tempered desert armor.', category: 'armor', costGold: 240, costOre: 6, costResources: { crystal: 4 }, resultSlot: 'armor', resultRarity: 'epic', resultLevel: 12, resultElement: 'fire' },
  { id: 'craft_frost_ring', name: 'Glacial Signet', description: 'High-crit ring carved from Frost Shards.', category: 'ring', costGold: 320, costOre: 8, costResources: { frost_shard: 4 }, resultSlot: 'ring', resultRarity: 'epic', resultLevel: 18, resultElement: 'ice' },
  { id: 'craft_moon_blade', name: 'Moonfen Fang', description: 'Venom-etched blade with mythic edge.', category: 'weapon', costGold: 420, costOre: 10, costResources: { moon_spore: 4, crystal: 3 }, resultSlot: 'weapon', resultRarity: 'mythic', resultLevel: 25, resultElement: 'poison' },
  { id: 'craft_skyforge_mail', name: 'Skyforge Aegis', description: 'Citadel dragon-plate forged for the Rift.', category: 'armor', costGold: 560, costOre: 14, costResources: { aether_core: 4, frost_shard: 3 }, resultSlot: 'armor', resultRarity: 'mythic', resultLevel: 32, resultElement: 'lightning' },
  { id: 'craft_dawnheart', name: 'Dawnheart Elixir', description: 'Royal cure forged to break King Aeron’s curse and pierce Malachar’s Rift shield.', category: 'elixir', costGold: 400, costOre: 10, costResources: { herb: 5, crystal: 4, frost_shard: 3, moon_spore: 3, aether_core: 2 }, isDawnheartElixir: true },
];

export const STORY_CUTSCENES: Record<string, StoryCutscene> = {
  intro: {
    id: 'intro',
    title: 'Prologue · The Shattered Crown',
    lines: [
      { speaker: 'King Aeron', role: 'Monarch of Aetheria', text: 'The Rift spell spreads across every valley... Malachar has stolen the Elemental Crystals!', color: '#f5c15d' },
      { speaker: 'Scholar Elara', role: 'Royal Alchemist', text: 'Brave adventurer, only the Dawnheart Elixir can break the King’s curse. Gather rare essences from each region and purify the guardians.', color: '#38bdf8' },
      { speaker: 'Spirit Priest', role: 'Keeper of Clay Village', text: 'Follow the roads east into Whisper Forest first. Your legend begins here.', color: '#4ade80' },
    ],
  },
  malachar_reveal: {
    id: 'malachar_reveal',
    title: 'Chapter IV · Betrayal in Obsidian',
    lines: [
      { speaker: 'Malachar', role: 'The Rift Sovereign', text: 'Foolish mortal. You freed the guardians only to feed their remnants to my Rift Heart.', color: '#c084fc' },
      { speaker: 'Scholar Elara', role: 'Royal Alchemist', text: 'Now we know the truth — Malachar forged the curse himself! Venture north through Frostfall, Thunder Coast, Moonfen, and Skyforge to face him.', color: '#38bdf8' },
    ],
    rewardGold: 150,
  },
  dawnheart_ready: {
    id: 'dawnheart_ready',
    title: 'The Dawnheart Elixir Awakens',
    lines: [
      { speaker: 'Scholar Elara', role: 'Royal Alchemist', text: 'You brewed the Dawnheart Elixir! King Aeron’s fever breaks — and the royal blessing strengthens your blade against Malachar’s shadow!', color: '#f5c15d' },
      { speaker: 'King Aeron', role: 'Monarch of Aetheria', text: 'Take my blessing into The Rift Heart. Reclaim the Crown of the Rift!', color: '#fde68a' },
    ],
    rewardGold: 400,
  },
  ending: {
    id: 'ending',
    title: 'Victory · Crown of the Rift Restored',
    lines: [
      { speaker: 'Malachar', role: 'Defeated Sovereign', text: 'Impossible... the light of Dawnheart... shatters the Rift itself...', color: '#c084fc' },
      { speaker: 'King Aeron', role: 'Monarch of Aetheria', text: 'Aetheria breathes free once more! You are named Champion of the Crown — explore freely, master Boss Rush, or ascend through Reincarnation.', color: '#f5c15d' },
    ],
    rewardGold: 1000,
  },
};

export const CAMPAIGN_QUESTS: QuestDefinition[] = [
  // Ch 1 (Lv 1-2): Clay Village
  { id: 'q_slimes', index: 0, chapter: 1, title: 'Prologue: Clear the meadow slimes', description: 'Slimes spill over the Clay Village bridge.', targetKind: 'slime', targetLabel: 'Green Slimes', required: 4, biome: 'forest', rewardGold: 80, rewardXp: 90, rewardOre: 2, rewardResource: { kind: 'herb', amount: 2 }, targetX: 104 * 16, targetY: 108 * 16 },
  // Ch 2 (Lv 3-6): Whisper Forest / Moss Warden
  { id: 'q_spores', index: 1, chapter: 2, title: 'Harvest Whisper Forest spores', description: 'Elara needs living spores from the canopy.', targetKind: 'spore', targetLabel: 'Forest Spores', required: 4, biome: 'forest', rewardGold: 120, rewardXp: 140, rewardOre: 3, rewardResource: { kind: 'herb', amount: 2 }, targetX: 122 * 16, targetY: 96 * 16 },
  { id: 'q_stalkers', index: 2, chapter: 2, title: 'Drive back Thorn Stalkers', description: 'Corrupted ambushers guard the eastern glade.', targetKind: 'thorn_stalker', targetLabel: 'Thorn Stalkers', required: 4, biome: 'forest', rewardGold: 165, rewardXp: 185, rewardOre: 3, targetX: 136 * 16, targetY: 112 * 16 },
  { id: 'q_golems', index: 3, chapter: 2, title: 'Shatter the Twig Golems', description: 'Clear the protectors of the Forest Arena.', targetKind: 'golem', targetLabel: 'Twig Golems', required: 3, biome: 'forest', rewardGold: 210, rewardXp: 230, rewardOre: 4, targetX: 140 * 16, targetY: 102 * 16 },
  { id: 'q_moss_warden', index: 4, chapter: 2, title: 'Purify the Moss Warden', description: 'Defeat the corrupted forest guardian to unlock Frostfall.', targetKind: 'moss_warden', targetLabel: 'Moss Warden', required: 1, biome: 'forest', rewardGold: 300, rewardXp: 340, rewardOre: 6, rewardResource: { kind: 'herb', amount: 4 }, targetX: 146 * 16, targetY: 104 * 16 },
  // Ch 3 (Lv 7-10): Sunfire Desert / Ember Monarch
  { id: 'q_scorpions', index: 5, chapter: 3, title: 'Hunt Ember Scorpions', description: 'Follow the south road into Sunfire Desert.', targetKind: 'scorpion', targetLabel: 'Ember Scorpions', required: 5, biome: 'desert', rewardGold: 280, rewardXp: 310, rewardOre: 5, rewardResource: { kind: 'crystal', amount: 2 }, targetX: 116 * 16, targetY: 168 * 16 },
  { id: 'q_burrowers', index: 6, chapter: 3, title: 'Slay Sand Burrowers', description: 'Ambush beasts tunnel beneath the golden dunes.', targetKind: 'sand_burrower', targetLabel: 'Sand Burrowers', required: 4, biome: 'desert', rewardGold: 320, rewardXp: 360, rewardOre: 5, targetX: 128 * 16, targetY: 176 * 16 },
  { id: 'q_wraiths', index: 7, chapter: 3, title: 'Banish Flame Wraiths', description: 'Break the fiery seals protecting the monarch.', targetKind: 'wraith', targetLabel: 'Flame Wraiths', required: 4, biome: 'desert', rewardGold: 380, rewardXp: 420, rewardOre: 6, targetX: 146 * 16, targetY: 170 * 16 },
  { id: 'q_ember_monarch', index: 8, chapter: 3, title: 'Defeat the Ember Monarch', description: 'Reclaim the solar crystal fragment.', targetKind: 'ember_monarch', targetLabel: 'Ember Monarch', required: 1, biome: 'desert', rewardGold: 480, rewardXp: 520, rewardOre: 8, rewardResource: { kind: 'crystal', amount: 4 }, targetX: 136 * 16, targetY: 184 * 16 },
  // Ch 4 (Lv 11-14): Obsidian Ruins / Elemental Titan
  { id: 'q_sentinels', index: 9, chapter: 4, title: 'Disable Rune Sentinels', description: 'Ancient constructs guard the ruins entry.', targetKind: 'rune_sentinel', targetLabel: 'Rune Sentinels', required: 4, biome: 'ruins', rewardGold: 450, rewardXp: 500, rewardOre: 7, targetX: 204 * 16, targetY: 170 * 16 },
  { id: 'q_acolytes', index: 10, chapter: 4, title: 'Stop the Void Acolytes', description: 'Malachar’s loyalists chant at the sanctum.', targetKind: 'void_acolyte', targetLabel: 'Void Acolytes', required: 4, biome: 'ruins', rewardGold: 520, rewardXp: 560, rewardOre: 8, rewardResource: { kind: 'aether_core', amount: 1 }, targetX: 214 * 16, targetY: 188 * 16 },
  { id: 'q_titan', index: 11, chapter: 4, title: 'Defeat the Elemental Titan', description: 'Confront the corrupted colossus of Obsidian Ruins.', targetKind: 'titan', targetLabel: 'Elemental Titan', required: 1, biome: 'ruins', rewardGold: 680, rewardXp: 740, rewardOre: 10, rewardResource: { kind: 'crystal', amount: 4 }, targetX: 224 * 16, targetY: 182 * 16 },
  // Ch 5 (Lv 15-18): Frostfall Highlands / Frostbound Colossus
  { id: 'q_frost_wolves', index: 12, chapter: 5, title: 'Cull the Frost Wolves', description: 'Packs prowl the northern highlands.', targetKind: 'frost_wolf', targetLabel: 'Frost Wolves', required: 5, biome: 'frostfall', rewardGold: 620, rewardXp: 680, rewardOre: 8, rewardResource: { kind: 'frost_shard', amount: 3 }, targetX: 48 * 16, targetY: 50 * 16 },
  { id: 'q_snow_brutes', index: 13, chapter: 5, title: 'Topple Snow Brutes', description: 'Heavy frost giants block the summit trail.', targetKind: 'snow_brute', targetLabel: 'Snow Brutes', required: 4, biome: 'frostfall', rewardGold: 700, rewardXp: 760, rewardOre: 9, targetX: 34 * 16, targetY: 38 * 16 },
  { id: 'q_frost_colossus', index: 14, chapter: 5, title: 'Shatter Frostbound Colossus', description: 'Claim the glacial essence of Frostfall.', targetKind: 'frostbound_colossus', targetLabel: 'Frostbound Colossus', required: 1, biome: 'frostfall', rewardGold: 880, rewardXp: 960, rewardOre: 12, rewardResource: { kind: 'frost_shard', amount: 5 }, targetX: 44 * 16, targetY: 30 * 16 },
  // Ch 6 (Lv 19-22): Thunder Coast / Tempest Leviathan
  { id: 'q_crabs', index: 15, chapter: 6, title: 'Clear the Tide Crabs', description: 'Reopen the storm-swept wooden docks.', targetKind: 'tide_crab', targetLabel: 'Tide Crabs', required: 5, biome: 'thunder_coast', rewardGold: 780, rewardXp: 850, rewardOre: 10, targetX: 118 * 16, targetY: 46 * 16 },
  { id: 'q_harpies', index: 16, chapter: 6, title: 'Ground the Storm Harpies', description: 'Winged shrieks herald the Leviathan.', targetKind: 'storm_harpy', targetLabel: 'Storm Harpies', required: 4, biome: 'thunder_coast', rewardGold: 860, rewardXp: 920, rewardOre: 11, targetX: 142 * 16, targetY: 42 * 16 },
  { id: 'q_leviathan', index: 17, chapter: 6, title: 'Vanquish Tempest Leviathan', description: 'Calm the raging coast and unlock Skyforge.', targetKind: 'tempest_leviathan', targetLabel: 'Tempest Leviathan', required: 1, biome: 'thunder_coast', rewardGold: 1080, rewardXp: 1180, rewardOre: 14, rewardResource: { kind: 'crystal', amount: 4 }, targetX: 132 * 16, targetY: 32 * 16 },
  // Ch 7 (Lv 23-26): Moonfen Marsh / Mire Matriarch
  { id: 'q_bog_slimes', index: 18, chapter: 7, title: 'Purge Bog Slimes', description: 'Gather rare Moonfen ingredients.', targetKind: 'bog_slime', targetLabel: 'Bog Slimes', required: 5, biome: 'moonfen', rewardGold: 920, rewardXp: 1000, rewardOre: 11, rewardResource: { kind: 'moon_spore', amount: 3 }, targetX: 52 * 16, targetY: 166 * 16 },
  { id: 'q_witches', index: 19, chapter: 7, title: 'Silence Lantern Witches', description: 'Their hex lanterns veil the swamp.', targetKind: 'lantern_witch', targetLabel: 'Lantern Witches', required: 4, biome: 'moonfen', rewardGold: 1020, rewardXp: 1120, rewardOre: 12, rewardResource: { kind: 'moon_spore', amount: 2 }, targetX: 34 * 16, targetY: 176 * 16 },
  { id: 'q_matriarch', index: 20, chapter: 7, title: 'Defeat the Mire Matriarch', description: 'Secure the last organic catalyst for Dawnheart.', targetKind: 'mire_matriarch', targetLabel: 'Mire Matriarch', required: 1, biome: 'moonfen', rewardGold: 1280, rewardXp: 1380, rewardOre: 16, rewardResource: { kind: 'moon_spore', amount: 5 }, targetX: 42 * 16, targetY: 184 * 16 },
  // Ch 8 (Lv 27-30): Skyforge Citadel / Skyforge Wyrm
  { id: 'q_gearlings', index: 21, chapter: 8, title: 'Reclaim Skyforge Bridges', description: 'Rogue automatons guard the brass citadel.', targetKind: 'gearling', targetLabel: 'Gearlings', required: 5, biome: 'skyforge', rewardGold: 1180, rewardXp: 1280, rewardOre: 14, rewardResource: { kind: 'aether_core', amount: 2 }, targetX: 202 * 16, targetY: 48 * 16 },
  { id: 'q_drakes', index: 22, chapter: 8, title: 'Slay Magma Drakes', description: 'Clear the furnace towers of the Wyrm.', targetKind: 'magma_drake', targetLabel: 'Magma Drakes', required: 4, biome: 'skyforge', rewardGold: 1340, rewardXp: 1440, rewardOre: 15, targetX: 230 * 16, targetY: 46 * 16 },
  { id: 'q_wyrm', index: 23, chapter: 8, title: 'Tame the Skyforge Wyrm', description: 'Open the gates to The Rift Heart.', targetKind: 'skyforge_wyrm', targetLabel: 'Skyforge Wyrm', required: 1, biome: 'skyforge', rewardGold: 1620, rewardXp: 1750, rewardOre: 18, rewardResource: { kind: 'aether_core', amount: 4 }, targetX: 222 * 16, targetY: 32 * 16 },
  // Ch 9 (Lv 31-35): The Rift Heart / Malachar
  { id: 'q_knights', index: 24, chapter: 9, title: 'Break the Corrupted Knights', description: 'Malachar’s vanguard blocks the royal throne.', targetKind: 'corrupted_knight', targetLabel: 'Corrupted Knights', required: 4, biome: 'rift_heart', rewardGold: 1550, rewardXp: 1680, rewardOre: 18, rewardResource: { kind: 'aether_core', amount: 3 }, targetX: 206 * 16, targetY: 108 * 16 },
  { id: 'q_malachar', index: 25, chapter: 9, title: 'Defeat Malachar, Rift Sovereign', description: 'End the Rift spell and save King Aeron!', targetKind: 'malachar', targetLabel: 'Malachar', required: 1, biome: 'rift_heart', rewardGold: 3000, rewardXp: 3200, rewardOre: 30, targetX: 224 * 16, targetY: 108 * 16 },
];

export const SIDE_QUESTS: QuestDefinition[] = [
  { id: 'sq_raiders', index: 100, isSideQuest: true, title: 'Side: Clear Dune Raiders', targetKind: 'dune_raider', targetLabel: 'Dune Raiders', required: 4, biome: 'desert', rewardGold: 260, rewardXp: 240, rewardOre: 5, targetX: 146 * 16, targetY: 160 * 16 },
  { id: 'sq_crawlers', index: 101, isSideQuest: true, title: 'Side: Smash Crystal Crawlers', targetKind: 'crystal_crawler', targetLabel: 'Crystal Crawlers', required: 4, biome: 'ruins', rewardGold: 380, rewardXp: 360, rewardOre: 7, targetX: 204 * 16, targetY: 192 * 16 },
  { id: 'sq_wisps', index: 102, isSideQuest: true, title: 'Side: Disperse Frost Wisps', targetKind: 'frost_wisp', targetLabel: 'Frost Wisps', required: 4, biome: 'frostfall', rewardGold: 520, rewardXp: 480, rewardOre: 8, targetX: 26 * 16, targetY: 48 * 16 },
  { id: 'sq_archers', index: 103, isSideQuest: true, title: 'Side: Disarm Aether Archers', targetKind: 'aether_archer', targetLabel: 'Aether Archers', required: 4, biome: 'skyforge', rewardGold: 920, rewardXp: 840, rewardOre: 12, targetX: 214 * 16, targetY: 22 * 16 },
];

export function getRegionAtTile(tx: number, ty: number): BiomeId {
  const gx = Math.max(0, Math.min(2, Math.floor(tx / REGION_COLS)));
  const gy = Math.max(0, Math.min(2, Math.floor(ty / REGION_ROWS)));
  const found = REGION_LIST.find((r) => r.gridX === gx && r.gridY === gy);
  return found ? found.id : 'village';
}

export function getMinRarityForBoss(boss: EnemyKind): GearRarity {
  if (boss === 'malachar' || boss === 'skyforge_wyrm') return 'mythic';
  if (boss === 'mire_matriarch' || boss === 'tempest_leviathan' || boss === 'frostbound_colossus' || boss === 'titan') return 'epic';
  return 'rare';
}
