import {
  CHUNK_TILES,
  getRegionAtTile,
  REGION_COLS,
  REGION_DEFS,
  REGION_LIST,
  REGION_ROWS,
  WORLD_COLS,
  WORLD_ROWS,
  WORLD_TILE_SIZE,
} from './content';
import type {
  BiomeId,
  ResourceKind,
  ResourceNode,
  TreasureChest,
  VillageNpc,
} from './types';

export enum TileType {
  Grass = 0,
  GrassAlt = 1,
  Path = 2,
  Cobble = 3,
  Water = 4,
  Sand = 5,
  SandAlt = 6,
  RuinFloor = 7,
  RuinDark = 8,
  Cliff = 9,
  Bridge = 10,
  Snow = 11,
  Ice = 12,
  CoastWater = 13,
  Dock = 14,
  Marsh = 15,
  Bog = 16,
  SkyTile = 17,
  BrassFloor = 18,
  RiftVoid = 19,
  RiftCrack = 20,
}

export type PropKind =
  | 'oak_tree'
  | 'pine_tree'
  | 'cottage_blue'
  | 'cottage_red'
  | 'shrine'
  | 'campfire'
  | 'fence_h'
  | 'cactus'
  | 'sand_pillar'
  | 'ruin_pillar'
  | 'brazier'
  | 'bush'
  | 'signpost'
  | 'anvil'
  | 'banner'
  | 'portal'
  | 'snow_pine'
  | 'ice_crystal'
  | 'palm_tree'
  | 'anchor_rock'
  | 'marsh_tree'
  | 'lantern_post'
  | 'sky_gear'
  | 'brass_pillar'
  | 'rift_obelisk'
  | 'waystone'
  | 'hidden_portal';

export interface WorldProp {
  kind: PropKind;
  x: number;
  y: number;
  solidRadius: number;
  label?: string;
  region?: BiomeId;
}

export interface ChunkWorldData {
  tiles: Uint8Array;
  solid: Uint8Array;
  props: WorldProp[];
  propsByChunk: Map<string, WorldProp[]>;
  npcs: VillageNpc[];
  resources: ResourceNode[];
  chests: TreasureChest[];
  waystones: Array<{ region: BiomeId; x: number; y: number }>;
  hiddenPortals: Array<{ region: BiomeId; x: number; y: number; name: string }>;
  shrinePos: { x: number; y: number };
  portalPos: { x: number; y: number };
  spawnPos: { x: number; y: number };
  bossSpawnPos: { x: number; y: number };
  minimapCanvas: HTMLCanvasElement;
  chunkCache: Map<string, HTMLCanvasElement>;
  renderChunk: (cx: number, cy: number) => HTMLCanvasElement;
}

const TILE_SIZE = WORLD_TILE_SIZE;
const MAX_CACHED_CHUNKS = 28; // LRU cap keeps memory lean on Android phones (~28 MB max)

function hash2d(x: number, y: number): number {
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function drawTilePixelArt(gctx: CanvasRenderingContext2D, t: TileType, x: number, y: number, n: number): void {
  switch (t) {
    case TileType.Grass:
    case TileType.GrassAlt: {
      gctx.fillStyle = t === TileType.Grass ? '#558b4c' : '#4e8146';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#68a35a';
      if (n > 0.3) gctx.fillRect(x + 2, y + 3, 2, 1);
      if (n > 0.55) gctx.fillRect(x + 10, y + 11, 2, 1);
      if (n > 0.72) gctx.fillRect(x + 6, y + 8, 1, 2);
      gctx.fillStyle = '#3f6d3a';
      if (n < 0.45) gctx.fillRect(x + 11, y + 4, 2, 1);
      if (n > 0.93) {
        gctx.fillStyle = n > 0.965 ? '#f5d76e' : '#f4eff2';
        gctx.fillRect(x + 5, y + 6, 2, 2);
      }
      break;
    }
    case TileType.Path: {
      gctx.fillStyle = n > 0.5 ? '#c49d69' : '#b8905d';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#d3b07c';
      if (n > 0.42) gctx.fillRect(x + 3, y + 2, 3, 2);
      if (n < 0.58) gctx.fillRect(x + 10, y + 10, 2, 2);
      break;
    }
    case TileType.Cobble: {
      gctx.fillStyle = '#8b8378';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#a69e92';
      gctx.fillRect(x + 1, y + 1, 6, 6);
      gctx.fillRect(x + 9, y + 1, 6, 6);
      gctx.fillRect(x + 5, y + 9, 6, 6);
      gctx.fillStyle = '#6f675d';
      gctx.fillRect(x, y + 7, 16, 1);
      gctx.fillRect(x, y + 15, 16, 1);
      break;
    }
    case TileType.Water:
    case TileType.CoastWater: {
      gctx.fillStyle = t === TileType.CoastWater ? '#1f6485' : '#2d7a9c';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = t === TileType.CoastWater ? '#388fb0' : '#3b95b8';
      gctx.fillRect(x + 1, y + 3, 5, 2);
      gctx.fillRect(x + 9, y + 11, 5, 2);
      if (n > 0.52) {
        gctx.fillStyle = '#7dd3fc';
        gctx.fillRect(x + 3, y + 3, 2, 1);
      }
      break;
    }
    case TileType.Bridge:
    case TileType.Dock: {
      gctx.fillStyle = '#7c512c';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = t === TileType.Dock ? '#8c6138' : '#9b6b3e';
      for (let py = 1; py < 16; py += 4) gctx.fillRect(x, y + py, 16, 3);
      gctx.fillStyle = '#5c3a1e';
      gctx.fillRect(x, y, 16, 1);
      gctx.fillRect(x, y + 15, 16, 1);
      break;
    }
    case TileType.Sand:
    case TileType.SandAlt: {
      gctx.fillStyle = t === TileType.Sand ? '#d6a96b' : '#cca061';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#e3be84';
      if (n > 0.45) gctx.fillRect(x + 2, y + 5, 5, 1);
      if (n < 0.5) gctx.fillRect(x + 8, y + 12, 4, 1);
      break;
    }
    case TileType.RuinFloor:
    case TileType.RuinDark: {
      gctx.fillStyle = t === TileType.RuinFloor ? '#46424d' : '#35303c';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = t === TileType.RuinFloor ? '#544e5d' : '#403a49';
      gctx.fillRect(x + 1, y + 1, 14, 14);
      gctx.fillStyle = '#2a2530';
      gctx.fillRect(x, y + 15, 16, 1);
      gctx.fillRect(x + 15, y, 1, 16);
      if (n > 0.85) {
        gctx.fillStyle = '#6d4fa1';
        gctx.fillRect(x + 4, y + 7, 3, 1);
        gctx.fillRect(x + 6, y + 8, 1, 3);
      }
      break;
    }
    case TileType.Snow: {
      gctx.fillStyle = n > 0.5 ? '#d8e8f2' : '#c8dde9';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#f1f7fb';
      if (n > 0.35) gctx.fillRect(x + 2, y + 3, 4, 1);
      if (n < 0.55) gctx.fillRect(x + 9, y + 10, 3, 1);
      gctx.fillStyle = '#a4c0d4';
      if (n > 0.78) gctx.fillRect(x + 11, y + 4, 2, 1);
      break;
    }
    case TileType.Ice: {
      gctx.fillStyle = '#7ec8e3';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#bae6fd';
      gctx.fillRect(x + 2, y + 2, 6, 2);
      gctx.fillRect(x + 8, y + 9, 5, 1);
      break;
    }
    case TileType.Marsh: {
      gctx.fillStyle = n > 0.5 ? '#3d574a' : '#344c40';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#4f6e5c';
      if (n > 0.35) gctx.fillRect(x + 3, y + 4, 3, 1);
      if (n > 0.7) {
        gctx.fillStyle = '#8b5cf6';
        gctx.fillRect(x + 11, y + 8, 2, 2);
      }
      break;
    }
    case TileType.Bog: {
      gctx.fillStyle = '#293b37';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#38574c';
      gctx.fillRect(x + 2, y + 6, 5, 2);
      if (n > 0.6) {
        gctx.fillStyle = '#5eead4';
        gctx.fillRect(x + 10, y + 10, 2, 1);
      }
      break;
    }
    case TileType.SkyTile: {
      gctx.fillStyle = n > 0.5 ? '#6e5842' : '#634d39';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#856b4f';
      gctx.fillRect(x + 1, y + 1, 14, 14);
      gctx.fillStyle = '#4b3928';
      gctx.fillRect(x, y + 15, 16, 1);
      break;
    }
    case TileType.BrassFloor: {
      gctx.fillStyle = '#9e7238';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#c99449';
      gctx.fillRect(x + 1, y + 1, 14, 14);
      gctx.fillStyle = '#f5c15d';
      gctx.fillRect(x + 2, y + 2, 2, 2);
      gctx.fillRect(x + 12, y + 12, 2, 2);
      break;
    }
    case TileType.RiftVoid: {
      gctx.fillStyle = n > 0.5 ? '#261438' : '#1f0f2e';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#4c1d95';
      if (n > 0.62) gctx.fillRect(x + 2, y + 5, 4, 1);
      gctx.fillStyle = '#a855f7';
      if (n > 0.88) gctx.fillRect(x + 9, y + 9, 2, 2);
      break;
    }
    case TileType.RiftCrack: {
      gctx.fillStyle = '#2d1345';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#d946ef';
      gctx.fillRect(x + 3, y + 6, 10, 2);
      gctx.fillRect(x + 7, y + 2, 2, 12);
      break;
    }
    case TileType.Cliff: {
      gctx.fillStyle = '#2c3531';
      gctx.fillRect(x, y, 16, 16);
      gctx.fillStyle = '#3d4a44';
      gctx.fillRect(x + 1, y + 1, 14, 10);
      gctx.fillStyle = '#202623';
      gctx.fillRect(x, y + 12, 16, 4);
      break;
    }
  }
}

export function buildChunkedWorld(): ChunkWorldData {
  const tiles = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  const solid = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  const idx = (tx: number, ty: number) => ty * WORLD_COLS + tx;

  const setTile = (tx: number, ty: number, t: TileType, isSolid = false) => {
    if (tx < 0 || ty < 0 || tx >= WORLD_COLS || ty >= WORLD_ROWS) return;
    tiles[idx(tx, ty)] = t;
    solid[idx(tx, ty)] = isSolid ? 1 : 0;
  };

  // Base terrain fill per region (9 unique biomes)
  for (let ty = 0; ty < WORLD_ROWS; ty++) {
    for (let tx = 0; tx < WORLD_COLS; tx++) {
      if (tx <= 2 || ty <= 2 || tx >= WORLD_COLS - 3 || ty >= WORLD_ROWS - 3) {
        setTile(tx, ty, TileType.Cliff, true);
        continue;
      }
      const jitterX = (hash2d(tx, ty) - 0.5) * 4;
      const jitterY = (hash2d(tx + 9, ty - 7) - 0.5) * 4;
      const region = getRegionAtTile(tx + jitterX, ty + jitterY);
      const n = hash2d(tx, ty);
      let tile = TileType.Grass;
      let isSolid = false;

      switch (region) {
        case 'village':
        case 'forest':
          tile = n > 0.6 ? TileType.GrassAlt : TileType.Grass;
          break;
        case 'desert':
          tile = n > 0.62 ? TileType.SandAlt : TileType.Sand;
          break;
        case 'ruins':
          tile = n > 0.72 ? TileType.RuinDark : TileType.RuinFloor;
          break;
        case 'frostfall':
          tile = n > 0.9 ? TileType.Ice : TileType.Snow;
          break;
        case 'thunder_coast':
          tile = ty < 22 ? TileType.CoastWater : n > 0.58 ? TileType.SandAlt : TileType.GrassAlt;
          isSolid = tile === TileType.CoastWater;
          break;
        case 'moonfen':
          tile = n > 0.84 ? TileType.Bog : TileType.Marsh;
          isSolid = tile === TileType.Bog && n > 0.93;
          break;
        case 'skyforge':
          tile = n > 0.68 ? TileType.BrassFloor : TileType.SkyTile;
          break;
        case 'rift_heart':
          tile = n > 0.9 ? TileType.RiftCrack : TileType.RiftVoid;
          break;
      }
      setTile(tx, ty, tile, isSolid);
    }
  }

  // Helper to carve roads / bridges
  const drawRoad = (x1: number, y1: number, x2: number, y2: number, width = 2) => {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 2;
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      const cx = Math.round(x1 + (x2 - x1) * t);
      const cy = Math.round(y1 + (y2 - y1) * t);
      for (let dy = -width + 1; dy <= width - 1; dy++) {
        for (let dx = -width + 1; dx <= width - 1; dx++) {
          const px = cx + dx;
          const py = cy + dy;
          if (px > 3 && py > 3 && px < WORLD_COLS - 4 && py < WORLD_ROWS - 4) {
            const cur = tiles[idx(px, py)] as TileType;
            if (cur === TileType.Water || cur === TileType.CoastWater || cur === TileType.Bog) {
              setTile(px, py, TileType.Bridge, false);
            } else if (cur !== TileType.Cobble) {
              setTile(px, py, TileType.Path, false);
            }
          }
        }
      }
    }
  };

  // Clay Village Cobble Plaza around (44, 108)
  for (let ty = 100; ty <= 116; ty++) {
    for (let tx = 36; tx <= 52; tx++) {
      if (Math.hypot((tx - 44) * 0.9, ty - 108) <= 7.8) {
        setTile(tx, ty, TileType.Cobble, false);
      }
    }
  }

  // Scenic Brook between Clay Village and Whisper Forest with continuous wooden bridge!
  for (let ty = 74; ty <= 142; ty++) {
    const riverX = 82 + Math.round(Math.sin(ty * 0.14) * 1.4);
    for (let dx = 0; dx <= 1; dx++) {
      setTile(riverX + dx, ty, ty >= 106 && ty <= 110 ? TileType.Bridge : TileType.Water, !(ty >= 106 && ty <= 110));
    }
  }
  for (let ty = 106; ty <= 110; ty++) {
    for (let tx = 79; tx <= 86; tx++) {
      setTile(tx, ty, TileType.Bridge, false);
    }
  }

  // Interconnected road network across ALL 9 regions
  drawRoad(44, 108, 112, 106, 2); // Village -> Forest shrine
  drawRoad(112, 106, 146, 104, 2); // Forest shrine -> Moss Warden arena
  drawRoad(112, 106, 112, 164, 2); // Forest -> Sunfire Desert
  drawRoad(112, 164, 136, 184, 2); // Desert shrine -> Ember Monarch arena
  drawRoad(112, 164, 196, 166, 2); // Desert -> Obsidian Ruins
  drawRoad(196, 166, 224, 182, 2); // Ruins shrine -> Titan arena
  drawRoad(44, 108, 56, 56, 2); // Village -> Frostfall
  drawRoad(56, 56, 44, 30, 2); // Frostfall shrine -> Colossus
  drawRoad(56, 56, 122, 58, 2); // Frostfall -> Thunder Coast
  drawRoad(122, 58, 132, 32, 2); // Coast shrine -> Leviathan
  drawRoad(122, 58, 196, 56, 2); // Coast -> Skyforge
  drawRoad(196, 56, 222, 32, 2); // Skyforge shrine -> Wyrm
  drawRoad(44, 108, 54, 158, 2); // Village -> Moonfen
  drawRoad(54, 158, 42, 184, 2); // Moonfen shrine -> Matriarch
  drawRoad(146, 104, 192, 108, 2); // Forest -> Rift Heart entrance
  drawRoad(192, 108, 224, 108, 2); // Rift shrine -> Malachar Throne
  drawRoad(196, 56, 192, 108, 2); // Skyforge -> Rift Heart
  drawRoad(196, 166, 192, 108, 2); // Ruins -> Rift Heart

  // Boss Arena floors (clean open rings with biome accents)
  for (const reg of REGION_LIST) {
    if (!reg.bossKind) continue;
    const floorTile =
      reg.id === 'frostfall'
        ? TileType.Ice
        : reg.id === 'skyforge'
          ? TileType.BrassFloor
          : reg.id === 'rift_heart'
            ? TileType.RiftVoid
            : reg.id === 'ruins'
              ? TileType.RuinDark
              : reg.id === 'desert'
                ? TileType.Sand
                : reg.id === 'moonfen'
                  ? TileType.Marsh
                  : reg.id === 'thunder_coast'
                    ? TileType.Dock
                    : TileType.Cobble;
    for (let dy = -7; dy <= 7; dy++) {
      for (let dx = -9; dx <= 9; dx++) {
        if (Math.hypot(dx * 0.85, dy) <= 6.5) {
          setTile(reg.bossArenaTx + dx, reg.bossArenaTy + dy, floorTile, false);
        }
      }
    }
  }

  const props: WorldProp[] = [];
  const shrinePos = { x: 44 * TILE_SIZE, y: 108 * TILE_SIZE };
  const portalPos = { x: 38.5 * TILE_SIZE, y: 107.5 * TILE_SIZE };
  const spawnPos = { x: 48 * TILE_SIZE, y: 110 * TILE_SIZE };
  const bossSpawnPos = { x: REGION_DEFS.ruins.bossArenaTx * TILE_SIZE, y: REGION_DEFS.ruins.bossArenaTy * TILE_SIZE };

  // Clay Village hub props
  props.push({ kind: 'shrine', x: shrinePos.x, y: shrinePos.y, solidRadius: 12 });
  props.push({ kind: 'portal', x: portalPos.x, y: portalPos.y, solidRadius: 10, label: 'Rift Dungeon' });
  props.push({ kind: 'campfire', x: 48 * TILE_SIZE, y: 105.5 * TILE_SIZE, solidRadius: 7 });
  props.push({ kind: 'cottage_blue', x: 37 * TILE_SIZE, y: 98 * TILE_SIZE, solidRadius: 20 });
  props.push({ kind: 'cottage_red', x: 50 * TILE_SIZE, y: 97 * TILE_SIZE, solidRadius: 20 });
  props.push({ kind: 'cottage_blue', x: 36 * TILE_SIZE, y: 118 * TILE_SIZE, solidRadius: 20 });
  props.push({ kind: 'anvil', x: 51 * TILE_SIZE, y: 103 * TILE_SIZE, solidRadius: 8 });
  props.push({ kind: 'banner', x: 40 * TILE_SIZE, y: 103 * TILE_SIZE, solidRadius: 4 });
  props.push({ kind: 'banner', x: 48 * TILE_SIZE, y: 103 * TILE_SIZE, solidRadius: 4 });
  props.push({ kind: 'signpost', x: 56 * TILE_SIZE, y: 105 * TILE_SIZE, solidRadius: 5, label: 'East: Forest' });

  // Waystone fast-travel shrines in EVERY region
  const waystones = REGION_LIST.map((r) => {
    const wx = r.shrineTx * TILE_SIZE;
    const wy = r.shrineTy * TILE_SIZE;
    if (r.id !== 'village') {
      props.push({ kind: 'waystone', x: wx, y: wy, solidRadius: 9, label: r.name, region: r.id });
    }
    return { region: r.id, x: wx, y: wy };
  });

  // Ring of braziers / obelisks framing every boss arena
  for (const reg of REGION_LIST) {
    if (!reg.bossKind) continue;
    const propKind: PropKind =
      reg.id === 'frostfall'
        ? 'ice_crystal'
        : reg.id === 'skyforge'
          ? 'brass_pillar'
          : reg.id === 'rift_heart'
            ? 'rift_obelisk'
            : 'brazier';
    const bx = reg.bossArenaTx * TILE_SIZE;
    const by = reg.bossArenaTy * TILE_SIZE;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      props.push({
        kind: propKind,
        x: bx + Math.cos(a) * 118,
        y: by + Math.sin(a) * 86,
        solidRadius: 6,
      });
    }
  }

  // Hidden Dungeon Portals (secret exploration!)
  const hiddenPortals: ChunkWorldData['hiddenPortals'] = [
    { region: 'forest', x: 162 * TILE_SIZE, y: 82 * TILE_SIZE, name: 'Verdant Hollow' },
    { region: 'desert', x: 160 * TILE_SIZE, y: 202 * TILE_SIZE, name: 'Sunken Tomb' },
    { region: 'frostfall', x: 18 * TILE_SIZE, y: 18 * TILE_SIZE, name: 'Glacial Vault' },
    { region: 'moonfen', x: 18 * TILE_SIZE, y: 200 * TILE_SIZE, name: 'Witch Sanctum' },
  ];
  for (const hp of hiddenPortals) {
    props.push({ kind: 'hidden_portal', x: hp.x, y: hp.y, solidRadius: 9, label: hp.name, region: hp.region });
  }

  // NPCs across Clay Village & Outposts
  const npcs: VillageNpc[] = [
    { id: 'npc_priest', role: 'priest', name: 'Spirit Priest', x: 42 * TILE_SIZE, y: 110 * TILE_SIZE, label: 'Quests & Rebirth', region: 'village' },
    { id: 'npc_smith', role: 'blacksmith', name: 'Blacksmith', x: 49.5 * TILE_SIZE, y: 103 * TILE_SIZE, label: 'Forge & Craft', region: 'village' },
    { id: 'npc_merchant', role: 'merchant', name: 'Merchant', x: 39.5 * TILE_SIZE, y: 113.5 * TILE_SIZE, label: 'Potions & Outfits', region: 'village' },
    { id: 'npc_scholar', role: 'scholar', name: 'Scholar Elara', x: 46.5 * TILE_SIZE, y: 106.5 * TILE_SIZE, label: 'Dawnheart Lore', region: 'village', dialogueId: 'intro' },
    { id: 'npc_king', role: 'king', name: 'King Aeron', x: 44 * TILE_SIZE, y: 103.5 * TILE_SIZE, label: 'Cursed Monarch', region: 'village', dialogueId: 'intro' },
    { id: 'npc_scout_f', role: 'scout', name: 'Scout Bryn', x: 108 * TILE_SIZE, y: 108 * TILE_SIZE, label: 'Forest Guide', region: 'forest' },
    { id: 'npc_scout_s', role: 'scout', name: 'Tide Captain', x: 120 * TILE_SIZE, y: 61 * TILE_SIZE, label: 'Storm Watch', region: 'thunder_coast' },
    { id: 'npc_scout_r', role: 'scout', name: 'Sky Artificer', x: 194 * TILE_SIZE, y: 59 * TILE_SIZE, label: 'Citadel Forge', region: 'skyforge' },
  ];

  // Gathering Resource Nodes (32+ across biomes)
  const resources: ResourceNode[] = [];
  const resCoords: Array<[ResourceKind, BiomeId, number, number]> = [
    ['herb', 'forest', 100, 96], ['herb', 'forest', 118, 92], ['herb', 'forest', 132, 118], ['herb', 'forest', 152, 92], ['herb', 'village', 58, 122],
    ['crystal', 'desert', 104, 158], ['crystal', 'desert', 124, 174], ['crystal', 'desert', 148, 162], ['crystal', 'ruins', 202, 156], ['crystal', 'ruins', 218, 198],
    ['frost_shard', 'frostfall', 28, 46], ['frost_shard', 'frostfall', 52, 40], ['frost_shard', 'frostfall', 66, 24], ['frost_shard', 'thunder_coast', 108, 40],
    ['moon_spore', 'moonfen', 26, 164], ['moon_spore', 'moonfen', 58, 176], ['moon_spore', 'moonfen', 34, 194], ['moon_spore', 'moonfen', 68, 190],
    ['aether_core', 'skyforge', 204, 42], ['aether_core', 'skyforge', 238, 44], ['aether_core', 'skyforge', 212, 20], ['aether_core', 'rift_heart', 202, 94], ['aether_core', 'rift_heart', 216, 126],
  ];
  resCoords.forEach(([kind, region, tx, ty], i) => {
    resources.push({
      id: `res_${region}_${i}`,
      kind,
      x: tx * TILE_SIZE,
      y: ty * TILE_SIZE,
      respawnTimer: 0,
      region,
    });
  });

  // Treasure Chests tucked across regions & side clearings
  const chests: TreasureChest[] = [
    { id: 'chest_village_1', x: 66 * TILE_SIZE, y: 92 * TILE_SIZE, region: 'village', tier: 1, opened: false },
    { id: 'chest_forest_1', x: 158 * TILE_SIZE, y: 122 * TILE_SIZE, region: 'forest', tier: 3, opened: false },
    { id: 'chest_desert_1', x: 156 * TILE_SIZE, y: 178 * TILE_SIZE, region: 'desert', tier: 8, opened: false },
    { id: 'chest_ruins_1', x: 242 * TILE_SIZE, y: 162 * TILE_SIZE, region: 'ruins', tier: 12, opened: false },
    { id: 'chest_frost_1', x: 20 * TILE_SIZE, y: 54 * TILE_SIZE, region: 'frostfall', tier: 16, opened: false },
    { id: 'chest_coast_1', x: 156 * TILE_SIZE, y: 40 * TILE_SIZE, region: 'thunder_coast', tier: 20, opened: false },
    { id: 'chest_moon_1', x: 24 * TILE_SIZE, y: 154 * TILE_SIZE, region: 'moonfen', tier: 24, opened: false },
    { id: 'chest_sky_1', x: 244 * TILE_SIZE, y: 20 * TILE_SIZE, region: 'skyforge', tier: 28, opened: false },
    { id: 'chest_rift_1', x: 246 * TILE_SIZE, y: 124 * TILE_SIZE, region: 'rift_heart', tier: 33, opened: false },
  ];

  // Scatter biome-specific props cleanly away from roads/arenas/village center
  const isClear = (tx: number, ty: number): boolean => {
    if (tx <= 5 || ty <= 5 || tx >= WORLD_COLS - 6 || ty >= WORLD_ROWS - 6) return false;
    const t = tiles[idx(tx, ty)] as TileType;
    if (t === TileType.Path || t === TileType.Cobble || t === TileType.Water || t === TileType.CoastWater || t === TileType.Bridge || t === TileType.Dock) {
      return false;
    }
    if (tx >= 32 && tx <= 56 && ty >= 92 && ty <= 122) return false; // Village plaza
    for (const r of REGION_LIST) {
      if (Math.hypot(tx - r.shrineTx, ty - r.shrineTy) < 5.5) return false;
      if (r.bossKind && Math.hypot(tx - r.bossArenaTx, ty - r.bossArenaTy) < 9.5) return false;
    }
    return true;
  };

  for (let ty = 6; ty < WORLD_ROWS - 6; ty += 3) {
    for (let tx = 6; tx < WORLD_COLS - 6; tx += 3) {
      if (!isClear(tx, ty)) continue;
      const n = hash2d(tx + 17, ty + 31);
      if (n > 0.34) continue;
      const reg = getRegionAtTile(tx, ty);
      const wx = tx * TILE_SIZE + 8 + (n - 0.17) * 14;
      const wy = ty * TILE_SIZE + 8 + (hash2d(tx, ty + 99) - 0.5) * 10;

      if (reg === 'village' || reg === 'forest') {
        props.push({ kind: n < 0.16 ? 'oak_tree' : n < 0.28 ? 'pine_tree' : 'bush', x: wx, y: wy, solidRadius: n < 0.28 ? 8 : 0 });
      } else if (reg === 'desert') {
        props.push({ kind: n < 0.2 ? 'cactus' : 'sand_pillar', x: wx, y: wy, solidRadius: n < 0.2 ? 6 : 9 });
      } else if (reg === 'ruins') {
        props.push({ kind: n < 0.24 ? 'ruin_pillar' : 'brazier', x: wx, y: wy, solidRadius: n < 0.24 ? 9 : 6 });
      } else if (reg === 'frostfall') {
        props.push({ kind: n < 0.2 ? 'snow_pine' : 'ice_crystal', x: wx, y: wy, solidRadius: 8 });
      } else if (reg === 'thunder_coast') {
        props.push({ kind: n < 0.18 ? 'palm_tree' : 'anchor_rock', x: wx, y: wy, solidRadius: 7 });
      } else if (reg === 'moonfen') {
        props.push({ kind: n < 0.22 ? 'marsh_tree' : 'lantern_post', x: wx, y: wy, solidRadius: 7 });
      } else if (reg === 'skyforge') {
        props.push({ kind: n < 0.2 ? 'brass_pillar' : 'sky_gear', x: wx, y: wy, solidRadius: 8 });
      } else if (reg === 'rift_heart') {
        props.push({ kind: 'rift_obelisk', x: wx, y: wy, solidRadius: 8 });
      }
    }
  }

  // Bucket props by 32x32 chunk for ultra-fast O(visible) rendering & collision culling
  const propsByChunk = new Map<string, WorldProp[]>();
  for (const p of props) {
    const cx = Math.floor(p.x / (CHUNK_TILES * TILE_SIZE));
    const cy = Math.floor(p.y / (CHUNK_TILES * TILE_SIZE));
    const key = `${cx},${cy}`;
    let list = propsByChunk.get(key);
    if (!list) {
      list = [];
      propsByChunk.set(key, list);
    }
    list.push(p);
  }

  // Lightweight 264x216 terrain minimap canvas (1px per tile = ~228 KB)
  const minimapCanvas = document.createElement('canvas');
  minimapCanvas.width = WORLD_COLS;
  minimapCanvas.height = WORLD_ROWS;
  const mctx = minimapCanvas.getContext('2d')!;
  const colors: Record<TileType, string> = {
    [TileType.Grass]: '#558b4c',
    [TileType.GrassAlt]: '#4c7e44',
    [TileType.Path]: '#c49d69',
    [TileType.Cobble]: '#a69e92',
    [TileType.Water]: '#3391b5',
    [TileType.Sand]: '#d6a96b',
    [TileType.SandAlt]: '#c89b5d',
    [TileType.RuinFloor]: '#4b4554',
    [TileType.RuinDark]: '#342e3b',
    [TileType.Cliff]: '#212925',
    [TileType.Bridge]: '#8f6037',
    [TileType.Snow]: '#cde0eb',
    [TileType.Ice]: '#7ec8e3',
    [TileType.CoastWater]: '#1f6485',
    [TileType.Dock]: '#8c6138',
    [TileType.Marsh]: '#3d574a',
    [TileType.Bog]: '#293b37',
    [TileType.SkyTile]: '#6e5842',
    [TileType.BrassFloor]: '#c99449',
    [TileType.RiftVoid]: '#261438',
    [TileType.RiftCrack]: '#d946ef',
  };
  for (let ty = 0; ty < WORLD_ROWS; ty++) {
    for (let tx = 0; tx < WORLD_COLS; tx++) {
      mctx.fillStyle = colors[tiles[idx(tx, ty)] as TileType];
      mctx.fillRect(tx, ty, 1, 1);
    }
  }

  // LRU 32x32 chunk canvas cache (ONLY generates chunks intersecting viewport!)
  const chunkCache = new Map<string, HTMLCanvasElement>();
  const renderChunk = (cx: number, cy: number): HTMLCanvasElement => {
    const key = `${cx},${cy}`;
    const existing = chunkCache.get(key);
    if (existing) {
      // Refresh LRU order
      chunkCache.delete(key);
      chunkCache.set(key, existing);
      return existing;
    }

    const canvas = document.createElement('canvas');
    canvas.width = CHUNK_TILES * TILE_SIZE;
    canvas.height = CHUNK_TILES * TILE_SIZE;
    const gctx = canvas.getContext('2d', { alpha: false })!;
    gctx.imageSmoothingEnabled = false;
    gctx.fillStyle = '#1b2b22';
    gctx.fillRect(0, 0, canvas.width, canvas.height);

    const startTx = cx * CHUNK_TILES;
    const startTy = cy * CHUNK_TILES;
    for (let ly = 0; ly < CHUNK_TILES; ly++) {
      const ty = startTy + ly;
      if (ty < 0 || ty >= WORLD_ROWS) continue;
      for (let lx = 0; lx < CHUNK_TILES; lx++) {
        const tx = startTx + lx;
        if (tx < 0 || tx >= WORLD_COLS) continue;
        const t = tiles[idx(tx, ty)] as TileType;
        drawTilePixelArt(gctx, t, lx * TILE_SIZE, ly * TILE_SIZE, hash2d(tx * 7, ty * 13));
      }
    }

    if (chunkCache.size >= MAX_CACHED_CHUNKS) {
      const oldestKey = chunkCache.keys().next().value;
      if (oldestKey) chunkCache.delete(oldestKey);
    }
    chunkCache.set(key, canvas);
    return canvas;
  };

  return {
    tiles,
    solid,
    props,
    propsByChunk,
    npcs,
    resources,
    chests,
    waystones,
    hiddenPortals,
    shrinePos,
    portalPos,
    spawnPos,
    bossSpawnPos,
    minimapCanvas,
    chunkCache,
    renderChunk,
  };
}

export { REGION_COLS, REGION_ROWS };
