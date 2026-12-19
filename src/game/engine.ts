import { audio } from './audio';
import {
  BOSS_ORDER,
  BOSS_RELICS,
  CHUNK_TILES,
  COMPANIONS,
  CRAFTING_RECIPES,
  EMPTY_RESOURCES,
  getMinRarityForBoss,
  REGION_DEFS,
  REGION_LIST,
  RESOURCE_COLORS,
  RESOURCE_LABELS,
  SIDE_QUESTS,
  SKILL_TREES,
  STATUS_COLORS,
  STORY_CUTSCENES,
} from './content';
import {
  applyLevelUps,
  BIOME_NAMES,
  calculateDamage,
  canReincarnate,
  CANVAS_H,
  CANVAS_W,
  clamp,
  CLASS_DEFS,
  computeHeroStats,
  createDefaultSave,
  distSq,
  DODGE_COOLDOWN,
  ENEMY_CONFIGS,
  getBiomeAt,
  getBossRushOrder,
  getCurrentQuest,
  getDungeonFloorConfig,
  getSalvageValue,
  getUpgradeCost,
  HP_POTION_COST,
  HP_POTION_HEAL_PCT,
  MAP_COLS,
  MAP_ROWS,
  MP_POTION_COST,
  MP_POTION_RESTORE_PCT,
  OUTFIT_DEFS,
  QUEST_CHAIN,
  RARITY_COLORS,
  RARITY_LABELS,
  rollEquipmentDrop,
  TILE_SIZE,
  WORLD_H,
  WORLD_W,
  xpForLevel,
} from './rules';
import { drawHeroSprite, drawNpcSprite, drawPropSprite } from './sprites';
import {
  drawAnyEnemySprite,
  drawCompanionSprite,
  drawExtendedNpcSprite,
  drawExtendedPropSprite,
  drawResourceNode,
  drawTreasureChest,
} from './spritesExtended';
import { clearSave, loadSave, loadSaveAsync, writeSave } from './storage';
import type {
  AllyNpc,
  BiomeId,
  CompanionId,
  DungeonMode,
  EnemyKind,
  EnemyState,
  FloatingText,
  GamePhase,
  GearItem,
  GearRarity,
  GearState,
  HazardRing,
  HeroClass,
  HudSnapshot,
  LootDrop,
  OutfitId,
  Particle,
  PlayerState,
  Projectile,
  ResourceKind,
  SaveData,
  SkillSlot,
  SlashEffect,
  StatusEffectId,
  StatusTimers,
  StoryCutscene,
  WorldEventState,
} from './types';
import { buildChunkedWorld, type ChunkWorldData } from './worldChunks';

const PARTICLE_CAP = 140;
const PROJECTILE_CAP = 64;
const HAZARD_CAP = 24;
const TEXT_CAP = 44;
const SLASH_CAP = 28;
const LOOT_CAP = 56;
const MAX_ATTACK_TOKENS = 3;
const DUNGEON_W = 420;
const DUNGEON_H = 260;

const emptyStatuses = (): StatusTimers => ({
  fire: 0,
  ice: 0,
  poison: 0,
  lightning: 0,
  root: 0,
  shadow: 0,
});

export class ElementalEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private world: ChunkWorldData;
  private save: SaveData;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private phase: GamePhase = 'title';
  private rafId: number | null = null;
  private lastFrameTime = 0;
  private simTime = 0;
  private hitstop = 0;
  private trauma = 0;
  private hudEmitTimer = 0;
  private minimapTimer = 0;
  private saveDirty = false;
  private saveTimer = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private defeatDelayTimer = 0;
  private ambientLeafTimer = 0;
  private shrineHealTimer = 0;
  private questWalkTarget: { x: number; y: number } | null = null;
  private nextEntityId = 1;
  private lastRunDefeatInfo: HudSnapshot['lastRunDefeatInfo'] = null;

  // Expansion v2 runtime state
  private timeOfDay = 0.28; // starts bright mid-morning
  private activeCutscene: StoryCutscene | null = null;
  private worldEvent: WorldEventState | null = null;
  private worldEventCooldown = 48;
  private sideQuestProgress: Record<string, number> = {};
  private companionState = { x: 0, y: 0, facingX: 1, attackTimer: 0, healTimer: 0 };
  private fogSet = new Set<string>();
  private openedChestSet = new Set<string>();
  private hiddenDungeonRegion: BiomeId | null = null;
  private survivalWave = 0;
  private bossRushIndex = 0;
  private dungeonMode: DungeonMode = 'rift';

  // Rift Dungeon state
  private inDungeon = false;
  private dungeonFloor = 1;
  private dungeonBossSpawned = false;
  private dungeonClearedTimer = 0;
  private savedWorldEnemies: EnemyState[] = [];
  private savedWorldPos = { x: 0, y: 0 };

  // Drag-to-aim preview state
  private aimPreview = { active: false, angle: 0, range: 60, color: '#f5c15d', canceled: false };

  private camX = 0;
  private camY = 0;
  private player: PlayerState;
  private playerMoving = false;
  private enemies: EnemyState[] = [];
  private allies: AllyNpc[] = [];
  private particles: Particle[] = [];
  private projectiles: Projectile[] = [];
  private hazards: HazardRing[] = [];
  private texts: FloatingText[] = [];
  private slashes: SlashEffect[] = [];
  private loots: LootDrop[] = [];

  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private attackHeld = false;
  private attackBuffer = 0;
  private respawnQueue: Array<{ kind: EnemyKind; x: number; y: number; timer: number }> = [];
  private drawables: Array<{ y: number; draw: () => void }> = [];

  private handleKeyDown = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key) || e.code === 'Space') {
      e.preventDefault();
    }
    const code = e.code;
    if (!this.keys.has(code)) this.justPressed.add(code);
    this.keys.add(code);

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startGame();
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing') this.pauseGame();
      else if (this.phase === 'paused') this.resumeGame();
      return;
    }
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (this.phase !== 'playing') return;

    audio.unlock();
    if (code === 'Space' || code === 'KeyJ') this.attackBuffer = 0.14;
    else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyC') this.dodge();
    else if (code === 'Digit1' || code === 'KeyQ') this.useSkill(0);
    else if (code === 'Digit2' || code === 'KeyE') this.useSkill(1);
    else if (code === 'Digit3' || code === 'KeyR') this.useSkill(2);
    else if (code === 'KeyH') this.usePotion('hp');
    else if (code === 'KeyG') this.usePotion('mp');
    else if (code === 'KeyF') this.toggleAutoHunt();
    else if (code === 'KeyT') this.interactNearby();
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleBlur = () => {
    this.keys.clear();
    this.justPressed.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.attackHeld = false;
    this.aimPreview.active = false;
  };

  private handleVisibility = () => {
    if (document.hidden) {
      this.handleBlur();
      if (this.saveDirty) {
        writeSave(this.save);
        this.saveDirty = false;
      }
    }
  };

  private handlePageHide = () => {
    this.handleBlur();
    if (this.saveDirty) {
      writeSave(this.save);
      this.saveDirty = false;
    }
  };

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    this.canvas.width = CANVAS_W;
    this.canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not initialize 2D context');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;

    this.onHudUpdate = onHudUpdate;
    this.save = loadSave();
    audio.setMuted(this.save.muted);
    audio.setMusicMuted(this.save.musicMuted);

    this.world = buildChunkedWorld();
    this.ensureSaveV2Defaults();
    this.syncSetsFromSave();

    for (let i = 0; i < PARTICLE_CAP; i++) {
      this.particles.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 2, color: '#fff', life: 0, maxLife: 1, gravity: 180 });
    }
    for (let i = 0; i < PROJECTILE_CAP; i++) {
      this.projectiles.push({
        active: false, fromPlayer: true, x: 0, y: 0, vx: 0, vy: 0, radius: 4, damage: 10,
        life: 0, maxLife: 1, color: '#fff', style: 'bolt', pierce: 0, explodeRadius: 0, crit: false, hitIds: [],
      });
    }
    for (let i = 0; i < HAZARD_CAP; i++) {
      this.hazards.push({ active: false, fromPlayer: false, x: 0, y: 0, radius: 24, timer: 0, duration: 0.7, damage: 15, color: '#ef4444', kind: 'flame', triggered: false });
    }
    for (let i = 0; i < TEXT_CAP; i++) {
      this.texts.push({ active: false, x: 0, y: 0, vy: -24, text: '', color: '#fff', life: 0, maxLife: 0.8, scale: 1 });
    }
    for (let i = 0; i < SLASH_CAP; i++) {
      this.slashes.push({ active: false, x: 0, y: 0, angle: 0, radius: 24, arc: Math.PI * 0.7, life: 0, maxLife: 0.2, color: '#fff', kind: 'slash' });
    }
    for (let i = 0; i < LOOT_CAP; i++) {
      this.loots.push({ active: false, x: 0, y: 0, z: 0, vz: 0, kind: 'gold', amount: 10, life: 0, bobOffset: 0 });
    }

    this.player = this.createPlayerFromSave();
    this.companionState.x = this.player.x - 16;
    this.companionState.y = this.player.y + 4;
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.revealFogAt(this.player.x, this.player.y);
    this.seedAllies();
    this.seedMonsters();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.phase = 'playing';
      document.body.dataset.state = 'playing';
    } else {
      this.phase = 'title';
      document.body.dataset.state = 'title';
    }

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('pagehide', this.handlePageHide);
    document.addEventListener('visibilitychange', this.handleVisibility);

    this.emitHud();
    this.startLoop();

    // Hydrate from IndexedDB asynchronously (handles browsers that cleared localStorage)
    void loadSaveAsync().then((idbSave) => {
      if (!idbSave || this.rafId === null) return;
      const currentProgress = this.save.level * 10000 + this.save.rebirths * 1000000 + this.save.kills * 10 + this.save.gold;
      const loadedProgress = idbSave.level * 10000 + idbSave.rebirths * 1000000 + idbSave.kills * 10 + idbSave.gold;
      if (loadedProgress > currentProgress) {
        this.save = idbSave;
        this.ensureSaveV2Defaults();
        this.syncSetsFromSave();
        audio.setMuted(this.save.muted);
        audio.setMusicMuted(this.save.musicMuted);
        const stats = this.getStats();
        this.player.maxHp = stats.maxHp;
        this.player.maxMp = stats.maxMp;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp);
        this.player.mp = Math.min(this.player.maxMp, this.player.mp);
        this.emitHud();
      }
    });
  }

  private ensureSaveV2Defaults(): void {
    this.save.saveVersion = 2;
    if (!this.save.unlockedRegions || this.save.unlockedRegions.length === 0) {
      this.save.unlockedRegions = ['village', 'forest', 'desert', 'ruins'];
    }
    if (!this.save.fogChunks) this.save.fogChunks = ['1,3', '2,3'];
    if (!this.save.discoveredWaypoints || this.save.discoveredWaypoints.length === 0) {
      this.save.discoveredWaypoints = ['village'];
    }
    if (!this.save.completedSideQuests) this.save.completedSideQuests = [];
    if (this.save.skillPoints === undefined) this.save.skillPoints = Math.max(1, this.save.level);
    if (!this.save.skillRanks) this.save.skillRanks = {};
    if (!this.save.resources) this.save.resources = { ...EMPTY_RESOURCES };
    if (this.save.activeCompanion === undefined) this.save.activeCompanion = null;
    if (!this.save.unlockedCompanions) this.save.unlockedCompanions = [];
    if (!this.save.bossRelics) this.save.bossRelics = [];
    if (!this.save.defeatedBosses) this.save.defeatedBosses = [];
    if (!this.save.seenCutscenes) this.save.seenCutscenes = [];
    if (!this.save.chestsOpened) this.save.chestsOpened = [];
    if (this.save.bestSurvivalWave === undefined) this.save.bestSurvivalWave = 0;
    if (this.save.bossRushBest === undefined) this.save.bossRushBest = 0;
  }

  private syncSetsFromSave(): void {
    this.fogSet = new Set(this.save.fogChunks ?? []);
    this.openedChestSet = new Set(this.save.chestsOpened ?? []);
    for (const c of this.world.chests) {
      c.opened = this.openedChestSet.has(c.id);
    }
  }

  public setMinimapCanvas(el: HTMLCanvasElement | null): void {
    this.minimapCanvas = el;
    if (el) {
      el.width = MAP_COLS;
      el.height = MAP_ROWS;
      this.renderMinimap();
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    audio.setMusicTrack('none');
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('pagehide', this.handlePageHide);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    if (this.saveDirty) writeSave(this.save);
  }

  private getStats() {
    return computeHeroStats(
      this.save.heroClass,
      this.save.level,
      this.save.gear,
      this.save.rebirths,
      this.save.outfit,
      this.save.equipped,
      this.save.skillRanks,
      Boolean(this.save.dawnheartCrafted)
    );
  }

  private createPlayerFromSave(): PlayerState {
    const stats = this.getStats();
    return {
      id: 0,
      x: this.world.spawnPos.x,
      y: this.world.spawnPos.y,
      vx: 0,
      vy: 0,
      radius: 6,
      heroClass: this.save.heroClass,
      outfit: this.save.outfit,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      ghostHp: stats.maxHp,
      mp: stats.maxMp,
      maxMp: stats.maxMp,
      facingX: 1,
      facingY: 0,
      walkDist: 0,
      scaleX: 1,
      scaleY: 1,
      attackTimer: 0,
      attackAnim: 0,
      attackCombo: 0,
      comboWindow: 0,
      attackAngle: 0,
      hitFlash: 0,
      invulnTimer: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      dodgeCooldown: 0,
      skillCooldowns: [0, 0, 0],
      potionCooldown: 0,
      whirlwindTimer: 0,
      venomTimer: 0,
      auraTimer: 0,
      statuses: emptyStatuses(),
    };
  }

  private syncPlayerStats(healDelta = false): void {
    const stats = this.getStats();
    const hpDiff = stats.maxHp - this.player.maxHp;
    const mpDiff = stats.maxMp - this.player.maxMp;
    this.player.heroClass = this.save.heroClass;
    this.player.outfit = this.save.outfit;
    this.player.maxHp = stats.maxHp;
    this.player.maxMp = stats.maxMp;
    if (healDelta) {
      this.player.hp = Math.min(stats.maxHp, this.player.hp + Math.max(0, hpDiff));
      this.player.mp = Math.min(stats.maxMp, this.player.mp + Math.max(0, mpDiff));
    } else {
      this.player.hp = Math.min(stats.maxHp, this.player.hp);
      this.player.mp = Math.min(stats.maxMp, this.player.mp);
    }
    this.player.ghostHp = Math.max(this.player.ghostHp, this.player.hp);
  }

  private seedAllies(): void {
    this.allies = [
      { id: 1001, name: 'Mira', heroClass: 'warrior', x: 41.5 * TILE_SIZE, y: 112 * TILE_SIZE, vx: 0, vy: 0, homeX: 41.5 * TILE_SIZE, homeY: 112 * TILE_SIZE, facingX: 1, walkDist: 0, attackTimer: 0, attackAnim: 0, targetEnemyId: null },
      { id: 1002, name: 'Kai', heroClass: 'mage', x: 47 * TILE_SIZE, y: 112 * TILE_SIZE, vx: 0, vy: 0, homeX: 47 * TILE_SIZE, homeY: 112 * TILE_SIZE, facingX: -1, walkDist: 0, attackTimer: 0, attackAnim: 0, targetEnemyId: null },
    ];
  }

  private seedMonsters(): void {
    this.enemies = [];
    this.respawnQueue = [];
    const spawnPack = (kind: EnemyKind, pts: Array<[number, number]>) => {
      for (const [tx, ty] of pts) this.spawnEnemy(kind, tx * TILE_SIZE, ty * TILE_SIZE);
    };

    // Whisper Forest (Lv 3-6)
    spawnPack('slime', [[102, 102], [108, 114], [116, 98], [104, 110], [118, 116]]);
    spawnPack('spore', [[122, 92], [128, 104], [124, 120], [134, 96]]);
    spawnPack('thorn_stalker', [[132, 114], [138, 108], [130, 88], [142, 120]]);
    spawnPack('golem', [[140, 98], [148, 116], [154, 102]]);

    // Sunfire Desert (Lv 7-10)
    spawnPack('scorpion', [[108, 162], [116, 174], [124, 164], [138, 172]]);
    spawnPack('sand_burrower', [[120, 182], [130, 170], [146, 180], [112, 192]]);
    spawnPack('dune_raider', [[142, 158], [150, 168], [128, 194]]);
    spawnPack('wraith', [[146, 174], [156, 184], [134, 160]]);

    // Obsidian Ruins (Lv 11-14)
    spawnPack('rune_sentinel', [[200, 166], [208, 180], [218, 164]]);
    spawnPack('crystal_crawler', [[198, 190], [210, 196], [228, 192]]);
    spawnPack('void_acolyte', [[214, 186], [224, 170], [234, 178]]);

    // Frostfall Highlands (Lv 15-18)
    spawnPack('frost_wolf', [[46, 52], [38, 44], [54, 42], [30, 52]]);
    spawnPack('snow_brute', [[34, 34], [50, 32], [26, 36]]);
    spawnPack('frost_wisp', [[24, 46], [58, 28], [44, 44]]);

    // Thunder Coast (Lv 19-22)
    spawnPack('tide_crab', [[114, 48], [122, 44], [138, 48], [148, 44]]);
    spawnPack('storm_harpy', [[142, 38], [126, 36], [152, 34]]);
    spawnPack('sea_raider', [[118, 54], [144, 52], [134, 56]]);

    // Moonfen Marsh (Lv 23-26)
    spawnPack('bog_slime', [[48, 164], [56, 172], [38, 168], [46, 180]]);
    spawnPack('lantern_witch', [[32, 178], [54, 186], [26, 170]]);
    spawnPack('mire_leech', [[40, 194], [60, 192], [30, 188]]);

    // Skyforge Citadel (Lv 27-30)
    spawnPack('gearling', [[198, 48], [208, 44], [218, 46], [228, 52]]);
    spawnPack('magma_drake', [[228, 40], [236, 48], [206, 26]]);
    spawnPack('aether_archer', [[214, 22], [232, 26], [198, 34]]);

    // The Rift Heart (Lv 31-35)
    spawnPack('rift_echo', [[200, 102], [210, 116], [220, 96]]);
    spawnPack('corrupted_knight', [[206, 108], [216, 108], [228, 116]]);
    spawnPack('void_priest', [[218, 92], [234, 100], [232, 120]]);

    // All 8 Region Bosses in their dedicated arenas
    for (const reg of REGION_LIST) {
      if (reg.bossKind) {
        this.spawnEnemy(reg.bossKind, reg.bossArenaTx * TILE_SIZE, reg.bossArenaTy * TILE_SIZE);
      }
    }
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number, floorScale = 1): void {
    const cfg = ENEMY_CONFIGS[kind];
    const scale = (1 + this.save.rebirths * 0.45) * floorScale;
    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      policy: cfg.policy,
      biome: cfg.biome,
      name: cfg.name,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: cfg.radius,
      hp: Math.round(cfg.hp * scale),
      maxHp: Math.round(cfg.hp * scale),
      atk: Math.round(cfg.atk * (1 + this.save.rebirths * 0.3) * Math.sqrt(floorScale)),
      def: Math.round(cfg.def * (1 + this.save.rebirths * 0.15)),
      speed: cfg.speed,
      xpReward: Math.round(cfg.xp * (1 + this.save.rebirths * 0.25) * floorScale),
      goldReward: Math.round(cfg.gold * (1 + this.save.rebirths * 0.3) * floorScale),
      oreChance: cfg.oreChance,
      spawnX: x,
      spawnY: y,
      state: 'idle',
      stateTimer: Math.random() * 1.1,
      attackCooldown: 0.75 + Math.random() * 0.75,
      hitFlash: 0,
      slowTimer: 0,
      poisonTimer: 0,
      poisonTick: 0,
      statuses: emptyStatuses(),
      statusTick: 0.55,
      burrowed: cfg.policy === 'burrower',
      vulnerableTimer: 0,
      walkDist: 0,
      scaleX: 1,
      scaleY: 1,
      targetX: x,
      targetY: y,
      chargeDx: 0,
      chargeDy: 0,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      koTimer: 0,
      phase: 1,
      phaseTransitionShown: 1,
      attackPatternIdx: 0,
      hasToken: false,
      isBoss: cfg.isBoss,
    });
  }

  // --- Rift Dungeon / Boss Rush / Survival / Hidden Dungeons ---

  private stashOverworld(): void {
    if (!this.inDungeon) {
      this.savedWorldEnemies = this.enemies;
      this.savedWorldPos = { x: this.player.x, y: this.player.y };
    }
  }

  public enterDungeon(floor = this.save.highestDungeonFloor): void {
    audio.unlock();
    audio.playPortal();
    const cfg = getDungeonFloorConfig(floor);
    this.stashOverworld();
    this.inDungeon = true;
    this.dungeonMode = 'rift';
    this.hiddenDungeonRegion = null;
    this.dungeonFloor = cfg.floor;
    this.dungeonBossSpawned = false;
    this.dungeonClearedTimer = 0;
    this.questWalkTarget = null;
    this.enemies = [];
    this.clearTransientEntities();

    this.player.x = 0;
    this.player.y = 74;
    this.camX = 0;
    this.camY = 20;
    this.player.invulnTimer = 1.2;

    const floorScale = 1 + (cfg.floor - 1) * 0.28;
    for (let i = 0; i < cfg.enemyCount; i++) {
      const a = (i / cfg.enemyCount) * Math.PI * 2;
      const dist = 68 + (i % 2) * 32;
      const kind = cfg.enemyKinds[i % cfg.enemyKinds.length];
      this.spawnEnemy(kind, Math.cos(a) * dist, -20 + Math.sin(a) * dist * 0.55, floorScale);
    }

    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    audio.setMusicTrack('battle');
    this.showBanner(cfg.name, 2.8);
    this.renderMinimap();
    this.emitHud();
  }

  public enterBossRush(): void {
    audio.unlock();
    audio.playPortal();
    this.stashOverworld();
    this.inDungeon = true;
    this.dungeonMode = 'boss_rush';
    this.bossRushIndex = 0;
    this.dungeonBossSpawned = true;
    this.dungeonClearedTimer = 0;
    this.enemies = [];
    this.clearTransientEntities();
    this.player.x = 0;
    this.player.y = 78;
    this.camX = 0;
    this.camY = 12;
    this.player.invulnTimer = 1.3;

    const order = getBossRushOrder();
    const kind = order[0];
    this.spawnEnemy(kind, 0, -26, 1.0);
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    audio.setMusicTrack('battle');
    this.showBanner(`Boss Rush 1/${order.length}: ${ENEMY_CONFIGS[kind].name}!`, 2.8);
    this.renderMinimap();
    this.emitHud();
  }

  public enterSurvival(): void {
    audio.unlock();
    audio.playPortal();
    this.stashOverworld();
    this.inDungeon = true;
    this.dungeonMode = 'survival';
    this.survivalWave = 1;
    this.dungeonBossSpawned = false;
    this.dungeonClearedTimer = 0;
    this.enemies = [];
    this.clearTransientEntities();
    this.player.x = 0;
    this.player.y = 72;
    this.camX = 0;
    this.camY = 16;
    this.player.invulnTimer = 1.2;
    this.spawnSurvivalWave(1);
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    audio.setMusicTrack('battle');
    this.showBanner('Survival Wave 1 Begins!', 2.5);
    this.renderMinimap();
    this.emitHud();
  }

  private spawnSurvivalWave(wave: number): void {
    const pools: EnemyKind[] = [
      'slime', 'spore', 'thorn_stalker', 'scorpion', 'dune_raider',
      'rune_sentinel', 'frost_wolf', 'tide_crab', 'storm_harpy', 'bog_slime',
      'gearling', 'aether_archer', 'corrupted_knight', 'rift_echo',
    ];
    const count = Math.min(12, 4 + Math.floor(wave * 0.9));
    const scale = 0.72 + wave * 0.16;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dist = 76 + (i % 2) * 28;
      const maxIdx = Math.min(pools.length - 1, 2 + Math.floor(wave * 1.1));
      const kind = pools[Math.floor(Math.random() * (maxIdx + 1))];
      this.spawnEnemy(kind, Math.cos(a) * dist, -18 + Math.sin(a) * dist * 0.55, scale);
    }
  }

  public enterHiddenDungeon(region: BiomeId, name = 'Secret Sanctum'): void {
    audio.unlock();
    audio.playPortal();
    this.stashOverworld();
    this.inDungeon = true;
    this.dungeonMode = 'hidden';
    this.hiddenDungeonRegion = region;
    this.dungeonBossSpawned = false;
    this.dungeonClearedTimer = 0;
    this.enemies = [];
    this.clearTransientEntities();
    this.player.x = 0;
    this.player.y = 74;
    this.camX = 0;
    this.camY = 20;
    this.player.invulnTimer = 1.2;

    const regDef = REGION_DEFS[region];
    const floorIdx = Math.max(1, Math.round(regDef.levelRange[0] / 3));
    const cfg = getDungeonFloorConfig(floorIdx);
    const scale = 0.85 + regDef.levelRange[0] * 0.04;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.spawnEnemy(cfg.enemyKinds[i % cfg.enemyKinds.length], Math.cos(a) * 78, -20 + Math.sin(a) * 44, scale);
    }
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    audio.setMusicTrack('battle');
    this.showBanner(`Hidden Dungeon: ${name}`, 2.8);
    this.renderMinimap();
    this.emitHud();
  }

  public exitDungeon(): void {
    if (!this.inDungeon) return;
    audio.unlock();
    audio.playPortal();
    this.inDungeon = false;
    this.hiddenDungeonRegion = null;
    this.dungeonMode = 'rift';
    this.enemies = this.savedWorldEnemies.length > 0 ? this.savedWorldEnemies : [];
    if (this.enemies.length === 0) this.seedMonsters();
    this.clearTransientEntities();
    this.player.x = this.savedWorldPos.x || this.world.spawnPos.x;
    this.player.y = this.savedWorldPos.y || this.world.spawnPos.y;
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.showBanner('Returned to Aetheria', 2.0);
    this.updateMusicTrack();
    this.renderMinimap();
    this.emitHud();
  }

  private clearTransientEntities(): void {
    for (const p of this.projectiles) p.active = false;
    for (const h of this.hazards) h.active = false;
    for (const l of this.loots) l.active = false;
    for (const s of this.slashes) s.active = false;
  }

  // --- Gear Drops & Inventory ---

  public equipItem(itemId: string): void {
    audio.unlock();
    const idx = this.save.inventory.findIndex((it) => it.id === itemId);
    if (idx === -1) return;
    const item = this.save.inventory[idx];
    const current = this.save.equipped[item.slot];
    this.save.equipped[item.slot] = item;
    this.save.inventory.splice(idx, 1);
    if (current) this.save.inventory.unshift(current);
    this.syncPlayerStats(true);
    audio.playUpgrade();
    this.spawnBurst(this.player.x, this.player.y - 12, 16, RARITY_COLORS[item.rarity], 68);
    this.markDirty();
    this.emitHud();
  }

  public salvageItem(itemId: string): void {
    audio.unlock();
    const idx = this.save.inventory.findIndex((it) => it.id === itemId);
    if (idx === -1) return;
    const item = this.save.inventory[idx];
    const val = getSalvageValue(item);
    this.save.inventory.splice(idx, 1);
    this.save.gold += val.gold;
    this.save.ore += val.ore;
    audio.playPickup('gold');
    this.spawnText(this.player.x, this.player.y - 24, `+${val.gold}G +${val.ore} Ore`, '#facc15', 0.9);
    this.markDirty();
    this.emitHud();
  }

  // --- Public UI Controls ---

  public startGame(): void {
    audio.unlock();
    audio.playUpgrade();
    this.phase = 'playing';
    this.lastRunDefeatInfo = null;
    this.defeatDelayTimer = 0;
    document.body.dataset.state = 'playing';
    this.keys.clear();
    this.justPressed.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.attackHeld = false;
    this.updateMusicTrack();
    if (!this.save.seenCutscenes?.includes('intro')) {
      this.showCutscene('intro');
    } else {
      this.showBanner('Explore Aetheria · Tap Map to Fast Travel', 2.8);
    }
    this.emitHud();
  }

  // --- Expansion v2 Public Actions ---

  public dodge(): void {
    if (this.phase !== 'playing') return;
    if (this.player.dodgeCooldown > 0 || this.player.dashTimer > 0) return;
    audio.unlock();
    const stats = this.getStats();
    let dx = this.joyX;
    let dy = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    const len = Math.hypot(dx, dy);
    if (len < 0.08) {
      dx = this.player.facingX;
      dy = this.player.facingY * 0.2;
    }
    const ang = Math.atan2(dy, dx);
    this.player.dashTimer = 0.19;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.36);
    this.player.dodgeCooldown = DODGE_COOLDOWN * (1 - stats.cdrPct);
    this.player.dashVx = Math.cos(ang) * 265;
    this.player.dashVy = Math.sin(ang) * 265;
    audio.playSwing('dagger');
    this.spawnBurst(this.player.x, this.player.y - 4, 8, '#e2e8f0', 52);
    this.emitHud();
  }

  public fastTravelTo(region: BiomeId): boolean {
    audio.unlock();
    const reg = REGION_DEFS[region];
    if (!reg) return false;
    const unlocked = this.save.unlockedRegions ?? ['village', 'forest', 'desert', 'ruins'];
    const discovered = this.save.discoveredWaypoints ?? ['village'];
    if (region !== 'village' && !unlocked.includes(region) && !discovered.includes(region)) {
      this.showBanner(`Defeat ${reg.unlockBoss ? ENEMY_CONFIGS[reg.unlockBoss].name : 'region guardian'} to unlock`, 2.2);
      return false;
    }
    if (this.inDungeon) this.exitDungeon();
    this.player.x = reg.shrineTx * TILE_SIZE;
    this.player.y = reg.shrineTy * TILE_SIZE + 24;
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.companionState.x = this.player.x - 16;
    this.companionState.y = this.player.y + 4;
    this.questWalkTarget = null;
    if (!discovered.includes(region)) {
      this.save.discoveredWaypoints = [...discovered, region];
    }
    this.revealFogAt(this.player.x, this.player.y, 1);
    audio.playPortal();
    this.spawnBurst(this.player.x, this.player.y - 8, 18, '#38bdf8', 72);
    this.showBanner(`Arrived at ${reg.name}`, 2.0);
    this.updateMusicTrack();
    this.renderMinimap();
    this.markDirty();
    this.emitHud();
    return true;
  }

  public upgradeSkillNode(nodeId: string): boolean {
    audio.unlock();
    const node = SKILL_TREES.find((n) => n.id === nodeId);
    if (!node || node.heroClass !== this.save.heroClass) return false;
    const pts = this.save.skillPoints ?? 0;
    const ranks = this.save.skillRanks ?? {};
    const cur = ranks[nodeId] ?? 0;
    if (pts <= 0 || cur >= node.maxRank) return false;
    this.save.skillPoints = pts - 1;
    this.save.skillRanks = { ...ranks, [nodeId]: cur + 1 };
    this.syncPlayerStats(true);
    audio.playUpgrade();
    this.spawnBurst(this.player.x, this.player.y - 12, 16, '#f5c15d', 68);
    this.showBanner(`${node.name} Rank ${cur + 1}/${node.maxRank}!`, 1.8);
    this.markDirty();
    this.emitHud();
    return true;
  }

  public craftRecipe(recipeId: string): boolean {
    audio.unlock();
    const r = CRAFTING_RECIPES.find((c) => c.id === recipeId);
    if (!r) return false;
    const res = this.save.resources ?? { ...EMPTY_RESOURCES };
    if (this.save.gold < r.costGold || this.save.ore < r.costOre) {
      this.showBanner('Need more Gold or Ore', 1.8);
      return false;
    }
    for (const [k, v] of Object.entries(r.costResources)) {
      if ((res[k as ResourceKind] ?? 0) < (v ?? 0)) {
        this.showBanner(`Need ${v} ${RESOURCE_LABELS[k as ResourceKind]}`, 1.9);
        return false;
      }
    }
    this.save.gold -= r.costGold;
    this.save.ore -= r.costOre;
    for (const [k, v] of Object.entries(r.costResources)) {
      res[k as ResourceKind] = Math.max(0, (res[k as ResourceKind] ?? 0) - (v ?? 0));
    }
    this.save.resources = { ...res };

    if (r.isDawnheartElixir) {
      this.save.dawnheartCrafted = true;
      this.syncPlayerStats(true);
      this.player.hp = this.player.maxHp;
      this.player.mp = this.player.maxMp;
      this.showCutscene('dawnheart_ready');
    } else if (r.resultPotions) {
      if (r.resultPotions.kind === 'hp') this.save.hpPotions += r.resultPotions.count;
      else this.save.mpPotions += r.resultPotions.count;
      this.showBanner(`Crafted ${r.name}!`, 1.8);
    } else if (r.resultSlot) {
      const item = rollEquipmentDrop(r.resultLevel ?? this.save.level, Math.random, r.resultRarity ?? 'rare', r.resultSlot);
      item.name = r.name;
      item.element = r.resultElement;
      if (this.save.inventory.length < 24) this.save.inventory.unshift(item);
      else this.save.equipped[item.slot] = item;
      this.showBanner(`Forged ${item.name}!`, 2.2);
    }
    audio.playUpgrade();
    this.spawnBurst(this.player.x, this.player.y - 12, 22, '#f5c15d', 82);
    this.markDirty();
    this.emitHud();
    return true;
  }

  public selectCompanion(id: CompanionId): boolean {
    audio.unlock();
    const def = COMPANIONS.find((c) => c.id === id);
    if (!def) return false;
    const unlocked = this.save.unlockedCompanions ?? [];
    if (unlocked.includes(id)) {
      this.save.activeCompanion = this.save.activeCompanion === id ? null : id;
      audio.playUiClick();
      this.showBanner(this.save.activeCompanion ? `${def.name} summoned!` : `${def.name} dismissed`, 1.6);
      this.markDirty();
      this.emitHud();
      return true;
    }
    if (def.unlockBoss && !(this.save.defeatedBosses ?? []).includes(def.unlockBoss)) {
      this.showBanner(`Defeat ${ENEMY_CONFIGS[def.unlockBoss].name} first`, 2.0);
      return false;
    }
    if (this.save.gold < def.costGold) {
      this.showBanner(`Need ${def.costGold} Gold`, 1.8);
      return false;
    }
    this.save.gold -= def.costGold;
    this.save.unlockedCompanions = [...unlocked, id];
    this.save.activeCompanion = id;
    this.companionState.x = this.player.x - 16;
    this.companionState.y = this.player.y + 4;
    audio.playUpgrade();
    this.spawnBurst(this.player.x, this.player.y - 10, 18, def.color, 72);
    this.showBanner(`${def.name} joined your party!`, 2.2);
    this.markDirty();
    this.emitHud();
    return true;
  }

  public showCutscene(id: string): void {
    const cs = STORY_CUTSCENES[id];
    if (!cs) return;
    this.activeCutscene = cs;
    this.handleBlur();
    this.emitHud();
  }

  public dismissCutscene(): void {
    if (!this.activeCutscene) return;
    const cs = this.activeCutscene;
    this.activeCutscene = null;
    const seen = this.save.seenCutscenes ?? [];
    if (!seen.includes(cs.id)) {
      this.save.seenCutscenes = [...seen, cs.id];
      if (cs.rewardGold) {
        this.save.gold += cs.rewardGold;
        this.spawnText(this.player.x, this.player.y - 28, `+${cs.rewardGold}G`, '#facc15', 1.1);
      }
      this.markDirty();
    }
    audio.playUiClick();
    this.emitHud();
  }

  public openNpcDialogue(role: 'scholar' | 'king' | 'scout'): void {
    if (role === 'king') {
      if (this.save.storyComplete) this.showCutscene('ending');
      else if (this.save.dawnheartCrafted) this.showCutscene('dawnheart_ready');
      else this.showCutscene('intro');
    } else if (role === 'scholar') {
      if (this.save.dawnheartCrafted) this.showCutscene('dawnheart_ready');
      else if ((this.save.defeatedBosses ?? []).includes('titan')) this.showCutscene('malachar_reveal');
      else this.showCutscene('intro');
    } else {
      this.activeCutscene = {
        id: `scout_${Date.now()}`,
        title: 'Regional Scout Report',
        lines: [
          { speaker: 'Aetheria Scout', role: 'Frontier Watch', text: 'Stay alert! Ancient waystones unlock Fast Travel, and hidden green portals lead to secret treasure vaults.', color: '#4ade80' },
        ],
      };
      this.emitHud();
    }
  }

  public interactNearby(): void {
    if (this.phase !== 'playing' || this.inDungeon) return;
    const px = this.player.x;
    const py = this.player.y;

    // 1. Treasure chests
    for (const c of this.world.chests) {
      if (c.opened) continue;
      if (Math.hypot(px - c.x, py - c.y) < 34) {
        c.opened = true;
        this.openedChestSet.add(c.id);
        this.save.chestsOpened = Array.from(this.openedChestSet);
        const gold = 85 + c.tier * 28;
        const ore = 2 + Math.floor(c.tier / 5);
        this.save.gold += gold;
        this.save.ore += ore;
        const minR: GearRarity = c.tier >= 20 ? 'epic' : c.tier >= 8 ? 'rare' : 'common';
        const item = rollEquipmentDrop(Math.max(this.save.level, c.tier), Math.random, minR);
        this.spawnLoot(c.x, c.y, 'gear_item', 1, item);
        this.spawnBurst(c.x, c.y - 6, 22, '#f5c15d', 82);
        this.spawnText(c.x, c.y - 20, `+${gold}G +${ore} Ore`, '#facc15', 1.0);
        audio.playUpgrade();
        this.markDirty();
        this.emitHud();
        return;
      }
    }

    // 2. Resource nodes
    for (const rn of this.world.resources) {
      if (rn.respawnTimer > 0) continue;
      if (Math.hypot(px - rn.x, py - rn.y) < 32) {
        rn.respawnTimer = 42;
        const amt = 1 + (Math.random() < 0.35 ? 1 : 0);
        const res = this.save.resources ?? { ...EMPTY_RESOURCES };
        res[rn.kind] = (res[rn.kind] ?? 0) + amt;
        this.save.resources = { ...res };
        audio.playPickup('ore');
        this.spawnBurst(rn.x, rn.y - 6, 12, RESOURCE_COLORS[rn.kind], 55);
        this.spawnText(rn.x, rn.y - 18, `+${amt} ${RESOURCE_LABELS[rn.kind]}`, RESOURCE_COLORS[rn.kind], 0.92);
        this.markDirty();
        this.emitHud();
        return;
      }
    }

    // 3. Hidden Dungeon Portals
    for (const hp of this.world.hiddenPortals) {
      if (Math.hypot(px - hp.x, py - hp.y) < 36) {
        this.enterHiddenDungeon(hp.region, hp.name);
        return;
      }
    }

    // 4. Waystones
    for (const ws of this.world.waystones) {
      if (ws.region !== 'village' && Math.hypot(px - ws.x, py - ws.y) < 38) {
        const disc = this.save.discoveredWaypoints ?? ['village'];
        if (!disc.includes(ws.region)) {
          this.save.discoveredWaypoints = [...disc, ws.region];
          this.markDirty();
        }
        this.player.hp = this.player.maxHp;
        this.player.mp = this.player.maxMp;
        audio.playHeal();
        this.spawnBurst(this.player.x, this.player.y - 8, 16, '#38bdf8', 65);
        this.showBanner(`Waystone Attuned · ${REGION_DEFS[ws.region].name}`, 2.0);
        this.emitHud();
        return;
      }
    }

    // 5. NPCs
    for (const npc of this.world.npcs) {
      if (Math.hypot(px - npc.x, py - npc.y) < 36) {
        if (npc.role === 'king' || npc.role === 'scholar' || npc.role === 'scout') {
          this.openNpcDialogue(npc.role);
          return;
        }
      }
    }
  }

  private revealFogAt(wx: number, wy: number, radiusChunks = 1): void {
    const chunkPx = CHUNK_TILES * TILE_SIZE;
    const cx = Math.floor(wx / chunkPx);
    const cy = Math.floor(wy / chunkPx);
    let changed = false;
    for (let dy = -radiusChunks; dy <= radiusChunks; dy++) {
      for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
        const key = `${cx + dx},${cy + dy}`;
        if (!this.fogSet.has(key)) {
          this.fogSet.add(key);
          changed = true;
        }
      }
    }
    if (changed) {
      this.save.fogChunks = Array.from(this.fogSet);
      this.markDirty();
    }
  }

  private applyStatus(e: EnemyState, status: StatusEffectId, duration = 4.0): void {
    if (e.state === 'ko') return;
    e.statuses[status] = Math.max(e.statuses[status], duration);
    if (status === 'ice') e.slowTimer = Math.max(e.slowTimer, duration);
    if (status === 'poison') {
      e.poisonTimer = Math.max(e.poisonTimer, duration);
      e.poisonTick = Math.min(e.poisonTick || 0.5, 0.55);
    }
    if (status === 'lightning') {
      // Arc lightning to one nearby enemy
      const other = this.enemies.find(
        (o) => o.id !== e.id && o.state !== 'ko' && distSq(e.x, e.y, o.x, o.y) < 88 * 88
      );
      if (other) {
        this.spawnSlash(other.x, other.y - 6, 0, 14, Math.PI * 2, '#facc15', 'lightning', 0.2);
        const shockDmg = Math.max(4, Math.round(this.getStats().atk * 0.45));
        other.hp -= shockDmg;
        this.spawnText(other.x, other.y - 16, `${shockDmg}`, '#facc15', 0.78);
        if (other.hp <= 0) this.killEnemy(other);
      }
    }
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    audio.playUiClick();
    this.phase = 'paused';
    document.body.dataset.state = 'paused';
    this.handleBlur();
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    audio.unlock();
    audio.playUiClick();
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.updateMusicTrack();
    this.emitHud();
  }

  public returnToTitle(): void {
    audio.playUiClick();
    if (this.inDungeon) this.exitDungeon();
    this.phase = 'title';
    document.body.dataset.state = 'title';
    audio.setMusicTrack('none');
    this.handleBlur();
    this.questWalkTarget = null;
    this.player.x = this.world.spawnPos.x;
    this.player.y = this.world.spawnPos.y;
    this.emitHud();
  }

  public respawnPlayer(): void {
    audio.unlock();
    audio.playHeal();
    if (this.inDungeon) {
      this.inDungeon = false;
      this.enemies = this.savedWorldEnemies.length > 0 ? this.savedWorldEnemies : [];
      if (this.enemies.length === 0) this.seedMonsters();
      this.clearTransientEntities();
    }
    this.player.x = this.world.spawnPos.x;
    this.player.y = this.world.spawnPos.y;
    this.player.hp = this.player.maxHp;
    this.player.ghostHp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    this.player.invulnTimer = 1.6;
    this.player.dashTimer = 0;
    this.player.skillCooldowns = [0, 0, 0];
    this.questWalkTarget = null;
    this.defeatDelayTimer = 0;
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.updateMusicTrack();
    this.showBanner('Revived at Clay Shrine', 2.2);
    this.spawnBurst(this.player.x, this.player.y - 8, 16, '#7dd3fc', 65);
    this.emitHud();
  }

  public resetAllProgress(): void {
    audio.playUiClick();
    clearSave();
    this.inDungeon = false;
    this.save = createDefaultSave(this.save.heroClass);
    this.ensureSaveV2Defaults();
    this.syncSetsFromSave();
    this.activeCutscene = null;
    this.worldEvent = null;
    this.sideQuestProgress = {};
    this.player = this.createPlayerFromSave();
    this.revealFogAt(this.player.x, this.player.y, 1);
    this.seedMonsters();
    this.questWalkTarget = null;
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.updateMusicTrack();
    this.markDirty();
    this.showCutscene('intro');
    this.emitHud();
  }

  public setHeroClass(heroClass: HeroClass): void {
    if (this.save.heroClass === heroClass) return;
    audio.unlock();
    audio.playUiClick();
    this.save.heroClass = heroClass;
    this.syncPlayerStats(true);
    this.player.skillCooldowns = [0, 0, 0];
    this.spawnBurst(this.player.x, this.player.y - 10, 12, CLASS_DEFS[heroClass].accent, 55);
    this.markDirty();
    this.emitHud();
  }

  public setJoystick(x: number, y: number): void {
    const len = Math.hypot(x, y);
    if (len > 1) {
      this.joyX = x / len;
      this.joyY = y / len;
    } else {
      this.joyX = x;
      this.joyY = y;
    }
    if (len > 0.15) this.questWalkTarget = null;
  }

  public setAimPreview(active: boolean, angle = 0, range = 60, color = '#f5c15d', canceled = false): void {
    this.aimPreview.active = active;
    this.aimPreview.angle = angle;
    this.aimPreview.range = range;
    this.aimPreview.color = color;
    this.aimPreview.canceled = canceled;
  }

  public setAttackHeld(held: boolean): void {
    this.attackHeld = held;
    if (held) {
      audio.unlock();
      this.attackBuffer = 0.14;
    }
  }

  public toggleAutoHunt(): void {
    audio.unlock();
    audio.playUiClick();
    this.save.autoHunt = !this.save.autoHunt;
    this.showBanner(this.save.autoHunt ? 'Auto Hunt ON' : 'Auto Hunt OFF', 1.4);
    this.markDirty();
    this.emitHud();
  }

  public toggleMute(): void {
    this.save.muted = !this.save.muted;
    audio.setMuted(this.save.muted);
    if (!this.save.muted) {
      audio.unlock();
      audio.playUiClick();
      this.updateMusicTrack();
    }
    this.markDirty();
    this.emitHud();
  }

  public toggleMusic(): void {
    this.save.musicMuted = !this.save.musicMuted;
    audio.setMusicMuted(this.save.musicMuted);
    if (!this.save.musicMuted) {
      audio.unlock();
      this.updateMusicTrack();
    }
    this.markDirty();
    this.emitHud();
  }

  private updateMusicTrack(): void {
    if (this.phase !== 'playing') {
      audio.setMusicTrack('none');
      return;
    }
    if (this.inDungeon) {
      audio.setMusicTrack('battle');
      return;
    }
    const biome = getBiomeAt(this.player.x, this.player.y);
    audio.setMusicTrack(biome === 'village' ? 'village' : 'battle');
  }

  public navigateToQuest(): void {
    audio.unlock();
    audio.playUiClick();
    if (this.inDungeon) {
      this.exitDungeon();
      return;
    }
    const quest = getCurrentQuest(this.save.questIndex);
    this.questWalkTarget = { x: quest.targetX, y: quest.targetY };
    this.showBanner(`Heading to ${BIOME_NAMES[quest.biome]}`, 1.8);
  }

  public upgradeGear(slot: keyof GearState): boolean {
    audio.unlock();
    const tier = this.save.gear[slot];
    const cost = getUpgradeCost(slot, tier);
    if (this.save.gold < cost.gold || this.save.ore < cost.ore) {
      this.spawnText(this.player.x, this.player.y - 24, 'Need Gold/Ore', '#f87171', 0.9);
      return false;
    }
    this.save.gold -= cost.gold;
    this.save.ore -= cost.ore;
    this.save.gear[slot] = tier + 1;
    this.syncPlayerStats(true);
    audio.playUpgrade();
    this.spawnBurst(this.player.x, this.player.y - 12, 18, '#f5c15d', 75);
    this.showBanner(`Upgraded to Tier ${tier + 1}!`, 1.8);
    this.markDirty();
    this.emitHud();
    return true;
  }

  public buyPotion(kind: 'hp' | 'mp'): boolean {
    audio.unlock();
    const cost = kind === 'hp' ? HP_POTION_COST : MP_POTION_COST;
    if (this.save.gold < cost) {
      this.spawnText(this.player.x, this.player.y - 24, 'Not enough gold', '#f87171', 0.9);
      return false;
    }
    this.save.gold -= cost;
    if (kind === 'hp') this.save.hpPotions += 1;
    else this.save.mpPotions += 1;
    audio.playPickup('potion');
    this.markDirty();
    this.emitHud();
    return true;
  }

  public selectOrBuyOutfit(outfitId: OutfitId): boolean {
    audio.unlock();
    const def = OUTFIT_DEFS[outfitId];
    if (!def) return false;
    if (this.save.unlockedOutfits.includes(outfitId)) {
      this.save.outfit = outfitId;
      this.syncPlayerStats(true);
      audio.playUiClick();
      this.spawnBurst(this.player.x, this.player.y - 10, 14, def.trim, 55);
      this.markDirty();
      this.emitHud();
      return true;
    }
    if (this.save.rebirths < def.requiredRebirths) {
      this.showBanner(`Requires ${def.requiredRebirths} Rebirth`, 1.8);
      return false;
    }
    if (this.save.gold < def.costGold) {
      this.showBanner(`Need ${def.costGold} Gold`, 1.8);
      return false;
    }
    this.save.gold -= def.costGold;
    this.save.unlockedOutfits.push(outfitId);
    this.save.outfit = outfitId;
    this.syncPlayerStats(true);
    audio.playUpgrade();
    this.spawnBurst(this.player.x, this.player.y - 12, 20, def.trim, 72);
    this.showBanner(`Unlocked ${def.name}!`, 2.0);
    this.markDirty();
    this.emitHud();
    return true;
  }

  public reincarnate(): boolean {
    audio.unlock();
    if (!canReincarnate(this.save.level, this.save.bossDefeats)) return false;
    if (this.inDungeon) this.exitDungeon();
    this.save.rebirths += 1;
    this.save.level = 1;
    this.save.xp = 0;
    this.save.questIndex = 0;
    this.save.questProgress = 0;
    this.save.score += 1000 * this.save.rebirths;
    this.save.bestScore = Math.max(this.save.bestScore, this.save.score);
    this.syncPlayerStats(false);
    this.player.hp = this.player.maxHp;
    this.player.ghostHp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    this.player.x = this.world.shrinePos.x;
    this.player.y = this.world.shrinePos.y + 22;
    this.seedMonsters();
    audio.playLevelUp();
    this.trauma = 0.7;
    this.spawnBurst(this.player.x, this.player.y - 12, 28, '#f5c15d', 95);
    this.showBanner(`Rebirth #${this.save.rebirths} · Permanent Power Up!`, 3.0);
    this.markDirty();
    this.emitHud();
    return true;
  }

  public usePotion(kind: 'hp' | 'mp'): void {
    if (this.phase !== 'playing' || this.player.potionCooldown > 0) return;
    audio.unlock();
    if (kind === 'hp') {
      if (this.save.hpPotions <= 0 || this.player.hp >= this.player.maxHp) return;
      this.save.hpPotions -= 1;
      const heal = Math.round(this.player.maxHp * HP_POTION_HEAL_PCT);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.player.ghostHp = Math.max(this.player.ghostHp, this.player.hp);
      this.spawnText(this.player.x, this.player.y - 24, `+${heal}`, '#4ade80', 1.1);
      this.spawnBurst(this.player.x, this.player.y - 10, 12, '#4ade80', 48);
    } else {
      if (this.save.mpPotions <= 0 || this.player.mp >= this.player.maxMp) return;
      this.save.mpPotions -= 1;
      const restore = Math.round(this.player.maxMp * MP_POTION_RESTORE_PCT);
      this.player.mp = Math.min(this.player.maxMp, this.player.mp + restore);
      this.spawnText(this.player.x, this.player.y - 24, `+${restore} MP`, '#38bdf8', 1.0);
      this.spawnBurst(this.player.x, this.player.y - 10, 10, '#38bdf8', 42);
    }
    this.player.potionCooldown = 0.65;
    audio.playHeal();
    this.markDirty();
    this.emitHud();
  }

  public useSkill(slot: SkillSlot, overrideAngle?: number): void {
    if (this.phase !== 'playing') return;
    audio.unlock();
    const cls = CLASS_DEFS[this.save.heroClass];
    const skill = cls.skills[slot];
    if (this.player.skillCooldowns[slot] > 0) return;
    if (this.player.mp < skill.mpCost) {
      this.spawnText(this.player.x, this.player.y - 26, 'Low MP', '#38bdf8', 0.85);
      return;
    }

    this.player.mp -= skill.mpCost;
    this.player.skillCooldowns[slot] = skill.cooldown * (1 - this.getStats().cdrPct);
    this.player.attackAnim = 1;
    audio.playSkill(slot);

    const stats = this.getStats();
    const nearest = overrideAngle === undefined ? this.findNearestEnemy(this.player.x, this.player.y, skill.range + 45) : null;
    const aimAngle = overrideAngle !== undefined
      ? overrideAngle
      : nearest
        ? Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x)
        : Math.atan2(this.player.facingY, this.player.facingX);
    this.player.facingX = Math.cos(aimAngle) >= 0 ? 1 : -1;

    if (this.save.heroClass === 'warrior') {
      if (slot === 0) {
        this.player.whirlwindTimer = 0.55;
        this.spawnSlash(this.player.x, this.player.y - 6, 0, 42, Math.PI * 2, '#f59e0b', 'ring', 0.4);
        this.damageEnemiesInRadius(this.player.x, this.player.y, 44, stats.atk, skill.damageMultiplier, stats.critChance, '#f59e0b', 60);
        this.trauma = Math.max(this.trauma, 0.28);
      } else if (slot === 1) {
        this.player.dashTimer = 0.22;
        this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.34);
        this.player.dashVx = Math.cos(aimAngle) * 285;
        this.player.dashVy = Math.sin(aimAngle) * 285;
        this.spawnBurst(this.player.x, this.player.y - 8, 16, '#f97316', 75);
        this.spawnHazard(true, this.player.x + Math.cos(aimAngle) * 26, this.player.y + Math.sin(aimAngle) * 26, 26, 0.12, Math.round(stats.atk * skill.damageMultiplier), '#ef4444', 'flame');
        this.trauma = Math.max(this.trauma, 0.32);
      } else {
        this.spawnSlash(this.player.x, this.player.y - 4, 0, 58, Math.PI * 2, '#eab308', 'ring', 0.45);
        this.spawnBurst(this.player.x, this.player.y - 4, 24, '#facc15', 92);
        this.damageEnemiesInRadius(this.player.x, this.player.y, 62, stats.atk, skill.damageMultiplier, stats.critChance, '#facc15', 90, (e) => {
          this.applyStatus(e, 'root', 2.4);
        });
        this.hitstop = Math.max(this.hitstop, 0.055);
        this.trauma = Math.max(this.trauma, 0.55);
      }
    } else if (this.save.heroClass === 'mage') {
      if (slot === 0) {
        this.spawnProjectile({
          fromPlayer: true,
          x: this.player.x,
          y: this.player.y - 8,
          vx: Math.cos(aimAngle) * 195,
          vy: Math.sin(aimAngle) * 195,
          radius: 6,
          damage: Math.round(stats.atk * skill.damageMultiplier),
          life: 1.1,
          color: '#f97316',
          style: 'fireball',
          pierce: 0,
          explodeRadius: 42,
          crit: Math.random() < stats.critChance,
          status: 'fire',
        });
      } else if (slot === 1) {
        this.spawnSlash(this.player.x, this.player.y - 4, 0, 62, Math.PI * 2, '#38bdf8', 'ring', 0.45);
        this.spawnBurst(this.player.x, this.player.y - 6, 20, '#7dd3fc', 78);
        this.damageEnemiesInRadius(this.player.x, this.player.y, 66, stats.atk, skill.damageMultiplier, stats.critChance, '#38bdf8', 35, (e) => {
          this.applyStatus(e, 'ice', 4.0);
        });
        this.trauma = Math.max(this.trauma, 0.3);
      } else {
        const targets = this.enemies
          .filter((e) => e.state !== 'ko' && distSq(this.player.x, this.player.y, e.x, e.y) < 130 * 130)
          .slice(0, 5);
        if (targets.length === 0) {
          this.spawnSlash(this.player.x + Math.cos(aimAngle) * 48, this.player.y + Math.sin(aimAngle) * 48, 0, 22, Math.PI * 2, '#c084fc', 'lightning', 0.35);
        } else {
          targets.forEach((e, i) => {
            this.spawnSlash(e.x, e.y, 0, 24, Math.PI * 2, '#c084fc', 'lightning', 0.32 + i * 0.04);
            this.damageSingleEnemy(e, stats.atk, skill.damageMultiplier, stats.critChance, '#c084fc', 25);
            if (e.hp > 0) this.applyStatus(e, 'lightning', 2.0);
          });
        }
        this.hitstop = Math.max(this.hitstop, 0.05);
        this.trauma = Math.max(this.trauma, 0.48);
      }
    } else {
      if (slot === 0) {
        if (nearest) {
          this.spawnBurst(this.player.x, this.player.y - 8, 12, '#34d399', 55);
          const bx = nearest.x + Math.cos(aimAngle) * 16;
          const by = nearest.y + Math.sin(aimAngle) * 16;
          if (!this.isBlocked(bx, by, this.player.radius)) {
            this.player.x = bx;
            this.player.y = by;
          }
          this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.28);
          this.spawnSlash(nearest.x, nearest.y - 8, aimAngle, 28, Math.PI * 1.1, '#34d399', 'slash', 0.22);
          this.damageSingleEnemy(nearest, stats.atk, skill.damageMultiplier, Math.min(0.95, stats.critChance + 0.4), '#34d399', 40);
          if (nearest.hp > 0) this.applyStatus(nearest, 'shadow', 4.5);
          this.hitstop = Math.max(this.hitstop, 0.045);
          this.trauma = Math.max(this.trauma, 0.32);
        } else {
          this.player.dashTimer = 0.16;
          this.player.dashVx = Math.cos(aimAngle) * 320;
          this.player.dashVy = Math.sin(aimAngle) * 320;
          this.spawnBurst(this.player.x, this.player.y - 8, 12, '#34d399', 55);
        }
      } else if (slot === 1) {
        for (let i = -2; i <= 2; i++) {
          const a = aimAngle + i * 0.18;
          this.spawnProjectile({
            fromPlayer: true,
            x: this.player.x,
            y: this.player.y - 8,
            vx: Math.cos(a) * 235,
            vy: Math.sin(a) * 235,
            radius: 4,
            damage: Math.round(stats.atk * skill.damageMultiplier),
            life: 0.65,
            color: '#e2e8f0',
            style: 'knife',
            pierce: 1,
            explodeRadius: 0,
            crit: Math.random() < stats.critChance,
          });
        }
      } else {
        this.player.venomTimer = 0.65;
        this.spawnSlash(this.player.x, this.player.y - 4, 0, 52, Math.PI * 2, '#22c55e', 'ring', 0.5);
        this.spawnBurst(this.player.x, this.player.y - 8, 22, '#4ade80', 80);
        this.damageEnemiesInRadius(this.player.x, this.player.y, 56, stats.atk, skill.damageMultiplier, stats.critChance, '#4ade80', 35, (e) => {
          this.applyStatus(e, 'poison', 4.6);
        });
        this.trauma = Math.max(this.trauma, 0.34);
      }
    }
    this.emitHud();
  }

  // --- Loop & Update ---

  private startLoop(): void {
    this.lastFrameTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(Math.max((now - this.lastFrameTime) / 1000, 0), 0.05);
      this.lastFrameTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.simTime += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.9);

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Day/night smooth cycle (180s full cycle; stays readable even at night)
    if (this.phase === 'playing' && !this.inDungeon) {
      this.timeOfDay = (this.timeOfDay + dt / 180) % 1;
    }

    // Biome-specific weather ambience
    this.ambientLeafTimer -= dt;
    if (this.ambientLeafTimer <= 0) {
      const reg = this.inDungeon ? REGION_DEFS.rift_heart : REGION_DEFS[getBiomeAt(this.camX, this.camY)];
      const w = reg.weather;
      this.ambientLeafTimer = w === 'rain' || w === 'snow' ? 0.08 : w === 'none' ? 0.45 : 0.22;
      const lx = this.camX + (Math.random() - 0.5) * CANVAS_W;
      const ly = this.camY + (Math.random() - 0.5) * CANVAS_H;
      if (w === 'snow') {
        this.spawnParticle(lx, ly, 24, -6 + Math.random() * 12, 16 + Math.random() * 10, -4, 1.8, '#e0f2fe', 2.2, 0);
      } else if (w === 'rain') {
        this.spawnParticle(lx, ly, 28, -22, 68, -20, 1.5, '#7dd3fc', 0.55, 0);
      } else if (w === 'sand') {
        this.spawnParticle(lx, ly, 8, 36 + Math.random() * 20, 4 + Math.random() * 6, 0, 1.6, '#fde68a', 1.4, 0);
      } else if (w === 'ash' || w === 'embers') {
        this.spawnParticle(lx, ly, 6, (Math.random() - 0.5) * 14, -10 - Math.random() * 8, 6, 1.8, w === 'embers' ? '#fb923c' : '#cbd5e1', 1.8, 0);
      } else if (w === 'mist') {
        this.spawnParticle(lx, ly, 10, 6 + Math.random() * 6, 2, 0, 2.8, '#5eead4', 2.4, 0);
      } else if (w === 'void') {
        this.spawnParticle(lx, ly, 14, (Math.random() - 0.5) * 16, -6, 4, 2.0, '#d946ef', 1.9, 0);
      } else {
        this.spawnParticle(lx, ly, 18, (Math.random() - 0.5) * 14 + 8, Math.random() * 8 + 4, -2, 1.5, '#a3e635', 2.4, 0);
      }
    }

    this.updateParticles(dt);

    // Flush dirty saves across every phase (including class choice on title & audio toggles while paused)
    this.saveTimer += dt;
    if (this.saveDirty && this.saveTimer >= 1.2) {
      this.saveTimer = 0;
      this.saveDirty = false;
      writeSave(this.save);
    }

    if (this.phase === 'paused') return;

    if (this.phase === 'title') {
      this.camX = this.world.shrinePos.x + 18 + Math.sin(this.simTime * 0.28) * 28;
      this.camY = this.world.shrinePos.y - 44 + Math.cos(this.simTime * 0.21) * 6;
      this.updateAllies(dt);
      this.justPressed.clear();
      return;
    }

    if (this.phase === 'gameover') {
      this.updateTexts(dt);
      this.justPressed.clear();
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.player.hitFlash = Math.max(0, this.player.hitFlash - dt);
      for (const e of this.enemies) e.hitFlash = Math.max(0, e.hitFlash - dt);
      return;
    }

    if (this.defeatDelayTimer > 0) {
      this.defeatDelayTimer -= dt;
      this.updateTexts(dt);
      this.updateSlashes(dt);
      if (this.defeatDelayTimer <= 0) {
        const activeBoss = this.enemies.find((e) => e.isBoss && e.state !== 'ko');
        this.lastRunDefeatInfo = {
          level: this.save.level,
          score: this.save.score,
          bestScore: this.save.bestScore,
          kills: this.save.kills,
          questTitle: getCurrentQuest(this.save.questIndex).title,
          bossHpPct: activeBoss && activeBoss.hp < activeBoss.maxHp ? Math.round((activeBoss.hp / activeBoss.maxHp) * 100) : null,
        };
        this.phase = 'gameover';
        document.body.dataset.state = 'gameover';
        audio.setMusicTrack('none');
        this.emitHud();
      }
      return;
    }

    this.updatePlayer(dt);
    this.updateCompanion(dt);
    this.updateEnemies(dt);
    if (!this.inDungeon) {
      this.updateAllies(dt);
      this.updateResources(dt);
      this.updateWorldEvents(dt);
      this.revealFogAt(this.player.x, this.player.y, 0);
    }
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updateLoots(dt);
    this.updateTexts(dt);
    this.updateSlashes(dt);
    if (!this.inDungeon) this.updateRespawns(dt);
    else this.updateDungeonLogic(dt);

    // Camera follow
    const camLerp = 1 - Math.exp(-8.5 * dt);
    this.camX += (this.player.x - this.camX) * camLerp;
    this.camY += (this.player.y - this.camY) * camLerp;
    if (this.inDungeon) {
      this.camX = clamp(this.camX, -70, 70);
      this.camY = clamp(this.camY, -35, 35);
    } else {
      this.camX = clamp(this.camX, CANVAS_W / 2, WORLD_W - CANVAS_W / 2);
      this.camY = clamp(this.camY, CANVAS_H / 2, WORLD_H - CANVAS_H / 2);
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.085) {
      this.hudEmitTimer = 0;
      this.updateMusicTrack();
      this.emitHud();
    }

    this.minimapTimer += dt;
    if (this.minimapTimer >= 0.14 && !this.inDungeon) {
      this.minimapTimer = 0;
      this.renderMinimap();
    }

    this.justPressed.clear();
  }

  private updateResources(dt: number): void {
    for (const rn of this.world.resources) {
      if (rn.respawnTimer > 0) rn.respawnTimer = Math.max(0, rn.respawnTimer - dt);
    }
  }

  private updateWorldEvents(dt: number): void {
    if (this.worldEvent) {
      this.worldEvent.timer -= dt;
      if (this.worldEvent.timer <= 0) {
        this.worldEvent = null;
        this.worldEventCooldown = 60;
      }
      return;
    }
    this.worldEventCooldown -= dt;
    if (this.worldEventCooldown <= 0) {
      this.worldEventCooldown = 75;
      const curBiome = getBiomeAt(this.player.x, this.player.y);
      const targetBiome: BiomeId = curBiome === 'village' ? 'forest' : curBiome;
      const reg = REGION_DEFS[targetBiome];
      const ex = (reg.shrineTx + 8) * TILE_SIZE;
      const ey = (reg.shrineTy + 6) * TILE_SIZE;
      const kind: EnemyKind = targetBiome === 'forest' ? 'thorn_stalker' : targetBiome === 'desert' ? 'dune_raider' : targetBiome === 'frostfall' ? 'frost_wolf' : targetBiome === 'moonfen' ? 'lantern_witch' : 'rift_echo';
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        this.spawnEnemy(kind, ex + Math.cos(a) * 28, ey + Math.sin(a) * 20, 1.15);
      }
      this.worldEvent = {
        active: true,
        title: `Rift Breach in ${reg.name}`,
        biome: targetBiome,
        x: ex,
        y: ey,
        remaining: 3,
        timer: 65,
        rewardGold: 180 + reg.levelRange[0] * 14,
      };
      this.showBanner(`World Event: ${this.worldEvent.title}!`, 3.0);
    }
  }

  private updateCompanion(dt: number): void {
    const cid = this.save.activeCompanion;
    if (!cid) return;
    const def = COMPANIONS.find((c) => c.id === cid);
    if (!def) return;
    const cs = this.companionState;
    const targetX = this.player.x - this.player.facingX * 18;
    const targetY = this.player.y + 4;
    const dx = targetX - cs.x;
    const dy = targetY - cs.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) {
      cs.x += dx * Math.min(1, dt * 6);
      cs.y += dy * Math.min(1, dt * 6);
      cs.facingX = dx >= 0 ? 1 : -1;
    }
    if (this.phase !== 'playing') return;

    cs.attackTimer -= dt;
    if (cs.attackTimer <= 0) {
      const target = this.findNearestEnemy(this.player.x, this.player.y, 130);
      if (target) {
        cs.attackTimer = 1.65;
        const ang = Math.atan2(target.y - cs.y, target.x - cs.x);
        this.spawnProjectile({
          fromPlayer: true,
          x: cs.x,
          y: cs.y - 6,
          vx: Math.cos(ang) * 190,
          vy: Math.sin(ang) * 190,
          radius: 4,
          damage: Math.max(4, Math.round(this.getStats().atk * def.atkMult)),
          life: 0.9,
          color: def.color,
          style: 'bolt',
          pierce: 0,
          explodeRadius: 0,
          crit: false,
          status: def.attackElement,
        });
      }
    }
    if (def.healPct) {
      cs.healTimer -= dt;
      if (cs.healTimer <= 0 && this.player.hp < this.player.maxHp) {
        cs.healTimer = 5.5;
        const heal = Math.round(this.player.maxHp * def.healPct);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
        this.spawnText(this.player.x, this.player.y - 24, `+${heal}`, '#4ade80', 0.8);
      }
    }
  }

  private updateDungeonLogic(dt: number): void {
    const alive = this.enemies.filter((e) => e.state !== 'ko');
    if (alive.length > 0) return;

    if (this.dungeonMode === 'boss_rush') {
      const order = getBossRushOrder();
      this.dungeonClearedTimer += dt;
      if (this.dungeonClearedTimer >= 2.2) {
        this.dungeonClearedTimer = 0;
        this.bossRushIndex += 1;
        this.save.bossRushBest = Math.max(this.save.bossRushBest ?? 0, this.bossRushIndex);
        if (this.bossRushIndex >= order.length) {
          this.save.gold += 1500;
          this.save.ore += 18;
          this.showBanner('Boss Rush Conquered! +1500G +18 Ore', 3.4);
          this.exitDungeon();
          return;
        }
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.45));
        this.player.mp = this.player.maxMp;
        const nextKind = order[this.bossRushIndex];
        this.spawnEnemy(nextKind, 0, -26, 1 + this.bossRushIndex * 0.08);
        this.showBanner(`Boss Rush ${this.bossRushIndex + 1}/${order.length}: ${ENEMY_CONFIGS[nextKind].name}!`, 2.6);
        audio.playTelegraph();
        this.markDirty();
      }
      return;
    }

    if (this.dungeonMode === 'survival') {
      this.dungeonClearedTimer += dt;
      if (this.dungeonClearedTimer >= 2.0) {
        this.dungeonClearedTimer = 0;
        this.save.bestSurvivalWave = Math.max(this.save.bestSurvivalWave ?? 0, this.survivalWave);
        this.save.gold += 55 + this.survivalWave * 22;
        this.save.ore += 1;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.25));
        this.survivalWave += 1;
        this.spawnSurvivalWave(this.survivalWave);
        this.showBanner(`Survival Wave ${this.survivalWave}!`, 2.2);
        this.markDirty();
      }
      return;
    }

    if (this.dungeonMode === 'hidden') {
      if (!this.dungeonBossSpawned) {
        this.dungeonBossSpawned = true;
        const reg = this.hiddenDungeonRegion ? REGION_DEFS[this.hiddenDungeonRegion] : REGION_DEFS.forest;
        const mini = reg.bossKind ?? 'moss_warden';
        this.spawnEnemy(mini, 0, -25, 0.85);
        this.showBanner(`Vault Guardian Appears: ${ENEMY_CONFIGS[mini].name}!`, 2.6);
        audio.playTelegraph();
      } else {
        this.dungeonClearedTimer += dt;
        if (this.dungeonClearedTimer >= 2.8) {
          this.dungeonClearedTimer = 0;
          this.save.gold += 360;
          this.save.ore += 8;
          this.showBanner('Hidden Vault Cleared! +360G +8 Ore', 3.0);
          this.exitDungeon();
        }
      }
      return;
    }

    // Standard Rift Dungeon
    if (!this.dungeonBossSpawned) {
      const cfg = getDungeonFloorConfig(this.dungeonFloor);
      this.dungeonBossSpawned = true;
      const scale = 1 + (cfg.floor - 1) * 0.25;
      this.spawnEnemy(cfg.bossKind, 0, -25, scale);
      this.showBanner(`Boss Appears: ${cfg.bossName}!`, 2.8);
      this.trauma = 0.55;
      audio.playTelegraph();
      this.spawnBurst(0, -25, 28, '#c084fc', 95);
    } else {
      this.dungeonClearedTimer += dt;
      if (this.dungeonClearedTimer >= 3.2) {
        this.dungeonClearedTimer = 0;
        this.enterDungeon(this.dungeonFloor + 1);
      }
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const cls = CLASS_DEFS[this.save.heroClass];
    const stats = this.getStats();

    p.attackTimer = Math.max(0, p.attackTimer - dt);
    p.attackAnim = Math.max(0, p.attackAnim - dt * 5.2);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.potionCooldown = Math.max(0, p.potionCooldown - dt);
    p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
    if (p.comboWindow > 0) {
      p.comboWindow -= dt;
      if (p.comboWindow <= 0) p.attackCombo = 0;
    }
    p.whirlwindTimer = Math.max(0, p.whirlwindTimer - dt);
    p.venomTimer = Math.max(0, p.venomTimer - dt);
    this.attackBuffer = Math.max(0, this.attackBuffer - dt);
    for (let i = 0; i < 3; i++) p.skillCooldowns[i] = Math.max(0, p.skillCooldowns[i] - dt);

    // Auto-discover waystones as player explores
    if (!this.inDungeon) {
      for (const ws of this.world.waystones) {
        if (ws.region === 'village') continue;
        const disc = this.save.discoveredWaypoints ?? ['village'];
        if (!disc.includes(ws.region) && Math.hypot(p.x - ws.x, p.y - ws.y) < 76) {
          this.save.discoveredWaypoints = [...disc, ws.region];
          this.showBanner(`Waystone Discovered: ${REGION_DEFS[ws.region].name}!`, 2.4);
          audio.playHeal();
          this.markDirty();
        }
      }
    }

    p.mp = Math.min(p.maxMp, p.mp + (4.2 + p.maxMp * 0.025) * dt);
    if (p.ghostHp > p.hp) p.ghostHp = Math.max(p.hp, p.ghostHp - p.maxHp * 0.42 * dt);
    else p.ghostHp = p.hp;

    if (!this.inDungeon) {
      const dShrine = Math.hypot(p.x - this.world.shrinePos.x, p.y - this.world.shrinePos.y);
      if (dShrine < 54 && (p.hp < p.maxHp || p.mp < p.maxMp)) {
        this.shrineHealTimer -= dt;
        if (this.shrineHealTimer <= 0) {
          this.shrineHealTimer = 0.6;
          p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.14));
          p.mp = Math.min(p.maxMp, p.mp + Math.round(p.maxMp * 0.2));
          this.spawnBurst(p.x, p.y - 8, 5, '#7dd3fc', 35);
        }
      }
    }

    const damp = 1 - Math.exp(-14 * dt);
    p.scaleX += (1 - p.scaleX) * damp;
    p.scaleY += (1 - p.scaleY) * damp;

    let mx = this.joyX;
    let my = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;

    const manualLen = Math.hypot(mx, my);
    let wantsAutoAttack = this.attackHeld || this.keys.has('Space') || this.keys.has('KeyJ') || this.attackBuffer > 0;

    if (manualLen > 0.12) {
      this.questWalkTarget = null;
      mx /= Math.max(1, manualLen);
      my /= Math.max(1, manualLen);
    } else if (this.questWalkTarget && !this.inDungeon) {
      const dx = this.questWalkTarget.x - p.x;
      const dy = this.questWalkTarget.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 22) this.questWalkTarget = null;
      else {
        mx = dx / d;
        my = dy / d;
      }
    } else if (this.save.autoHunt) {
      if (p.hp < p.maxHp * 0.42 && this.save.hpPotions > 0 && p.potionCooldown <= 0) this.usePotion('hp');
      if (p.mp < p.maxMp * 0.25 && this.save.mpPotions > 0 && p.potionCooldown <= 0) this.usePotion('mp');
      const quest = getCurrentQuest(this.save.questIndex);
      const target = this.inDungeon
        ? this.findNearestEnemy(p.x, p.y, 400)
        : this.findNearestEnemy(p.x, p.y, 120) ?? this.findNearestEnemy(p.x, p.y, 400, quest.targetKind) ?? this.findNearestEnemy(p.x, p.y, 260);
      if (target) {
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > cls.attackRange * 0.82) {
          mx = dx / d;
          my = dy / d;
        } else {
          p.facingX = dx >= 0 ? 1 : -1;
          wantsAutoAttack = true;
          if (p.mp >= cls.skills[0].mpCost && p.skillCooldowns[0] <= 0) this.useSkill(0);
          else if (p.mp >= cls.skills[2].mpCost && p.skillCooldowns[2] <= 0 && target.maxHp >= 100) this.useSkill(2);
          else if (p.mp >= cls.skills[1].mpCost && p.skillCooldowns[1] <= 0) this.useSkill(1);
        }
      } else if (!this.inDungeon) {
        const dx = quest.targetX - p.x;
        const dy = quest.targetY - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 24) {
          mx = dx / d;
          my = dy / d;
        }
      }
    }

    this.playerMoving = Math.hypot(mx, my) > 0.06 || p.dashTimer > 0;
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      this.moveWithCollision(p, p.dashVx * dt, p.dashVy * dt);
      if (Math.random() < 0.7) {
        this.spawnParticle(p.x, p.y - 6, 4, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, 15, 2.5, '#f97316', 0.25, 0);
      }
    } else if (Math.hypot(mx, my) > 0.05) {
      const spd = stats.speed * (p.whirlwindTimer > 0 ? 0.82 : 1);
      const dx = mx * spd * dt;
      const dy = my * spd * dt;
      this.moveWithCollision(p, dx, dy);
      p.walkDist += Math.hypot(dx, dy);
      if (Math.abs(mx) > 0.1) p.facingX = mx >= 0 ? 1 : -1;
      p.facingY = my;
    }

    if (wantsAutoAttack && p.attackTimer <= 0) {
      this.performBasicAttack(stats.atk, stats.critChance);
      this.attackBuffer = 0;
    }
  }

  private performBasicAttack(atk: number, critChance: number): void {
    const p = this.player;
    const cls = CLASS_DEFS[this.save.heroClass];
    p.attackTimer = cls.attackCooldown;
    p.attackAnim = 1;
    p.attackCombo = p.comboWindow > 0 ? (p.attackCombo + 1) % 3 : 0;
    p.comboWindow = 1.25;
    p.scaleX = 1.15;
    p.scaleY = 0.88;

    const nearest = this.findNearestEnemy(p.x, p.y, cls.attackRange + 56);
    const angle = nearest ? Math.atan2(nearest.y - p.y, nearest.x - p.x) : Math.atan2(p.facingY * 0.2, p.facingX);
    if (nearest) p.facingX = Math.cos(angle) >= 0 ? 1 : -1;
    const weapElement = this.save.equipped.weapon?.element;

    if (this.save.heroClass === 'mage') {
      audio.playSwing('bolt');
      this.spawnProjectile({
        fromPlayer: true,
        x: p.x + Math.cos(angle) * 8,
        y: p.y - 8 + Math.sin(angle) * 4,
        vx: Math.cos(angle) * 205,
        vy: Math.sin(angle) * 205,
        radius: 4.5,
        damage: atk,
        life: 0.78,
        color: weapElement ? STATUS_COLORS[weapElement] : '#38bdf8',
        style: 'bolt',
        pierce: 0,
        explodeRadius: 0,
        crit: Math.random() < critChance,
        status: weapElement,
      });
      return;
    }

    const isWarrior = this.save.heroClass === 'warrior';
    audio.playSwing(isWarrior ? 'sword' : 'dagger');
    const isFinisher = p.attackCombo === 2;
    const reach = cls.attackRange + (isFinisher ? 8 : 0);
    const mult = isFinisher ? 1.45 : p.attackCombo === 1 ? 1.12 : 1.0;
    const color = isFinisher ? '#f5c15d' : isWarrior ? '#e2e8f0' : '#a7f3d0';
    this.spawnSlash(p.x + Math.cos(angle) * 10, p.y - 7 + Math.sin(angle) * 6, angle, reach, isFinisher ? Math.PI * 1.15 : Math.PI * 0.85, color, 'slash', 0.18);

    let hitAny = false;
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d <= reach + e.radius) {
        const ea = Math.atan2(dy, dx);
        const diff = Math.abs(Math.atan2(Math.sin(ea - angle), Math.cos(ea - angle)));
        if (diff <= 1.25 || d < 18) {
          this.damageSingleEnemy(e, atk, mult, critChance, color, isFinisher ? 52 : 28);
          if (weapElement && e.hp > 0) this.applyStatus(e, weapElement, 3.6);
          hitAny = true;
        }
      }
    }
    if (hitAny && isFinisher) {
      this.hitstop = Math.max(this.hitstop, 0.032);
      this.trauma = Math.max(this.trauma, 0.22);
    }
  }

  private damageEnemiesInRadius(
    cx: number,
    cy: number,
    radius: number,
    atk: number,
    mult: number,
    critChance: number,
    color: string,
    knockback: number,
    onHit?: (e: EnemyState) => void
  ): void {
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      if (Math.hypot(e.x - cx, e.y - cy) <= radius + e.radius) {
        this.damageSingleEnemy(e, atk, mult, critChance, color, knockback);
        if (onHit && e.hp > 0) onHit(e);
      }
    }
  }

  private damageSingleEnemy(e: EnemyState, atk: number, mult: number, critChance: number, fxColor: string, knockback = 25): void {
    if (e.state === 'ko') return;
    if (e.burrowed) e.burrowed = false;
    const stats = this.getStats();
    const vulnMult = (e.vulnerableTimer > 0 ? 1.45 : 1) * (e.statuses.shadow > 0 ? 1.25 : 1);
    const { damage, crit } = calculateDamage(atk, mult * vulnMult, e.def, critChance, Math.random());
    e.hp -= damage;
    e.hitFlash = 0.08;
    e.scaleX = 1.22;
    e.scaleY = 0.78;
    if (stats.lifestealPct > 0) {
      const heal = Math.max(1, Math.round(damage * stats.lifestealPct));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    }
    const dx = e.x - this.player.x;
    const dy = e.y - this.player.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    if (!e.isBoss && knockback > 0) this.moveWithCollision(e, (dx / d) * knockback * 0.12, (dy / d) * knockback * 0.12);

    audio.playHit(crit);
    this.spawnText(e.x + (Math.random() - 0.5) * 10, e.y - (e.isBoss ? 44 : 18), crit ? `${damage}!` : `${damage}`, crit ? '#facc15' : fxColor === '#e2e8f0' ? '#ffffff' : fxColor, crit ? 1.25 : 0.95);
    this.spawnBurst(e.x, e.y - 8, crit ? 10 : 6, crit ? '#facc15' : fxColor, crit ? 70 : 48);
    if (crit) {
      this.hitstop = Math.max(this.hitstop, 0.036);
      this.trauma = Math.max(this.trauma, 0.24);
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: EnemyState): void {
    e.hp = 0;
    e.state = 'ko';
    e.koTimer = 0.38;
    e.hasToken = false;

    audio.playEnemyKo(e.isBoss);
    this.hitstop = Math.max(this.hitstop, e.isBoss ? 0.08 : 0.038);
    this.trauma = Math.max(this.trauma, e.isBoss ? 0.85 : 0.28);
    this.spawnBurst(e.x, e.y - 10, e.isBoss ? 34 : 14, e.isBoss ? '#c084fc' : '#86efac', e.isBoss ? 115 : 68);

    this.save.kills += 1;
    this.save.score += e.isBoss ? 800 : e.maxHp;
    this.save.bestScore = Math.max(this.save.bestScore, this.save.score);

    const lvRes = applyLevelUps(this.save.level, this.save.xp + e.xpReward);
    this.save.level = lvRes.level;
    this.save.xp = lvRes.xp;
    if (lvRes.levelsGained > 0) {
      this.save.skillPoints = (this.save.skillPoints ?? 0) + lvRes.levelsGained;
      this.syncPlayerStats(false);
      this.player.hp = this.player.maxHp;
      this.player.ghostHp = this.player.maxHp;
      this.player.mp = this.player.maxMp;
      audio.playLevelUp();
      this.spawnBurst(this.player.x, this.player.y - 10, 26, '#f5c15d', 90);
      this.spawnText(this.player.x, this.player.y - 34, `LEVEL ${this.save.level}!`, '#f5c15d', 1.35);
      this.showBanner(`Reached Level ${this.save.level}! +${lvRes.levelsGained} Skill Pt`, 2.4);
    }

    this.spawnLoot(e.x, e.y, 'gold', e.goldReward);
    if (Math.random() < e.oreChance) this.spawnLoot(e.x + 8, e.y + 3, 'ore', e.isBoss ? 4 : 1);
    const eCfg = ENEMY_CONFIGS[e.kind];
    if (eCfg.resourceDrop && Math.random() < (e.isBoss ? 1 : 0.36)) {
      this.spawnLoot(e.x - 10, e.y + 4, 'resource', e.isBoss ? 2 : 1, undefined, eCfg.resourceDrop);
    }
    if (Math.random() < (e.isBoss ? 1 : 0.14)) this.spawnLoot(e.x - 8, e.y + 2, 'hp_potion', 1);
    if (Math.random() < (e.isBoss ? 1 : 0.11)) this.spawnLoot(e.x + 4, e.y - 6, 'mp_potion', 1);

    // Equipment drops with rarity & stat rolls!
    if (e.isBoss) {
      const minRar: GearRarity = this.inDungeon ? getDungeonFloorConfig(this.dungeonFloor).minRarity : getMinRarityForBoss(e.kind);
      const item = rollEquipmentDrop(this.save.level + (this.inDungeon ? this.dungeonFloor : 2), Math.random, minRar);
      this.spawnLoot(e.x, e.y - 4, 'gear_item', 1, item);
    } else if (Math.random() < (this.inDungeon ? 0.18 : 0.11)) {
      const item = rollEquipmentDrop(this.save.level + (this.inDungeon ? this.dungeonFloor - 1 : 0), Math.random, 'common');
      this.spawnLoot(e.x, e.y, 'gear_item', 1, item);
    }

    // World event progress
    if (this.worldEvent && !this.inDungeon && distSq(e.x, e.y, this.worldEvent.x, this.worldEvent.y) < 180 * 180) {
      this.worldEvent.remaining -= 1;
      if (this.worldEvent.remaining <= 0) {
        this.save.gold += this.worldEvent.rewardGold;
        this.save.ore += 4;
        this.showBanner(`Breach Cleared! +${this.worldEvent.rewardGold}G +4 Ore`, 2.6);
        this.worldEvent = null;
      }
    }

    // Campaign & Side Quest progress
    if (!this.inDungeon) {
      const quest = getCurrentQuest(this.save.questIndex);
      if (quest.targetKind === e.kind) {
        this.save.questProgress += 1;
        if (this.save.questProgress >= quest.required) {
          this.save.gold += quest.rewardGold;
          this.save.ore += quest.rewardOre;
          if (quest.rewardResource) {
            const res = this.save.resources ?? { ...EMPTY_RESOURCES };
            res[quest.rewardResource.kind] = (res[quest.rewardResource.kind] ?? 0) + quest.rewardResource.amount;
            this.save.resources = { ...res };
          }
          const qlv = applyLevelUps(this.save.level, this.save.xp + quest.rewardXp);
          if (qlv.levelsGained > 0) this.save.skillPoints = (this.save.skillPoints ?? 0) + qlv.levelsGained;
          this.save.level = qlv.level;
          this.save.xp = qlv.xp;
          this.syncPlayerStats(true);
          this.save.questIndex = (this.save.questIndex + 1) % QUEST_CHAIN.length;
          this.save.questProgress = 0;
          audio.playUpgrade();
          this.showBanner(`Quest Clear! +${quest.rewardGold}G +${quest.rewardOre} Ore`, 2.8);
        }
      }

      // Side quests
      for (const sq of SIDE_QUESTS) {
        if ((this.save.completedSideQuests ?? []).includes(sq.id)) continue;
        if (sq.targetKind === e.kind) {
          const prog = (this.sideQuestProgress[sq.id] ?? 0) + 1;
          this.sideQuestProgress[sq.id] = prog;
          if (prog >= sq.required) {
            this.save.completedSideQuests = [...(this.save.completedSideQuests ?? []), sq.id];
            this.save.gold += sq.rewardGold;
            this.save.ore += sq.rewardOre;
            this.showBanner(`${sq.title} Clear! +${sq.rewardGold}G`, 2.6);
            audio.playUpgrade();
          }
        }
      }
    }

    if (e.isBoss) {
      this.save.bossDefeats += 1;
      const defeated = this.save.defeatedBosses ?? [];
      if (!defeated.includes(e.kind)) this.save.defeatedBosses = [...defeated, e.kind];

      // Unlock dependent regions
      const unlocked = new Set<BiomeId>(this.save.unlockedRegions ?? ['village', 'forest', 'desert', 'ruins']);
      for (const reg of REGION_LIST) {
        if (reg.unlockBoss === e.kind) {
          unlocked.add(reg.id);
          this.showBanner(`Region Unlocked: ${reg.name}!`, 3.2);
        }
      }
      this.save.unlockedRegions = Array.from(unlocked);

      // Grant unique Boss Relic on first kill!
      const relicEntry = Object.values(BOSS_RELICS).find((r) => r.bossKind === e.kind);
      const relics = this.save.bossRelics ?? [];
      if (relicEntry && !relics.includes(relicEntry.id)) {
        this.save.bossRelics = [...relics, relicEntry.id];
        const relicItem: GearItem = {
          id: relicEntry.id,
          name: relicEntry.name,
          slot: relicEntry.slot,
          rarity: 'mythic',
          level: Math.max(10, this.save.level),
          atk: relicEntry.atk,
          hp: relicEntry.hp,
          def: relicEntry.def,
          mp: relicEntry.mp,
          critPct: relicEntry.critPct,
          element: relicEntry.element,
          isRelic: true,
          relicEffect: relicEntry.effectText,
        };
        if (this.save.inventory.length < 24) this.save.inventory.unshift(relicItem);
        this.spawnText(e.x, e.y - 38, `RELIC: ${relicEntry.name}!`, '#f5c15d', 1.1);
      }

      if (this.inDungeon) {
        if (this.dungeonMode === 'rift') {
          const cfg = getDungeonFloorConfig(this.dungeonFloor);
          this.save.gold += cfg.rewardGold;
          this.save.ore += cfg.rewardOre;
          this.save.highestDungeonFloor = Math.max(this.save.highestDungeonFloor, this.dungeonFloor + 1);
          this.showBanner(`Floor ${cfg.floor} Cleared! Next floor in 3s`, 3.0);
        }
        this.dungeonClearedTimer = 0;
      } else {
        if (e.kind === 'titan' && !(this.save.seenCutscenes ?? []).includes('malachar_reveal')) {
          this.showCutscene('malachar_reveal');
        } else if (e.kind === 'malachar') {
          this.save.storyComplete = true;
          this.showCutscene('ending');
        } else {
          this.showBanner(`${e.name} Defeated!`, 3.0);
        }
        this.respawnQueue.push({ kind: e.kind, x: e.spawnX, y: e.spawnY, timer: 45 });
      }
    } else if (!this.inDungeon) {
      this.respawnQueue.push({ kind: e.kind, x: e.spawnX, y: e.spawnY, timer: 11 + Math.random() * 5 });
    }
    this.markDirty();
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const stats = this.getStats();
    let activeTokens = 0;
    for (const e of this.enemies) if (e.hasToken && e.state !== 'ko') activeTokens++;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.vulnerableTimer = Math.max(0, e.vulnerableTimer - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.statuses.fire = Math.max(0, e.statuses.fire - dt);
      e.statuses.ice = Math.max(0, e.statuses.ice - dt);
      e.statuses.poison = Math.max(0, e.statuses.poison - dt);
      e.statuses.lightning = Math.max(0, e.statuses.lightning - dt);
      e.statuses.root = Math.max(0, e.statuses.root - dt);
      e.statuses.shadow = Math.max(0, e.statuses.shadow - dt);

      const damp = 1 - Math.exp(-12 * dt);
      e.scaleX += (1 - e.scaleX) * damp;
      e.scaleY += (1 - e.scaleY) * damp;

      if (e.state === 'ko') {
        e.koTimer -= dt;
        if (e.koTimer <= 0) this.enemies.splice(i, 1);
        continue;
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy);

      // Performance culling for huge 264x216 world: skip AI for distant mobs
      if (!this.inDungeon && d > 390) continue;

      // Status DoT ticks (fire & poison scaled by skill-tree statusPowerPct)
      if (e.statuses.fire > 0 || e.statuses.poison > 0 || e.poisonTimer > 0) {
        e.poisonTimer = Math.max(0, e.poisonTimer - dt);
        e.statusTick -= dt;
        if (e.statusTick <= 0) {
          e.statusTick = 0.65;
          const mult = 1 + stats.statusPowerPct;
          if (e.statuses.fire > 0) {
            const dmg = Math.max(3, Math.round(e.maxHp * 0.045 * mult));
            e.hp -= dmg;
            this.spawnText(e.x + 4, e.y - 20, `${dmg}`, '#f97316', 0.78);
          }
          if (e.statuses.poison > 0 || e.poisonTimer > 0) {
            const dmg = Math.max(3, Math.round(e.maxHp * 0.05 * mult));
            e.hp -= dmg;
            this.spawnText(e.x - 4, e.y - 18, `${dmg}`, '#4ade80', 0.78);
          }
          if (e.hp <= 0) {
            this.killEnemy(e);
            continue;
          }
        }
      }

      // Multi-phase Boss Transitions (Phase 2 @ 66%, Phase 3 @ 33%)
      if (e.isBoss) {
        if (e.phase === 1 && e.hp <= e.maxHp * 0.66) {
          e.phase = 2;
          this.showBanner(`${e.name} enters Phase II!`, 2.5);
          this.trauma = Math.max(this.trauma, 0.5);
          this.spawnBurst(e.x, e.y - 20, 26, '#f97316', 100);
          this.spawnSlash(e.x, e.y - 6, 0, 56, Math.PI * 2, '#f97316', 'ring', 0.45);
        } else if (e.phase === 2 && e.hp <= e.maxHp * 0.33) {
          e.phase = 3;
          this.showBanner(`${e.name} unleashes Final Phase!`, 2.8);
          this.trauma = Math.max(this.trauma, 0.65);
          this.spawnBurst(e.x, e.y - 20, 34, '#e879f9', 120);
          this.spawnSlash(e.x, e.y - 6, 0, 74, Math.PI * 2, '#e879f9', 'ring', 0.5);
        }
      }

      const rooted = e.statuses.root > 0;
      const spd = rooted ? 0 : e.speed * (e.slowTimer > 0 || e.statuses.ice > 0 ? 0.48 : 1) * (e.isBoss ? 1 + (e.phase - 1) * 0.16 : 1);
      const dHome = Math.hypot(e.spawnX - e.x, e.spawnY - e.y);
      const aggroRange = this.inDungeon ? 420 : e.isBoss ? 210 : 138;
      const inVillage = !this.inDungeon && getBiomeAt(p.x, p.y) === 'village';

      if (!this.inDungeon && (inVillage || d > aggroRange * 1.65 || dHome > 260)) {
        e.hasToken = false;
        if (dHome > 10 && !rooted && e.policy !== 'turret') {
          const mx = ((e.spawnX - e.x) / dHome) * spd * 0.9 * dt;
          const my = ((e.spawnY - e.y) / dHome) * spd * 0.9 * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        e.state = 'idle';
        continue;
      }

      // Sand Burrower pops out when hero gets close
      if (e.policy === 'burrower' && e.burrowed && d < 66) {
        e.burrowed = false;
        this.spawnBurst(e.x, e.y, 14, '#e3be84', 65);
        this.spawnSlash(e.x, e.y - 4, 0, 26, Math.PI * 2, '#e3be84', 'ring', 0.25);
        if (d < 28) this.damagePlayer(e.atk);
      }

      const wantAttack = d < aggroRange && e.attackCooldown <= 0 && e.state !== 'windup' && e.state !== 'attack';
      if (wantAttack && !e.hasToken && (e.isBoss || activeTokens < MAX_ATTACK_TOKENS)) {
        e.hasToken = true;
        activeTokens++;
      }

      if (e.state === 'windup') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          if (e.policy === 'charger') {
            e.state = 'attack';
            e.stateTimer = 0.34;
          } else if (e.policy === 'kiter' || e.policy === 'archer' || e.policy === 'turret') {
            const ang = Math.atan2(dy, dx);
            const shots = e.policy === 'archer' ? 2 : 1;
            const col = e.policy === 'turret' ? '#38bdf8' : e.policy === 'archer' ? '#facc15' : '#c084fc';
            for (let s = 0; s < shots; s++) {
              const a = ang + (shots === 2 ? (s === 0 ? -0.14 : 0.14) : 0);
              this.spawnProjectile({ fromPlayer: false, x: e.x, y: e.y - 8, vx: Math.cos(a) * 124, vy: Math.sin(a) * 124, radius: 4.5, damage: e.atk, life: 2.1, color: col, style: 'spore', pierce: 0, explodeRadius: 0, crit: false });
            }
            e.state = 'recover'; e.stateTimer = 0.4; e.attackCooldown = e.policy === 'turret' ? 1.9 : 2.1; e.hasToken = false;
          } else if (e.policy === 'caster') {
            this.spawnHazard(false, e.targetX, e.targetY, 26, 0.72, e.atk, '#f97316', 'flame');
            e.state = 'recover'; e.stateTimer = 0.5; e.attackCooldown = 2.45; e.hasToken = false;
          } else if (e.policy === 'boss') {
            e.attackPatternIdx = (e.attackPatternIdx + 1) % 3;
            const col =
              e.kind === 'moss_warden' ? '#4ade80'
                : e.kind === 'ember_monarch' ? '#f97316'
                  : e.kind === 'frostbound_colossus' ? '#38bdf8'
                    : e.kind === 'tempest_leviathan' ? '#facc15'
                      : e.kind === 'mire_matriarch' ? '#22c55e'
                        : e.kind === 'skyforge_wyrm' ? '#fb923c'
                          : '#c084fc';
            if (e.attackPatternIdx === 0) {
              // Radial elemental nova
              const count = 6 + e.phase * 3;
              for (let k = 0; k < count; k++) {
                const a = (k / count) * Math.PI * 2 + this.simTime;
                this.spawnProjectile({ fromPlayer: false, x: e.x, y: e.y - 16, vx: Math.cos(a) * (92 + e.phase * 14), vy: Math.sin(a) * (92 + e.phase * 14), radius: 5, damage: e.atk, life: 2.3, color: col, style: 'crystal', pierce: 0, explodeRadius: 0, crit: false });
              }
            } else if (e.attackPatternIdx === 1) {
              // Telegraphed AoE slam + counterplay vulnerability window!
              const rings = e.phase >= 3 ? 2 : 1;
              for (let r = 0; r < rings; r++) {
                this.spawnHazard(false, p.x + (r * 38 - (rings - 1) * 19), p.y, 34 + e.phase * 5, 0.8, Math.round(e.atk * 1.15), col, 'boss_slam');
              }
              e.vulnerableTimer = 2.0; // Player can punish boss with 1.45x damage!
            } else {
              // Aimed triple barrage
              const baseAng = Math.atan2(dy, dx);
              for (let k = -1; k <= 1; k++) {
                const a = baseAng + k * 0.24;
                this.spawnProjectile({ fromPlayer: false, x: e.x, y: e.y - 14, vx: Math.cos(a) * 138, vy: Math.sin(a) * 138, radius: 5, damage: Math.round(e.atk * 0.95), life: 2.1, color: col, style: 'crystal', pierce: 0, explodeRadius: 0, crit: false });
              }
            }
            e.state = 'recover'; e.stateTimer = e.vulnerableTimer > 0 ? 0.95 : 0.48; e.attackCooldown = Math.max(1.2, 2.2 - e.phase * 0.28); e.hasToken = false;
          } else {
            if (d < e.radius + p.radius + 16) {
              this.damagePlayer(e.atk);
              if (e.policy === 'leech') {
                e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.08));
              }
            }
            e.state = 'recover'; e.stateTimer = 0.3; e.attackCooldown = e.policy === 'flanker' || e.policy === 'harpy' ? 1.15 : 1.5; e.hasToken = false;
          }
        }
        continue;
      }

      if (e.state === 'attack' && e.policy === 'charger') {
        e.stateTimer -= dt;
        this.moveWithCollision(e, e.chargeDx * 148 * dt, e.chargeDy * 148 * dt);
        e.walkDist += 148 * dt;
        if (d < e.radius + p.radius + 6) {
          this.damagePlayer(e.atk);
          e.stateTimer = 0;
        }
        if (e.stateTimer <= 0) { e.state = 'recover'; e.stateTimer = 0.55; e.attackCooldown = 2.35; e.hasToken = false; }
        continue;
      }

      if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
        continue;
      }

      if (e.policy === 'hopper' || e.policy === 'leech') {
        if (d > e.radius + p.radius + 4) {
          const hop = e.policy === 'leech' ? 1.0 : 0.6 + Math.abs(Math.sin(this.simTime * 6 + e.id)) * 0.75;
          const mx = (dx / Math.max(1, d)) * spd * hop * dt;
          const my = (dy / Math.max(1, d)) * spd * hop * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        if (e.hasToken && d < 24) { e.state = 'windup'; e.stateTimer = 0.32; audio.playTelegraph(); }
      } else if (e.policy === 'kiter' || e.policy === 'archer') {
        const moveDir = d < 72 ? -1 : d > 112 ? 1 : 0;
        if (moveDir !== 0) {
          const mx = (dx / Math.max(1, d)) * spd * moveDir * dt;
          const my = (dy / Math.max(1, d)) * spd * moveDir * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        if (e.hasToken && d < 132) { e.state = 'windup'; e.stateTimer = 0.45; audio.playTelegraph(); }
      } else if (e.policy === 'turret') {
        if (e.hasToken && d < 145) { e.state = 'windup'; e.stateTimer = 0.5; audio.playTelegraph(); }
      } else if (e.policy === 'charger') {
        if (d > 56) {
          const mx = (dx / Math.max(1, d)) * spd * dt;
          const my = (dy / Math.max(1, d)) * spd * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        if (e.hasToken && d < 98) {
          e.state = 'windup'; e.stateTimer = 0.58;
          e.chargeDx = dx / Math.max(1, d); e.chargeDy = dy / Math.max(1, d);
          audio.playTelegraph();
        }
      } else if (e.policy === 'flanker' || e.policy === 'harpy') {
        const nx = dx / Math.max(1, d);
        const ny = dy / Math.max(1, d);
        const radial = d > 44 ? 0.85 : -0.15;
        const mx = (nx * radial + -ny * e.strafeDir * 0.72) * spd * dt;
        const my = (ny * radial + nx * e.strafeDir * 0.72) * spd * dt;
        this.moveWithCollision(e, mx, my);
        e.walkDist += Math.hypot(mx, my);
        if (e.hasToken && d < 32) { e.state = 'windup'; e.stateTimer = 0.34; audio.playTelegraph(); }
      } else if (e.policy === 'burrower') {
        if (d > 18) {
          const mx = (dx / Math.max(1, d)) * spd * dt;
          const my = (dy / Math.max(1, d)) * spd * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        if (e.hasToken && d < 28) { e.state = 'windup'; e.stateTimer = 0.36; audio.playTelegraph(); }
      } else if (e.policy === 'caster') {
        if (d > 92) {
          const mx = (dx / Math.max(1, d)) * spd * dt;
          const my = (dy / Math.max(1, d)) * spd * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        if (e.hasToken && d < 125) { e.state = 'windup'; e.stateTimer = 0.45; e.targetX = p.x; e.targetY = p.y; audio.playTelegraph(); }
      } else if (e.policy === 'boss') {
        if (d > 68) {
          const mx = (dx / Math.max(1, d)) * spd * dt;
          const my = (dy / Math.max(1, d)) * spd * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        if (e.hasToken && d < 195) { e.state = 'windup'; e.stateTimer = 0.56; e.targetX = p.x; e.targetY = p.y; audio.playTelegraph(); }
      }
    }
  }

  private damagePlayer(rawAtk: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.defeatDelayTimer > 0 || this.phase !== 'playing') return;
    const stats = this.getStats();
    const dmg = Math.max(2, Math.round(rawAtk - stats.def * 0.65));
    p.hp = Math.max(0, p.hp - dmg);
    p.hitFlash = 0.14;
    p.invulnTimer = 0.52;
    p.scaleX = 1.24;
    p.scaleY = 0.78;
    audio.playPlayerHurt();
    this.trauma = Math.max(this.trauma, 0.36);
    this.spawnText(p.x, p.y - 24, `-${dmg}`, '#f87171', 1.05);
    this.spawnBurst(p.x, p.y - 10, 10, '#ef4444', 58);

    if (p.hp <= 0) {
      audio.playDefeat();
      this.defeatDelayTimer = 0.58;
      this.trauma = 0.65;
      this.save.autoHunt = false;
      this.emitHud();
    }
  }

  private updateAllies(dt: number): void {
    for (const a of this.allies) {
      const patrolX = a.homeX + Math.sin(this.simTime * 0.5 + a.id) * 28;
      const patrolY = a.homeY + Math.cos(this.simTime * 0.4 + a.id) * 16;
      const dx = patrolX - a.x;
      const dy = patrolY - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const mv = Math.min(d, 24 * dt);
        a.x += (dx / d) * mv;
        a.y += (dy / d) * mv;
        a.walkDist += mv;
        a.facingX = dx >= 0 ? 1 : -1;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (const pr of this.projectiles) {
      if (!pr.active) continue;
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.life <= 0 || this.isBlocked(pr.x, pr.y, 2)) {
        if (pr.explodeRadius > 0) this.triggerExplosion(pr);
        pr.active = false;
        continue;
      }
      if (pr.fromPlayer) {
        for (const e of this.enemies) {
          if (e.state === 'ko' || pr.hitIds.includes(e.id)) continue;
          if (distSq(pr.x, pr.y, e.x, e.y - 6) <= (pr.radius + e.radius + 4) ** 2) {
            if (pr.explodeRadius > 0) {
              this.triggerExplosion(pr);
              pr.active = false;
              break;
            }
            pr.hitIds.push(e.id);
            this.damageSingleEnemy(e, pr.damage, 1, pr.crit ? 1 : 0, pr.color, 22);
            if (pr.status && e.hp > 0) this.applyStatus(e, pr.status, 3.8);
            if (pr.pierce > 0) pr.pierce -= 1;
            else { pr.active = false; break; }
          }
        }
      } else if (distSq(pr.x, pr.y, this.player.x, this.player.y - 6) <= (pr.radius + this.player.radius + 2) ** 2) {
        this.damagePlayer(pr.damage);
        pr.active = false;
      }
    }
  }

  private triggerExplosion(pr: Projectile): void {
    this.spawnSlash(pr.x, pr.y, 0, pr.explodeRadius, Math.PI * 2, '#f97316', 'ring', 0.3);
    this.spawnBurst(pr.x, pr.y, 20, '#fb923c', 88);
    this.trauma = Math.max(this.trauma, 0.36);
    this.hitstop = Math.max(this.hitstop, 0.035);
    this.damageEnemiesInRadius(pr.x, pr.y, pr.explodeRadius, pr.damage, 1, pr.crit ? 1 : 0, '#f97316', 55, (e) => {
      if (pr.status) this.applyStatus(e, pr.status, 3.8);
    });
  }

  private updateHazards(dt: number): void {
    for (const h of this.hazards) {
      if (!h.active) continue;
      h.timer += dt;
      if (!h.triggered && h.timer >= h.duration) {
        h.triggered = true;
        this.spawnBurst(h.x, h.y, 18, h.color, 76);
        this.spawnSlash(h.x, h.y, 0, h.radius, Math.PI * 2, h.color, 'ring', 0.28);
        if (h.fromPlayer) this.damageEnemiesInRadius(h.x, h.y, h.radius, h.damage, 1, 0.15, h.color, 45);
        else {
          this.trauma = Math.max(this.trauma, 0.28);
          if (Math.hypot(this.player.x - h.x, this.player.y - h.y) <= h.radius + this.player.radius) this.damagePlayer(h.damage);
        }
        h.active = false;
      }
    }
  }

  private updateLoots(dt: number): void {
    const p = this.player;
    for (const l of this.loots) {
      if (!l.active) continue;
      l.life += dt;
      if (l.z > 0 || l.vz > 0) {
        l.vz -= 280 * dt;
        l.z += l.vz * dt;
        if (l.z < 0) {
          l.z = 0;
          l.vz = Math.abs(l.vz) * 0.35;
          if (l.vz < 18) l.vz = 0;
        }
      }
      const d = Math.hypot(p.x - l.x, p.y - l.y);
      if (d < 60 && l.life > 0.2) {
        l.x += ((p.x - l.x) / Math.max(1, d)) * 130 * dt;
        l.y += ((p.y - l.y) / Math.max(1, d)) * 130 * dt;
      }
      if (d < 15 && l.life > 0.18) {
        l.active = false;
        if (l.kind === 'gold') {
          this.save.gold += l.amount;
          audio.playPickup('gold');
          this.spawnText(l.x, l.y - 12, `+${l.amount}G`, '#facc15', 0.85);
        } else if (l.kind === 'ore') {
          this.save.ore += l.amount;
          audio.playPickup('ore');
          this.spawnText(l.x, l.y - 12, `+${l.amount} Ore`, '#38bdf8', 0.88);
        } else if (l.kind === 'hp_potion') {
          this.save.hpPotions += l.amount;
          audio.playPickup('potion');
          this.spawnText(l.x, l.y - 12, '+HP Pot', '#4ade80', 0.85);
        } else if (l.kind === 'mp_potion') {
          this.save.mpPotions += l.amount;
          audio.playPickup('potion');
          this.spawnText(l.x, l.y - 12, '+MP Pot', '#60a5fa', 0.85);
        } else if (l.kind === 'resource' && l.resourceKind) {
          const res = this.save.resources ?? { ...EMPTY_RESOURCES };
          res[l.resourceKind] = (res[l.resourceKind] ?? 0) + l.amount;
          this.save.resources = { ...res };
          audio.playPickup('ore');
          this.spawnText(l.x, l.y - 12, `+${l.amount} ${RESOURCE_LABELS[l.resourceKind]}`, RESOURCE_COLORS[l.resourceKind], 0.88);
        } else if (l.kind === 'gear_item' && l.item) {
          audio.playPickup('gear');
          if (this.save.inventory.length < 24) {
            this.save.inventory.unshift(l.item);
            this.spawnText(l.x, l.y - 16, l.item.name, RARITY_COLORS[l.item.rarity], 0.92);
            this.showBanner(`Found ${RARITY_LABELS[l.item.rarity]} ${l.item.name}!`, 2.4);
          } else {
            const val = getSalvageValue(l.item);
            this.save.gold += val.gold;
            this.save.ore += val.ore;
            this.spawnText(l.x, l.y - 14, `Bag full +${val.gold}G`, '#facc15', 0.82);
          }
        }
        this.markDirty();
      } else if (l.life > 45) {
        l.active = false;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) { pt.active = false; continue; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vz -= pt.gravity * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
    }
  }

  private updateTexts(dt: number): void {
    for (const t of this.texts) {
      if (!t.active) continue;
      t.life -= dt; t.y += t.vy * dt; t.vy *= 0.94;
      if (t.life <= 0) t.active = false;
    }
  }

  private updateSlashes(dt: number): void {
    for (const s of this.slashes) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) s.active = false;
    }
  }

  private updateRespawns(dt: number): void {
    for (let i = this.respawnQueue.length - 1; i >= 0; i--) {
      const r = this.respawnQueue[i];
      r.timer -= dt;
      if (r.timer <= 0) {
        this.spawnEnemy(r.kind, r.x, r.y);
        this.respawnQueue.splice(i, 1);
      }
    }
  }

  private isBlocked(x: number, y: number, radius: number): boolean {
    if (this.inDungeon) {
      const hw = DUNGEON_W / 2 - 14;
      const hh = DUNGEON_H / 2 - 14;
      return x < -hw + radius || x > hw - radius || y < -hh + radius || y > hh - radius;
    }
    if (x < radius + 16 || y < radius + 16 || x > WORLD_W - radius - 16 || y > WORLD_H - radius - 16) return true;
    const checkTile = (px: number, py: number) => {
      const tx = Math.floor(px / TILE_SIZE);
      const ty = Math.floor(py / TILE_SIZE);
      if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return true;
      return this.world.solid[ty * MAP_COLS + tx] === 1;
    };
    return (
      checkTile(x - radius, y - radius * 0.5) ||
      checkTile(x + radius, y - radius * 0.5) ||
      checkTile(x - radius, y + radius * 0.5) ||
      checkTile(x + radius, y + radius * 0.5)
    );
  }

  private moveWithCollision(ent: { x: number; y: number; radius: number }, dx: number, dy: number): void {
    if (!this.isBlocked(ent.x + dx, ent.y, ent.radius)) ent.x += dx;
    if (!this.isBlocked(ent.x, ent.y + dy, ent.radius)) ent.y += dy;
    if (!this.inDungeon) {
      const chunkPx = CHUNK_TILES * TILE_SIZE;
      const cx = Math.floor(ent.x / chunkPx);
      const cy = Math.floor(ent.y / chunkPx);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const bucket = this.world.propsByChunk.get(`${cx + ox},${cy + oy}`);
          if (!bucket) continue;
          for (const prop of bucket) {
            if (prop.solidRadius <= 0) continue;
            const px = ent.x - prop.x;
            const py = ent.y - prop.y;
            const minD = prop.solidRadius + ent.radius;
            const dsq = px * px + py * py;
            if (dsq < minD * minD && dsq > 0.01) {
              const d = Math.sqrt(dsq);
              ent.x += (px / d) * (minD - d) * 0.65;
              ent.y += (py / d) * (minD - d) * 0.65;
            }
          }
        }
      }
    }
  }

  private findNearestEnemy(x: number, y: number, maxRange: number, kind?: EnemyKind): EnemyState | null {
    let best: EnemyState | null = null;
    let bestDsq = maxRange * maxRange;
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      if (kind && e.kind !== kind) continue;
      const dsq = distSq(x, y, e.x, e.y);
      if (dsq < bestDsq) { bestDsq = dsq; best = e; }
    }
    return best;
  }

  private spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, color: string, life: number, gravity = 180): void {
    for (const pt of this.particles) {
      if (!pt.active) {
        pt.active = true; pt.x = x; pt.y = y; pt.z = z; pt.vx = vx; pt.vy = vy; pt.vz = vz; pt.size = size; pt.color = color; pt.life = life; pt.maxLife = life; pt.gravity = gravity;
        return;
      }
    }
  }

  private spawnBurst(x: number, y: number, count: number, color: string, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.7) * speed;
      this.spawnParticle(x, y, 4, Math.cos(a) * spd, Math.sin(a) * spd * 0.7, 35 + Math.random() * 55, 1.8 + Math.random() * 1.5, color, 0.28 + Math.random() * 0.25, 210);
    }
  }

  private spawnProjectile(cfg: Omit<Projectile, 'active' | 'maxLife' | 'hitIds'>): void {
    for (const pr of this.projectiles) {
      if (!pr.active) {
        pr.active = true; pr.fromPlayer = cfg.fromPlayer; pr.x = cfg.x; pr.y = cfg.y; pr.vx = cfg.vx; pr.vy = cfg.vy; pr.radius = cfg.radius;
        pr.damage = cfg.damage; pr.life = cfg.life; pr.maxLife = cfg.life; pr.color = cfg.color; pr.style = cfg.style; pr.pierce = cfg.pierce; pr.explodeRadius = cfg.explodeRadius; pr.crit = cfg.crit; pr.hitIds.length = 0;
        return;
      }
    }
  }

  private spawnHazard(fromPlayer: boolean, x: number, y: number, radius: number, duration: number, damage: number, color: string, kind: HazardRing['kind']): void {
    for (const h of this.hazards) {
      if (!h.active) {
        h.active = true; h.fromPlayer = fromPlayer; h.x = x; h.y = y; h.radius = radius; h.timer = 0; h.duration = duration; h.damage = damage; h.color = color; h.kind = kind; h.triggered = false;
        return;
      }
    }
  }

  private spawnLoot(x: number, y: number, kind: LootDrop['kind'], amount: number, item?: GearItem, resourceKind?: ResourceKind): void {
    for (const l of this.loots) {
      if (!l.active) {
        l.active = true; l.x = x + (Math.random() - 0.5) * 14; l.y = y + (Math.random() - 0.5) * 10; l.z = 6; l.vz = 92; l.kind = kind; l.amount = amount; l.item = item; l.resourceKind = resourceKind; l.life = 0; l.bobOffset = Math.random() * Math.PI * 2;
        return;
      }
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, scale = 1): void {
    for (const t of this.texts) {
      if (!t.active) {
        t.active = true; t.x = x; t.y = y; t.vy = -34; t.text = text; t.color = color; t.life = 0.85; t.maxLife = 0.85; t.scale = scale;
        return;
      }
    }
  }

  private spawnSlash(x: number, y: number, angle: number, radius: number, arc: number, color: string, kind: SlashEffect['kind'], life: number): void {
    for (const s of this.slashes) {
      if (!s.active) {
        s.active = true; s.x = x; s.y = y; s.angle = angle; s.radius = radius; s.arc = arc; s.color = color; s.kind = kind; s.life = life; s.maxLife = life;
        return;
      }
    }
  }

  private showBanner(text: string, duration = 2.2): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private markDirty(): void {
    this.saveDirty = true;
  }

  // --- Render ---

  private renderDungeonFloor(ctx: CanvasRenderingContext2D): void {
    const cfg = getDungeonFloorConfig(this.dungeonFloor);
    const hw = DUNGEON_W / 2;
    const hh = DUNGEON_H / 2;
    const base = cfg.biome === 'forest' ? '#243c2b' : cfg.biome === 'desert' ? '#523422' : '#262030';
    const tileA = cfg.biome === 'forest' ? '#2f4d37' : cfg.biome === 'desert' ? '#633f29' : '#322b40';
    const tileB = cfg.biome === 'forest' ? '#294430' : cfg.biome === 'desert' ? '#5a3925' : '#2c2538';
    const border = cfg.biome === 'forest' ? '#142018' : cfg.biome === 'desert' ? '#2e1b10' : '#14101c';
    const accent = cfg.biome === 'forest' ? 'rgba(74,222,128,' : cfg.biome === 'desert' ? 'rgba(251,146,60,' : 'rgba(192,132,252,';
    const wallTop = cfg.biome === 'forest' ? '#4a5f50' : cfg.biome === 'desert' ? '#8c6244' : '#6c637a';
    const wallFace = cfg.biome === 'forest' ? '#2d3b32' : cfg.biome === 'desert' ? '#593b27' : '#3d344d';

    ctx.fillStyle = border;
    ctx.fillRect(-hw - 220, -hh - 220, DUNGEON_W + 440, DUNGEON_H + 440);

    // Outer recessed wall face + floor base
    ctx.fillStyle = wallFace;
    ctx.fillRect(-hw - 10, -hh - 14, DUNGEON_W + 20, DUNGEON_H + 26);
    ctx.fillStyle = base;
    ctx.fillRect(-hw, -hh, DUNGEON_W, DUNGEON_H);

    // Integer-indexed flagstone checkerboard with subtle mortar & weathered stones
    const tileSize = 20;
    const cols = Math.ceil(DUNGEON_W / tileSize);
    const rows = Math.ceil(DUNGEON_H / tileSize);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = -hw + c * tileSize;
        const y = -hh + r * tileSize;
        const w = Math.min(tileSize, hw - x);
        const h = Math.min(tileSize, hh - y);
        const hash = ((c * 31 + r * 17) & 7);
        ctx.fillStyle = (c + r) % 2 === 0 ? tileA : tileB;
        ctx.fillRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
        if (hash === 0 && w > 8 && h > 8) {
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fillRect(x + 2, y + 2, 4, 2);
        } else if (hash === 3 && w > 10 && h > 10) {
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          ctx.fillRect(x + 5, y + 6, 5, 1);
          ctx.fillRect(x + 8, y + 7, 1, 3);
        }
      }
    }

    // Center sanctum rune circle + inner diamond sigil
    const pulse = 0.24 + Math.sin(this.simTime * 2.4) * 0.08;
    ctx.save();
    ctx.strokeStyle = `${accent}${pulse + 0.14})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -6, 62, 38, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `${accent}${pulse})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -6, 42, 25, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(28, -6);
    ctx.lineTo(0, 22);
    ctx.lineTo(-28, -6);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Stone border cap + corner pillars
    ctx.strokeStyle = wallTop;
    ctx.lineWidth = 4;
    ctx.strokeRect(-hw - 2, -hh - 2, DUNGEON_W + 4, DUNGEON_H + 4);
    const pillarCoords: Array<[number, number]> = [
      [-hw + 22, -hh + 22],
      [hw - 22, -hh + 22],
      [-hw + 22, hh - 18],
      [hw - 22, hh - 18],
    ];
    for (const [bx, by] of pillarCoords) {
      const grad = ctx.createRadialGradient(bx, by - 4, 2, bx, by - 4, 34);
      grad.addColorStop(0, `${accent}0.28)`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(bx - 36, by - 38, 72, 72);
      drawPropSprite(ctx, 'brazier', bx, by, this.simTime);
    }

    // Carved north gate arch framing
    ctx.fillStyle = wallFace;
    ctx.fillRect(-34, -hh - 12, 68, 12);
    ctx.fillStyle = `${accent}0.35)`;
    ctx.fillRect(-20, -hh - 8, 40, 6);
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    const shake = this.trauma * this.trauma * 7.5;
    const viewX = Math.round(this.camX - CANVAS_W / 2 + (Math.random() * 2 - 1) * shake);
    const viewY = Math.round(this.camY - CANVAS_H / 2 + (Math.random() * 2 - 1) * shake);

    ctx.fillStyle = this.inDungeon ? '#15121d' : '#1b2b22';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // 32x32 Chunk-Based Terrain Rendering (LRU Cached)
    const chunkPx = CHUNK_TILES * TILE_SIZE;
    const startCx = Math.floor(viewX / chunkPx);
    const endCx = Math.floor((viewX + CANVAS_W) / chunkPx);
    const startCy = Math.floor(viewY / chunkPx);
    const endCy = Math.floor((viewY + CANVAS_H) / chunkPx);

    if (!this.inDungeon) {
      for (let cy = startCy; cy <= endCy; cy++) {
        for (let cx = startCx; cx <= endCx; cx++) {
          const chunkCanvas = this.world.renderChunk(cx, cy);
          ctx.drawImage(chunkCanvas, cx * chunkPx - viewX, cy * chunkPx - viewY);
        }
      }
    }

    ctx.save();
    ctx.translate(-viewX, -viewY);

    if (this.inDungeon) this.renderDungeonFloor(ctx);

    // Drag-to-aim ground preview arrow
    if (this.aimPreview.active && this.phase === 'playing') {
      const col = this.aimPreview.canceled ? 'rgba(248,113,113,0.7)' : this.aimPreview.color;
      ctx.save();
      ctx.translate(this.player.x, this.player.y - 4);
      ctx.rotate(this.aimPreview.angle);
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(Math.min(78, this.aimPreview.range) - 10, -5);
      ctx.lineTo(Math.min(78, this.aimPreview.range) - 10, -10);
      ctx.lineTo(Math.min(78, this.aimPreview.range), 0);
      ctx.lineTo(Math.min(78, this.aimPreview.range) - 10, 10);
      ctx.lineTo(Math.min(78, this.aimPreview.range) - 10, 5);
      ctx.lineTo(0, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (const h of this.hazards) {
      if (!h.active) continue;
      const pct = clamp(h.timer / h.duration, 0, 1);
      ctx.save();
      ctx.fillStyle = h.fromPlayer ? 'rgba(249,115,22,0.22)' : 'rgba(239,68,68,0.18)';
      ctx.strokeStyle = h.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(h.x, h.y, h.radius, h.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = h.fromPlayer ? 'rgba(251,146,60,0.4)' : 'rgba(239,68,68,0.42)';
      ctx.beginPath();
      ctx.ellipse(h.x, h.y, h.radius * pct, h.radius * 0.72 * pct, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const e of this.enemies) {
      if (e.state === 'windup' && e.policy === 'charger') {
        ctx.save();
        ctx.strokeStyle = 'rgba(248,113,113,0.85)';
        ctx.lineWidth = 3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - 4);
        ctx.lineTo(e.x + e.chargeDx * 62, e.y - 4 + e.chargeDy * 62);
        ctx.stroke();
        ctx.restore();
      }
    }

    this.drawables.length = 0;

    if (!this.inDungeon) {
      const minX = viewX - 42;
      const maxX = viewX + CANVAS_W + 42;
      const minY = viewY - 24;
      const maxY = viewY + CANVAS_H + 64;

      // Chunk-culled props
      for (let cy = startCy - 1; cy <= endCy + 1; cy++) {
        for (let cx = startCx - 1; cx <= endCx + 1; cx++) {
          const bucket = this.world.propsByChunk.get(`${cx},${cy}`);
          if (!bucket) continue;
          for (const prop of bucket) {
            if (prop.x < minX || prop.x > maxX || prop.y < minY || prop.y > maxY) continue;
            this.drawables.push({
              y: prop.y,
              draw: () => {
                drawExtendedPropSprite(ctx, prop.kind, prop.x, prop.y, this.simTime);
                if (prop.kind === 'portal' || prop.kind === 'hidden_portal' || prop.kind === 'waystone') {
                  const text = prop.kind === 'portal' ? 'Rift Dungeon' : prop.label ?? (prop.kind === 'waystone' ? 'Waystone' : 'Vault');
                  ctx.save();
                  ctx.font = '700 6.5px "Outfit", sans-serif';
                  ctx.textAlign = 'center';
                  ctx.lineWidth = 2;
                  ctx.strokeStyle = 'rgba(14,17,20,0.92)';
                  ctx.strokeText(text, Math.round(prop.x), Math.round(prop.y) - 34);
                  ctx.fillStyle = prop.kind === 'portal' ? '#e879f9' : prop.kind === 'waystone' ? '#7dd3fc' : '#34d399';
                  ctx.fillText(text, Math.round(prop.x), Math.round(prop.y) - 34);
                  ctx.restore();
                }
              },
            });
          }
        }
      }

      // Gathering resource nodes
      for (const rn of this.world.resources) {
        if (rn.respawnTimer > 0 || rn.x < minX || rn.x > maxX || rn.y < minY || rn.y > maxY) continue;
        this.drawables.push({
          y: rn.y,
          draw: () => drawResourceNode(ctx, rn.kind, rn.x, rn.y, this.simTime),
        });
      }

      // Treasure chests
      for (const c of this.world.chests) {
        if (c.x < minX || c.x > maxX || c.y < minY || c.y > maxY) continue;
        this.drawables.push({
          y: c.y,
          draw: () => drawTreasureChest(ctx, c.x, c.y, c.opened, this.simTime),
        });
      }

      const questIncomplete = this.save.questIndex < QUEST_CHAIN.length;
      for (const npc of this.world.npcs) {
        if (npc.x < minX || npc.x > maxX || npc.y < minY || npc.y > maxY) continue;
        this.drawables.push({
          y: npc.y,
          draw: () => {
            if (npc.role === 'king' || npc.role === 'scholar' || npc.role === 'scout') {
              drawExtendedNpcSprite(ctx, npc, this.simTime);
            } else {
              drawNpcSprite(ctx, npc, this.simTime, questIncomplete);
            }
            ctx.save();
            ctx.font = '700 6.5px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(14,17,20,0.92)';
            ctx.strokeText(npc.name, Math.round(npc.x), Math.round(npc.y) - 29);
            ctx.fillStyle = npc.role === 'king' ? '#f5c15d' : npc.role === 'scholar' ? '#7dd3fc' : npc.role === 'priest' ? '#99f6e4' : '#f5d76e';
            ctx.fillText(npc.name, Math.round(npc.x), Math.round(npc.y) - 29);
            ctx.restore();
          },
        });
      }

      for (const ally of this.allies) {
        if (ally.x < minX || ally.x > maxX || ally.y < minY || ally.y > maxY) continue;
        this.drawables.push({
          y: ally.y,
          draw: () => {
            drawHeroSprite(ctx, ally.x, ally.y, {
              heroClass: ally.heroClass,
              outfit: ally.heroClass === 'mage' ? 'azure' : 'crimson',
              weaponTier: 3,
              facingX: ally.facingX,
              walkDist: ally.walkDist,
              isMoving: true,
              attackAnim: ally.attackAnim,
              time: this.simTime,
            });
            ctx.save();
            ctx.font = '700 6.5px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(14,17,20,0.92)';
            ctx.strokeText(ally.name, Math.round(ally.x), Math.round(ally.y) - 28);
            ctx.fillStyle = '#bae6fd';
            ctx.fillText(ally.name, Math.round(ally.x), Math.round(ally.y) - 28);
            ctx.restore();
          },
        });
      }
    }

    // Active Companion Pet
    if (this.save.activeCompanion) {
      const cid = this.save.activeCompanion;
      this.drawables.push({
        y: this.companionState.y,
        draw: () => drawCompanionSprite(ctx, cid, this.companionState.x, this.companionState.y, this.simTime),
      });
    }

    // Loot Drops with Rarity Beams!
    for (const l of this.loots) {
      if (!l.active) continue;
      this.drawables.push({
        y: l.y,
        draw: () => {
          const by = l.y - l.z - Math.abs(Math.sin(this.simTime * 4 + l.bobOffset)) * 2.5;
          ctx.fillStyle = 'rgba(0,0,0,0.32)';
          ctx.beginPath();
          ctx.ellipse(l.x, l.y + 1, 3.8, 1.8, 0, 0, Math.PI * 2);
          ctx.fill();
          if (l.kind === 'gear_item' && l.item) {
            const col = RARITY_COLORS[l.item.rarity];
            ctx.save();
            ctx.fillStyle = col;
            ctx.globalAlpha = 0.25 + Math.sin(this.simTime * 6) * 0.1;
            ctx.fillRect(Math.round(l.x - 2), Math.round(by - 32), 4, 30);
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#1b161b';
            ctx.fillRect(Math.round(l.x - 4), Math.round(by - 8), 8, 8);
            ctx.fillStyle = col;
            ctx.fillRect(Math.round(l.x - 3), Math.round(by - 7), 6, 6);
            ctx.fillStyle = '#fff8e6';
            ctx.fillRect(Math.round(l.x - 1), Math.round(by - 5), 2, 2);
            ctx.restore();
          } else if (l.kind === 'gold') {
            ctx.fillStyle = '#1b161b'; ctx.fillRect(Math.round(l.x - 3), Math.round(by - 5), 6, 6);
            ctx.fillStyle = '#facc15'; ctx.fillRect(Math.round(l.x - 2), Math.round(by - 4), 4, 4);
            ctx.fillStyle = '#fef9c3'; ctx.fillRect(Math.round(l.x - 1), Math.round(by - 3), 2, 2);
          } else if (l.kind === 'ore') {
            ctx.fillStyle = 'rgba(56,189,248,0.28)'; ctx.fillRect(Math.round(l.x - 1), Math.round(by - 20), 2, 18);
            ctx.fillStyle = '#1b161b'; ctx.fillRect(Math.round(l.x - 3), Math.round(by - 6), 6, 6);
            ctx.fillStyle = '#38bdf8'; ctx.fillRect(Math.round(l.x - 2), Math.round(by - 5), 4, 4);
          } else if (l.kind === 'resource' && l.resourceKind) {
            const col = RESOURCE_COLORS[l.resourceKind];
            ctx.fillStyle = '#1b161b'; ctx.fillRect(Math.round(l.x - 3), Math.round(by - 6), 6, 6);
            ctx.fillStyle = col; ctx.fillRect(Math.round(l.x - 2), Math.round(by - 5), 4, 4);
            ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(l.x - 1), Math.round(by - 4), 2, 2);
          } else {
            ctx.fillStyle = '#1b161b'; ctx.fillRect(Math.round(l.x - 3), Math.round(by - 6), 6, 7);
            ctx.fillStyle = l.kind === 'hp_potion' ? '#ef4444' : '#3b82f6'; ctx.fillRect(Math.round(l.x - 2), Math.round(by - 4), 4, 4);
            ctx.fillStyle = '#e2e8f0'; ctx.fillRect(Math.round(l.x - 1), Math.round(by - 6), 2, 2);
          }
        },
      });
    }

    for (const e of this.enemies) {
      if (Math.abs(e.x - this.camX) > CANVAS_W * 0.72 || Math.abs(e.y - this.camY) > CANVAS_H * 0.85) continue;
      this.drawables.push({
        y: e.y,
        draw: () => {
          drawAnyEnemySprite(ctx, e.kind, e.x, e.y, {
            time: this.simTime,
            walkDist: e.walkDist,
            scaleX: e.scaleX,
            scaleY: e.scaleY,
            hitFlash: e.hitFlash > 0,
            slowed: e.slowTimer > 0 || e.statuses.ice > 0,
            poisoned: e.poisonTimer > 0 || e.statuses.poison > 0,
            windup: e.state === 'windup',
            phase: e.phase,
            burrowed: e.burrowed,
            vulnerable: e.vulnerableTimer > 0,
            facingX: this.player.x >= e.x ? 1 : -1,
          });
          if (!e.isBoss && e.state !== 'ko' && e.hp < e.maxHp) {
            const bw = 18;
            const bx = Math.round(e.x - bw / 2);
            const by = Math.round(e.y - 22);
            ctx.fillStyle = '#1b161b'; ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
            ctx.fillStyle = '#3f2222'; ctx.fillRect(bx, by, bw, 2);
            ctx.fillStyle = '#ef4444'; ctx.fillRect(bx, by, Math.max(1, Math.round((e.hp / e.maxHp) * bw)), 2);
          }
        },
      });
    }

    this.drawables.push({
      y: this.player.y,
      draw: () => {
        drawHeroSprite(ctx, this.player.x, this.player.y, {
          heroClass: this.save.heroClass,
          outfit: this.save.outfit,
          weaponTier: this.save.gear.weaponTier,
          weaponRarity: this.save.equipped.weapon?.rarity ?? null,
          facingX: this.player.facingX,
          walkDist: this.player.walkDist,
          isMoving: this.playerMoving,
          scaleX: this.player.scaleX,
          scaleY: this.player.scaleY,
          attackAnim: this.player.attackAnim,
          hitFlash: this.player.hitFlash > 0,
          rebirths: this.save.rebirths,
          time: this.simTime,
        });
      },
    });

    this.drawables.sort((a, b) => a.y - b.y);
    for (const item of this.drawables) item.draw();

    for (const s of this.slashes) {
      if (!s.active) continue;
      const pct = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = clamp(pct * 1.2, 0, 1);
      if (s.kind === 'slash') {
        ctx.translate(s.x, s.y); ctx.rotate(s.angle);
        ctx.strokeStyle = s.color; ctx.lineWidth = Math.max(2, 6 * pct);
        ctx.beginPath(); ctx.arc(0, 0, s.radius * 0.72, -s.arc / 2, s.arc / 2); ctx.stroke();
      } else if (s.kind === 'ring') {
        ctx.strokeStyle = s.color; ctx.lineWidth = Math.max(1.5, 4.5 * pct);
        ctx.beginPath(); ctx.ellipse(s.x, s.y, s.radius * (1 - pct * 0.35), s.radius * 0.72 * (1 - pct * 0.35), 0, 0, Math.PI * 2); ctx.stroke();
      } else if (s.kind === 'lightning') {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * pct;
        ctx.beginPath(); ctx.moveTo(s.x, s.y - 95); ctx.lineTo(s.x - 4, s.y - 52); ctx.lineTo(s.x + 5, s.y - 26); ctx.lineTo(s.x, s.y); ctx.stroke();
        ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 7 * pct; ctx.stroke();
      }
      ctx.restore();
    }

    for (const pr of this.projectiles) {
      if (!pr.active) continue;
      ctx.save();
      ctx.fillStyle = '#1b161b'; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.radius + 1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pr.color; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(pr.x - 1), Math.round(pr.y - 1), 2, 2);
      ctx.restore();
    }

    for (const pt of this.particles) {
      if (!pt.active) continue;
      ctx.save();
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      const sz = Math.max(1, Math.round(pt.size));
      ctx.fillRect(Math.round(pt.x - sz / 2), Math.round(pt.y - pt.z - sz / 2), sz, sz);
      ctx.restore();
    }

    for (const t of this.texts) {
      if (!t.active) continue;
      ctx.save();
      ctx.globalAlpha = clamp((t.life / t.maxLife) * 1.4, 0, 1);
      ctx.font = `700 ${Math.round(7.5 * t.scale)}px "Outfit", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#120e12';
      ctx.strokeText(t.text, Math.round(t.x), Math.round(t.y));
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
      ctx.restore();
    }

    if (this.phase === 'playing' && !this.inDungeon) {
      const quest = getCurrentQuest(this.save.questIndex);
      const dx = quest.targetX - this.player.x;
      const dy = quest.targetY - this.player.y;
      if (Math.hypot(dx, dy) > 95) {
        const ang = Math.atan2(dy, dx);
        ctx.save();
        ctx.translate(this.player.x + Math.cos(ang) * 26, this.player.y - 8 + Math.sin(ang) * 20);
        ctx.rotate(ang);
        ctx.fillStyle = '#1b161b'; ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-3, -4); ctx.lineTo(-3, 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f5c15d'; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-2, -2.5); ctx.lineTo(-2, 2.5); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();

    // Subtle Day/Night lighting tint (never obscures combat!)
    if (!this.inDungeon) {
      const sun = Math.sin(this.timeOfDay * Math.PI * 2); // +1 noon, -1 midnight
      if (sun < 0.08) {
        const darkness = clamp((0.08 - sun) * 0.24, 0, 0.24);
        ctx.fillStyle = `rgba(18, 28, 62, ${darkness.toFixed(3)})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      } else if (sun < 0.35) {
        const dusk = clamp((0.35 - sun) * 0.16, 0, 0.08);
        ctx.fillStyle = `rgba(245, 130, 58, ${dusk.toFixed(3)})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
    }

    if (this.phase === 'playing' && this.player.hp < this.player.maxHp * 0.28) {
      const pulse = 0.18 + Math.sin(this.simTime * 8) * 0.1;
      const grad = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.25, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W * 0.6);
      grad.addColorStop(0, 'rgba(220,38,38,0)');
      grad.addColorStop(1, `rgba(220,38,38,${pulse.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
  }

  private renderMinimap(): void {
    if (!this.minimapCanvas) return;
    const ctx = this.minimapCanvas.getContext('2d');
    if (!ctx) return;
    const mw = this.minimapCanvas.width;
    const mh = this.minimapCanvas.height;

    if (this.inDungeon) {
      const cfg = getDungeonFloorConfig(this.dungeonFloor);
      ctx.fillStyle = '#14101c';
      ctx.fillRect(0, 0, mw, mh);
      const pad = 6;
      const aw = mw - pad * 2;
      const ah = mh - pad * 2;
      ctx.fillStyle = cfg.biome === 'forest' ? '#243c2b' : cfg.biome === 'desert' ? '#523422' : '#262030';
      ctx.fillRect(pad, pad, aw, ah);
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, pad, aw, ah);

      // Corner braziers
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(pad + 3, pad + 3, 3, 3);
      ctx.fillRect(pad + aw - 6, pad + 3, 3, 3);
      ctx.fillRect(pad + 3, pad + ah - 6, 3, 3);
      ctx.fillRect(pad + aw - 6, pad + ah - 6, 3, 3);

      const mapX = (wx: number) => pad + ((wx + DUNGEON_W / 2) / DUNGEON_W) * aw;
      const mapY = (wy: number) => pad + ((wy + DUNGEON_H / 2) / DUNGEON_H) * ah;

      for (const e of this.enemies) {
        if (e.state === 'ko') continue;
        ctx.fillStyle = e.isBoss ? '#e879f9' : '#ef4444';
        const sz = e.isBoss ? 5 : 3;
        ctx.fillRect(Math.round(mapX(e.x) - sz / 2), Math.round(mapY(e.y) - sz / 2), sz, sz);
      }
      const px = Math.round(mapX(this.player.x));
      const py = Math.round(mapY(this.player.y));
      ctx.fillStyle = '#1b161b';
      ctx.fillRect(px - 3, py - 3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 2, py - 2, 4, 4);
      return;
    }

    ctx.drawImage(this.world.minimapCanvas, 0, 0);

    // Subtle Fog-of-War mask on unexplored 32x32 chunks
    const chunkCols = Math.ceil(MAP_COLS / CHUNK_TILES);
    const chunkRows = Math.ceil(MAP_ROWS / CHUNK_TILES);
    ctx.fillStyle = 'rgba(12, 14, 22, 0.56)';
    for (let cy = 0; cy < chunkRows; cy++) {
      for (let cx = 0; cx < chunkCols; cx++) {
        if (!this.fogSet.has(`${cx},${cy}`)) {
          ctx.fillRect(cx * CHUNK_TILES, cy * CHUNK_TILES, CHUNK_TILES, CHUNK_TILES);
        }
      }
    }

    // Waystones
    ctx.fillStyle = '#38bdf8';
    for (const ws of this.world.waystones) {
      ctx.fillRect(Math.floor(ws.x / TILE_SIZE) - 2, Math.floor(ws.y / TILE_SIZE) - 2, 4, 4);
    }
    // Quest target pin
    const quest = getCurrentQuest(this.save.questIndex);
    ctx.fillStyle = '#f5c15d';
    ctx.fillRect(Math.floor(quest.targetX / TILE_SIZE) - 3, Math.floor(quest.targetY / TILE_SIZE) - 3, 6, 6);
    // World Event pin
    if (this.worldEvent) {
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(Math.floor(this.worldEvent.x / TILE_SIZE) - 4, Math.floor(this.worldEvent.y / TILE_SIZE) - 4, 8, 8);
    }
    // Boss pins & nearby enemies
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      if (e.isBoss) {
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(Math.floor(e.x / TILE_SIZE) - 3, Math.floor(e.y / TILE_SIZE) - 3, 6, 6);
      } else if (Math.abs(e.x - this.player.x) < 420 && Math.abs(e.y - this.player.y) < 420) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(Math.floor(e.x / TILE_SIZE) - 1, Math.floor(e.y / TILE_SIZE) - 1, 3, 3);
      }
    }
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(Math.floor(this.world.portalPos.x / TILE_SIZE) - 2, Math.floor(this.world.portalPos.y / TILE_SIZE) - 2, 5, 5);
    ctx.fillStyle = '#1b161b';
    ctx.fillRect(Math.floor(this.player.x / TILE_SIZE) - 4, Math.floor(this.player.y / TILE_SIZE) - 4, 8, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.floor(this.player.x / TILE_SIZE) - 3, Math.floor(this.player.y / TILE_SIZE) - 3, 6, 6);
  }

  private emitHud(): void {
    const cls = CLASS_DEFS[this.save.heroClass];
    const stats = this.getStats();
    const biome = this.inDungeon ? (this.hiddenDungeonRegion ?? getDungeonFloorConfig(this.dungeonFloor).biome) : getBiomeAt(this.player.x, this.player.y);
    const quest = getCurrentQuest(this.save.questIndex);
    const activeBoss = this.enemies.find(
      (e) => e.isBoss && e.state !== 'ko' && (this.inDungeon || Math.hypot(e.x - this.player.x, e.y - this.player.y) < 240)
    );

    let nearNpc: HudSnapshot['nearNpc'] = null;
    let nearPromptLabel: string | null = null;
    if (!this.inDungeon) {
      if (Math.hypot(this.player.x - this.world.portalPos.x, this.player.y - this.world.portalPos.y) < 34) {
        nearNpc = 'portal'; nearPromptLabel = 'Enter Rift Dungeon';
      } else if (Math.hypot(this.player.x - this.world.shrinePos.x, this.player.y - this.world.shrinePos.y) < 38) {
        nearNpc = 'shrine'; nearPromptLabel = 'Clay Shrine';
      } else {
        for (const c of this.world.chests) {
          if (!c.opened && Math.hypot(this.player.x - c.x, this.player.y - c.y) < 34) {
            nearNpc = 'chest'; nearPromptLabel = 'Open Chest'; break;
          }
        }
        if (!nearNpc) {
          for (const rn of this.world.resources) {
            if (rn.respawnTimer <= 0 && Math.hypot(this.player.x - rn.x, this.player.y - rn.y) < 32) {
              nearNpc = 'resource'; nearPromptLabel = `Gather ${RESOURCE_LABELS[rn.kind]}`; break;
            }
          }
        }
        if (!nearNpc) {
          for (const hp of this.world.hiddenPortals) {
            if (Math.hypot(this.player.x - hp.x, this.player.y - hp.y) < 36) {
              nearNpc = 'hidden_portal'; nearPromptLabel = `Enter ${hp.name}`; break;
            }
          }
        }
        if (!nearNpc) {
          for (const ws of this.world.waystones) {
            if (ws.region !== 'village' && Math.hypot(this.player.x - ws.x, this.player.y - ws.y) < 38) {
              nearNpc = 'waystone'; nearPromptLabel = `Attune ${REGION_DEFS[ws.region].name}`; break;
            }
          }
        }
        if (!nearNpc) {
          for (const npc of this.world.npcs) {
            if (Math.hypot(this.player.x - npc.x, this.player.y - npc.y) < 34) {
              nearNpc = npc.role; nearPromptLabel = npc.label; break;
            }
          }
        }
      }
    }

    const modeTitle =
      this.dungeonMode === 'boss_rush'
        ? `Boss Rush ${this.bossRushIndex + 1}/${BOSS_ORDER.length}`
        : this.dungeonMode === 'survival'
          ? `Survival Wave ${this.survivalWave}`
          : this.dungeonMode === 'hidden'
            ? 'Secret Vault'
            : `Rift Floor ${this.dungeonFloor}`;

    this.onHudUpdate({
      phase: this.phase,
      heroClass: this.save.heroClass,
      outfit: this.save.outfit,
      unlockedOutfits: [...this.save.unlockedOutfits],
      level: this.save.level,
      xp: this.save.xp,
      xpNext: xpForLevel(this.save.level),
      rebirths: this.save.rebirths,
      hp: Math.round(this.player.hp),
      maxHp: this.player.maxHp,
      ghostHp: Math.round(this.player.ghostHp),
      mp: Math.round(this.player.mp),
      maxMp: this.player.maxMp,
      gold: this.save.gold,
      ore: this.save.ore,
      hpPotions: this.save.hpPotions,
      mpPotions: this.save.mpPotions,
      gear: { ...this.save.gear },
      equipped: { ...this.save.equipped },
      inventory: [...this.save.inventory],
      atk: stats.atk,
      def: stats.def,
      critChance: Math.round(stats.critChance * 100),
      score: this.save.score,
      bestScore: this.save.bestScore,
      kills: this.save.kills,
      bossDefeats: this.save.bossDefeats,
      highestDungeonFloor: this.save.highestDungeonFloor,
      inDungeon: this.inDungeon,
      dungeonMode: this.dungeonMode,
      dungeonFloor: this.dungeonFloor,
      dungeonWaveLeft: this.enemies.filter((e) => e.state !== 'ko').length,
      dungeonBossSpawned: this.dungeonBossSpawned,
      survivalWave: this.survivalWave,
      bestSurvivalWave: this.save.bestSurvivalWave ?? 0,
      bossRushIndex: this.bossRushIndex,
      bossRushBest: this.save.bossRushBest ?? 0,
      biome,
      biomeName: this.inDungeon ? modeTitle : BIOME_NAMES[biome],
      quest,
      questProgress: this.save.questProgress,
      questComplete: this.save.questProgress >= quest.required,
      questChapter: quest.chapter ?? 1,
      skillCooldowns: [...this.player.skillCooldowns] as [number, number, number],
      skillMaxCooldowns: [
        cls.skills[0].cooldown * (1 - stats.cdrPct),
        cls.skills[1].cooldown * (1 - stats.cdrPct),
        cls.skills[2].cooldown * (1 - stats.cdrPct),
      ],
      dodgeCooldown: this.player.dodgeCooldown,
      comboCount: this.player.comboWindow > 0 ? this.player.attackCombo + 1 : 0,
      autoHunt: this.save.autoHunt,
      muted: this.save.muted,
      musicMuted: this.save.musicMuted,
      bossName: activeBoss ? activeBoss.name : null,
      bossHp: activeBoss ? Math.round(activeBoss.hp) : 0,
      bossMaxHp: activeBoss ? activeBoss.maxHp : 1,
      bossPhase: activeBoss ? activeBoss.phase : 1,
      bossVulnerable: activeBoss ? activeBoss.vulnerableTimer > 0 : false,
      nearNpc,
      nearPromptLabel,
      canReincarnate: canReincarnate(this.save.level, this.save.bossDefeats),
      bannerText: this.bannerText,
      playerX: this.player.x,
      playerY: this.player.y,
      timeOfDay: this.timeOfDay,
      weather: this.inDungeon ? 'void' : REGION_DEFS[biome].weather,
      unlockedRegions: [...(this.save.unlockedRegions ?? ['village', 'forest', 'desert', 'ruins'])],
      discoveredWaypoints: [...(this.save.discoveredWaypoints ?? ['village'])],
      fogChunks: Array.from(this.fogSet),
      skillPoints: this.save.skillPoints ?? 0,
      skillRanks: { ...(this.save.skillRanks ?? {}) },
      resources: { ...(this.save.resources ?? EMPTY_RESOURCES) },
      activeCompanion: this.save.activeCompanion ?? null,
      unlockedCompanions: [...(this.save.unlockedCompanions ?? [])],
      bossRelics: [...(this.save.bossRelics ?? [])],
      defeatedBosses: [...(this.save.defeatedBosses ?? [])],
      dawnheartCrafted: Boolean(this.save.dawnheartCrafted),
      storyComplete: Boolean(this.save.storyComplete),
      activeCutscene: this.activeCutscene,
      worldEvent: this.worldEvent ? { ...this.worldEvent } : null,
      lastRunDefeatInfo: this.lastRunDefeatInfo,
    });
  }
}
