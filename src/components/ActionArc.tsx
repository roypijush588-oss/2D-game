import { CLASS_DEFS } from '../game/rules';
import type { HeroClass, SkillSlot } from '../game/types';
import { ClassIcon, PotionIcon, SkillGlyph } from './Icons';

interface ActionArcProps {
  heroClass: HeroClass;
  mp: number;
  cooldowns: [number, number, number];
  maxCooldowns: [number, number, number];
  hpPotions: number;
  mpPotions: number;
  autoHunt: boolean;
  onAttackDown: () => void;
  onAttackUp: () => void;
  onSkill: (slot: SkillSlot) => void;
  onPotion: (kind: 'hp' | 'mp') => void;
  onToggleAuto: () => void;
}

export function ActionArc({
  heroClass,
  mp,
  cooldowns,
  maxCooldowns,
  hpPotions,
  mpPotions,
  autoHunt,
  onAttackDown,
  onAttackUp,
  onSkill,
  onPotion,
  onToggleAuto,
}: ActionArcProps) {
  const cls = CLASS_DEFS[heroClass];

  // Classic Free Fire / Elemental mobile thumb-arc offsets around Attack button
  const skillPositions = [
    { right: 'clamp(82px, 12vw, 102px)', bottom: 'clamp(6px, 1.5vh, 12px)' }, // Skill 1 (left of attack)
    { right: 'clamp(64px, 9.6vw, 80px)', bottom: 'clamp(64px, 11vh, 80px)' }, // Skill 2 (upper diagonal)
    { right: 'clamp(6px, 1.2vw, 10px)', bottom: 'clamp(82px, 14vh, 102px)' }, // Skill 3 (above attack)
  ];

  return (
    <div className="pointer-events-none relative" style={{ width: 'clamp(172px, 24vw, 224px)', height: 'clamp(150px, 26vh, 192px)' }}>
      {/* Auto-Hunt toggle button nestled cleanly above skill arc */}
      <button
        type="button"
        tabIndex={-1}
        aria-label={autoHunt ? 'Disable Auto Hunt' : 'Enable Auto Hunt'}
        aria-pressed={autoHunt}
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleAuto();
        }}
        className={`pointer-events-auto pixel-btn absolute right-[72px] bottom-[120px] sm:right-[78px] sm:bottom-[124px] lg:right-[84px] lg:bottom-[142px] px-2.5 h-7 rounded-md font-pixel text-[10px] tracking-wider flex items-center gap-1 border-2 whitespace-nowrap ${
          autoHunt
            ? 'bg-[#d99126] border-[#fff3c4] text-[#181216]'
            : 'bg-[#1c1a17]/88 border-[#7f6443] text-[#e7dec8]'
        }`}
      >
        <span>{autoHunt ? 'AUTO ON' : 'AUTO'}</span>
      </button>

      {/* Quick HP / MP Potions */}
      <div className="pointer-events-auto absolute bottom-[6px] right-[140px] sm:right-[154px] lg:right-[166px] flex flex-col gap-1.5">
        <button
          type="button"
          tabIndex={-1}
          disabled={hpPotions <= 0}
          aria-label={`Use HP Potion (${hpPotions} left)`}
          onClick={(e) => {
            e.currentTarget.blur();
            onPotion('hp');
          }}
          className="pixel-btn relative w-9 h-9 rounded-full bg-[#1f1918]/88 border-2 border-[#a84a42] flex items-center justify-center disabled:opacity-45"
        >
          <PotionIcon kind="hp" className="w-5 h-5" />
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
          className="pixel-btn relative w-9 h-9 rounded-full bg-[#181c22]/88 border-2 border-[#3b7ab5] flex items-center justify-center disabled:opacity-45"
        >
          <PotionIcon kind="mp" className="w-5 h-5" />
          <span className="absolute -bottom-1 -right-1 px-1 rounded bg-[#181216] text-[9px] font-pixel text-[#bae6fd] tabular-nums leading-tight">
            {mpPotions}
          </span>
        </button>
      </div>

      {/* 3 Skill Buttons with live sweep cooldown */}
      {cls.skills.map((skill, idx) => {
        const slot = idx as SkillSlot;
        const cd = cooldowns[slot];
        const maxCd = maxCooldowns[slot];
        const ready = cd <= 0 && mp >= skill.mpCost;
        const pct = maxCd > 0 ? Math.min(1, cd / maxCd) : 0;

        return (
          <button
            key={skill.id}
            type="button"
            tabIndex={-1}
            aria-label={`${skill.name} (${skill.role})`}
            onPointerDown={(e) => {
              e.stopPropagation();
              onSkill(slot);
            }}
            onClick={(e) => {
              e.currentTarget.blur();
            }}
            className="pointer-events-auto pixel-btn absolute rounded-full flex items-center justify-center overflow-hidden"
            style={{
              ...skillPositions[idx],
              width: 'clamp(44px, 6.2vw, 52px)',
              height: 'clamp(44px, 6.2vw, 52px)',
              background: ready ? 'rgba(26, 22, 19, 0.88)' : 'rgba(20, 18, 16, 0.78)',
              border: `2px solid ${ready ? skill.color : '#5a4e42'}`,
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
        onClick={(e) => e.currentTarget.blur()}
        className="pointer-events-auto pixel-btn absolute right-[6px] bottom-[6px] rounded-full flex items-center justify-center"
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
