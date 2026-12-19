import { audio } from './audio';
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
  ENEMY_CONFIGS,
  getBiomeAt,
  getCurrentQuest,
  getUpgradeCost,
  HP_POTION_COST,
  HP_POTION_HEAL_PCT,
  MAP_COLS,
  MAP_ROWS,
  MP_POTION_COST,
  MP_POTION_RESTORE_PCT,
  OUTFIT_DEFS,
  QUEST_CHAIN,
  TILE_SIZE,
  WORLD_H,
  WORLD_W,
  xpForLevel,
} from './rules';
import { drawEnemySprite, drawHeroSprite, drawNpcSprite, drawPropSprite } from './sprites';
import { clearSave, loadSave, writeSave } from './storage';
import type {
  AllyNpc,
  EnemyKind,
  EnemyState,
  FloatingText,
  GamePhase,
  GearState,
  HazardRing,
  HeroClass,
  HudSnapshot,
  LootDrop,
  OutfitId,
  Particle,
  PlayerState,
  Projectile,
  SaveData,
  SkillSlot,
  SlashEffect,
} from './types';
import { buildWorld, type WorldData } from './world';

const PARTICLE_CAP = 140;
const PROJECTILE_CAP = 64;
const HAZARD_CAP = 24;
const TEXT_CAP = 42;
const SLASH_CAP = 28;
const LOOT_CAP = 48;
const MAX_ATTACK_TOKENS = 3;

export class ElementalEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private world: WorldData;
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

  private camX = 0;
  private camY = 0;

  private player: PlayerState;
  private enemies: EnemyState[] = [];
  private allies: AllyNpc[] = [];
  private particles: Particle[] = [];
  private projectiles: Projectile[] = [];
  private hazards: HazardRing[] = [];
  private texts: FloatingText[] = [];
  private slashes: SlashEffect[] = [];
  private loots: LootDrop[] = [];

  // Input state
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private attackHeld = false;
  private attackBuffer = 0;
  private respawnQueue: Array<{ kind: EnemyKind; x: number; y: number; timer: number }> = [];

  // Render list scratch array to avoid allocations
  private drawables: Array<{ y: number; draw: () => void }> = [];

  private handleKeyDown = (e: KeyboardEvent) => {
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key) ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }
    const code = e.code;
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startGame();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing') {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;

    audio.unlock();
    if (code === 'Space' || code === 'KeyJ') {
      this.attackBuffer = 0.14;
    } else if (code === 'Digit1' || code === 'KeyQ') {
      this.useSkill(0);
    } else if (code === 'Digit2' || code === 'KeyE') {
      this.useSkill(1);
    } else if (code === 'Digit3' || code === 'KeyR') {
      this.useSkill(2);
    } else if (code === 'KeyH') {
      this.usePotion('hp');
    } else if (code === 'KeyG') {
      this.usePotion('mp');
    } else if (code === 'KeyF') {
      this.toggleAutoHunt();
    }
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
  };

  private handleVisibility = () => {
    if (document.hidden) {
      this.handleBlur();
    }
  };

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    this.canvas.width = CANVAS_W;
    this.canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;

    this.onHudUpdate = onHudUpdate;
    this.save = loadSave();
    audio.setMuted(this.save.muted);

    this.world = buildWorld();

    // Allocate object pools upfront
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
    this.camX = this.player.x;
    this.camY = this.player.y;

    this.seedAllies();
    this.seedMonsters();

    // Check ?autostart=1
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
    document.addEventListener('visibilitychange', this.handleVisibility);

    this.emitHud();
    this.startLoop();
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
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    if (this.saveDirty) {
      writeSave(this.save);
    }
  }

  private createPlayerFromSave(): PlayerState {
    const stats = computeHeroStats(
      this.save.heroClass,
      this.save.level,
      this.save.gear,
      this.save.rebirths,
      this.save.outfit
    );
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
      attackAngle: 0,
      hitFlash: 0,
      invulnTimer: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      skillCooldowns: [0, 0, 0],
      potionCooldown: 0,
      whirlwindTimer: 0,
      venomTimer: 0,
      auraTimer: 0,
    };
  }

  private syncPlayerStats(healDelta = false): void {
    const stats = computeHeroStats(
      this.save.heroClass,
      this.save.level,
      this.save.gear,
      this.save.rebirths,
      this.save.outfit
    );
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
      {
        id: 1001,
        name: 'Mira',
        heroClass: 'warrior',
        x: 28.5 * TILE_SIZE,
        y: 35 * TILE_SIZE,
        vx: 0,
        vy: 0,
        homeX: 29 * TILE_SIZE,
        homeY: 35 * TILE_SIZE,
        facingX: 1,
        walkDist: 0,
        attackTimer: 0,
        attackAnim: 0,
        targetEnemyId: null,
      },
      {
        id: 1002,
        name: 'Kai',
        heroClass: 'mage',
        x: 19 * TILE_SIZE,
        y: 42 * TILE_SIZE,
        vx: 0,
        vy: 0,
        homeX: 19 * TILE_SIZE,
        homeY: 42 * TILE_SIZE,
        facingX: -1,
        walkDist: 0,
        attackTimer: 0,
        attackAnim: 0,
        targetEnemyId: null,
      },
    ];
  }

  private seedMonsters(): void {
    this.enemies = [];
    this.respawnQueue = [];
    const spawnPack = (kind: EnemyKind, pts: Array<[number, number]>) => {
      for (const [tx, ty] of pts) {
        this.spawnEnemy(kind, tx * TILE_SIZE, ty * TILE_SIZE);
      }
    };

    // Starter Meadow Slimes right east of bridge
    spawnPack('slime', [
      [43, 30], [45, 25], [48, 22], [51, 27], [46, 35], [42, 23],
      [49, 32], [53, 21], [44, 38],
    ]);

    // Forest Spores deeper in Whisper Forest
    spawnPack('spore', [
      [56, 20], [60, 18], [63, 24], [58, 28], [65, 20], [54, 15],
    ]);

    // Twig Golems guarding forest road
    spawnPack('golem', [
      [66, 29], [70, 23], [73, 31], [62, 34],
    ]);

    // Ember Scorpions in Sunfire Desert
    spawnPack('scorpion', [
      [47, 52], [52, 56], [58, 50], [64, 54], [54, 62], [67, 60], [49, 60],
    ]);

    // Flame Wraiths near eastern dunes
    spawnPack('wraith', [
      [71, 52], [76, 56], [74, 48], [79, 60], [68, 66],
    ]);

    // Elemental Titan Boss in Obsidian Ruins Sanctum
    this.spawnEnemy('titan', this.world.bossSpawnPos.x, this.world.bossSpawnPos.y);
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number): void {
    const cfg = ENEMY_CONFIGS[kind];
    const scale = 1 + this.save.rebirths * 0.45;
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
      atk: Math.round(cfg.atk * (1 + this.save.rebirths * 0.3)),
      speed: cfg.speed,
      xpReward: Math.round(cfg.xp * (1 + this.save.rebirths * 0.25)),
      goldReward: Math.round(cfg.gold * (1 + this.save.rebirths * 0.3)),
      oreChance: cfg.oreChance,
      spawnX: x,
      spawnY: y,
      state: 'idle',
      stateTimer: Math.random() * 1.2,
      attackCooldown: 0.8 + Math.random() * 0.8,
      hitFlash: 0,
      slowTimer: 0,
      poisonTimer: 0,
      poisonTick: 0,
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
      hasToken: false,
      isBoss: cfg.isBoss,
    });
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
    this.showBanner('Whisper Forest → East', 2.6);
    this.emitHud();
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
    this.emitHud();
  }

  public returnToTitle(): void {
    audio.playUiClick();
    this.phase = 'title';
    document.body.dataset.state = 'title';
    this.handleBlur();
    this.questWalkTarget = null;
    this.player.x = this.world.spawnPos.x;
    this.player.y = this.world.spawnPos.y;
    this.emitHud();
  }

  public respawnPlayer(): void {
    audio.unlock();
    audio.playHeal();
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
    this.showBanner('Revived at Clay Shrine', 2.2);
    this.spawnBurst(this.player.x, this.player.y - 8, 16, '#7dd3fc', 65);
    this.emitHud();
  }

  public resetAllProgress(): void {
    audio.playUiClick();
    clearSave();
    this.save = createDefaultSave(this.save.heroClass);
    this.player = this.createPlayerFromSave();
    this.seedMonsters();
    this.questWalkTarget = null;
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.markDirty();
    this.showBanner('New adventure started', 2.2);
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
    if (len > 0.15) {
      this.questWalkTarget = null;
    }
  }

  public setAttackHeld(held: boolean): void {
    this.attackHeld = held;
    if (held) {
      audio.unlock();
      this.attackBuffer = 0.14;
    }
  }

  public triggerAttack(): void {
    audio.unlock();
    this.attackBuffer = 0.14;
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
    }
    this.markDirty();
    this.emitHud();
  }

  public navigateToQuest(): void {
    audio.unlock();
    audio.playUiClick();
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
    if (!canReincarnate(this.save.level, this.save.bossDefeats)) {
      return false;
    }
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

  public useSkill(slot: SkillSlot): void {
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
    this.player.skillCooldowns[slot] = skill.cooldown;
    this.player.attackAnim = 1;
    audio.playSkill(slot);

    const stats = computeHeroStats(
      this.save.heroClass,
      this.save.level,
      this.save.gear,
      this.save.rebirths,
      this.save.outfit
    );
    const nearest = this.findNearestEnemy(this.player.x, this.player.y, skill.range + 40);
    const aimAngle = nearest
      ? Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x)
      : Math.atan2(this.player.facingY, this.player.facingX);
    if (nearest) {
      this.player.facingX = Math.cos(aimAngle) >= 0 ? 1 : -1;
    }

    if (this.save.heroClass === 'warrior') {
      if (slot === 0) {
        // Whirlwind
        this.player.whirlwindTimer = 0.55;
        this.spawnSlash(this.player.x, this.player.y - 6, 0, 42, Math.PI * 2, '#f59e0b', 'ring', 0.4);
        this.damageEnemiesInRadius(this.player.x, this.player.y, 44, stats.atk, skill.damageMultiplier, stats.critChance, '#f59e0b', 60);
        this.trauma = Math.max(this.trauma, 0.28);
      } else if (slot === 1) {
        // Flame Dash
        this.player.dashTimer = 0.22;
        this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.34);
        this.player.dashVx = Math.cos(aimAngle) * 285;
        this.player.dashVy = Math.sin(aimAngle) * 285;
        this.spawnBurst(this.player.x, this.player.y - 8, 16, '#f97316', 75);
        this.spawnHazard(true, this.player.x + Math.cos(aimAngle) * 26, this.player.y + Math.sin(aimAngle) * 26, 26, 0.12, Math.round(stats.atk * skill.damageMultiplier), '#ef4444', 'flame');
        this.trauma = Math.max(this.trauma, 0.32);
      } else {
        // Earthbreaker
        this.spawnSlash(this.player.x, this.player.y - 4, 0, 58, Math.PI * 2, '#eab308', 'ring', 0.45);
        this.spawnBurst(this.player.x, this.player.y - 4, 24, '#facc15', 92);
        this.damageEnemiesInRadius(this.player.x, this.player.y, 62, stats.atk, skill.damageMultiplier, stats.critChance, '#facc15', 90);
        this.hitstop = Math.max(this.hitstop, 0.055);
        this.trauma = Math.max(this.trauma, 0.55);
      }
    } else if (this.save.heroClass === 'mage') {
      if (slot === 0) {
        // Fireball Nova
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
        });
      } else if (slot === 1) {
        // Frost Ring
        this.spawnSlash(this.player.x, this.player.y - 4, 0, 62, Math.PI * 2, '#38bdf8', 'ring', 0.45);
        this.spawnBurst(this.player.x, this.player.y - 6, 20, '#7dd3fc', 78);
        this.damageEnemiesInRadius(this.player.x, this.player.y, 66, stats.atk, skill.damageMultiplier, stats.critChance, '#38bdf8', 35, (e) => {
          e.slowTimer = 3.6;
        });
        this.trauma = Math.max(this.trauma, 0.3);
      } else {
        // Thunder Storm (5 strikes)
        const targets = this.enemies
          .filter((e) => e.state !== 'ko' && distSq(this.player.x, this.player.y, e.x, e.y) < 130 * 130)
          .slice(0, 5);
        if (targets.length === 0) {
          this.spawnSlash(this.player.x + Math.cos(aimAngle) * 48, this.player.y + Math.sin(aimAngle) * 48, 0, 22, Math.PI * 2, '#c084fc', 'lightning', 0.35);
        } else {
          targets.forEach((e, i) => {
            this.spawnSlash(e.x, e.y, 0, 24, Math.PI * 2, '#c084fc', 'lightning', 0.32 + i * 0.04);
            this.damageSingleEnemy(e, stats.atk, skill.damageMultiplier, stats.critChance, '#c084fc', 25);
          });
        }
        this.hitstop = Math.max(this.hitstop, 0.05);
        this.trauma = Math.max(this.trauma, 0.48);
      }
    } else {
      // Rogue
      if (slot === 0) {
        // Shadow Step
        if (nearest) {
          this.spawnBurst(this.player.x, this.player.y - 8, 12, '#34d399', 55);
          const behindX = nearest.x + Math.cos(aimAngle) * 16;
          const behindY = nearest.y + Math.sin(aimAngle) * 16;
          if (!this.isBlocked(behindX, behindY, this.player.radius)) {
            this.player.x = behindX;
            this.player.y = behindY;
          }
          this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.28);
          this.spawnSlash(nearest.x, nearest.y - 8, aimAngle, 28, Math.PI * 1.1, '#34d399', 'slash', 0.22);
          this.damageSingleEnemy(nearest, stats.atk, skill.damageMultiplier, Math.min(0.95, stats.critChance + 0.4), '#34d399', 40);
          this.hitstop = Math.max(this.hitstop, 0.045);
          this.trauma = Math.max(this.trauma, 0.32);
        } else {
          this.player.dashTimer = 0.16;
          this.player.dashVx = Math.cos(aimAngle) * 320;
          this.player.dashVy = Math.sin(aimAngle) * 320;
          this.spawnBurst(this.player.x, this.player.y - 8, 12, '#34d399', 55);
        }
      } else if (slot === 1) {
        // Blade Fan (5 knives)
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
        // Venom Tempest
        this.player.venomTimer = 0.65;
        this.spawnSlash(this.player.x, this.player.y - 4, 0, 52, Math.PI * 2, '#22c55e', 'ring', 0.5);
        this.spawnBurst(this.player.x, this.player.y - 8, 22, '#4ade80', 80);
        this.damageEnemiesInRadius(this.player.x, this.player.y, 56, stats.atk, skill.damageMultiplier, stats.critChance, '#4ade80', 35, (e) => {
          e.poisonTimer = 4.2;
          e.poisonTick = 0.5;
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
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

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
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
      }
    }

    // Ambient falling forest leaves / spirit motes
    this.ambientLeafTimer -= dt;
    if (this.ambientLeafTimer <= 0) {
      this.ambientLeafTimer = 0.35;
      const lx = this.camX + (Math.random() - 0.5) * CANVAS_W;
      const ly = this.camY + (Math.random() - 0.5) * CANVAS_H;
      const biome = getBiomeAt(lx, ly);
      const color =
        biome === 'village'
          ? '#bae6fd'
          : biome === 'forest'
            ? '#a3e635'
            : biome === 'desert'
              ? '#fde68a'
              : '#c084fc';
      this.spawnParticle(lx, ly, 18, (Math.random() - 0.5) * 14 + 8, Math.random() * 8 + 4, -2, 1.5, color, 2.4, 0);
    }

    this.updateParticles(dt);

    if (this.phase === 'paused') return;

    if (this.phase === 'title') {
      // Frame Spirit Shrine, Hero, NPCs & cottages cleanly beneath the top-center title lockup
      this.camX = this.world.shrinePos.x + 18 + Math.sin(this.simTime * 0.28) * 28;
      this.camY = this.world.shrinePos.y - 34 + Math.cos(this.simTime * 0.21) * 8;
      this.updateAllies(dt);
      this.justPressed.clear();
      return;
    }

    if (this.phase === 'gameover') {
      this.updateTexts(dt);
      this.justPressed.clear();
      return;
    }

    // Hitstop pauses gameplay physics while keeping shake & flashes responsive
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.player.hitFlash = Math.max(0, this.player.hitFlash - dt);
      for (const e of this.enemies) {
        e.hitFlash = Math.max(0, e.hitFlash - dt);
      }
      return;
    }

    // Handle brief KO beat before showing defeat modal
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
          bossHpPct:
            activeBoss && activeBoss.hp < activeBoss.maxHp
              ? Math.round((activeBoss.hp / activeBoss.maxHp) * 100)
              : null,
        };
        this.phase = 'gameover';
        document.body.dataset.state = 'gameover';
        this.emitHud();
      }
      return;
    }

    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateAllies(dt);
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updateLoots(dt);
    this.updateTexts(dt);
    this.updateSlashes(dt);
    this.updateRespawns(dt);

    // Smooth camera follow
    const camLerp = 1 - Math.exp(-8.5 * dt);
    this.camX += (this.player.x - this.camX) * camLerp;
    this.camY += (this.player.y - this.camY) * camLerp;
    this.camX = clamp(this.camX, CANVAS_W / 2, WORLD_W - CANVAS_W / 2);
    this.camY = clamp(this.camY, CANVAS_H / 2, WORLD_H - CANVAS_H / 2);

    // Autosave throttle
    this.saveTimer += dt;
    if (this.saveDirty && this.saveTimer >= 1.5) {
      this.saveTimer = 0;
      this.saveDirty = false;
      writeSave(this.save);
    }

    // Throttled HUD snapshot emit (~12Hz)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.085) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    // Minimap update (~12Hz)
    this.minimapTimer += dt;
    if (this.minimapTimer >= 0.09) {
      this.minimapTimer = 0;
      this.renderMinimap();
    }

    this.justPressed.clear();
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const cls = CLASS_DEFS[this.save.heroClass];
    const stats = computeHeroStats(
      this.save.heroClass,
      this.save.level,
      this.save.gear,
      this.save.rebirths,
      this.save.outfit
    );

    // Timers
    p.attackTimer = Math.max(0, p.attackTimer - dt);
    p.attackAnim = Math.max(0, p.attackAnim - dt * 5.2);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.potionCooldown = Math.max(0, p.potionCooldown - dt);
    p.whirlwindTimer = Math.max(0, p.whirlwindTimer - dt);
    p.venomTimer = Math.max(0, p.venomTimer - dt);
    this.attackBuffer = Math.max(0, this.attackBuffer - dt);

    for (let i = 0; i < 3; i++) {
      p.skillCooldowns[i] = Math.max(0, p.skillCooldowns[i] - dt);
    }

    // Passive MP regen & delayed ghost HP drain
    p.mp = Math.min(p.maxMp, p.mp + (4.2 + p.maxMp * 0.025) * dt);
    if (p.ghostHp > p.hp) {
      p.ghostHp = Math.max(p.hp, p.ghostHp - (p.maxHp * 0.42) * dt);
    } else {
      p.ghostHp = p.hp;
    }

    // Clay Shrine gentle healing aura in Village
    const dShrine = Math.hypot(p.x - this.world.shrinePos.x, p.y - this.world.shrinePos.y);
    if (dShrine < 54 && (p.hp < p.maxHp || p.mp < p.maxMp)) {
      this.shrineHealTimer -= dt;
      if (this.shrineHealTimer <= 0) {
        this.shrineHealTimer = 0.6;
        const healHp = Math.round(p.maxHp * 0.14);
        p.hp = Math.min(p.maxHp, p.hp + healHp);
        p.mp = Math.min(p.maxMp, p.mp + Math.round(p.maxMp * 0.2));
        this.spawnBurst(p.x, p.y - 8, 5, '#7dd3fc', 35);
      }
    }

    // Spring squash/stretch back to 1
    const damp = 1 - Math.exp(-14 * dt);
    p.scaleX += (1 - p.scaleX) * damp;
    p.scaleY += (1 - p.scaleY) * damp;

    // Input movement vector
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
    } else if (this.questWalkTarget) {
      const dx = this.questWalkTarget.x - p.x;
      const dy = this.questWalkTarget.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 22) {
        this.questWalkTarget = null;
      } else {
        mx = dx / d;
        my = dy / d;
      }
    } else if (this.save.autoHunt) {
      // Auto-hunt AI: auto potion -> nearest quest/monster -> attack & cast
      if (p.hp < p.maxHp * 0.42 && this.save.hpPotions > 0 && p.potionCooldown <= 0) {
        this.usePotion('hp');
      }
      if (p.mp < p.maxMp * 0.25 && this.save.mpPotions > 0 && p.potionCooldown <= 0) {
        this.usePotion('mp');
      }

      const quest = getCurrentQuest(this.save.questIndex);
      const questTarget = this.findNearestEnemy(p.x, p.y, 400, quest.targetKind);
      const anyTarget = this.findNearestEnemy(p.x, p.y, 260);
      const target = anyTarget && distSq(p.x, p.y, anyTarget.x, anyTarget.y) < 120 * 120 ? anyTarget : questTarget ?? anyTarget;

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
          if (p.mp >= cls.skills[0].mpCost && p.skillCooldowns[0] <= 0) {
            this.useSkill(0);
          } else if (p.mp >= cls.skills[2].mpCost && p.skillCooldowns[2] <= 0 && target.maxHp >= 100) {
            this.useSkill(2);
          } else if (p.mp >= cls.skills[1].mpCost && p.skillCooldowns[1] <= 0) {
            this.useSkill(1);
          }
        }
      } else {
        const dx = quest.targetX - p.x;
        const dy = quest.targetY - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 24) {
          mx = dx / d;
          my = dy / d;
        }
      }
    }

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

    // Whirlwind multi-hit aura
    if (p.whirlwindTimer > 0 && Math.random() < 0.28) {
      this.spawnParticle(
        p.x + Math.cos(this.simTime * 22) * 22,
        p.y - 6 + Math.sin(this.simTime * 22) * 14,
        4, 0, 0, 12, 2.5, '#facc15', 0.22, 0
      );
    }

    // Execute basic attack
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
    p.attackCombo = (p.attackCombo + 1) % 3;
    p.scaleX = 1.15;
    p.scaleY = 0.88;

    const nearest = this.findNearestEnemy(p.x, p.y, cls.attackRange + 56);
    const angle = nearest
      ? Math.atan2(nearest.y - p.y, nearest.x - p.x)
      : Math.atan2(p.facingY * 0.2, p.facingX);
    if (nearest) p.facingX = Math.cos(angle) >= 0 ? 1 : -1;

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
        color: '#38bdf8',
        style: 'bolt',
        pierce: 0,
        explodeRadius: 0,
        crit: Math.random() < critChance,
      });
      return;
    }

    const isWarrior = this.save.heroClass === 'warrior';
    audio.playSwing(isWarrior ? 'sword' : 'dagger');
    const isFinisher = p.attackCombo === 2;
    const reach = cls.attackRange + (isFinisher ? 8 : 0);
    const mult = isFinisher ? 1.38 : 1.0;
    const color = isFinisher ? '#f5c15d' : isWarrior ? '#e2e8f0' : '#a7f3d0';

    this.spawnSlash(p.x + Math.cos(angle) * 10, p.y - 7 + Math.sin(angle) * 6, angle, reach, isFinisher ? Math.PI * 1.15 : Math.PI * 0.85, color, 'slash', 0.18);

    // Hit all enemies within melee cone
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
      const d = Math.hypot(e.x - cx, e.y - cy);
      if (d <= radius + e.radius) {
        this.damageSingleEnemy(e, atk, mult, critChance, color, knockback);
        if (onHit && e.hp > 0) onHit(e);
      }
    }
  }

  private damageSingleEnemy(
    e: EnemyState,
    atk: number,
    mult: number,
    critChance: number,
    fxColor: string,
    knockback = 25
  ): void {
    if (e.state === 'ko') return;
    const def = e.isBoss ? 10 : e.biome === 'ruins' ? 7 : e.biome === 'desert' ? 4 : 1;
    const { damage, crit } = calculateDamage(atk, mult, def, critChance, Math.random());
    e.hp -= damage;
    e.hitFlash = 0.08;
    e.scaleX = 1.22;
    e.scaleY = 0.78;

    const dx = e.x - this.player.x;
    const dy = e.y - this.player.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    if (!e.isBoss && knockback > 0) {
      this.moveWithCollision(e, (dx / d) * knockback * 0.12, (dy / d) * knockback * 0.12);
    }

    audio.playHit(crit);
    this.spawnText(
      e.x + (Math.random() - 0.5) * 10,
      e.y - (e.isBoss ? 44 : 18),
      crit ? `${damage}!` : `${damage}`,
      crit ? '#facc15' : fxColor === '#e2e8f0' ? '#ffffff' : fxColor,
      crit ? 1.25 : 0.95
    );
    this.spawnBurst(e.x, e.y - 8, crit ? 10 : 6, crit ? '#facc15' : fxColor, crit ? 70 : 48);

    if (crit) {
      this.hitstop = Math.max(this.hitstop, 0.036);
      this.trauma = Math.max(this.trauma, 0.24);
    }

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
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

    // Grant XP & score
    const scoreGain = e.isBoss ? 800 : e.maxHp;
    this.save.kills += 1;
    this.save.score += scoreGain;
    this.save.bestScore = Math.max(this.save.bestScore, this.save.score);

    const lvRes = applyLevelUps(this.save.level, this.save.xp + e.xpReward);
    this.save.level = lvRes.level;
    this.save.xp = lvRes.xp;
    if (lvRes.levelsGained > 0) {
      this.syncPlayerStats(false);
      this.player.hp = this.player.maxHp;
      this.player.ghostHp = this.player.maxHp;
      this.player.mp = this.player.maxMp;
      audio.playLevelUp();
      this.spawnBurst(this.player.x, this.player.y - 10, 26, '#f5c15d', 90);
      this.spawnText(this.player.x, this.player.y - 34, `LEVEL ${this.save.level}!`, '#f5c15d', 1.35);
      this.showBanner(`Reached Level ${this.save.level}!`, 2.2);
    }

    // Loot drops
    this.spawnLoot(e.x, e.y, 'gold', e.goldReward);
    if (Math.random() < e.oreChance) {
      this.spawnLoot(e.x + 8, e.y + 3, 'ore', e.isBoss ? 4 : 1);
    }
    if (Math.random() < (e.isBoss ? 1 : 0.14)) {
      this.spawnLoot(e.x - 8, e.y + 2, 'hp_potion', 1);
    }
    if (Math.random() < (e.isBoss ? 1 : 0.11)) {
      this.spawnLoot(e.x + 4, e.y - 6, 'mp_potion', 1);
    }

    // Quest progress check
    const quest = getCurrentQuest(this.save.questIndex);
    if (quest.targetKind === e.kind) {
      this.save.questProgress += 1;
      if (this.save.questProgress >= quest.required) {
        this.save.gold += quest.rewardGold;
        this.save.ore += quest.rewardOre;
        const qlv = applyLevelUps(this.save.level, this.save.xp + quest.rewardXp);
        this.save.level = qlv.level;
        this.save.xp = qlv.xp;
        this.syncPlayerStats(true);
        this.save.questIndex = (this.save.questIndex + 1) % QUEST_CHAIN.length;
        this.save.questProgress = 0;
        audio.playUpgrade();
        this.showBanner(`Quest Clear! +${quest.rewardGold}G +${quest.rewardOre} Ore`, 2.8);
      }
    }

    if (e.isBoss) {
      this.save.bossDefeats += 1;
      this.showBanner('Elemental Titan Defeated! Rebirth Ready', 3.4);
      this.respawnQueue.push({ kind: e.kind, x: e.spawnX, y: e.spawnY, timer: 24 });
    } else {
      this.respawnQueue.push({ kind: e.kind, x: e.spawnX, y: e.spawnY, timer: 9.5 + Math.random() * 4 });
    }

    this.markDirty();
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    let activeTokens = 0;
    for (const e of this.enemies) {
      if (e.hasToken && e.state !== 'ko') activeTokens++;
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      const damp = 1 - Math.exp(-12 * dt);
      e.scaleX += (1 - e.scaleX) * damp;
      e.scaleY += (1 - e.scaleY) * damp;

      if (e.state === 'ko') {
        e.koTimer -= dt;
        if (e.koTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Poison DoT
      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        e.poisonTick -= dt;
        if (e.poisonTick <= 0) {
          e.poisonTick = 0.65;
          const dotDmg = Math.max(3, Math.round(e.maxHp * 0.055));
          e.hp -= dotDmg;
          this.spawnText(e.x, e.y - 18, `${dotDmg}`, '#4ade80', 0.8);
          if (e.hp <= 0) {
            this.killEnemy(e);
            continue;
          }
        }
      }

      // Boss phase transition at 50% HP
      if (e.isBoss && e.phase === 1 && e.hp <= e.maxHp * 0.5) {
        e.phase = 2;
        this.showBanner('Elemental Titan enters Enraged Phase!', 2.5);
        this.trauma = Math.max(this.trauma, 0.5);
        this.spawnBurst(e.x, e.y - 20, 26, '#f97316', 100);
      }

      const spd = e.speed * (e.slowTimer > 0 ? 0.48 : 1) * (e.isBoss && e.phase >= 2 ? 1.25 : 1);
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy);
      const dHome = Math.hypot(e.spawnX - e.x, e.spawnY - e.y);
      const aggroRange = e.isBoss ? 195 : 128;
      const inVillage = getBiomeAt(p.x, p.y) === 'village';

      // Leash back if player retreats to Clay Village or too far
      if (inVillage || d > aggroRange * 1.65 || dHome > 240) {
        e.hasToken = false;
        if (dHome > 10) {
          const mx = ((e.spawnX - e.x) / dHome) * spd * 0.9 * dt;
          const my = ((e.spawnY - e.y) / dHome) * spd * 0.9 * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        e.state = 'idle';
        continue;
      }

      // Acquire attack token when ready
      const wantAttack = d < aggroRange && e.attackCooldown <= 0 && e.state !== 'windup' && e.state !== 'attack';
      if (wantAttack && !e.hasToken && (e.isBoss || activeTokens < MAX_ATTACK_TOKENS)) {
        e.hasToken = true;
        activeTokens++;
      }

      // State Machine per distinct enemy policy
      if (e.state === 'windup') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          if (e.policy === 'charger') {
            e.state = 'attack';
            e.stateTimer = 0.34;
          } else if (e.policy === 'kiter') {
            const ang = Math.atan2(dy, dx);
            this.spawnProjectile({
              fromPlayer: false,
              x: e.x,
              y: e.y - 8,
              vx: Math.cos(ang) * 112,
              vy: Math.sin(ang) * 112,
              radius: 4.5,
              damage: e.atk,
              life: 2.0,
              color: '#c084fc',
              style: 'spore',
              pierce: 0,
              explodeRadius: 0,
              crit: false,
            });
            e.state = 'recover';
            e.stateTimer = 0.4;
            e.attackCooldown = 2.0;
            e.hasToken = false;
          } else if (e.policy === 'caster') {
            this.spawnHazard(false, e.targetX, e.targetY, 26, 0.72, e.atk, '#f97316', 'flame');
            e.state = 'recover';
            e.stateTimer = 0.5;
            e.attackCooldown = 2.5;
            e.hasToken = false;
          } else if (e.policy === 'boss') {
            // Titan alternates radial crystal burst & ground slam ring!
            if (Math.random() < 0.52) {
              const count = e.phase >= 2 ? 10 : 7;
              for (let k = 0; k < count; k++) {
                const a = (k / count) * Math.PI * 2 + this.simTime;
                this.spawnProjectile({
                  fromPlayer: false,
                  x: e.x,
                  y: e.y - 16,
                  vx: Math.cos(a) * (e.phase >= 2 ? 115 : 92),
                  vy: Math.sin(a) * (e.phase >= 2 ? 115 : 92),
                  radius: 5,
                  damage: e.atk,
                  life: 2.2,
                  color: e.phase >= 2 ? '#f97316' : '#38bdf8',
                  style: 'crystal',
                  pierce: 0,
                  explodeRadius: 0,
                  crit: false,
                });
              }
            } else {
              this.spawnHazard(false, p.x, p.y, e.phase >= 2 ? 42 : 34, 0.78, Math.round(e.atk * 1.15), '#f97316', 'boss_slam');
            }
            e.state = 'recover';
            e.stateTimer = 0.45;
            e.attackCooldown = e.phase >= 2 ? 1.55 : 2.1;
            e.hasToken = false;
          } else {
            // Hopper / Flanker snap lunge
            if (d < e.radius + p.radius + 16) {
              this.damagePlayer(e.atk);
            }
            e.state = 'recover';
            e.stateTimer = 0.3;
            e.attackCooldown = e.policy === 'flanker' ? 1.2 : 1.5;
            e.hasToken = false;
          }
        }
        continue;
      }

      if (e.state === 'attack' && e.policy === 'charger') {
        e.stateTimer -= dt;
        this.moveWithCollision(e, e.chargeDx * 145 * dt, e.chargeDy * 145 * dt);
        e.walkDist += 145 * dt;
        if (d < e.radius + p.radius + 6) {
          this.damagePlayer(e.atk);
          e.stateTimer = 0;
        }
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.55;
          e.attackCooldown = 2.4;
          e.hasToken = false;
        }
        continue;
      }

      if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
        continue;
      }

      // Movement policy
      if (e.policy === 'hopper') {
        if (d > e.radius + p.radius + 4) {
          const hop = 0.6 + Math.abs(Math.sin(this.simTime * 6 + e.id)) * 0.75;
          const mx = (dx / Math.max(1, d)) * spd * hop * dt;
          const my = (dy / Math.max(1, d)) * spd * hop * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        if (e.hasToken && d < 24) {
          e.state = 'windup';
          e.stateTimer = 0.32;
          e.scaleX = 1.25;
          e.scaleY = 0.75;
          audio.playTelegraph();
        }
      } else if (e.policy === 'kiter') {
        const ideal = 82;
        let moveDir = 0;
        if (d < ideal - 14) moveDir = -1;
        else if (d > ideal + 18) moveDir = 1;
        if (moveDir !== 0) {
          const mx = (dx / Math.max(1, d)) * spd * moveDir * dt;
          const my = (dy / Math.max(1, d)) * spd * moveDir * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        if (e.hasToken && d < 120) {
          e.state = 'windup';
          e.stateTimer = 0.48;
          audio.playTelegraph();
        }
      } else if (e.policy === 'charger') {
        if (d > 56) {
          const mx = (dx / Math.max(1, d)) * spd * dt;
          const my = (dy / Math.max(1, d)) * spd * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        if (e.hasToken && d < 98) {
          e.state = 'windup';
          e.stateTimer = 0.6;
          e.chargeDx = dx / Math.max(1, d);
          e.chargeDy = dy / Math.max(1, d);
          e.scaleX = 1.18;
          e.scaleY = 0.82;
          audio.playTelegraph();
        }
      } else if (e.policy === 'flanker') {
        const normX = dx / Math.max(1, d);
        const normY = dy / Math.max(1, d);
        const perpX = -normY * e.strafeDir;
        const perpY = normX * e.strafeDir;
        const radial = d > 44 ? 0.8 : -0.15;
        const mx = (normX * radial + perpX * 0.72) * spd * dt;
        const my = (normY * radial + perpY * 0.72) * spd * dt;
        this.moveWithCollision(e, mx, my);
        e.walkDist += Math.hypot(mx, my);
        if (e.hasToken && d < 32) {
          e.state = 'windup';
          e.stateTimer = 0.34;
          audio.playTelegraph();
        }
      } else if (e.policy === 'caster') {
        if (d > 92) {
          const mx = (dx / Math.max(1, d)) * spd * dt;
          const my = (dy / Math.max(1, d)) * spd * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        if (e.hasToken && d < 125) {
          e.state = 'windup';
          e.stateTimer = 0.45;
          e.targetX = p.x;
          e.targetY = p.y;
          audio.playTelegraph();
        }
      } else if (e.policy === 'boss') {
        if (d > 68) {
          const mx = (dx / Math.max(1, d)) * spd * dt;
          const my = (dy / Math.max(1, d)) * spd * dt;
          this.moveWithCollision(e, mx, my);
          e.walkDist += Math.hypot(mx, my);
        }
        if (e.hasToken && d < 175) {
          e.state = 'windup';
          e.stateTimer = 0.56;
          e.targetX = p.x;
          e.targetY = p.y;
          audio.playTelegraph();
        }
      }
    }
  }

  private damagePlayer(rawAtk: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.defeatDelayTimer > 0 || this.phase !== 'playing') return;
    const stats = computeHeroStats(
      this.save.heroClass,
      this.save.level,
      this.save.gear,
      this.save.rebirths,
      this.save.outfit
    );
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
      a.attackTimer = Math.max(0, a.attackTimer - dt);
      a.attackAnim = Math.max(0, a.attackAnim - dt * 5);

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
        if (pr.explodeRadius > 0) {
          this.triggerExplosion(pr);
        }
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
            if (pr.pierce > 0) {
              pr.pierce -= 1;
            } else {
              pr.active = false;
              break;
            }
          }
        }
      } else {
        if (distSq(pr.x, pr.y, this.player.x, this.player.y - 6) <= (pr.radius + this.player.radius + 2) ** 2) {
          this.damagePlayer(pr.damage);
          pr.active = false;
        }
      }
    }
  }

  private triggerExplosion(pr: Projectile): void {
    this.spawnSlash(pr.x, pr.y, 0, pr.explodeRadius, Math.PI * 2, '#f97316', 'ring', 0.3);
    this.spawnBurst(pr.x, pr.y, 20, '#fb923c', 88);
    this.trauma = Math.max(this.trauma, 0.36);
    this.hitstop = Math.max(this.hitstop, 0.035);
    this.damageEnemiesInRadius(pr.x, pr.y, pr.explodeRadius, pr.damage, 1, pr.crit ? 1 : 0, '#f97316', 55);
  }

  private updateHazards(dt: number): void {
    for (const h of this.hazards) {
      if (!h.active) continue;
      h.timer += dt;
      if (!h.triggered && h.timer >= h.duration) {
        h.triggered = true;
        this.spawnBurst(h.x, h.y, 18, h.color, 76);
        this.spawnSlash(h.x, h.y, 0, h.radius, Math.PI * 2, h.color, 'ring', 0.28);
        if (h.fromPlayer) {
          this.damageEnemiesInRadius(h.x, h.y, h.radius, h.damage, 1, 0.15, h.color, 45);
        } else {
          this.trauma = Math.max(this.trauma, 0.28);
          if (Math.hypot(this.player.x - h.x, this.player.y - h.y) <= h.radius + this.player.radius) {
            this.damagePlayer(h.damage);
          }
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

      // Magnet pull toward player
      const d = Math.hypot(p.x - l.x, p.y - l.y);
      if (d < 58 && l.life > 0.2) {
        const pull = 125 * dt;
        l.x += ((p.x - l.x) / Math.max(1, d)) * pull;
        l.y += ((p.y - l.y) / Math.max(1, d)) * pull;
      }
      if (d < 14 && l.life > 0.18) {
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
        }
        this.markDirty();
      } else if (l.life > 38) {
        l.active = false;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vz -= pt.gravity * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
    }
  }

  private updateTexts(dt: number): void {
    for (const t of this.texts) {
      if (!t.active) continue;
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= 0.94;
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

  // --- Helpers & Spawners ---

  private isBlocked(x: number, y: number, radius: number): boolean {
    if (x < radius + 16 || y < radius + 16 || x > WORLD_W - radius - 16 || y > WORLD_H - radius - 16) {
      return true;
    }
    const checkTile = (px: number, py: number) => {
      const tx = Math.floor(px / TILE_SIZE);
      const ty = Math.floor(py / TILE_SIZE);
      if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return true;
      return this.world.solid[ty * MAP_COLS + tx] === 1;
    };
    if (
      checkTile(x - radius, y - radius * 0.5) ||
      checkTile(x + radius, y - radius * 0.5) ||
      checkTile(x - radius, y + radius * 0.5) ||
      checkTile(x + radius, y + radius * 0.5)
    ) {
      return true;
    }
    return false;
  }

  private moveWithCollision(ent: { x: number; y: number; radius: number }, dx: number, dy: number): void {
    if (!this.isBlocked(ent.x + dx, ent.y, ent.radius)) {
      ent.x += dx;
    }
    if (!this.isBlocked(ent.x, ent.y + dy, ent.radius)) {
      ent.y += dy;
    }
    // Gentle push away from solid world props
    for (const prop of this.world.props) {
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

  private findNearestEnemy(x: number, y: number, maxRange: number, kind?: EnemyKind): EnemyState | null {
    let best: EnemyState | null = null;
    let bestDsq = maxRange * maxRange;
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      if (kind && e.kind !== kind) continue;
      const dsq = distSq(x, y, e.x, e.y);
      if (dsq < bestDsq) {
        bestDsq = dsq;
        best = e;
      }
    }
    return best;
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    color: string,
    life: number,
    gravity = 180
  ): void {
    for (const pt of this.particles) {
      if (!pt.active) {
        pt.active = true;
        pt.x = x; pt.y = y; pt.z = z;
        pt.vx = vx; pt.vy = vy; pt.vz = vz;
        pt.size = size; pt.color = color;
        pt.life = life; pt.maxLife = life;
        pt.gravity = gravity;
        return;
      }
    }
  }

  private spawnBurst(x: number, y: number, count: number, color: string, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.7) * speed;
      this.spawnParticle(
        x, y, 4,
        Math.cos(a) * spd,
        Math.sin(a) * spd * 0.7,
        35 + Math.random() * 55,
        1.8 + Math.random() * 1.5,
        color,
        0.28 + Math.random() * 0.25,
        210
      );
    }
  }

  private spawnProjectile(cfg: Omit<Projectile, 'active' | 'maxLife' | 'hitIds'>): void {
    for (const pr of this.projectiles) {
      if (!pr.active) {
        pr.active = true;
        pr.fromPlayer = cfg.fromPlayer;
        pr.x = cfg.x; pr.y = cfg.y;
        pr.vx = cfg.vx; pr.vy = cfg.vy;
        pr.radius = cfg.radius;
        pr.damage = cfg.damage;
        pr.life = cfg.life; pr.maxLife = cfg.life;
        pr.color = cfg.color;
        pr.style = cfg.style;
        pr.pierce = cfg.pierce;
        pr.explodeRadius = cfg.explodeRadius;
        pr.crit = cfg.crit;
        pr.hitIds.length = 0;
        return;
      }
    }
  }

  private spawnHazard(
    fromPlayer: boolean,
    x: number,
    y: number,
    radius: number,
    duration: number,
    damage: number,
    color: string,
    kind: HazardRing['kind']
  ): void {
    for (const h of this.hazards) {
      if (!h.active) {
        h.active = true;
        h.fromPlayer = fromPlayer;
        h.x = x; h.y = y;
        h.radius = radius;
        h.timer = 0; h.duration = duration;
        h.damage = damage; h.color = color;
        h.kind = kind; h.triggered = false;
        return;
      }
    }
  }

  private spawnLoot(x: number, y: number, kind: LootDrop['kind'], amount: number): void {
    for (const l of this.loots) {
      if (!l.active) {
        l.active = true;
        l.x = x + (Math.random() - 0.5) * 14;
        l.y = y + (Math.random() - 0.5) * 10;
        l.z = 6;
        l.vz = 92;
        l.kind = kind;
        l.amount = amount;
        l.life = 0;
        l.bobOffset = Math.random() * Math.PI * 2;
        return;
      }
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, scale = 1): void {
    for (const t of this.texts) {
      if (!t.active) {
        t.active = true;
        t.x = x; t.y = y;
        t.vy = -34;
        t.text = text;
        t.color = color;
        t.life = 0.78; t.maxLife = 0.78;
        t.scale = scale;
        return;
      }
    }
  }

  private spawnSlash(
    x: number,
    y: number,
    angle: number,
    radius: number,
    arc: number,
    color: string,
    kind: SlashEffect['kind'],
    life: number
  ): void {
    for (const s of this.slashes) {
      if (!s.active) {
        s.active = true;
        s.x = x; s.y = y;
        s.angle = angle; s.radius = radius; s.arc = arc;
        s.color = color; s.kind = kind;
        s.life = life; s.maxLife = life;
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

  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    const shake = this.trauma * this.trauma * 7.5;
    const sx = (Math.random() * 2 - 1) * shake;
    const sy = (Math.random() * 2 - 1) * shake;
    const viewX = Math.round(this.camX - CANVAS_W / 2 + sx);
    const viewY = Math.round(this.camY - CANVAS_H / 2 + sy);

    ctx.fillStyle = '#1b2b22';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Draw cached terrain slice
    ctx.drawImage(
      this.world.groundCanvas,
      Math.max(0, viewX),
      Math.max(0, viewY),
      CANVAS_W,
      CANVAS_H,
      Math.max(0, -viewX),
      Math.max(0, -viewY),
      CANVAS_W,
      CANVAS_H
    );

    ctx.save();
    ctx.translate(-viewX, -viewY);

    // Ground hazard warning rings
    for (const h of this.hazards) {
      if (!h.active) continue;
      const pct = clamp(h.timer / h.duration, 0, 1);
      ctx.save();
      ctx.fillStyle = h.fromPlayer ? 'rgba(249,115,22,0.22)' : 'rgba(239,68,68,0.18)';
      ctx.strokeStyle = h.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(h.x, h.y, h.radius, h.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = h.fromPlayer ? 'rgba(251,146,60,0.4)' : 'rgba(239,68,68,0.42)';
      ctx.beginPath();
      ctx.ellipse(h.x, h.y, h.radius * pct, h.radius * 0.72 * pct, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Charger windup telegraph line
    for (const e of this.enemies) {
      if (e.state === 'windup' && e.policy === 'charger') {
        ctx.save();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
        ctx.lineWidth = 3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - 4);
        ctx.lineTo(e.x + e.chargeDx * 62, e.y - 4 + e.chargeDy * 62);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Y-sort drawables (props, NPCs, allies, monsters, player, loots)
    this.drawables.length = 0;

    // Visible Props
    const minX = viewX - 42;
    const maxX = viewX + CANVAS_W + 42;
    const minY = viewY - 24;
    const maxY = viewY + CANVAS_H + 64;
    for (const prop of this.world.props) {
      if (prop.x < minX || prop.x > maxX || prop.y < minY || prop.y > maxY) continue;
      this.drawables.push({
        y: prop.y,
        draw: () => drawPropSprite(ctx, prop.kind, prop.x, prop.y, this.simTime),
      });
    }

    // Village NPCs
    const questIncomplete = this.save.questIndex < QUEST_CHAIN.length;
    for (const npc of this.world.npcs) {
      this.drawables.push({
        y: npc.y,
        draw: () => {
          drawNpcSprite(ctx, npc, this.simTime, questIncomplete);
          ctx.save();
          ctx.font = '700 6.5px "Outfit", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(14, 17, 20, 0.92)';
          const ny = Math.round(npc.y) - (npc.role === 'priest' ? 26 : 26);
          ctx.strokeText(npc.name, Math.round(npc.x), ny);
          ctx.fillStyle = npc.role === 'priest' ? '#99f6e4' : '#f5d76e';
          ctx.fillText(npc.name, Math.round(npc.x), ny);
          ctx.restore();
        },
      });
    }

    // Co-op Allies
    for (const ally of this.allies) {
      this.drawables.push({
        y: ally.y,
        draw: () => {
          drawHeroSprite(ctx, ally.x, ally.y, {
            heroClass: ally.heroClass,
            outfit: ally.heroClass === 'mage' ? 'azure' : 'crimson',
            weaponTier: 3,
            facingX: ally.facingX,
            walkDist: ally.walkDist,
            attackAnim: ally.attackAnim,
            time: this.simTime,
          });
          ctx.save();
          ctx.font = '700 6.5px "Outfit", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(14, 17, 20, 0.92)';
          const ay = Math.round(ally.y) - 28;
          ctx.strokeText(ally.name, Math.round(ally.x), ay);
          ctx.fillStyle = '#bae6fd';
          ctx.fillText(ally.name, Math.round(ally.x), ay);
          ctx.restore();
        },
      });
    }

    // Loot Drops
    for (const l of this.loots) {
      if (!l.active) continue;
      this.drawables.push({
        y: l.y,
        draw: () => {
          const by = l.y - l.z - Math.abs(Math.sin(this.simTime * 4 + l.bobOffset)) * 2.5;
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.beginPath();
          ctx.ellipse(l.x, l.y + 1, 3.5, 1.6, 0, 0, Math.PI * 2);
          ctx.fill();
          if (l.kind === 'gold') {
            ctx.fillStyle = '#1b161b';
            ctx.fillRect(Math.round(l.x - 3), Math.round(by - 5), 6, 6);
            ctx.fillStyle = '#facc15';
            ctx.fillRect(Math.round(l.x - 2), Math.round(by - 4), 4, 4);
            ctx.fillStyle = '#fef9c3';
            ctx.fillRect(Math.round(l.x - 1), Math.round(by - 3), 2, 2);
          } else if (l.kind === 'ore') {
            ctx.fillStyle = 'rgba(56,189,248,0.28)';
            ctx.fillRect(Math.round(l.x - 1), Math.round(by - 20), 2, 18);
            ctx.fillStyle = '#1b161b';
            ctx.fillRect(Math.round(l.x - 3), Math.round(by - 6), 6, 6);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(Math.round(l.x - 2), Math.round(by - 5), 4, 4);
          } else {
            ctx.fillStyle = '#1b161b';
            ctx.fillRect(Math.round(l.x - 3), Math.round(by - 6), 6, 7);
            ctx.fillStyle = l.kind === 'hp_potion' ? '#ef4444' : '#3b82f6';
            ctx.fillRect(Math.round(l.x - 2), Math.round(by - 4), 4, 4);
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(Math.round(l.x - 1), Math.round(by - 6), 2, 2);
          }
        },
      });
    }

    // Monsters
    for (const e of this.enemies) {
      if (e.x < minX || e.x > maxX || e.y < minY || e.y > maxY) continue;
      this.drawables.push({
        y: e.y,
        draw: () => {
          drawEnemySprite(ctx, e.kind, e.x, e.y, {
            time: this.simTime,
            walkDist: e.walkDist,
            scaleX: e.scaleX,
            scaleY: e.scaleY,
            hitFlash: e.hitFlash > 0,
            slowed: e.slowTimer > 0,
            poisoned: e.poisonTimer > 0,
            windup: e.state === 'windup',
            koProgress: e.state === 'ko' ? 1 - e.koTimer / 0.38 : 0,
            phase: e.phase,
          });
          // Compact monster HP bar if damaged and not boss
          if (!e.isBoss && e.state !== 'ko' && e.hp < e.maxHp) {
            const bw = 18;
            const bx = Math.round(e.x - bw / 2);
            const by = Math.round(e.y - 22);
            ctx.fillStyle = '#1b161b';
            ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
            ctx.fillStyle = '#3f2222';
            ctx.fillRect(bx, by, bw, 2);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(bx, by, Math.max(1, Math.round((e.hp / e.maxHp) * bw)), 2);
          }
        },
      });
    }

    // Player Hero
    this.drawables.push({
      y: this.player.y,
      draw: () => {
        drawHeroSprite(ctx, this.player.x, this.player.y, {
          heroClass: this.save.heroClass,
          outfit: this.save.outfit,
          weaponTier: this.save.gear.weaponTier,
          facingX: this.player.facingX,
          walkDist: this.player.walkDist,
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
    for (const item of this.drawables) {
      item.draw();
    }

    // Slash Arcs & Skill Rings
    for (const s of this.slashes) {
      if (!s.active) continue;
      const pct = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = clamp(pct * 1.2, 0, 1);
      if (s.kind === 'slash') {
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = Math.max(2, 6 * pct);
        ctx.beginPath();
        ctx.arc(0, 0, s.radius * 0.72, -s.arc / 2, s.arc / 2);
        ctx.stroke();
      } else if (s.kind === 'ring') {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = Math.max(1.5, 4.5 * pct);
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.radius * (1 - pct * 0.35), s.radius * 0.72 * (1 - pct * 0.35), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.kind === 'lightning') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4 * pct;
        ctx.beginPath();
        ctx.moveTo(s.x + (Math.random() - 0.5) * 6, s.y - 95);
        ctx.lineTo(s.x - 4, s.y - 52);
        ctx.lineTo(s.x + 5, s.y - 26);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 7 * pct;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Projectiles
    for (const pr of this.projectiles) {
      if (!pr.active) continue;
      ctx.save();
      ctx.fillStyle = '#1b161b';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(pr.x - 1), Math.round(pr.y - 1), 2, 2);
      ctx.restore();
    }

    // Pooled Particles
    for (const pt of this.particles) {
      if (!pt.active) continue;
      ctx.save();
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      const sz = Math.max(1, Math.round(pt.size));
      ctx.fillRect(Math.round(pt.x - sz / 2), Math.round(pt.y - pt.z - sz / 2), sz, sz);
      ctx.restore();
    }

    // Floating Damage / Loot Numbers
    for (const t of this.texts) {
      if (!t.active) continue;
      ctx.save();
      ctx.globalAlpha = clamp((t.life / t.maxLife) * 1.4, 0, 1);
      const fs = Math.round(7 * t.scale);
      ctx.font = `bold ${fs}px "Silkscreen", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#120e12';
      ctx.fillText(t.text, Math.round(t.x) + 1, Math.round(t.y) + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
      ctx.restore();
    }

    // Subtle directional guide arrow toward active quest target when offscreen
    if (this.phase === 'playing') {
      const quest = getCurrentQuest(this.save.questIndex);
      const dx = quest.targetX - this.player.x;
      const dy = quest.targetY - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d > 95) {
        const ang = Math.atan2(dy, dx);
        const ax = this.player.x + Math.cos(ang) * 26;
        const ay = this.player.y - 8 + Math.sin(ang) * 20;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = '#1b161b';
        ctx.beginPath();
        ctx.moveTo(5, 0); ctx.lineTo(-3, -4); ctx.lineTo(-3, 4); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f5c15d';
        ctx.beginPath();
        ctx.moveTo(4, 0); ctx.lineTo(-2, -2.5); ctx.lineTo(-2, 2.5); ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();

    // Subtle warm sunlit vignette & low-HP danger pulse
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
    ctx.drawImage(this.world.minimapCanvas, 0, 0);

    // Quest objective pulsing dot
    const quest = getCurrentQuest(this.save.questIndex);
    ctx.fillStyle = '#f5c15d';
    ctx.fillRect(Math.floor(quest.targetX / TILE_SIZE) - 2, Math.floor(quest.targetY / TILE_SIZE) - 2, 4, 4);

    // Monsters
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      ctx.fillStyle = e.isBoss ? '#e879f9' : '#ef4444';
      const sz = e.isBoss ? 4 : 2;
      ctx.fillRect(Math.floor(e.x / TILE_SIZE) - sz / 2, Math.floor(e.y / TILE_SIZE) - sz / 2, sz, sz);
    }

    // Shrine dot
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(Math.floor(this.world.shrinePos.x / TILE_SIZE) - 2, Math.floor(this.world.shrinePos.y / TILE_SIZE) - 2, 4, 4);

    // Player dot
    ctx.fillStyle = '#1b161b';
    ctx.fillRect(Math.floor(this.player.x / TILE_SIZE) - 3, Math.floor(this.player.y / TILE_SIZE) - 3, 6, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.floor(this.player.x / TILE_SIZE) - 2, Math.floor(this.player.y / TILE_SIZE) - 2, 4, 4);
  }

  private emitHud(): void {
    const cls = CLASS_DEFS[this.save.heroClass];
    const stats = computeHeroStats(
      this.save.heroClass,
      this.save.level,
      this.save.gear,
      this.save.rebirths,
      this.save.outfit
    );
    const biome = getBiomeAt(this.player.x, this.player.y);
    const quest = getCurrentQuest(this.save.questIndex);
    const activeBoss = this.enemies.find(
      (e) => e.isBoss && e.state !== 'ko' && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 230
    );

    let nearNpc: HudSnapshot['nearNpc'] = null;
    if (Math.hypot(this.player.x - this.world.shrinePos.x, this.player.y - this.world.shrinePos.y) < 38) {
      nearNpc = 'shrine';
    } else {
      for (const npc of this.world.npcs) {
        if (Math.hypot(this.player.x - npc.x, this.player.y - npc.y) < 34) {
          nearNpc = npc.role;
          break;
        }
      }
    }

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
      atk: stats.atk,
      def: stats.def,
      score: this.save.score,
      bestScore: this.save.bestScore,
      kills: this.save.kills,
      bossDefeats: this.save.bossDefeats,
      biome,
      biomeName: BIOME_NAMES[biome],
      quest,
      questProgress: this.save.questProgress,
      questComplete: this.save.questProgress >= quest.required,
      skillCooldowns: [...this.player.skillCooldowns] as [number, number, number],
      skillMaxCooldowns: [cls.skills[0].cooldown, cls.skills[1].cooldown, cls.skills[2].cooldown],
      autoHunt: this.save.autoHunt,
      muted: this.save.muted,
      bossName: activeBoss ? activeBoss.name : null,
      bossHp: activeBoss ? Math.round(activeBoss.hp) : 0,
      bossMaxHp: activeBoss ? activeBoss.maxHp : 1,
      bossPhase: activeBoss ? activeBoss.phase : 1,
      nearNpc,
      canReincarnate: canReincarnate(this.save.level, this.save.bossDefeats),
      bannerText: this.bannerText,
      lastRunDefeatInfo: this.lastRunDefeatInfo,
    });
  }
}
