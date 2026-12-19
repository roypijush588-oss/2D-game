export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type HeroClass = 'warrior' | 'mage' | 'rogue';

export type OutfitId = 'classic' | 'crimson' | 'azure' | 'ascendant';

export type BiomeId = 'village' | 'forest' | 'desert' | 'ruins';

export type EnemyKind =
  | 'slime'
  | 'spore'
  | 'golem'
  | 'scorpion'
  | 'wraith'
  | 'titan'
  | 'moss_warden'
  | 'ember_monarch';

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
}

export interface EquippedGear {
  weapon: GearItem | null;
  armor: GearItem | null;
  ring: GearItem | null;
}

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
  icon: 'whirlwind' | 'dash' | 'slam' | 'fireball' | 'frost' | 'thunder' | 'shadow' | 'fan' | 'venom';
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

export interface QuestDefinition {
  id: string;
  index: number;
  title: string;
  targetKind: EnemyKind;
  targetLabel: string;
  required: number;
  biome: BiomeId;
  rewardGold: number;
  rewardXp: number;
  rewardOre: number;
  targetX: number;
  targetY: number;
}

export interface SaveData {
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
  attackAngle: number;
  hitFlash: number;
  invulnTimer: number;
  dashTimer: number;
  dashVx: number;
  dashVy: number;
  skillCooldowns: [number, number, number];
  potionCooldown: number;
  whirlwindTimer: number;
  venomTimer: number;
  auraTimer: number;
}

export interface EnemyState extends Entity {
  kind: EnemyKind;
  policy: EnemyPolicy;
  biome: BiomeId;
  name: string;
  hp: number;
  maxHp: number;
  atk: number;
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
  role: 'priest' | 'blacksmith' | 'merchant';
  name: string;
  x: number;
  y: number;
  label: string;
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
  style: 'bolt' | 'fireball' | 'knife' | 'spore' | 'crystal';
  pierce: number;
  explodeRadius: number;
  crit: boolean;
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
  kind: 'flame' | 'frost' | 'slam' | 'lightning' | 'venom' | 'boss_slam';
  triggered: boolean;
}

export interface LootDrop {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vz: number;
  kind: 'gold' | 'ore' | 'hp_potion' | 'mp_potion' | 'gear_item';
  amount: number;
  item?: GearItem;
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
  dungeonFloor: number;
  dungeonWaveLeft: number;
  dungeonBossSpawned: boolean;
  biome: BiomeId;
  biomeName: string;
  quest: QuestDefinition;
  questProgress: number;
  questComplete: boolean;
  skillCooldowns: [number, number, number];
  skillMaxCooldowns: [number, number, number];
  autoHunt: boolean;
  muted: boolean;
  musicMuted: boolean;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  nearNpc: VillageNpc['role'] | 'shrine' | 'portal' | null;
  canReincarnate: boolean;
  bannerText: string | null;
  lastRunDefeatInfo: {
    level: number;
    score: number;
    bestScore: number;
    kills: number;
    questTitle: string;
    bossHpPct: number | null;
  } | null;
}

export type DrawerTab = 'none' | 'gear' | 'bag' | 'dungeon' | 'quest' | 'hero';
