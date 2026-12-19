export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type HeroClass = 'warrior' | 'mage' | 'rogue';

export type OutfitId = 'classic' | 'crimson' | 'azure' | 'ascendant';

export type BiomeId =
  | 'village'
  | 'forest'
  | 'desert'
  | 'ruins'
  | 'frostfall'
  | 'thunder_coast'
  | 'moonfen'
  | 'skyforge'
  | 'rift_heart';

export type EnemyKind =
  // Existing 8 (preserved)
  | 'slime'
  | 'spore'
  | 'golem'
  | 'scorpion'
  | 'wraith'
  | 'titan'
  | 'moss_warden'
  | 'ember_monarch'
  // 21 New Monsters
  | 'thorn_stalker'
  | 'sand_burrower'
  | 'dune_raider'
  | 'rune_sentinel'
  | 'crystal_crawler'
  | 'void_acolyte'
  | 'frost_wolf'
  | 'snow_brute'
  | 'frost_wisp'
  | 'tide_crab'
  | 'storm_harpy'
  | 'sea_raider'
  | 'bog_slime'
  | 'lantern_witch'
  | 'mire_leech'
  | 'gearling'
  | 'magma_drake'
  | 'aether_archer'
  | 'rift_echo'
  | 'corrupted_knight'
  | 'void_priest'
  // 5 New Bosses
  | 'frostbound_colossus'
  | 'tempest_leviathan'
  | 'mire_matriarch'
  | 'skyforge_wyrm'
  | 'malachar';

export type StatusEffectId = 'fire' | 'ice' | 'poison' | 'lightning' | 'root' | 'shadow';

export interface StatusTimers {
  fire: number;
  ice: number;
  poison: number;
  lightning: number;
  root: number;
  shadow: number;
}

export type GearRarity = 'common' | 'rare' | 'epic' | 'mythic';

export type GearSlot = 'weapon' | 'armor' | 'ring';

export interface GearItem {
  id: string;
  name: string;
  slot: GearSlot;
  rarity: GearRarity;
  level: number;
  atk: number;
  hp: number;
  def: number;
  mp: number;
  critPct: number;
  element?: StatusEffectId;
  isRelic?: boolean;
  relicEffect?: string;
}

export interface EquippedGear {
  weapon: GearItem | null;
  armor: GearItem | null;
  ring: GearItem | null;
}

export type DungeonMode = 'rift' | 'boss_rush' | 'survival' | 'hidden';

export interface DungeonFloorConfig {
  floor: number;
  name: string;
  biome: BiomeId;
  enemyCount: number;
  enemyKinds: EnemyKind[];
  bossKind: EnemyKind;
  bossName: string;
  minRarity: GearRarity;
  rewardGold: number;
  rewardOre: number;
  rewardXp: number;
}

export type EnemyPolicy =
  | 'hopper'
  | 'kiter'
  | 'charger'
  | 'flanker'
  | 'caster'
  | 'burrower'
  | 'archer'
  | 'leech'
  | 'harpy'
  | 'turret'
  | 'boss';

export type SkillSlot = 0 | 1 | 2;

export interface SkillDefinition {
  id: string;
  name: string;
  role: string;
  keyLabel: string;
  cooldown: number;
  mpCost: number;
  color: string;
  damageMultiplier: number;
  range: number;
  status?: StatusEffectId;
  icon: 'whirlwind' | 'dash' | 'slam' | 'fireball' | 'frost' | 'thunder' | 'shadow' | 'fan' | 'venom';
}

export interface SkillNodeDef {
  id: string;
  heroClass: HeroClass;
  name: string;
  description: string;
  maxRank: number;
  bonusPerRank: string;
  statKey: 'atkPct' | 'hpPct' | 'critPct' | 'cdrPct' | 'lifestealPct' | 'statusPowerPct';
  amountPerRank: number;
}

export interface ClassDefinition {
  id: HeroClass;
  name: string;
  role: string;
  accent: string;
  baseHp: number;
  baseMp: number;
  baseAtk: number;
  baseDef: number;
  speed: number;
  attackRange: number;
  attackCooldown: number;
  critChance: number;
  skills: [SkillDefinition, SkillDefinition, SkillDefinition];
}

export interface OutfitDefinition {
  id: OutfitId;
  name: string;
  costGold: number;
  requiredRebirths: number;
  primary: string;
  secondary: string;
  trim: string;
  atkBonusPct: number;
  hpBonusPct: number;
}

export interface GearState {
  weaponTier: number;
  armorTier: number;
  ringTier: number;
}

export type ResourceKind = 'herb' | 'crystal' | 'frost_shard' | 'moon_spore' | 'aether_core';

export type ResourceBag = Record<ResourceKind, number>;

export type CompanionId = 'ember_fox' | 'frost_owl' | 'sylph_wisp' | 'aether_drake';

export interface CompanionDef {
  id: CompanionId;
  name: string;
  role: string;
  color: string;
  accent: string;
  costGold: number;
  unlockBoss?: EnemyKind;
  attackElement: StatusEffectId;
  atkMult: number;
  healPct?: number;
}

export interface RecipeDef {
  id: string;
  name: string;
  description: string;
  category: 'elixir' | 'weapon' | 'armor' | 'ring' | 'potion';
  costGold: number;
  costOre: number;
  costResources: Partial<ResourceBag>;
  resultSlot?: GearSlot;
  resultRarity?: GearRarity;
  resultLevel?: number;
  resultElement?: StatusEffectId;
  resultPotions?: { kind: 'hp' | 'mp'; count: number };
  isDawnheartElixir?: boolean;
}

export interface BossRelicDef {
  id: string;
  bossKind: EnemyKind;
  name: string;
  slot: GearSlot;
  element: StatusEffectId;
  effectText: string;
  atk: number;
  hp: number;
  def: number;
  mp: number;
  critPct: number;
}

export type WeatherKind = 'none' | 'leaves' | 'sand' | 'ash' | 'snow' | 'rain' | 'mist' | 'embers' | 'void';

export interface RegionDefinition {
  id: BiomeId;
  name: string;
  subtitle: string;
  levelRange: [number, number];
  gridX: number; // 0, 1, 2
  gridY: number; // 0, 1, 2
  bossKind?: EnemyKind;
  bossName?: string;
  bossArenaTx: number;
  bossArenaTy: number;
  shrineTx: number;
  shrineTy: number;
  weather: WeatherKind;
  unlockBoss?: EnemyKind;
  ambientColor: string;
  mapColor: string;
}

export interface DialogueLine {
  speaker: string;
  role: string;
  text: string;
  color: string;
}

export interface StoryCutscene {
  id: string;
  title: string;
  lines: DialogueLine[];
  rewardGold?: number;
  rewardText?: string;
}

export interface QuestDefinition {
  id: string;
  index: number;
  title: string;
  description?: string;
  chapter?: number;
  targetKind: EnemyKind;
  targetLabel: string;
  required: number;
  biome: BiomeId;
  rewardGold: number;
  rewardXp: number;
  rewardOre: number;
  rewardResource?: { kind: ResourceKind; amount: number };
  targetX: number;
  targetY: number;
  isSideQuest?: boolean;
}

export interface WorldEventState {
  active: boolean;
  title: string;
  biome: BiomeId;
  x: number;
  y: number;
  remaining: number;
  timer: number;
  rewardGold: number;
}

export interface SaveData {
  saveVersion?: number;
  heroClass: HeroClass;
  outfit: OutfitId;
  unlockedOutfits: OutfitId[];
  level: number;
  xp: number;
  rebirths: number;
  gold: number;
  ore: number;
  hpPotions: number;
  mpPotions: number;
  gear: GearState;
  equipped: EquippedGear;
  inventory: GearItem[];
  questIndex: number;
  questProgress: number;
  kills: number;
  bossDefeats: number;
  highestDungeonFloor: number;
  bestScore: number;
  score: number;
  autoHunt: boolean;
  muted: boolean;
  musicMuted: boolean;
  // Expansion v2 fields (optional for migration safety)
  unlockedRegions?: BiomeId[];
  fogChunks?: string[];
  discoveredWaypoints?: BiomeId[];
  completedSideQuests?: string[];
  skillPoints?: number;
  skillRanks?: Record<string, number>;
  resources?: ResourceBag;
  activeCompanion?: CompanionId | null;
  unlockedCompanions?: CompanionId[];
  bossRelics?: string[];
  defeatedBosses?: EnemyKind[];
  dawnheartCrafted?: boolean;
  storyComplete?: boolean;
  seenCutscenes?: string[];
  bestSurvivalWave?: number;
  bossRushBest?: number;
  chestsOpened?: string[];
}

export interface Entity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface PlayerState extends Entity {
  heroClass: HeroClass;
  outfit: OutfitId;
  hp: number;
  maxHp: number;
  ghostHp: number;
  mp: number;
  maxMp: number;
  facingX: number;
  facingY: number;
  walkDist: number;
  scaleX: number;
  scaleY: number;
  attackTimer: number;
  attackAnim: number;
  attackCombo: number;
  comboWindow: number;
  attackAngle: number;
  hitFlash: number;
  invulnTimer: number;
  dashTimer: number;
  dashVx: number;
  dashVy: number;
  dodgeCooldown: number;
  skillCooldowns: [number, number, number];
  potionCooldown: number;
  whirlwindTimer: number;
  venomTimer: number;
  auraTimer: number;
  statuses: StatusTimers;
}

export interface EnemyState extends Entity {
  kind: EnemyKind;
  policy: EnemyPolicy;
  biome: BiomeId;
  name: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  xpReward: number;
  goldReward: number;
  oreChance: number;
  spawnX: number;
  spawnY: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'recover' | 'ko';
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  slowTimer: number;
  poisonTimer: number;
  poisonTick: number;
  statuses: StatusTimers;
  statusTick: number;
  burrowed: boolean;
  vulnerableTimer: number;
  walkDist: number;
  scaleX: number;
  scaleY: number;
  targetX: number;
  targetY: number;
  chargeDx: number;
  chargeDy: number;
  strafeDir: number;
  koTimer: number;
  phase: number;
  phaseTransitionShown: number;
  attackPatternIdx: number;
  hasToken: boolean;
  isBoss: boolean;
}

export interface AllyNpc {
  id: number;
  name: string;
  heroClass: HeroClass;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  facingX: number;
  walkDist: number;
  attackTimer: number;
  attackAnim: number;
  targetEnemyId: number | null;
}

export interface VillageNpc {
  id: string;
  role: 'priest' | 'blacksmith' | 'merchant' | 'scholar' | 'scout' | 'king';
  name: string;
  x: number;
  y: number;
  label: string;
  region?: BiomeId;
  dialogueId?: string;
}

export interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
  style: 'bolt' | 'fireball' | 'knife' | 'spore' | 'crystal' | 'ice' | 'lightning' | 'shadow' | 'gear' | 'venom';
  pierce: number;
  explodeRadius: number;
  crit: boolean;
  status?: StatusEffectId;
  hitIds: number[];
}

export interface HazardRing {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  radius: number;
  timer: number;
  duration: number;
  damage: number;
  color: string;
  kind: 'flame' | 'frost' | 'slam' | 'lightning' | 'venom' | 'boss_slam' | 'root' | 'shadow' | 'tidal';
  status?: StatusEffectId;
  triggered: boolean;
}

export interface LootDrop {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vz: number;
  kind: 'gold' | 'ore' | 'hp_potion' | 'mp_potion' | 'gear_item' | 'resource';
  amount: number;
  item?: GearItem;
  resourceKind?: ResourceKind;
  life: number;
  bobOffset: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface SlashEffect {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  radius: number;
  arc: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'slash' | 'ring' | 'lightning' | 'burst';
}

export interface ResourceNode {
  id: string;
  kind: ResourceKind;
  x: number;
  y: number;
  respawnTimer: number;
  region: BiomeId;
}

export interface TreasureChest {
  id: string;
  x: number;
  y: number;
  region: BiomeId;
  tier: number;
  opened: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  heroClass: HeroClass;
  outfit: OutfitId;
  unlockedOutfits: OutfitId[];
  level: number;
  xp: number;
  xpNext: number;
  rebirths: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  mp: number;
  maxMp: number;
  gold: number;
  ore: number;
  hpPotions: number;
  mpPotions: number;
  gear: GearState;
  equipped: EquippedGear;
  inventory: GearItem[];
  atk: number;
  def: number;
  critChance: number;
  score: number;
  bestScore: number;
  kills: number;
  bossDefeats: number;
  highestDungeonFloor: number;
  inDungeon: boolean;
  dungeonMode: DungeonMode;
  dungeonFloor: number;
  dungeonWaveLeft: number;
  dungeonBossSpawned: boolean;
  survivalWave: number;
  bestSurvivalWave: number;
  bossRushIndex: number;
  bossRushBest: number;
  biome: BiomeId;
  biomeName: string;
  quest: QuestDefinition;
  questProgress: number;
  questComplete: boolean;
  questChapter: number;
  skillCooldowns: [number, number, number];
  skillMaxCooldowns: [number, number, number];
  dodgeCooldown: number;
  comboCount: number;
  autoHunt: boolean;
  muted: boolean;
  musicMuted: boolean;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  bossVulnerable: boolean;
  nearNpc: VillageNpc['role'] | 'shrine' | 'portal' | 'chest' | 'resource' | 'waystone' | 'hidden_portal' | null;
  nearPromptLabel: string | null;
  canReincarnate: boolean;
  bannerText: string | null;
  // Expansion v2 snapshots
  playerX: number;
  playerY: number;
  timeOfDay: number; // 0..1 (0.25 noon, 0.75 midnight)
  weather: WeatherKind;
  unlockedRegions: BiomeId[];
  discoveredWaypoints: BiomeId[];
  fogChunks: string[];
  skillPoints: number;
  skillRanks: Record<string, number>;
  resources: ResourceBag;
  activeCompanion: CompanionId | null;
  unlockedCompanions: CompanionId[];
  bossRelics: string[];
  defeatedBosses: EnemyKind[];
  dawnheartCrafted: boolean;
  storyComplete: boolean;
  activeCutscene: StoryCutscene | null;
  worldEvent: WorldEventState | null;
  lastRunDefeatInfo: {
    level: number;
    score: number;
    bestScore: number;
    kills: number;
    questTitle: string;
    bossHpPct: number | null;
  } | null;
}

export type DrawerTab =
  | 'none'
  | 'bag'
  | 'gear'
  | 'craft'
  | 'skills'
  | 'companion'
  | 'dungeon'
  | 'quest'
  | 'hero';
