import { MAP_COLS, MAP_ROWS, TILE_SIZE } from './rules';
import type { BiomeId, VillageNpc } from './types';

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
  | 'portal';

export interface WorldProp {
  kind: PropKind;
  x: number;
  y: number;
  solidRadius: number;
  label?: string;
}

export interface WorldData {
  tiles: Uint8Array;
  solid: Uint8Array;
  props: WorldProp[];
  npcs: VillageNpc[];
  shrinePos: { x: number; y: number };
  portalPos: { x: number; y: number };
  spawnPos: { x: number; y: number };
  bossSpawnPos: { x: number; y: number };
  groundCanvas: HTMLCanvasElement;
  minimapCanvas: HTMLCanvasElement;
  biomeZones: Array<{ id: BiomeId; x: number; y: number; radius: number }>;
}

function hash2d(x: number, y: number): number {
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function buildWorld(): WorldData {
  const tiles = new Uint8Array(MAP_COLS * MAP_ROWS);
  const solid = new Uint8Array(MAP_COLS * MAP_ROWS);

  const idx = (tx: number, ty: number) => ty * MAP_COLS + tx;
  const setTile = (tx: number, ty: number, t: TileType, isSolid = false) => {
    if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return;
    tiles[idx(tx, ty)] = t;
    solid[idx(tx, ty)] = isSolid ? 1 : 0;
  };

  // Base terrain fill by biome
  for (let ty = 0; ty < MAP_ROWS; ty++) {
    for (let tx = 0; tx < MAP_COLS; tx++) {
      const n = hash2d(tx, ty);
      let tile = n > 0.62 ? TileType.GrassAlt : TileType.Grass;

      // Obsidian Ruins (Far East)
      if (tx >= 80 && ty >= 12 && ty <= 54) {
        const edgeJitter = (hash2d(tx * 2, ty) - 0.5) * 3.5;
        if (tx + edgeJitter >= 80) {
          tile = n > 0.72 ? TileType.RuinDark : TileType.RuinFloor;
        }
      } else if (ty >= 44 + Math.sin(tx * 0.16) * 2.5 && tx >= 34) {
        // Sunfire Desert (South-East)
        tile = n > 0.65 ? TileType.SandAlt : TileType.Sand;
      }

      // World border cliff wall
      if (tx <= 2 || ty <= 2 || tx >= MAP_COLS - 3 || ty >= MAP_ROWS - 3) {
        setTile(tx, ty, TileType.Cliff, true);
      } else {
        setTile(tx, ty, tile, false);
      }
    }
  }

  // Clay Village Cobblestone Plaza
  for (let ty = 30; ty <= 44; ty++) {
    for (let tx = 13; tx <= 27; tx++) {
      const d = Math.hypot((tx - 20) * 0.9, ty - 37);
      if (d <= 7.2) {
        setTile(tx, ty, TileType.Cobble, false);
      }
    }
  }

  // Helper to carve warm dirt road
  const drawPath = (x1: number, y1: number, x2: number, y2: number, width = 2) => {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 2;
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      const cx = Math.round(x1 + (x2 - x1) * t);
      const cy = Math.round(y1 + (y2 - y1) * t);
      for (let dy = -width + 1; dy <= width - 1; dy++) {
        for (let dx = -width + 1; dx <= width - 1; dx++) {
          const px = cx + dx;
          const py = cy + dy;
          if (px > 3 && py > 3 && px < MAP_COLS - 4 && py < MAP_ROWS - 4) {
            if (tiles[idx(px, py)] !== TileType.Cobble && tiles[idx(px, py)] !== TileType.Bridge) {
              setTile(px, py, TileType.Path, false);
            }
          }
        }
      }
    }
  };

  // Roads connecting Village -> Forest -> Desert -> Ruins
  drawPath(26, 37, 42, 34, 2);
  drawPath(42, 34, 52, 24, 2);
  drawPath(52, 24, 72, 24, 2);
  drawPath(72, 24, 83, 33, 2);
  drawPath(42, 34, 48, 52, 2);
  drawPath(48, 52, 74, 54, 2);
  drawPath(74, 54, 84, 38, 2);

  // Shimmering Brook cutting vertically near village edge (tx=36..38) with continuous wooden bridge!
  for (let ty = 4; ty <= 44; ty++) {
    const riverX = 36 + Math.round(Math.sin(ty * 0.22) * 1.1);
    for (let dx = 0; dx <= 1; dx++) {
      const px = riverX + dx;
      if (ty >= 33 && ty <= 36) {
        setTile(px, ty, TileType.Bridge, false);
      } else {
        setTile(px, ty, TileType.Water, true);
      }
    }
  }
  // Solid continuous wooden bridge span across the brook
  for (let ty = 33; ty <= 36; ty++) {
    for (let tx = 34; tx <= 39; tx++) {
      setTile(tx, ty, TileType.Bridge, false);
    }
  }

  // Desert Oasis Pool
  for (let ty = 58; ty <= 63; ty++) {
    for (let tx = 56; tx <= 64; tx++) {
      if (Math.hypot((tx - 60) * 0.85, ty - 60.5) <= 3.1) {
        setTile(tx, ty, TileType.Water, true);
      }
    }
  }

  // Boss Sanctum inner dark stone ring
  for (let ty = 26; ty <= 42; ty++) {
    for (let tx = 86; tx <= 102; tx++) {
      const d = Math.hypot((tx - 94) * 0.85, ty - 34);
      if (d <= 6.2) {
        setTile(tx, ty, TileType.RuinDark, false);
      }
    }
  }

  const props: WorldProp[] = [];
  const shrinePos = { x: 20 * TILE_SIZE, y: 36 * TILE_SIZE };
  const portalPos = { x: 14.5 * TILE_SIZE, y: 35.5 * TILE_SIZE };
  const spawnPos = { x: 24 * TILE_SIZE, y: 38 * TILE_SIZE };
  const bossSpawnPos = { x: 94 * TILE_SIZE, y: 34 * TILE_SIZE };

  // Central Clay Village landmarks
  props.push({ kind: 'shrine', x: shrinePos.x, y: shrinePos.y, solidRadius: 12 });
  props.push({ kind: 'portal', x: portalPos.x, y: portalPos.y, solidRadius: 10, label: 'Rift Dungeon' });
  props.push({ kind: 'campfire', x: 24 * TILE_SIZE, y: 34 * TILE_SIZE, solidRadius: 7 });
  props.push({ kind: 'cottage_blue', x: 13 * TILE_SIZE, y: 27 * TILE_SIZE, solidRadius: 20 });
  props.push({ kind: 'cottage_red', x: 26 * TILE_SIZE, y: 26 * TILE_SIZE, solidRadius: 20 });
  props.push({ kind: 'cottage_blue', x: 12 * TILE_SIZE, y: 45 * TILE_SIZE, solidRadius: 20 });
  props.push({ kind: 'anvil', x: 27 * TILE_SIZE, y: 31 * TILE_SIZE, solidRadius: 8 });
  props.push({ kind: 'banner', x: 16 * TILE_SIZE, y: 32 * TILE_SIZE, solidRadius: 4 });
  props.push({ kind: 'banner', x: 24 * TILE_SIZE, y: 32 * TILE_SIZE, solidRadius: 4 });
  props.push({ kind: 'signpost', x: 32 * TILE_SIZE, y: 33 * TILE_SIZE, solidRadius: 5, label: 'East: Wilds' });

  // Village wooden fences along east entrance
  for (let fx = 28; fx <= 31; fx++) {
    props.push({ kind: 'fence_h', x: fx * TILE_SIZE + 8, y: 30 * TILE_SIZE, solidRadius: 7 });
    props.push({ kind: 'fence_h', x: fx * TILE_SIZE + 8, y: 43 * TILE_SIZE, solidRadius: 7 });
  }

  // NPCs in Clay Village
  const npcs: VillageNpc[] = [
    {
      id: 'npc_priest',
      role: 'priest',
      name: 'Spirit Priest',
      x: 18 * TILE_SIZE,
      y: 38 * TILE_SIZE,
      label: 'Quests & Rebirth',
    },
    {
      id: 'npc_smith',
      role: 'blacksmith',
      name: 'Blacksmith',
      x: 25.5 * TILE_SIZE,
      y: 31 * TILE_SIZE,
      label: 'Upgrade Gear',
    },
    {
      id: 'npc_merchant',
      role: 'merchant',
      name: 'Merchant',
      x: 15.5 * TILE_SIZE,
      y: 41.5 * TILE_SIZE,
      label: 'Potions & Outfits',
    },
  ];

  // Scatter trees & biome props cleanly away from paths/spawns/village center
  const isClearForProp = (tx: number, ty: number, margin = 1): boolean => {
    for (let dy = -margin; dy <= margin; dy++) {
      for (let dx = -margin; dx <= margin; dx++) {
        const px = tx + dx;
        const py = ty + dy;
        if (px <= 3 || py <= 3 || px >= MAP_COLS - 4 || py >= MAP_ROWS - 4) return false;
        const t = tiles[idx(px, py)];
        if (t === TileType.Path || t === TileType.Cobble || t === TileType.Water || t === TileType.Bridge) {
          return false;
        }
      }
    }
    // Keep Village center open
    if (tx >= 11 && tx <= 30 && ty >= 23 && ty <= 47) return false;
    // Keep boss sanctum center clear
    if (Math.hypot(tx - 94, ty - 34) < 7.5) return false;
    return true;
  };

  for (let ty = 5; ty < MAP_ROWS - 5; ty += 2) {
    for (let tx = 5; tx < MAP_COLS - 5; tx += 2) {
      const n = hash2d(tx + 17, ty + 31);
      if (!isClearForProp(tx, ty, 1)) continue;
      const t = tiles[idx(tx, ty)];
      const wx = tx * TILE_SIZE + 8 + (n - 0.5) * 6;
      const wy = ty * TILE_SIZE + 8 + (hash2d(tx, ty + 99) - 0.5) * 6;

      if (t === TileType.Grass || t === TileType.GrassAlt) {
        if (n < 0.24) {
          props.push({ kind: tx < 35 ? 'oak_tree' : n < 0.13 ? 'pine_tree' : 'oak_tree', x: wx, y: wy, solidRadius: 8 });
        } else if (n > 0.88) {
          props.push({ kind: 'bush', x: wx, y: wy, solidRadius: 0 });
        }
      } else if (t === TileType.Sand || t === TileType.SandAlt) {
        if (n < 0.14) {
          props.push({ kind: 'cactus', x: wx, y: wy, solidRadius: 6 });
        } else if (n > 0.91) {
          props.push({ kind: 'sand_pillar', x: wx, y: wy, solidRadius: 9 });
        }
      } else if (t === TileType.RuinFloor || t === TileType.RuinDark) {
        if (n < 0.13) {
          props.push({ kind: 'ruin_pillar', x: wx, y: wy, solidRadius: 9 });
        }
      }
    }
  }

  // Ring of glowing braziers framing the Boss Sanctum
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    props.push({
      kind: 'brazier',
      x: bossSpawnPos.x + Math.cos(a) * 118,
      y: bossSpawnPos.y + Math.sin(a) * 86,
      solidRadius: 6,
    });
  }

  // Render static pixel-art ground map onto an offscreen canvas once
  const groundCanvas = document.createElement('canvas');
  groundCanvas.width = MAP_COLS * TILE_SIZE;
  groundCanvas.height = MAP_ROWS * TILE_SIZE;
  const gctx = groundCanvas.getContext('2d')!;
  gctx.imageSmoothingEnabled = false;

  for (let ty = 0; ty < MAP_ROWS; ty++) {
    for (let tx = 0; tx < MAP_COLS; tx++) {
      const t = tiles[idx(tx, ty)] as TileType;
      const x = tx * TILE_SIZE;
      const y = ty * TILE_SIZE;
      const n = hash2d(tx * 7, ty * 13);

      switch (t) {
        case TileType.Grass:
        case TileType.GrassAlt: {
          gctx.fillStyle = t === TileType.Grass ? '#558b4c' : '#4e8146';
          gctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          // Subtle sunlit pixel grass tufts & flowers
          gctx.fillStyle = '#68a35a';
          if (n > 0.3) gctx.fillRect(x + 2, y + 3, 2, 1);
          if (n > 0.55) gctx.fillRect(x + 10, y + 11, 2, 1);
          if (n > 0.72) gctx.fillRect(x + 6, y + 8, 1, 2);
          gctx.fillStyle = '#3f6d3a';
          if (n < 0.45) gctx.fillRect(x + 11, y + 4, 2, 1);
          if (n < 0.28) gctx.fillRect(x + 3, y + 12, 2, 1);
          if (n > 0.92) {
            // Wildflower speck
            gctx.fillStyle = n > 0.96 ? '#f5d76e' : '#f4eff2';
            gctx.fillRect(x + 5, y + 6, 2, 2);
            gctx.fillStyle = '#3c6a34';
            gctx.fillRect(x + 5, y + 8, 1, 1);
          }
          break;
        }
        case TileType.Path: {
          gctx.fillStyle = n > 0.5 ? '#c49d69' : '#b8905d';
          gctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          gctx.fillStyle = '#d3b07c';
          if (n > 0.4) gctx.fillRect(x + 3, y + 2, 3, 2);
          if (n < 0.6) gctx.fillRect(x + 10, y + 10, 2, 2);
          gctx.fillStyle = '#997447';
          if (n > 0.7) gctx.fillRect(x + 1, y + 12, 2, 1);
          break;
        }
        case TileType.Cobble: {
          gctx.fillStyle = '#8b8378';
          gctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          gctx.fillStyle = '#a69e92';
          gctx.fillRect(x + 1, y + 1, 6, 6);
          gctx.fillRect(x + 9, y + 1, 6, 6);
          gctx.fillRect(x + 5, y + 9, 6, 6);
          gctx.fillRect(x + 1, y + 9, 2, 6);
          gctx.fillRect(x + 13, y + 9, 2, 6);
          gctx.fillStyle = '#6f675d';
          gctx.fillRect(x, y + 7, 16, 1);
          gctx.fillRect(x, y + 15, 16, 1);
          break;
        }
        case TileType.Water: {
          gctx.fillStyle = '#2d7a9c';
          gctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          gctx.fillStyle = '#3b95b8';
          gctx.fillRect(x + 1, y + 3, 5, 2);
          gctx.fillRect(x + 9, y + 11, 5, 2);
          gctx.fillStyle = '#6bc5db';
          if (n > 0.5) gctx.fillRect(x + 3, y + 3, 2, 1);
          break;
        }
        case TileType.Bridge: {
          gctx.fillStyle = '#2d7a9c';
          gctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          gctx.fillStyle = '#7c512c';
          gctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          gctx.fillStyle = '#9b6b3e';
          for (let py = 1; py < TILE_SIZE; py += 4) {
            gctx.fillRect(x, y + py, TILE_SIZE, 3);
          }
          gctx.fillStyle = '#5c3a1e';
          gctx.fillRect(x, y, TILE_SIZE, 1);
          gctx.fillRect(x, y + 15, TILE_SIZE, 1);
          break;
        }
        case TileType.Sand:
        case TileType.SandAlt: {
          gctx.fillStyle = t === TileType.Sand ? '#d6a96b' : '#cca061';
          gctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          gctx.fillStyle = '#e3be84';
          if (n > 0.45) gctx.fillRect(x + 2, y + 5, 5, 1);
          if (n < 0.5) gctx.fillRect(x + 8, y + 12, 4, 1);
          gctx.fillStyle = '#b4874d';
          if (n > 0.72) gctx.fillRect(x + 12, y + 3, 2, 1);
          break;
        }
        case TileType.RuinFloor:
        case TileType.RuinDark: {
          gctx.fillStyle = t === TileType.RuinFloor ? '#46424d' : '#35303c';
          gctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          gctx.fillStyle = t === TileType.RuinFloor ? '#544e5d' : '#403a49';
          gctx.fillRect(x + 1, y + 1, 14, 14);
          gctx.fillStyle = '#2a2530';
          gctx.fillRect(x, y + 15, 16, 1);
          gctx.fillRect(x + 15, y, 1, 16);
          if (n > 0.85) {
            // Subtle glowing rune hairline crack
            gctx.fillStyle = '#6d4fa1';
            gctx.fillRect(x + 4, y + 7, 3, 1);
            gctx.fillRect(x + 6, y + 8, 1, 3);
          }
          break;
        }
        case TileType.Cliff: {
          gctx.fillStyle = '#2c3531';
          gctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          gctx.fillStyle = '#3d4a44';
          gctx.fillRect(x + 1, y + 1, 14, 10);
          gctx.fillStyle = '#202623';
          gctx.fillRect(x, y + 12, 16, 4);
          break;
        }
      }
    }
  }

  // Generate crisp 1:1 pixel minimap canvas from live terrain
  const minimapCanvas = document.createElement('canvas');
  minimapCanvas.width = MAP_COLS;
  minimapCanvas.height = MAP_ROWS;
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
  };
  for (let ty = 0; ty < MAP_ROWS; ty++) {
    for (let tx = 0; tx < MAP_COLS; tx++) {
      mctx.fillStyle = colors[tiles[idx(tx, ty)] as TileType];
      mctx.fillRect(tx, ty, 1, 1);
    }
  }

  return {
    tiles,
    solid,
    props,
    npcs,
    shrinePos,
    portalPos,
    spawnPos,
    bossSpawnPos,
    groundCanvas,
    minimapCanvas,
    biomeZones: [
      { id: 'village', x: 20 * TILE_SIZE, y: 36 * TILE_SIZE, radius: 220 },
      { id: 'forest', x: 56 * TILE_SIZE, y: 24 * TILE_SIZE, radius: 260 },
      { id: 'desert', x: 60 * TILE_SIZE, y: 56 * TILE_SIZE, radius: 260 },
      { id: 'ruins', x: 94 * TILE_SIZE, y: 34 * TILE_SIZE, radius: 210 },
    ],
  };
}
