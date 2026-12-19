import { getWeaponTierColor, OUTFIT_DEFS, RARITY_COLORS } from './rules';
import type { EnemyKind, GearRarity, HeroClass, OutfitId, VillageNpc } from './types';
import type { PropKind } from './world';

const OUTLINE = '#1b161b';

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(14, 18, 16, 0.36)';
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  opts: {
    heroClass: HeroClass;
    outfit: OutfitId;
    weaponTier: number;
    weaponRarity?: GearRarity | null;
    facingX: number;
    walkDist: number;
    isMoving?: boolean;
    scaleX?: number;
    scaleY?: number;
    attackAnim?: number;
    hitFlash?: boolean;
    rebirths?: number;
    time?: number;
  }
) {
  const {
    heroClass,
    outfit,
    weaponTier,
    weaponRarity = null,
    facingX,
    walkDist,
    isMoving = false,
    scaleX = 1,
    scaleY = 1,
    attackAnim = 0,
    hitFlash = false,
    rebirths = 0,
    time = 0,
  } = opts;

  const palette = OUTFIT_DEFS[outfit] ?? OUTFIT_DEFS.classic;
  const bladeColor = weaponRarity ? RARITY_COLORS[weaponRarity] : getWeaponTierColor(weaponTier);
  const flip = facingX < 0 ? -1 : 1;

  // 4-frame discrete RPG stride cycle driven by distance traveled
  const stridePhase = Math.floor((walkDist * 0.16) % 4);
  const isStepA = isMoving ? stridePhase === 0 : false;
  const isStepB = isMoving ? stridePhase === 2 : false;
  const bob = isMoving
    ? stridePhase === 0 || stridePhase === 2
      ? 1.5
      : 0
    : Math.sin(time * 2.6) > 0.35
      ? 0.5
      : 0;

  drawShadow(ctx, x, y + 1, 8, 3.4);

  // Rebirth golden subtle ground aura
  if (rebirths > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 193, 93, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y), 10 + Math.sin(time * 5) * 1, 4.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(flip * scaleX, scaleY);

  const primary = hitFlash ? '#ffffff' : palette.primary;
  const secondary = hitFlash ? '#ffffff' : palette.secondary;
  const trim = hitFlash ? '#ffffff' : palette.trim;
  const skin = hitFlash ? '#ffffff' : '#f3c69f';
  const skinShade = hitFlash ? '#ffffff' : '#d89d73';
  const outline = hitFlash ? '#fff6d6' : OUTLINE;

  // Layered flowing cape / scarf with 4-frame wave
  if (heroClass === 'warrior' || heroClass === 'rogue') {
    const capeSway = isMoving ? (stridePhase % 2 === 0 ? -2 : -1) : Math.round(Math.sin(time * 5) * 0.6) - 1;
    px(ctx, -7 + capeSway, -14 - bob, 5, 11, outline);
    px(ctx, -6 + capeSway, -13 - bob, 3, 9, secondary);
    px(ctx, -6 + capeSway, -6 - bob, 3, 2, trim);
  }

  // Animated 4-frame legs / boots
  const leftLegX = isStepA ? -5 : isStepB ? -2 : -4;
  const rightLegX = isStepA ? 2 : isStepB ? -1 : 1;
  const leftLegY = isStepA ? -5 : -4;
  const rightLegY = isStepB ? -5 : -4;
  px(ctx, leftLegX, leftLegY, 3, 4, outline);
  px(ctx, rightLegX, rightLegY, 3, 4, outline);
  px(ctx, leftLegX + 1, leftLegY + 1, 2, 2, secondary);
  px(ctx, rightLegX + 1, rightLegY + 1, 2, 2, secondary);

  // Back arm swing
  const backArmY = -12 - bob + (isStepA ? 1 : isStepB ? -1 : 0);
  px(ctx, -7, backArmY, 3, 5, outline);
  px(ctx, -6, backArmY + 1, 2, 3, primary);

  // Torso with armor shading & belt buckle
  px(ctx, -5, -14 - bob, 10, 11, outline);
  px(ctx, -4, -13 - bob, 8, 9, primary);
  px(ctx, -4, -13 - bob, 3, 5, hitFlash ? '#ffffff' : 'rgba(255,255,255,0.2)');
  px(ctx, -4, -7 - bob, 8, 2, secondary); // Belt
  px(ctx, -1, -7 - bob, 2, 2, '#f5c15d'); // Buckle
  px(ctx, -3, -11 - bob, 6, 2, trim); // Chest sash/trim

  // Shoulder pauldrons for Warrior
  if (heroClass === 'warrior') {
    px(ctx, -6, -14 - bob, 3, 4, outline);
    px(ctx, 3, -14 - bob, 3, 4, outline);
    px(ctx, -5, -13 - bob, 2, 2, hitFlash ? '#ffffff' : '#cbd5e1');
    px(ctx, 3, -13 - bob, 2, 2, hitFlash ? '#ffffff' : '#cbd5e1');
  }

  // Head with subtle chin shading
  px(ctx, -5, -22 - bob, 10, 9, outline);
  px(ctx, -4, -21 - bob, 8, 7, skin);
  px(ctx, -4, -15 - bob, 8, 1, skinShade);

  // Expressive eyes + tiny rosy cheek
  px(ctx, 0, -18 - bob, 1, 2, outline);
  px(ctx, 3, -18 - bob, 1, 2, outline);
  if (!hitFlash) {
    px(ctx, 0, -16 - bob, 1, 1, '#e89d8a');
  }

  // Class headgear
  if (heroClass === 'warrior') {
    px(ctx, -6, -24 - bob, 12, 5, outline);
    px(ctx, -5, -23 - bob, 10, 3, hitFlash ? '#ffffff' : '#94a3b8');
    px(ctx, -4, -23 - bob, 4, 1, '#e2e8f0');
    px(ctx, -2, -26 - bob, 5, 3, bladeColor); // Crest plume
    px(ctx, -1, -25 - bob, 3, 1, '#fff8e6');
  } else if (heroClass === 'mage') {
    px(ctx, -8, -22 - bob, 16, 3, outline);
    px(ctx, -7, -21 - bob, 14, 1, primary);
    px(ctx, -5, -27 - bob, 10, 6, outline);
    px(ctx, -4, -26 - bob, 8, 5, primary);
    px(ctx, -3, -30 - bob, 5, 4, primary);
    px(ctx, -4, -23 - bob, 8, 1, trim);
    px(ctx, -1, -25 - bob, 2, 2, bladeColor);
  } else {
    px(ctx, -6, -23 - bob, 12, 5, outline);
    px(ctx, -5, -22 - bob, 10, 4, primary);
    px(ctx, -4, -19 - bob, 8, 1, trim);
    px(ctx, -7, -21 - bob, 2, 3, secondary);
  }

  // Rebirth crown badge
  if (rebirths > 0 && !hitFlash) {
    const cy = -30 - bob - (heroClass === 'mage' ? 3 : 0);
    px(ctx, -3, cy, 6, 2, '#f5c15d');
    px(ctx, -3, cy - 1, 1, 1, '#fef3c7');
    px(ctx, 0, cy - 1, 1, 1, '#fef3c7');
    px(ctx, 2, cy - 1, 1, 1, '#fef3c7');
  }

  // Weapon rarity glow halo
  if (weaponRarity && weaponRarity !== 'common' && !hitFlash) {
    ctx.save();
    ctx.globalAlpha = 0.28 + Math.sin(time * 6) * 0.12;
    ctx.fillStyle = bladeColor;
    ctx.beginPath();
    ctx.arc(6, -15 - bob, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Weapon + attack swing
  ctx.save();
  ctx.translate(4, -10 - bob + (isStepB ? 1 : 0));
  const swingRot = attackAnim > 0 ? Math.sin(attackAnim * Math.PI) * 1.75 - 0.65 : isMoving ? Math.sin(stridePhase * 1.5) * 0.14 - 0.12 : -0.15;
  ctx.rotate(swingRot);

  if (heroClass === 'warrior') {
    px(ctx, -1, -2, 3, 4, outline);
    px(ctx, -2, -3, 5, 2, '#f5c15d'); // Guard
    px(ctx, 0, -1, 1, 2, '#8b5e34');
    px(ctx, -2, -15, 4, 13, outline);
    px(ctx, -1, -14, 2, 11, bladeColor);
    if ((weaponTier >= 3 || weaponRarity) && !hitFlash) px(ctx, 0, -13, 1, 8, '#ffffff');
    ctx.restore();
    // Shield on off-hand
    px(ctx, -9, -12 - bob, 5, 8, outline);
    px(ctx, -8, -11 - bob, 3, 6, hitFlash ? '#ffffff' : trim);
    px(ctx, -7, -9 - bob, 1, 2, bladeColor);
  } else if (heroClass === 'mage') {
    px(ctx, -1, -13, 3, 16, outline);
    px(ctx, 0, -12, 1, 14, '#7c512c');
    px(ctx, -2, -17, 5, 6, outline);
    px(ctx, -1, -16, 3, 4, hitFlash ? '#ffffff' : bladeColor);
    px(ctx, 0, -15, 1, 2, '#ffffff');
    ctx.restore();
  } else {
    px(ctx, -1, -9, 3, 10, outline);
    px(ctx, 0, -8, 1, 8, bladeColor);
    px(ctx, -1, -1, 3, 1, '#f5c15d');
    ctx.restore();
    px(ctx, -8, -9 - bob, 3, 7, outline);
    px(ctx, -7, -8 - bob, 1, 5, bladeColor);
  }

  ctx.restore();
}

export function drawNpcSprite(
  ctx: CanvasRenderingContext2D,
  npc: VillageNpc,
  time: number,
  showQuestMark: boolean
) {
  const { x, y, role } = npc;
  const bob = Math.sin(time * 2.8 + x) * 0.8;
  drawShadow(ctx, x, y + 1, 7.8, 3.2);

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  const robeColor = role === 'priest' ? '#3b8c80' : role === 'blacksmith' ? '#6b4432' : '#7b5485';
  const trimColor = role === 'priest' ? '#f5d76e' : role === 'blacksmith' ? '#cbd5e1' : '#f3c178';

  px(ctx, -5, -13 - bob, 10, 13, OUTLINE);
  px(ctx, -4, -12 - bob, 8, 11, robeColor);
  px(ctx, -3, -10 - bob, 6, 2, trimColor);

  px(ctx, -5, -21 - bob, 10, 9, OUTLINE);
  px(ctx, -4, -20 - bob, 8, 7, '#f1c29b');
  px(ctx, -2, -17 - bob, 1, 2, OUTLINE);
  px(ctx, 2, -17 - bob, 1, 2, OUTLINE);

  if (role === 'priest') {
    px(ctx, -6, -23 - bob, 12, 4, OUTLINE);
    px(ctx, -5, -22 - bob, 10, 3, '#f5d76e');
    const oy = -15 + Math.sin(time * 5) * 2;
    px(ctx, 6, oy - 1, 4, 4, '#5eead4');
    px(ctx, 7, oy, 2, 2, '#ffffff');
  } else if (role === 'blacksmith') {
    px(ctx, -5, -22 - bob, 10, 3, '#3b2d26');
    px(ctx, -4, -10 - bob, 8, 7, '#3b2d26');
    const hammerSwing = Math.round(Math.sin(time * 4) * 1.5);
    px(ctx, 5, -15 - bob + hammerSwing, 2, 9, '#7c512c');
    px(ctx, 4, -17 - bob + hammerSwing, 5, 3, '#cbd5e1');
  } else {
    px(ctx, -6, -22 - bob, 12, 3, '#a4572c');
    px(ctx, -4, -24 - bob, 8, 3, '#d98f4a');
    px(ctx, -8, -11 - bob, 3, 6, '#5c3b20');
  }

  if (showQuestMark && role === 'priest') {
    const qy = -32 + Math.sin(time * 6) * 2;
    px(ctx, -2, qy, 4, 7, OUTLINE);
    px(ctx, -1, qy + 1, 2, 3, '#f5c15d');
    px(ctx, -1, qy + 5, 2, 1, '#f5c15d');
  }

  ctx.restore();
}

export function drawEnemySprite(
  ctx: CanvasRenderingContext2D,
  kind: EnemyKind,
  x: number,
  y: number,
  opts: {
    time: number;
    walkDist: number;
    scaleX?: number;
    scaleY?: number;
    hitFlash?: boolean;
    slowed?: boolean;
    poisoned?: boolean;
    windup?: boolean;
    koProgress?: number;
    phase?: number;
  }
) {
  const {
    time,
    walkDist,
    scaleX = 1,
    scaleY = 1,
    hitFlash = false,
    slowed = false,
    poisoned = false,
    windup = false,
    koProgress = 0,
    phase = 1,
  } = opts;

  const isBoss = kind === 'titan' || kind === 'moss_warden' || kind === 'ember_monarch';
  drawShadow(ctx, x, y + 1, isBoss ? 19 : 8, isBoss ? 7.5 : 3.4);

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (koProgress > 0) {
    ctx.globalAlpha = Math.max(0, 1 - koProgress);
    ctx.rotate(koProgress * 1.15);
  }
  ctx.scale(scaleX, scaleY);

  const tint = (base: string) => {
    if (hitFlash) return '#ffffff';
    if (windup && Math.floor(time * 18) % 2 === 0) return '#fca5a5';
    if (slowed) return '#7dd3fc';
    if (poisoned) return '#86efac';
    return base;
  };

  const stride = Math.floor((walkDist * 0.16) % 4);
  const legAlt = stride === 0 ? -1.5 : stride === 2 ? 1.5 : 0;
  const bob = Math.abs(Math.sin(walkDist * 0.25 + time * 2.5)) * 1.8;

  if (kind === 'slime') {
    const squash = Math.sin(time * 6 + walkDist * 0.2) * 0.8;
    px(ctx, -7 - squash * 0.5, -10 - bob + squash * 0.5, 14 + squash, 10 - squash * 0.5, OUTLINE);
    px(ctx, -6 - squash * 0.5, -9 - bob + squash * 0.5, 12 + squash, 8 - squash * 0.5, tint('#49b85f'));
    px(ctx, -4, -8 - bob + squash * 0.5, 4, 2, tint('#a7f3a0'));
    px(ctx, -5, -3 - bob, 10, 2, tint('#2c7d41'));
    px(ctx, -3, -6 - bob + squash * 0.4, 2, 2, OUTLINE);
    px(ctx, 2, -6 - bob + squash * 0.4, 2, 2, OUTLINE);
  } else if (kind === 'spore') {
    const fy = -5 + Math.sin(time * 4 + x) * 2.5;
    px(ctx, -3, fy - 4, 6, 7, OUTLINE);
    px(ctx, -2, fy - 3, 4, 5, tint('#e7d8c1'));
    px(ctx, -8, fy - 11, 16, 8, OUTLINE);
    px(ctx, -7, fy - 10, 14, 6, tint('#9b4dca'));
    px(ctx, -5, fy - 9, 2, 2, tint('#f5d0fe'));
    px(ctx, 2, fy - 8, 2, 2, tint('#f5d0fe'));
    px(ctx, -2, fy - 2, 1, 2, OUTLINE);
    px(ctx, 2, fy - 2, 1, 2, OUTLINE);
  } else if (kind === 'golem') {
    px(ctx, -7, -6 + legAlt * 0.6, 5, 6, OUTLINE);
    px(ctx, 2, -6 - legAlt * 0.6, 5, 6, OUTLINE);
    px(ctx, -9, -19 - bob * 0.4, 18, 15, OUTLINE);
    px(ctx, -8, -18 - bob * 0.4, 16, 13, tint('#6e553b'));
    px(ctx, -7, -19 - bob * 0.4, 14, 4, tint('#538a45'));
    px(ctx, -12, -14 - bob * 0.4 - legAlt, 4, 9, OUTLINE);
    px(ctx, -11, -13 - bob * 0.4 - legAlt, 2, 7, tint('#876b4c'));
    px(ctx, 8, -14 - bob * 0.4 + legAlt, 4, 9, OUTLINE);
    px(ctx, 9, -13 - bob * 0.4 + legAlt, 2, 7, tint('#876b4c'));
    px(ctx, -4, -12 - bob * 0.4, 2, 2, windup ? '#ef4444' : '#f5c15d');
    px(ctx, 2, -12 - bob * 0.4, 2, 2, windup ? '#ef4444' : '#f5c15d');
  } else if (kind === 'scorpion') {
    px(ctx, -7, -3 + legAlt, 2, 3, OUTLINE);
    px(ctx, 4, -3 - legAlt, 2, 3, OUTLINE);
    px(ctx, -8, -9 - bob * 0.6, 16, 8, OUTLINE);
    px(ctx, -7, -8 - bob * 0.6, 14, 6, tint('#c2492a'));
    px(ctx, -9, -14 - bob * 0.6, 4, 7, OUTLINE);
    px(ctx, -8, -13 - bob * 0.6, 2, 5, tint('#ea580c'));
    px(ctx, -6, -16 - bob * 0.6, 4, 3, tint('#fde047'));
    px(ctx, 6, -10 - bob * 0.6, 4, 4, OUTLINE);
    px(ctx, 7, -9 - bob * 0.6, 2, 2, tint('#f97316'));
    px(ctx, 2, -7 - bob * 0.6, 2, 2, OUTLINE);
  } else if (kind === 'wraith') {
    const fy = -5 + Math.sin(time * 5 + x) * 3;
    px(ctx, -7, fy - 16, 14, 15, OUTLINE);
    px(ctx, -6, fy - 15, 12, 13, tint('#4a2040'));
    px(ctx, -5, fy - 19, 10, 5, OUTLINE);
    px(ctx, -4, fy - 18, 8, 4, tint('#fb923c'));
    px(ctx, -3, fy - 13, 2, 3, '#fef08a');
    px(ctx, 1, fy - 13, 2, 3, '#fef08a');
    px(ctx, -6, fy - 2, 3, 3 + (stride % 2), tint('#f97316'));
    px(ctx, 2, fy - 2, 3, 3 + ((stride + 1) % 2), tint('#f97316'));
  } else if (kind === 'moss_warden') {
    const breathe = Math.sin(time * 3.2) * 1.4;
    const eyeCol = phase >= 2 ? '#facc15' : '#86efac';
    // Ancient treant boss
    px(ctx, -11, -10 + legAlt * 0.5, 7, 10, OUTLINE);
    px(ctx, 4, -10 - legAlt * 0.5, 7, 10, OUTLINE);
    px(ctx, -10, -9 + legAlt * 0.5, 5, 8, tint('#593f2b'));
    px(ctx, 5, -9 - legAlt * 0.5, 5, 8, tint('#593f2b'));
    px(ctx, -15, -34 - breathe, 30, 26, OUTLINE);
    px(ctx, -14, -33 - breathe, 28, 24, tint('#6e4e34'));
    px(ctx, -17, -40 - breathe, 34, 11, OUTLINE);
    px(ctx, -16, -39 - breathe, 32, 9, tint('#397d42'));
    px(ctx, -12, -37 - breathe, 24, 5, tint('#65b359'));
    // Glowing forest heart core
    px(ctx, -5, -24 - breathe, 10, 8, eyeCol);
    px(ctx, -2, -22 - breathe, 4, 4, '#ffffff');
    // Massive vine arms
    px(ctx, -21, -28 - breathe - legAlt, 7, 17, OUTLINE);
    px(ctx, 14, -28 - breathe + legAlt, 7, 17, OUTLINE);
    px(ctx, -20, -27 - breathe - legAlt, 5, 15, tint('#5e432c'));
    px(ctx, 15, -27 - breathe + legAlt, 5, 15, tint('#5e432c'));
    px(ctx, -6, -31 - breathe, 3, 2, eyeCol);
    px(ctx, 3, -31 - breathe, 3, 2, eyeCol);
  } else if (kind === 'ember_monarch') {
    const breathe = Math.sin(time * 4) * 1.6;
    const flame = phase >= 2 ? '#fef08a' : '#fb923c';
    // Floating desert solar monarch boss
    px(ctx, -15, -35 - breathe, 30, 26, OUTLINE);
    px(ctx, -14, -34 - breathe, 28, 24, tint('#7c2d12'));
    px(ctx, -10, -29 - breathe, 20, 15, tint('#c2410c'));
    // Sunfire wings
    px(ctx, -24, -32 - breathe, 9, 14, OUTLINE);
    px(ctx, 15, -32 - breathe, 9, 14, OUTLINE);
    px(ctx, -23, -31 - breathe, 7, 12, flame);
    px(ctx, 16, -31 - breathe, 7, 12, flame);
    // Crown & blazing core
    px(ctx, -9, -42 - breathe, 18, 9, OUTLINE);
    px(ctx, -8, -41 - breathe, 16, 7, '#f5c15d');
    px(ctx, -5, -24 - breathe, 10, 9, '#fef08a');
    px(ctx, -6, -37 - breathe, 3, 2, '#1b161b');
    px(ctx, 3, -37 - breathe, 3, 2, '#1b161b');
    // Fiery lower skirt wisps
    px(ctx, -11, -10, 6, 6, '#f97316');
    px(ctx, -3, -9, 6, 7, '#fef08a');
    px(ctx, 5, -10, 6, 6, '#f97316');
  } else if (kind === 'titan') {
    const breathe = Math.sin(time * 3) * 1.4;
    const coreColor = phase >= 2 ? '#f97316' : '#38bdf8';
    px(ctx, -12, -10 + legAlt * 0.5, 8, 10, OUTLINE);
    px(ctx, 4, -10 - legAlt * 0.5, 8, 10, OUTLINE);
    px(ctx, -11, -9 + legAlt * 0.5, 6, 8, tint('#3c3647'));
    px(ctx, 5, -9 - legAlt * 0.5, 6, 8, tint('#3c3647'));
    px(ctx, -15, -33 - breathe, 30, 25, OUTLINE);
    px(ctx, -14, -32 - breathe, 28, 23, tint('#4b4358'));
    px(ctx, -10, -28 - breathe, 20, 14, tint('#2e2836'));
    px(ctx, -5, -24 - breathe, 10, 9, coreColor);
    px(ctx, -3, -22 - breathe, 6, 5, '#ffffff');
    px(ctx, -21, -28 - breathe - legAlt, 7, 17, OUTLINE);
    px(ctx, 14, -28 - breathe + legAlt, 7, 17, OUTLINE);
    px(ctx, -20, -27 - breathe - legAlt, 5, 15, tint('#595069'));
    px(ctx, 15, -27 - breathe + legAlt, 5, 15, tint('#595069'));
    px(ctx, -10, -44 - breathe, 20, 12, OUTLINE);
    px(ctx, -9, -43 - breathe, 18, 10, tint('#595069'));
    px(ctx, -12, -48 - breathe, 4, 8, OUTLINE);
    px(ctx, 8, -48 - breathe, 4, 8, OUTLINE);
    px(ctx, -11, -47 - breathe, 2, 6, coreColor);
    px(ctx, 9, -47 - breathe, 2, 6, coreColor);
    px(ctx, -5, -39 - breathe, 3, 2, '#fef08a');
    px(ctx, 2, -39 - breathe, 3, 2, '#fef08a');
  }

  ctx.restore();
}

export function drawPropSprite(ctx: CanvasRenderingContext2D, kind: PropKind, x: number, y: number, time: number) {
  const rx = Math.round(x);
  const ry = Math.round(y);

  switch (kind) {
    case 'oak_tree': {
      drawShadow(ctx, rx, ry + 1, 15, 6);
      px(ctx, rx - 4, ry - 12, 8, 14, OUTLINE);
      px(ctx, rx - 3, ry - 11, 6, 12, '#784e2d');
      px(ctx, rx - 2, ry - 11, 2, 11, '#94653d');
      px(ctx, rx - 15, ry - 30, 30, 19, OUTLINE);
      px(ctx, rx - 12, ry - 36, 24, 9, OUTLINE);
      px(ctx, rx - 14, ry - 29, 28, 17, '#2f6d3b');
      px(ctx, rx - 11, ry - 35, 22, 14, '#3e8948');
      px(ctx, rx - 9, ry - 33, 14, 7, '#64b058');
      break;
    }
    case 'pine_tree': {
      drawShadow(ctx, rx, ry + 1, 12, 5);
      px(ctx, rx - 3, ry - 10, 6, 12, OUTLINE);
      px(ctx, rx - 2, ry - 9, 4, 10, '#6a4226');
      px(ctx, rx - 13, ry - 17, 26, 9, OUTLINE);
      px(ctx, rx - 12, ry - 16, 24, 7, '#265c42');
      px(ctx, rx - 10, ry - 26, 20, 11, OUTLINE);
      px(ctx, rx - 9, ry - 25, 18, 9, '#317350');
      px(ctx, rx - 6, ry - 34, 12, 10, OUTLINE);
      px(ctx, rx - 5, ry - 33, 10, 8, '#419263');
      break;
    }
    case 'cottage_blue':
    case 'cottage_red': {
      const roof = kind === 'cottage_blue' ? '#365a8a' : '#9c3f34';
      const roofHi = kind === 'cottage_blue' ? '#4f7db3' : '#be594b';
      drawShadow(ctx, rx, ry + 2, 27, 8);
      px(ctx, rx - 22, ry - 20, 44, 22, OUTLINE);
      px(ctx, rx - 21, ry - 19, 42, 20, '#d8cab1');
      px(ctx, rx - 21, ry - 4, 42, 5, '#8c7e6a');
      px(ctx, rx - 5, ry - 12, 10, 13, OUTLINE);
      px(ctx, rx - 4, ry - 11, 8, 12, '#7c4c28');
      px(ctx, rx + 2, ry - 5, 1, 1, '#f5c15d');
      px(ctx, rx - 17, ry - 13, 8, 7, OUTLINE);
      px(ctx, rx - 16, ry - 12, 6, 5, '#f5d76e');
      px(ctx, rx + 9, ry - 13, 8, 7, OUTLINE);
      px(ctx, rx + 10, ry - 12, 6, 5, '#f5d76e');
      px(ctx, rx - 26, ry - 34, 52, 16, OUTLINE);
      px(ctx, rx - 25, ry - 33, 50, 14, roof);
      px(ctx, rx - 22, ry - 37, 44, 6, OUTLINE);
      px(ctx, rx - 21, ry - 36, 42, 5, roofHi);
      px(ctx, rx - 14, ry - 40, 28, 4, roofHi);
      break;
    }
    case 'shrine': {
      drawShadow(ctx, rx, ry + 2, 16, 7);
      px(ctx, rx - 13, ry - 7, 26, 9, OUTLINE);
      px(ctx, rx - 12, ry - 6, 24, 7, '#a69e92');
      px(ctx, rx - 9, ry - 10, 18, 5, '#cbc4b8');
      const cy = -23 + Math.sin(time * 3.5) * 2.5;
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.beginPath();
      ctx.arc(rx, ry + cy + 4, 13 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      px(ctx, rx - 5, ry + cy - 4, 10, 14, OUTLINE);
      px(ctx, rx - 4, ry + cy - 3, 8, 12, '#38bdf8');
      px(ctx, rx - 2, ry + cy - 6, 4, 18, '#7dd3fc');
      px(ctx, rx - 1, ry + cy - 2, 2, 6, '#e0f2fe');
      break;
    }
    case 'portal': {
      // Swirling Elemental Rift Dungeon Portal
      drawShadow(ctx, rx, ry + 2, 17, 7);
      px(ctx, rx - 14, ry - 30, 5, 32, OUTLINE);
      px(ctx, rx + 9, ry - 30, 5, 32, OUTLINE);
      px(ctx, rx - 13, ry - 29, 3, 30, '#5a5068');
      px(ctx, rx + 10, ry - 29, 3, 30, '#5a5068');
      px(ctx, rx - 14, ry - 34, 28, 6, OUTLINE);
      px(ctx, rx - 13, ry - 33, 26, 4, '#6d627d');
      ctx.save();
      const pulse = Math.sin(time * 5) * 1.5;
      ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
      ctx.beginPath();
      ctx.ellipse(rx, ry - 16, 10 + pulse, 13 + pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.ellipse(rx, ry - 16, 6.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5d0fe';
      ctx.beginPath();
      ctx.ellipse(rx, ry - 16, 3, 5 + Math.sin(time * 8), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'campfire': {
      drawShadow(ctx, rx, ry + 1, 9, 4);
      px(ctx, rx - 6, ry - 3, 12, 4, '#6e472b');
      const flick = Math.floor(time * 10) % 2;
      px(ctx, rx - 4, ry - 9 - flick, 8, 7 + flick, '#ef4444');
      px(ctx, rx - 3, ry - 7 - flick, 6, 5, '#f97316');
      px(ctx, rx - 1, ry - 6, 3, 3, '#fef08a');
      break;
    }
    case 'fence_h': {
      px(ctx, rx - 8, ry - 6, 16, 3, OUTLINE);
      px(ctx, rx - 7, ry - 5, 14, 1, '#9c6f44');
      px(ctx, rx - 6, ry - 9, 3, 10, OUTLINE);
      px(ctx, rx - 5, ry - 8, 1, 8, '#855832');
      px(ctx, rx + 3, ry - 9, 3, 10, OUTLINE);
      px(ctx, rx + 4, ry - 8, 1, 8, '#855832');
      break;
    }
    case 'cactus': {
      drawShadow(ctx, rx, ry + 1, 7, 3);
      px(ctx, rx - 4, ry - 16, 8, 17, OUTLINE);
      px(ctx, rx - 3, ry - 15, 6, 15, '#3e8e54');
      px(ctx, rx - 8, ry - 11, 5, 4, OUTLINE);
      px(ctx, rx - 7, ry - 10, 3, 2, '#4ea363');
      px(ctx, rx + 3, ry - 13, 5, 4, OUTLINE);
      px(ctx, rx + 4, ry - 12, 3, 2, '#4ea363');
      break;
    }
    case 'sand_pillar': {
      drawShadow(ctx, rx, ry + 2, 11, 4.5);
      px(ctx, rx - 7, ry - 22, 14, 24, OUTLINE);
      px(ctx, rx - 6, ry - 21, 12, 22, '#c89b5f');
      px(ctx, rx - 5, ry - 21, 3, 21, '#e1bb82');
      px(ctx, rx - 8, ry - 24, 16, 4, OUTLINE);
      px(ctx, rx - 7, ry - 23, 14, 2, '#dbb174');
      break;
    }
    case 'ruin_pillar': {
      drawShadow(ctx, rx, ry + 2, 11, 4.5);
      px(ctx, rx - 7, ry - 24, 14, 26, OUTLINE);
      px(ctx, rx - 6, ry - 23, 12, 24, '#504a5c');
      px(ctx, rx - 5, ry - 23, 3, 22, '#696178');
      px(ctx, rx - 3, ry - 14, 6, 2, '#9333ea');
      break;
    }
    case 'brazier': {
      drawShadow(ctx, rx, ry + 1, 7, 3);
      px(ctx, rx - 5, ry - 11, 10, 12, OUTLINE);
      px(ctx, rx - 4, ry - 10, 8, 10, '#3e3947');
      const fl = Math.floor(time * 9 + x) % 2;
      px(ctx, rx - 4, ry - 17 - fl, 8, 7 + fl, '#a855f7');
      px(ctx, rx - 2, ry - 15 - fl, 4, 4, '#f0abfc');
      break;
    }
    case 'bush': {
      px(ctx, rx - 6, ry - 6, 12, 7, OUTLINE);
      px(ctx, rx - 5, ry - 5, 10, 5, '#3b7d42');
      px(ctx, rx - 3, ry - 4, 5, 2, '#62a957');
      px(ctx, rx + 2, ry - 3, 2, 2, '#e14c4c');
      break;
    }
    case 'signpost': {
      drawShadow(ctx, rx, ry + 1, 6, 2.5);
      px(ctx, rx - 2, ry - 12, 4, 13, OUTLINE);
      px(ctx, rx - 1, ry - 11, 2, 11, '#7a522e');
      px(ctx, rx - 7, ry - 15, 14, 6, OUTLINE);
      px(ctx, rx - 6, ry - 14, 12, 4, '#c29258');
      break;
    }
    case 'anvil': {
      drawShadow(ctx, rx, ry + 1, 8, 3);
      px(ctx, rx - 6, ry - 6, 12, 7, OUTLINE);
      px(ctx, rx - 5, ry - 5, 10, 4, '#64748b');
      px(ctx, rx - 7, ry - 6, 3, 2, '#94a3b8');
      break;
    }
    case 'banner': {
      px(ctx, rx - 1, ry - 20, 2, 21, '#5a3d24');
      const wave = Math.round(Math.sin(time * 4 + x));
      px(ctx, rx + 1, ry - 19, 8 + wave, 11, OUTLINE);
      px(ctx, rx + 1, ry - 18, 7 + wave, 9, '#2b6cb0');
      px(ctx, rx + 3, ry - 15, 3, 3, '#f5c15d');
      break;
    }
  }
}
