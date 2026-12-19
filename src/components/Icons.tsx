import type { HeroClass, SkillDefinition } from '../game/types';

export function ElementalTitleLockup({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 380 86"
      className={className}
      role="img"
      aria-label="Elemental"
    >
      <defs>
        <linearGradient id="goldTitle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff3c4" />
          <stop offset="48%" stopColor="#f5c15d" />
          <stop offset="100%" stopColor="#b87324" />
        </linearGradient>
        <linearGradient id="crystalGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="50%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>
      {/* Left elemental crystal emblem */}
      <g transform="translate(26, 43)">
        <polygon points="0,-24 14,-6 0,24 -14,-6" fill="#181216" stroke="#181216" strokeWidth="4" strokeLinejoin="round" />
        <polygon points="0,-22 12,-5 0,21 -12,-5" fill="url(#crystalGrad)" />
        <polygon points="0,-18 5,-5 0,10 -5,-5" fill="#e0f2fe" opacity="0.85" />
      </g>
      {/* Bold carved crest lettering */}
      <text
        x="204"
        y="53"
        textAnchor="middle"
        fontFamily="'Silkscreen', monospace"
        fontWeight="700"
        fontSize="41"
        letterSpacing="2"
        fill="#181216"
        stroke="#181216"
        strokeWidth="9"
        strokeLinejoin="round"
      >
        ELEMENTAL
      </text>
      <text
        x="204"
        y="51"
        textAnchor="middle"
        fontFamily="'Silkscreen', monospace"
        fontWeight="700"
        fontSize="41"
        letterSpacing="2"
        fill="url(#goldTitle)"
      >
        ELEMENTAL
      </text>
      {/* Clean hairline divider + subtitle */}
      <line x1="76" y1="67" x2="332" y2="67" stroke="#f5c15d" strokeWidth="1.5" opacity="0.65" />
      <text
        x="204"
        y="80"
        textAnchor="middle"
        fontFamily="'Outfit', sans-serif"
        fontWeight="700"
        fontSize="10.5"
        letterSpacing="3.4"
        fill="#fde68a"
      >
        CROWN OF THE RIFT
      </text>
    </svg>
  );
}

export function ClassIcon({ heroClass, className = 'w-5 h-5' }: { heroClass: HeroClass; className?: string }) {
  if (heroClass === 'warrior') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none">
        <path d="M18.5 3.5L11 11L9 13L7 15" stroke="#181216" strokeWidth="4.5" strokeLinecap="square" />
        <path d="M18.5 3.5L11 11L9 13" stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="square" />
        <path d="M6 12L12 18" stroke="#f5c15d" strokeWidth="3" strokeLinecap="round" />
        <path d="M5 19L8 16" stroke="#8b5e34" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (heroClass === 'mage') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none">
        <path d="M7 19L15 7" stroke="#181216" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M7 19L15 7" stroke="#8b5e34" strokeWidth="2.4" strokeLinecap="round" />
        <polygon points="16,2 20,6 16,10 12,6" fill="#38bdf8" stroke="#181216" strokeWidth="1.5" />
        <circle cx="15.5" cy="5.5" r="1.2" fill="#e0f2fe" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <path d="M5 18L16 5" stroke="#181216" strokeWidth="4" strokeLinecap="round" />
      <path d="M5 18L16 5" stroke="#34d399" strokeWidth="2" strokeLinecap="round" />
      <path d="M9 19L19 9" stroke="#181216" strokeWidth="4" strokeLinecap="round" />
      <path d="M9 19L19 9" stroke="#e2e8f0" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function SkillGlyph({ icon, color }: { icon: SkillDefinition['icon']; color: string }) {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none">
      {icon === 'whirlwind' && (
        <>
          <path d="M5 12a7 7 0 0 1 11.5-5.4" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M19 12a7 7 0 0 1-11.5 5.4" stroke="#fef3c7" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.2" fill={color} />
        </>
      )}
      {icon === 'dash' && (
        <>
          <path d="M4 12h11M11 7l6 5-6 5" stroke={color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M3 8h4M3 16h5" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {icon === 'slam' && (
        <>
          <path d="M12 4v10" stroke="#fef3c7" strokeWidth="3" strokeLinecap="round" />
          <path d="M5 17c2.5-2.5 11.5-2.5 14 0" stroke={color} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="12" cy="16" r="2.5" fill={color} />
        </>
      )}
      {icon === 'fireball' && (
        <>
          <path d="M12 3c4 4 6 7 6 10a6 6 0 1 1-12 0c0-3 2-5 3.5-6.5.5 2 2 2.5 2 2.5S11 6 12 3z" fill={color} stroke="#181216" strokeWidth="1.2" />
          <circle cx="12" cy="14" r="2.4" fill="#fef08a" />
        </>
      )}
      {icon === 'frost' && (
        <>
          <path d="M12 3v18M3 12h18M5.8 5.8l12.4 12.4M18.2 5.8L5.8 18.2" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.5" fill="#e0f2fe" />
        </>
      )}
      {icon === 'thunder' && (
        <path d="M14 2L6 13h5l-1 9 8-11h-5l1-9z" fill={color} stroke="#fef3c7" strokeWidth="1.2" strokeLinejoin="round" />
      )}
      {icon === 'shadow' && (
        <>
          <path d="M5 18l5-10 4 4 5-6" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="19" cy="6" r="2" fill="#e2e8f0" />
        </>
      )}
      {icon === 'fan' && (
        <>
          <path d="M12 20L6 6M12 20l0-15M12 20l6-14" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {icon === 'venom' && (
        <>
          <path d="M12 4c3.5 4.5 6 7.5 6 10.5a6 6 0 1 1-12 0C6 11.5 8.5 8.5 12 4z" fill={color} stroke="#14532d" strokeWidth="1.2" />
          <circle cx="10.2" cy="13.5" r="1.5" fill="#dcfce7" />
        </>
      )}
    </svg>
  );
}

export function CoinIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className}>
      <circle cx="8" cy="8" r="6.5" fill="#facc15" stroke="#181216" strokeWidth="1.5" />
      <circle cx="8" cy="8" r="3.5" fill="none" stroke="#b45309" strokeWidth="1.2" />
    </svg>
  );
}

export function OreIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className}>
      <polygon points="8,1.5 13.5,6 11,14 5,14 2.5,6" fill="#38bdf8" stroke="#181216" strokeWidth="1.4" />
      <polygon points="8,3.5 10.8,6.5 8,11 5.5,6.5" fill="#e0f2fe" opacity="0.7" />
    </svg>
  );
}

export function PotionIcon({ kind, className = 'w-5 h-5' }: { kind: 'hp' | 'mp'; className?: string }) {
  const fill = kind === 'hp' ? '#ef4444' : '#3b82f6';
  const hi = kind === 'hp' ? '#fca5a5' : '#93c5fd';
  return (
    <svg viewBox="0 0 24 24" className={className}>
      <rect x="9" y="3" width="6" height="4" rx="1" fill="#d6a461" stroke="#181216" strokeWidth="1.5" />
      <path d="M9.5 7h5l3.5 6.5a5 5 0 0 1-4.4 7.5h-3.2a5 5 0 0 1-4.4-7.5L9.5 7z" fill={fill} stroke="#181216" strokeWidth="1.6" />
      <circle cx="10.2" cy="14.5" r="1.8" fill={hi} />
    </svg>
  );
}
