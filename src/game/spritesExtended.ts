import { COMPANIONS, RESOURCE_COLORS } from './content';
import { drawEnemySprite, drawPropSprite, drawShadow } from './sprites';
import type { CompanionId, EnemyKind, ResourceKind, VillageNpc } from './types';
import type { PropKind } from './worldChunks';

const O = '#18121a';

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

const LEGACY_ENEMIES = new Set<EnemyKind>([
  'slime',
  'spore',
  'golem',
  'scorpion',
  'wraith',
  'titan',
  'moss_warden',
  'ember_monarch',
]);

export function drawAnyEnemySprite(
  ctx: CanvasRenderingContext2D,
  kind: EnemyKind,
  x: number,
  y: number,
  opts: {
    time: number;
    walkDist?: number;
    hitFlash?: boolean;
    slowed?: boolean;
    poisoned?: boolean;
    scaleX?: number;
    scaleY?: number;
    windup?: boolean;
    phase?: number;
    burrowed?: boolean;
    vulnerable?: boolean;
    facingX?: number;
  }
): void {
  const {
    time,
    walkDist = time * 16,
    hitFlash = false,
    slowed = false,
    poisoned = false,
    scaleX = 1,
    scaleY = 1,
    windup = false,
    phase = 1,
    burrowed = false,
    vulnerable = false,
    facingX = 1,
  } = opts;

  // Burrowed Sand Burrower shows shifting sand mound & dust ripple
  if (burrowed) {
    drawShadow(ctx, x, y + 1, 9, 3.5);
    const pulse = Math.round(Math.sin(time * 12) * 1.5);
    px(ctx, x - 7, y - 3, 14, 4, '#9c6e3b');
    px(ctx, x - 5, y - 5 + pulse, 10, 3, '#e3be84');
    px(ctx, x - 2, y - 6 + pulse, 4, 2, '#facc15');
    return;
  }

  // Vulnerable boss stun halo
  if (vulnerable) {
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y - 2), 20 + Math.sin(time * 14) * 2, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (LEGACY_ENEMIES.has(kind)) {
    drawEnemySprite(ctx, kind, x, y, {
      time,
      walkDist,
      hitFlash,
      slowed,
      poisoned,
      scaleX,
      scaleY,
      windup,
      phase,
    });
    return;
  }

  const f = (c: string) => (hitFlash ? '#ffffff' : windup && Math.sin(time * 28) > 0 ? '#fde68a' : c);
  const bob = Math.round(Math.sin(time * 5 + x * 0.1) * 1.5);
  const leg = Math.sin(time * 9 + x * 0.15) > 0 ? 1 : -1;
  const flip = facingX < 0 ? -1 : 1;

  // === 5 NEW MAJOR BOSSES ===
  if (
    kind === 'frostbound_colossus' ||
    kind === 'tempest_leviathan' ||
    kind === 'mire_matriarch' ||
    kind === 'skyforge_wyrm' ||
    kind === 'malachar'
  ) {
    drawShadow(ctx, x, y + 2, 18, 6.5);
    // Phase aura ring
    if (phase >= 2) {
      ctx.save();
      ctx.strokeStyle =
        kind === 'malachar'
          ? 'rgba(217,70,239,0.75)'
          : kind === 'frostbound_colossus'
            ? 'rgba(125,211,252,0.7)'
            : kind === 'tempest_leviathan'
              ? 'rgba(250,204,21,0.72)'
              : kind === 'mire_matriarch'
                ? 'rgba(74,222,128,0.7)'
                : 'rgba(249,115,22,0.75)';
      ctx.lineWidth = phase >= 3 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.ellipse(Math.round(x), Math.round(y), 22 + Math.sin(time * 6) * 2, 8.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scaleX * flip, scaleY);

    if (kind === 'frostbound_colossus') {
      px(ctx, -16, -34 + bob, 32, 30, O);
      px(ctx, -14, -32 + bob, 28, 26, f('#4e82a8'));
      px(ctx, -12, -30 + bob, 24, 14, f('#7ec8e3'));
      px(ctx, -18, -26 + bob - leg, 8, 18, O);
      px(ctx, -16, -24 + bob - leg, 5, 14, f('#bae6fd'));
      px(ctx, 10, -26 + bob + leg, 8, 18, O);
      px(ctx, 11, -24 + bob + leg, 5, 14, f('#bae6fd'));
      px(ctx, -6, -40 + bob, 12, 8, O);
      px(ctx, -4, -38 + bob, 8, 5, f('#e0f2fe'));
      px(ctx, -7, -26 + bob, 4, 3, '#e0f2fe');
      px(ctx, 3, -26 + bob, 4, 3, '#e0f2fe');
      px(ctx, -5, -18 + bob, 10, 6, f(phase >= 2 ? '#38bdf8' : '#0ea5e9'));
    } else if (kind === 'tempest_leviathan') {
      const wave = Math.round(Math.sin(time * 6) * 2);
      px(ctx, -18, -28 + wave, 36, 20, O);
      px(ctx, -16, -26 + wave, 32, 16, f('#1d6f8a'));
      px(ctx, -14, -24 + wave, 28, 6, f('#38bdf8'));
      // Dorsal lightning fins
      px(ctx, -12, -36 + wave, 4, 10, f('#facc15'));
      px(ctx, -2, -39 + wave, 5, 13, f('#fef08a'));
      px(ctx, 8, -35 + wave, 4, 9, f('#facc15'));
      // Coiled tail
      px(ctx, -22, -14 - wave, 12, 10, O);
      px(ctx, -20, -12 - wave, 8, 6, f('#0e7490'));
      px(ctx, 6, -22 + wave, 4, 3, '#fef08a');
      px(ctx, -6, -22 + wave, 4, 3, '#fef08a');
      px(ctx, -10, -16 + wave, 20, 3, f('#e0f2fe'));
    } else if (kind === 'mire_matriarch') {
      px(ctx, -15, -36 + bob, 30, 32, O);
      px(ctx, -13, -34 + bob, 26, 28, f('#2d3f39'));
      px(ctx, -11, -30 + bob, 22, 16, f('#466157'));
      // Witch wide brim hat
      px(ctx, -20, -40 + bob, 40, 5, O);
      px(ctx, -18, -39 + bob, 36, 3, f('#4c1d95'));
      px(ctx, -8, -48 + bob, 16, 10, O);
      px(ctx, -6, -46 + bob, 12, 8, f('#6d28d9'));
      // Glowing hanging lantern
      const sway = Math.round(Math.sin(time * 5) * 2);
      px(ctx, 13 + sway, -24 + bob, 6, 9, O);
      px(ctx, 14 + sway, -22 + bob, 4, 5, '#4ade80');
      px(ctx, -6, -28 + bob, 3, 3, '#a7f3d0');
      px(ctx, 3, -28 + bob, 3, 3, '#a7f3d0');
    } else if (kind === 'skyforge_wyrm') {
      const flap = Math.round(Math.sin(time * 8) * 4);
      // Wings
      px(ctx, -24, -30 + flap, 14, 16, O);
      px(ctx, -22, -28 + flap, 11, 12, f('#b45309'));
      px(ctx, 10, -30 + flap, 14, 16, O);
      px(ctx, 11, -28 + flap, 11, 12, f('#b45309'));
      // Brass armored dragon body
      px(ctx, -12, -32 + bob, 24, 28, O);
      px(ctx, -10, -30 + bob, 20, 24, f('#9e6c32'));
      px(ctx, -7, -24 + bob, 14, 14, f('#f5c15d'));
      // Horned head
      px(ctx, -9, -40 + bob, 18, 10, O);
      px(ctx, -7, -38 + bob, 14, 7, f('#d97706'));
      px(ctx, -11, -45 + bob, 4, 6, '#fef3c7');
      px(ctx, 7, -45 + bob, 4, 6, '#fef3c7');
      px(ctx, -5, -35 + bob, 3, 2, '#fef08a');
      px(ctx, 2, -35 + bob, 3, 2, '#fef08a');
    } else {
      // Malachar, The Rift Sovereign
      const floatY = Math.round(Math.sin(time * 4) * 3);
      // Flowing void wings / cloak
      px(ctx, -20, -36 + floatY, 40, 32, O);
      px(ctx, -18, -34 + floatY, 36, 28, f('#2e104d'));
      px(ctx, -14, -30 + floatY, 28, 22, f('#581c87'));
      // Floating Crown of the Rift
      px(ctx, -10, -49 + floatY, 20, 7, O);
      px(ctx, -9, -48 + floatY, 18, 5, f('#f5c15d'));
      px(ctx, -9, -52 + floatY, 4, 4, '#f5c15d');
      px(ctx, -2, -54 + floatY, 4, 6, '#e879f9');
      px(ctx, 5, -52 + floatY, 4, 4, '#f5c15d');
      // Armored chest & glowing stolen crystal core
      px(ctx, -8, -30 + floatY, 16, 16, f('#3b0764'));
      px(ctx, -4, -25 + floatY, 8, 8, f(phase >= 3 ? '#f472b6' : '#38bdf8'));
      px(ctx, -2, -23 + floatY, 4, 4, '#ffffff');
      // Eyes
      px(ctx, -5, -37 + floatY, 3, 3, '#f0abfc');
      px(ctx, 2, -37 + floatY, 3, 3, '#f0abfc');
    }

    ctx.restore();
    return;
  }

  // === 21 NEW REGULAR MONSTERS ===
  drawShadow(ctx, x, y + 1, 7.5, 3);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scaleX * flip, scaleY);

  switch (kind) {
    case 'thorn_stalker':
      px(ctx, -7, -14 + bob, 14, 11, O);
      px(ctx, -6, -13 + bob, 12, 9, f('#2f5e34'));
      px(ctx, -8, -16 + bob, 4, 4, f('#65a30d'));
      px(ctx, 4, -16 + bob, 4, 4, f('#65a30d'));
      px(ctx, -4, -10 + bob, 2, 2, '#facc15');
      px(ctx, 2, -10 + bob, 2, 2, '#facc15');
      px(ctx, -5 + leg, -4, 3, 4, O);
      px(ctx, 2 - leg, -4, 3, 4, O);
      break;
    case 'sand_burrower':
      px(ctx, -8, -13 + bob, 16, 11, O);
      px(ctx, -7, -12 + bob, 14, 9, f('#b88446'));
      px(ctx, -5, -15 + bob, 10, 4, f('#e3be84'));
      px(ctx, -4, -9 + bob, 2, 2, '#ef4444');
      px(ctx, 2, -9 + bob, 2, 2, '#ef4444');
      break;
    case 'dune_raider':
      px(ctx, -6, -18 + bob, 12, 14, O);
      px(ctx, -5, -17 + bob, 10, 12, f('#a13d2d'));
      px(ctx, -6, -21 + bob, 12, 5, f('#f5d76e'));
      px(ctx, 5, -14 + bob, 6, 3, f('#cbd5e1'));
      px(ctx, -4 + leg, -4, 3, 4, O);
      px(ctx, 1 - leg, -4, 3, 4, O);
      break;
    case 'rune_sentinel':
      px(ctx, -8, -20 + bob, 16, 18, O);
      px(ctx, -7, -19 + bob, 14, 16, f('#4b465c'));
      px(ctx, -4, -15 + bob, 8, 8, f('#a855f7'));
      px(ctx, -2, -13 + bob, 4, 4, '#f5d0fe');
      break;
    case 'crystal_crawler':
      px(ctx, -7, -11 + bob, 14, 9, O);
      px(ctx, -6, -10 + bob, 12, 7, f('#38bdf8'));
      px(ctx, -3, -15 + bob, 6, 6, f('#bae6fd'));
      px(ctx, -8, -4 + leg, 3, 3, O);
      px(ctx, 5, -4 - leg, 3, 3, O);
      break;
    case 'void_acolyte':
      px(ctx, -6, -19 + bob, 12, 16, O);
      px(ctx, -5, -18 + bob, 10, 14, f('#3b1e5e'));
      px(ctx, -3, -21 + bob, 6, 5, f('#6b21a8'));
      px(ctx, -3, -15 + bob, 2, 2, '#f0abfc');
      px(ctx, 1, -15 + bob, 2, 2, '#f0abfc');
      break;
    case 'frost_wolf':
      px(ctx, -9, -12 + bob, 18, 9, O);
      px(ctx, -8, -11 + bob, 16, 7, f('#9ec9e3'));
      px(ctx, 4, -16 + bob, 6, 7, O);
      px(ctx, 5, -15 + bob, 4, 5, f('#e0f2fe'));
      px(ctx, 7, -14 + bob, 2, 2, '#38bdf8');
      px(ctx, -7 + leg, -4, 3, 4, O);
      px(ctx, 4 - leg, -4, 3, 4, O);
      break;
    case 'snow_brute':
      px(ctx, -10, -23 + bob, 20, 19, O);
      px(ctx, -9, -22 + bob, 18, 17, f('#cbd5e1'));
      px(ctx, -7, -20 + bob, 14, 8, f('#f1f5f9'));
      px(ctx, -5, -16 + bob, 3, 2, '#38bdf8');
      px(ctx, 2, -16 + bob, 3, 2, '#38bdf8');
      px(ctx, -7 + leg, -4, 5, 4, O);
      px(ctx, 2 - leg, -4, 5, 4, O);
      break;
    case 'frost_wisp':
      px(ctx, -5, -18 + bob, 10, 10, O);
      px(ctx, -4, -17 + bob, 8, 8, f('#7dd3fc'));
      px(ctx, -2, -15 + bob, 4, 4, '#ffffff');
      break;
    case 'tide_crab':
      px(ctx, -9, -11 + bob, 18, 8, O);
      px(ctx, -8, -10 + bob, 16, 6, f('#b9483b'));
      px(ctx, -12, -14 + bob, 5, 5, f('#ef4444'));
      px(ctx, 7, -14 + bob, 5, 5, f('#ef4444'));
      px(ctx, -4, -12 + bob, 2, 2, '#fef08a');
      px(ctx, 2, -12 + bob, 2, 2, '#fef08a');
      break;
    case 'storm_harpy':
      const wing = Math.round(Math.sin(time * 12) * 3);
      px(ctx, -12, -16 + bob + wing, 24, 6, O);
      px(ctx, -11, -15 + bob + wing, 22, 4, f('#60a5fa'));
      px(ctx, -5, -18 + bob, 10, 12, O);
      px(ctx, -4, -17 + bob, 8, 10, f('#1d4ed8'));
      px(ctx, -3, -15 + bob, 2, 2, '#fef08a');
      px(ctx, 1, -15 + bob, 2, 2, '#fef08a');
      break;
    case 'sea_raider':
      px(ctx, -6, -18 + bob, 12, 14, O);
      px(ctx, -5, -17 + bob, 10, 12, f('#2563eb'));
      px(ctx, -6, -21 + bob, 12, 4, f('#1e293b'));
      px(ctx, 5, -14 + bob, 6, 2, '#cbd5e1');
      px(ctx, -4 + leg, -4, 3, 4, O);
      px(ctx, 1 - leg, -4, 3, 4, O);
      break;
    case 'bog_slime':
      px(ctx, -8, -12 + bob, 16, 11, O);
      px(ctx, -7, -11 + bob, 14, 9, f('#3b6e58'));
      px(ctx, -5, -9 + bob, 6, 3, f('#5eead4'));
      px(ctx, -4, -7 + bob, 2, 2, '#fef08a');
      px(ctx, 2, -7 + bob, 2, 2, '#fef08a');
      break;
    case 'lantern_witch':
      px(ctx, -6, -18 + bob, 12, 15, O);
      px(ctx, -5, -17 + bob, 10, 13, f('#3d2c5e'));
      px(ctx, -9, -20 + bob, 18, 3, f('#4c1d95'));
      px(ctx, -4, -25 + bob, 8, 6, f('#581c87'));
      px(ctx, 6, -13 + bob, 4, 5, '#4ade80');
      break;
    case 'mire_leech':
      px(ctx, -8, -10 + bob, 16, 8, O);
      px(ctx, -7, -9 + bob, 14, 6, f('#4d2f4b'));
      px(ctx, -4, -8 + bob, 8, 2, f('#a855f7'));
      px(ctx, 5, -8 + bob, 2, 2, '#ef4444');
      break;
    case 'gearling':
      px(ctx, -8, -15 + bob, 16, 13, O);
      px(ctx, -7, -14 + bob, 14, 11, f('#c99449'));
      px(ctx, -4, -12 + bob, 8, 7, f('#78350f'));
      px(ctx, -2, -10 + bob, 4, 3, '#fde68a');
      break;
    case 'magma_drake':
      const dw = Math.round(Math.sin(time * 10) * 3);
      px(ctx, -13, -17 + bob + dw, 26, 6, O);
      px(ctx, -12, -16 + bob + dw, 24, 4, f('#dc2626'));
      px(ctx, -7, -19 + bob, 14, 13, O);
      px(ctx, -6, -18 + bob, 12, 11, f('#ea580c'));
      px(ctx, -3, -15 + bob, 2, 2, '#fef08a');
      px(ctx, 1, -15 + bob, 2, 2, '#fef08a');
      break;
    case 'aether_archer':
      px(ctx, -6, -18 + bob, 12, 14, O);
      px(ctx, -5, -17 + bob, 10, 12, f('#b45309'));
      px(ctx, 5, -17 + bob, 3, 10, '#f5c15d');
      px(ctx, -4 + leg, -4, 3, 4, O);
      px(ctx, 1 - leg, -4, 3, 4, O);
      break;
    case 'rift_echo':
      px(ctx, -6, -19 + bob, 12, 15, O);
      px(ctx, -5, -18 + bob, 10, 13, f('#7e22ce'));
      px(ctx, -3, -14 + bob, 2, 2, '#ffffff');
      px(ctx, 1, -14 + bob, 2, 2, '#ffffff');
      break;
    case 'corrupted_knight':
      px(ctx, -7, -21 + bob, 14, 17, O);
      px(ctx, -6, -20 + bob, 12, 15, f('#3b2c4d'));
      px(ctx, -4, -18 + bob, 8, 4, f('#e879f9'));
      px(ctx, 6, -18 + bob, 4, 14, f('#a855f7'));
      px(ctx, -5 + leg, -4, 4, 4, O);
      px(ctx, 1 - leg, -4, 4, 4, O);
      break;
    case 'void_priest':
      px(ctx, -6, -20 + bob, 12, 17, O);
      px(ctx, -5, -19 + bob, 10, 15, f('#241038'));
      px(ctx, -4, -23 + bob, 8, 5, f('#d946ef'));
      px(ctx, -2, -16 + bob, 4, 2, '#f5d0fe');
      break;
  }

  if (slowed) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.fillRect(-10, -22, 20, 22);
  }
  if (poisoned) {
    ctx.fillStyle = 'rgba(34, 197, 94, 0.26)';
    ctx.fillRect(-10, -22, 20, 22);
  }

  ctx.restore();
}

export function drawCompanionSprite(
  ctx: CanvasRenderingContext2D,
  id: CompanionId,
  x: number,
  y: number,
  time: number
): void {
  const def = COMPANIONS.find((c) => c.id === id) ?? COMPANIONS[0];
  const bob = Math.round(Math.sin(time * 6) * 2);
  drawShadow(ctx, x, y + 1, 5, 2.2);
  px(ctx, x - 5, y - 10 + bob, 10, 8, O);
  px(ctx, x - 4, y - 9 + bob, 8, 6, def.color);
  px(ctx, x - 2, y - 8 + bob, 4, 3, def.accent);
  px(ctx, x - 3, y - 6 + bob, 1, 1, O);
  px(ctx, x + 2, y - 6 + bob, 1, 1, O);
}

export function drawResourceNode(
  ctx: CanvasRenderingContext2D,
  kind: ResourceKind,
  x: number,
  y: number,
  time: number
): void {
  const col = RESOURCE_COLORS[kind];
  const pulse = Math.round(Math.sin(time * 4 + x) * 1);
  drawShadow(ctx, x, y + 1, 6, 2.5);
  px(ctx, x - 5, y - 9 + pulse, 10, 9, O);
  px(ctx, x - 4, y - 8 + pulse, 8, 7, col);
  px(ctx, x - 2, y - 7 + pulse, 3, 3, '#ffffff');
}

export function drawTreasureChest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  opened: boolean,
  time: number
): void {
  drawShadow(ctx, x, y + 1, 8, 3);
  px(ctx, x - 7, y - 10, 14, 10, O);
  px(ctx, x - 6, y - 9, 12, 8, opened ? '#5c4028' : '#9c622b');
  px(ctx, x - 6, y - 6, 12, 2, '#f5c15d');
  px(ctx, x - 1, y - 6, 2, 3, opened ? '#2a1d12' : '#fef08a');
  if (!opened && Math.sin(time * 5) > 0.4) {
    px(ctx, x - 2, y - 14, 4, 2, '#fef08a');
  }
}

export function drawExtendedPropSprite(
  ctx: CanvasRenderingContext2D,
  kind: PropKind,
  x: number,
  y: number,
  time: number
): void {
  switch (kind) {
    case 'snow_pine':
      drawShadow(ctx, x, y + 1, 10, 4);
      px(ctx, x - 3, y - 8, 6, 8, O);
      px(ctx, x - 2, y - 7, 4, 6, '#5c4028');
      px(ctx, x - 1, y - 7, 1, 6, '#7a5738');
      // Bottom snowy bough tier
      px(ctx, x - 10, y - 16, 20, 9, O);
      px(ctx, x - 9, y - 15, 18, 7, '#2c5362');
      px(ctx, x - 8, y - 15, 16, 3, '#447688');
      px(ctx, x - 8, y - 16, 7, 2, '#e2eef7');
      px(ctx, x + 1, y - 16, 7, 2, '#cbd5e1');
      // Middle tier
      px(ctx, x - 8, y - 23, 16, 8, O);
      px(ctx, x - 7, y - 22, 14, 6, '#366475');
      px(ctx, x - 6, y - 23, 12, 3, '#e2eef7');
      // Crown peak
      px(ctx, x - 5, y - 29, 10, 7, O);
      px(ctx, x - 4, y - 28, 8, 5, '#e2eef7');
      px(ctx, x - 2, y - 31, 4, 3, '#f8fafc');
      break;
    case 'ice_crystal':
      drawShadow(ctx, x, y + 1, 8, 3);
      px(ctx, x - 6, y - 14, 12, 14, O);
      px(ctx, x - 4, y - 20, 8, 18, O);
      px(ctx, x - 5, y - 13, 10, 12, '#0284c7');
      px(ctx, x - 3, y - 19, 6, 17, '#38bdf8');
      px(ctx, x - 2, y - 17, 2, 12, '#e0f2fe');
      px(ctx, x + 1, y - 10, 3, 7, '#7dd3fc');
      break;
    case 'palm_tree':
      drawShadow(ctx, x, y + 1, 9, 3.5);
      px(ctx, x - 3, y - 18, 6, 18, O);
      px(ctx, x - 2, y - 17, 4, 16, '#8b5e34');
      px(ctx, x - 2, y - 14, 4, 1, '#5e3c1f');
      px(ctx, x - 2, y - 10, 4, 1, '#5e3c1f');
      px(ctx, x - 2, y - 6, 4, 1, '#5e3c1f');
      px(ctx, x - 12, y - 23, 24, 6, O);
      px(ctx, x - 8, y - 26, 16, 5, O);
      px(ctx, x - 11, y - 22, 22, 4, '#3f8a42');
      px(ctx, x - 7, y - 25, 14, 4, '#5eb35f');
      px(ctx, x - 3, y - 20, 2, 3, '#6b4226');
      px(ctx, x + 1, y - 20, 2, 3, '#6b4226');
      break;
    case 'anchor_rock':
      drawShadow(ctx, x, y + 1, 9, 3.5);
      px(ctx, x - 8, y - 11, 16, 11, O);
      px(ctx, x - 7, y - 10, 14, 9, '#475569');
      px(ctx, x - 6, y - 10, 10, 4, '#64748b');
      px(ctx, x - 4, y - 9, 5, 2, '#94a3b8');
      px(ctx, x - 1, y - 6, 3, 2, '#1e293b');
      break;
    case 'marsh_tree':
      drawShadow(ctx, x, y + 1, 10, 4);
      px(ctx, x - 3, y - 12, 6, 12, O);
      px(ctx, x - 2, y - 11, 4, 10, '#3e332d');
      px(ctx, x - 11, y - 24, 22, 13, O);
      px(ctx, x - 10, y - 23, 20, 11, '#2b453c');
      px(ctx, x - 8, y - 22, 14, 5, '#3d6355');
      px(ctx, x - 7, y - 13, 2, 4, '#5eead4');
      px(ctx, x + 5, y - 12, 2, 3, '#5eead4');
      break;
    case 'lantern_post':
      drawShadow(ctx, x, y + 1, 5, 2.5);
      px(ctx, x - 2, y - 18, 4, 18, O);
      px(ctx, x - 1, y - 17, 2, 16, '#4f463c');
      px(ctx, x - 3, y - 21, 6, 5, O);
      px(ctx, x - 2, y - 20, 4, 3, Math.sin(time * 5 + x) > 0 ? '#86efac' : '#4ade80');
      break;
    case 'sky_gear':
      drawShadow(ctx, x, y + 1, 8, 3);
      px(ctx, x - 7, y - 12, 14, 12, O);
      px(ctx, x - 6, y - 11, 12, 10, '#c99449');
      px(ctx, x - 5, y - 10, 10, 3, '#eab364');
      px(ctx, x - 3, y - 8, 6, 4, '#3a2b1c');
      break;
    case 'brass_pillar':
      drawShadow(ctx, x, y + 1, 8, 3.5);
      px(ctx, x - 6, y - 24, 12, 24, O);
      px(ctx, x - 5, y - 23, 10, 22, '#9a6827');
      px(ctx, x - 4, y - 22, 3, 20, '#f5c15d');
      px(ctx, x - 5, y - 22, 10, 2, '#fde68a');
      px(ctx, x - 5, y - 4, 10, 2, '#784e19');
      break;
    case 'rift_obelisk':
      drawShadow(ctx, x, y + 1, 8, 3.5);
      px(ctx, x - 6, y - 26, 12, 26, O);
      px(ctx, x - 5, y - 25, 10, 24, '#2a1640');
      px(ctx, x - 4, y - 24, 2, 22, '#4a2673');
      px(ctx, x - 2, y - 20, 4, 14, Math.sin(time * 5 + x) > 0 ? '#e879f9' : '#a855f7');
      px(ctx, x - 1, y - 18, 2, 10, '#fae8ff');
      break;
    case 'waystone': {
      drawShadow(ctx, x, y + 1, 9, 3.5);
      const glow = Math.sin(time * 4 + x) > 0 ? '#bae6fd' : '#38bdf8';
      px(ctx, x - 6, y - 22, 12, 22, O);
      px(ctx, x - 5, y - 21, 10, 20, '#4e545c');
      px(ctx, x - 4, y - 20, 3, 18, '#6e7682');
      px(ctx, x - 3, y - 17, 6, 10, glow);
      px(ctx, x - 1, y - 15, 2, 6, '#ffffff');
      break;
    }
    case 'hidden_portal': {
      drawShadow(ctx, x, y + 2, 11, 4);
      const p = Math.round(Math.sin(time * 6) * 1.5);
      px(ctx, x - 9, y - 22, 18, 22, O);
      px(ctx, x - 7, y - 20, 14, 18, '#1e3a34');
      px(ctx, x - 5 - p, y - 17, 10 + p * 2, 13, '#34d399');
      px(ctx, x - 3, y - 14, 6, 8, '#ecfdf5');
      break;
    }
    default:
      drawPropSprite(ctx, kind as Parameters<typeof drawPropSprite>[1], x, y, time);
      break;
  }
}

export function drawExtendedNpcSprite(
  ctx: CanvasRenderingContext2D,
  npc: VillageNpc,
  time: number
): void {
  const bob = Math.sin(time * 2.5 + npc.x * 0.1) > 0.4 ? 1 : 0;
  drawShadow(ctx, npc.x, npc.y + 1, 7, 3);
  const nx = Math.round(npc.x);
  const ny = Math.round(npc.y) - bob;

  // Boots
  px(ctx, nx - 4, ny - 3, 3, 3, O);
  px(ctx, nx + 1, ny - 3, 3, 3, O);
  px(ctx, nx - 3, ny - 2, 2, 2, npc.role === 'king' ? '#6b4226' : '#3a2b20');
  px(ctx, nx + 1, ny - 2, 2, 2, npc.role === 'king' ? '#6b4226' : '#3a2b20');

  if (npc.role === 'king') {
    // Royal mantle cape behind body
    px(ctx, nx - 7, ny - 16, 14, 13, O);
    px(ctx, nx - 6, ny - 15, 12, 11, '#7f1d1d');
    px(ctx, nx - 6, ny - 6, 12, 2, '#f8fafc');
    // Royal tunic with gold sash
    px(ctx, nx - 5, ny - 15, 10, 12, '#b91c1c');
    px(ctx, nx - 4, ny - 15, 8, 2, '#f8fafc');
    px(ctx, nx - 1, ny - 14, 2, 10, '#f5c15d');
    px(ctx, nx - 5, ny - 8, 10, 2, '#f5c15d');
    // Arms + royal scepter
    px(ctx, nx + 5, ny - 13, 3, 6, '#b91c1c');
    px(ctx, nx + 7, ny - 18, 2, 12, '#f5c15d');
    px(ctx, nx + 6, ny - 20, 4, 3, '#38bdf8');
    // Head + beard
    px(ctx, nx - 5, ny - 24, 10, 9, O);
    px(ctx, nx - 4, ny - 23, 8, 7, '#f3c69f');
    px(ctx, nx - 4, ny - 18, 8, 3, '#e2e8f0');
    px(ctx, nx - 2, ny - 21, 1, 2, O);
    px(ctx, nx + 2, ny - 21, 1, 2, O);
    // Jeweled crown
    px(ctx, nx - 5, ny - 28, 10, 5, O);
    px(ctx, nx - 4, ny - 27, 8, 3, '#f5c15d');
    px(ctx, nx - 4, ny - 29, 2, 2, '#fde68a');
    px(ctx, nx - 1, ny - 30, 2, 3, '#fde68a');
    px(ctx, nx + 2, ny - 29, 2, 2, '#fde68a');
    px(ctx, nx - 1, ny - 27, 2, 2, '#ef4444');
    return;
  }

  if (npc.role === 'scholar') {
    // Flowing sapphire robe
    px(ctx, nx - 6, ny - 16, 12, 14, O);
    px(ctx, nx - 5, ny - 15, 10, 12, '#1d4ed8');
    px(ctx, nx - 4, ny - 15, 3, 12, '#3b82f6');
    px(ctx, nx - 1, ny - 15, 2, 12, '#93c5fd');
    px(ctx, nx - 5, ny - 8, 10, 2, '#f5c15d');
    // Held glowing tome
    px(ctx, nx + 5, ny - 12, 5, 5, O);
    px(ctx, nx + 6, ny - 11, 3, 3, '#7dd3fc');
    // Head & silver hair
    px(ctx, nx - 5, ny - 24, 10, 9, O);
    px(ctx, nx - 4, ny - 23, 8, 7, '#f3c69f');
    px(ctx, nx - 4, ny - 24, 8, 3, '#cbd5e1');
    px(ctx, nx - 5, ny - 22, 2, 4, '#cbd5e1');
    px(ctx, nx + 3, ny - 22, 2, 4, '#cbd5e1');
    px(ctx, nx - 2, ny - 20, 1, 2, O);
    px(ctx, nx + 2, ny - 20, 1, 2, O);
    return;
  }

  // Scout / ranger
  px(ctx, nx - 6, ny - 16, 12, 13, O);
  px(ctx, nx - 5, ny - 15, 10, 11, '#15803d');
  px(ctx, nx - 4, ny - 15, 3, 10, '#22c55e');
  px(ctx, nx - 5, ny - 8, 10, 2, '#784e19');
  // Quiver strap
  px(ctx, nx - 7, ny - 17, 3, 8, '#6b4226');
  // Head & ranger hood
  px(ctx, nx - 5, ny - 24, 10, 9, O);
  px(ctx, nx - 4, ny - 22, 8, 6, '#f3c69f');
  px(ctx, nx - 5, ny - 25, 10, 4, '#166534');
  px(ctx, nx - 3, ny - 26, 6, 2, '#22c55e');
  px(ctx, nx - 2, ny - 20, 1, 2, O);
  px(ctx, nx + 2, ny - 20, 1, 2, O);
}
