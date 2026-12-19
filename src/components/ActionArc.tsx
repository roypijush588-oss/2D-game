import { useRef, useState, type PointerEvent } from 'react';
import { CLASS_DEFS } from '../game/rules';
import type { HeroClass, SkillSlot } from '../game/types';
import { ClassIcon, PotionIcon, SkillGlyph } from './Icons';

interface ActionArcProps {
  heroClass: HeroClass;
  mp: number;
  cooldowns: [number, number, number];
  maxCooldowns: [number, number, number];
  dodgeCooldown: number;
  hpPotions: number;
  mpPotions: number;
  autoHunt: boolean;
  onAttackDown: () => void;
  onAttackUp: () => void;
  onSkill: (slot: SkillSlot, overrideAngle?: number) => void;
  onDodge: () => void;
  onAimPreview: (active: boolean, angle: number, range: number, color: string, canceled: boolean) => void;
  onPotion: (kind: 'hp' | 'mp') => void;
  onToggleAuto: () => void;
}

export function ActionArc({
  heroClass,
  mp,
  cooldowns,
  maxCooldowns,
  dodgeCooldown,
  hpPotions,
  mpPotions,
  autoHunt,
  onAttackDown,
  onAttackUp,
  onSkill,
  onDodge,
  onAimPreview,
  onPotion,
  onToggleAuto,
}: ActionArcProps) {
  const cls = CLASS_DEFS[heroClass];
  const dragRef = useRef<{
    slot: SkillSlot;
    pointerId: number;
    startX: number;
    startY: number;
    aimAngle: number | undefined;
    canceled: boolean;
  } | null>(null);
  const [draggingSlot, setDraggingSlot] = useState<SkillSlot | null>(null);

  const skillPositions = [
    { right: '92px', bottom: '10px' },
    { right: '78px', bottom: '78px' },
    { right: '10px', bottom: '92px' },
  ];

  const handleSkillDown = (e: PointerEvent<HTMLButtonElement>, slot: SkillSlot) => {
    e.stopPropagation();
    const skill = cls.skills[slot];
    if (cooldowns[slot] > 0 || mp < skill.mpCost) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      slot,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      aimAngle: undefined,
      canceled: false,
    };
    setDraggingSlot(slot);
  };

  const handleSkillMove = (e: PointerEvent<HTMLButtonElement>, slot: SkillSlot) => {
    const d = dragRef.current;
    if (!d || d.slot !== slot || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const dist = Math.hypot(dx, dy);
    const skill = cls.skills[slot];
    if (dist > 14) {
      const ang = Math.atan2(dy, dx);
      d.aimAngle = ang;
      d.canceled = false;
      onAimPreview(true, ang, skill.range, skill.color, false);
    } else {
      d.aimAngle = undefined;
      onAimPreview(false, 0, skill.range, skill.color, false);
    }
  };

  const handleSkillUp = (e: PointerEvent<HTMLButtonElement>, slot: SkillSlot) => {
    const d = dragRef.current;
    if (!d || d.slot !== slot || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragRef.current = null;
    setDraggingSlot(null);
    onAimPreview(false, 0, 60, '#f5c15d', false);
    onSkill(slot, d.aimAngle);
    e.currentTarget.blur();
  };

  const handleSkillCancel = () => {
    dragRef.current = null;
    setDraggingSlot(null);
    onAimPreview(false, 0, 60, '#f5c15d', false);
  };

  const dodgePct = Math.min(1, Math.max(0, dodgeCooldown / 2.1));

  return (
    <div className="pointer-events-none relative" style={{ width: '216px', height: '168px' }}>
      {/* Auto-Hunt toggle button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label={autoHunt ? 'Disable Auto Hunt' : 'Enable Auto Hunt'}
        aria-pressed={autoHunt}
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleAuto();
        }}
        className={`pointer-events-auto pixel-btn absolute right-[82px] bottom-[142px] px-2.5 h-7 rounded-md font-pixel text-[10px] tracking-wider flex items-center gap-1 border-2 whitespace-nowrap ${
          autoHunt
            ? 'bg-[#d99126] border-[#fff3c4] text-[#181216]'
            : 'bg-[#1c1a17]/88 border-[#7f6443] text-[#e7dec8]'
        }`}
      >
        <span>{autoHunt ? 'AUTO ON' : 'AUTO'}</span>
      </button>

      {/* Dodge Roll button (clear gap from skills & potions) */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Dodge Roll (Shift)"
        onPointerDown={(e) => {
          e.stopPropagation();
          onDodge();
        }}
        onClick={(e) => e.currentTarget.blur()}
        className="pointer-events-auto pixel-btn absolute right-[142px] bottom-[92px] w-10 h-10 rounded-full bg-[#1a222b]/90 border-2 border-[#7dd3fc] flex items-center justify-center overflow-hidden font-pixel text-[8px] font-bold text-[#e0f2fe] touch-none select-none"
      >
        <span>ROLL</span>
        {dodgeCooldown > 0 && (
          <div
            className="absolute inset-0 flex items-center justify-center font-pixel text-[10px] text-white tabular-nums"
            style={{
              background: `conic-gradient(rgba(10,14,22,0.82) ${dodgePct * 360}deg, rgba(10,14,22,0.18) 0deg)`,
            }}
          >
            {dodgeCooldown.toFixed(1)}
          </div>
        )}
      </button>

      {/* Quick HP / MP Potions */}
      <div className="pointer-events-auto absolute bottom-[10px] right-[158px] flex flex-col gap-1.5">
        <button
          type="button"
          tabIndex={-1}
          disabled={hpPotions <= 0}
          aria-label={`Use HP Potion (${hpPotions} left)`}
          onClick={(e) => {
            e.currentTarget.blur();
            onPotion('hp');
          }}
          className="pixel-btn relative w-[34px] h-[34px] rounded-full bg-[#1f1918]/88 border-2 border-[#a84a42] flex items-center justify-center disabled:opacity-45"
        >
          <PotionIcon kind="hp" className="w-4 h-4" />
          <span className="absolute -bottom-1 -right-1 px-1 rounded bg-[#181216] text-[9px] font-pixel text-[#fff3c4] tabular-nums leading-tight">
            {hpPotions}
          </span>
        </button>
        <button
          type="button"
          tabIndex={-1}
          disabled={mpPotions <= 0}
          aria-label={`Use MP Potion (${mpPotions} left)`}
          onClick={(e) => {
            e.currentTarget.blur();
            onPotion('mp');
          }}
          className="pixel-btn relative w-[34px] h-[34px] rounded-full bg-[#181c22]/88 border-2 border-[#3b7ab5] flex items-center justify-center disabled:opacity-45"
        >
          <PotionIcon kind="mp" className="w-4 h-4" />
          <span className="absolute -bottom-1 -right-1 px-1 rounded bg-[#181216] text-[9px] font-pixel text-[#bae6fd] tabular-nums leading-tight">
            {mpPotions}
          </span>
        </button>
      </div>

      {/* 3 Drag-to-Aim Skill Buttons with radial sweep cooldown */}
      {cls.skills.map((skill, idx) => {
        const slot = idx as SkillSlot;
        const cd = cooldowns[slot];
        const maxCd = maxCooldowns[slot];
        const ready = cd <= 0 && mp >= skill.mpCost;
        const pct = maxCd > 0 ? Math.min(1, cd / maxCd) : 0;
        const activeDrag = draggingSlot === slot;

        return (
          <button
            key={skill.id}
            type="button"
            tabIndex={-1}
            aria-label={`${skill.name} (${skill.role}) — drag to aim`}
            onPointerDown={(e) => handleSkillDown(e, slot)}
            onPointerMove={(e) => handleSkillMove(e, slot)}
            onPointerUp={(e) => handleSkillUp(e, slot)}
            onPointerCancel={handleSkillCancel}
            onLostPointerCapture={handleSkillCancel}
            onContextMenu={(e) => e.preventDefault()}
            className={`pointer-events-auto pixel-btn absolute rounded-full flex items-center justify-center overflow-hidden touch-none select-none ${
              activeDrag ? 'scale-110' : ''
            }`}
            style={{
              ...skillPositions[idx],
              width: 'clamp(44px, 6.2vw, 52px)',
              height: 'clamp(44px, 6.2vw, 52px)',
              background: ready ? 'rgba(26, 22, 19, 0.88)' : 'rgba(20, 18, 16, 0.78)',
              border: `2px solid ${activeDrag ? '#fff3c4' : ready ? skill.color : '#5a4e42'}`,
              opacity: mp < skill.mpCost && cd <= 0 ? 0.58 : 1,
            }}
          >
            <SkillGlyph icon={skill.icon} color={skill.color} />
            {cd > 0 && (
              <div
                className="absolute inset-0 flex items-center justify-center font-pixel text-xs font-bold text-[#fff8e6] tabular-nums"
                style={{
                  background: `conic-gradient(rgba(10,8,6,0.78) ${pct * 360}deg, rgba(10,8,6,0.18) 0deg)`,
                }}
              >
                {cd < 1 ? cd.toFixed(1) : Math.ceil(cd)}
              </div>
            )}
            <span className="hidden lg:block absolute bottom-0.5 right-1/2 translate-x-1/2 font-pixel text-[7px] text-[#e7dec8]/85 leading-none">
              {skill.keyLabel}
            </span>
          </button>
        );
      })}

      {/* Large Primary Attack Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Attack"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          onAttackDown();
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          onAttackUp();
        }}
        onPointerCancel={onAttackUp}
        onLostPointerCapture={onAttackUp}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => e.currentTarget.blur()}
        className="pointer-events-auto pixel-btn absolute right-[6px] bottom-[6px] rounded-full flex items-center justify-center touch-none select-none"
        style={{
          width: 'clamp(64px, 9.2vw, 76px)',
          height: 'clamp(64px, 9.2vw, 76px)',
          background: 'radial-gradient(circle at 32% 28%, rgba(235, 165, 78, 0.92), rgba(154, 72, 34, 0.92) 72%, rgba(92, 36, 18, 0.95))',
          border: '3px solid #f5d76e',
        }}
      >
        <ClassIcon heroClass={heroClass} className="w-8 h-8" />
      </button>
    </div>
  );
}
