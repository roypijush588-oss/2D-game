import { Crown, Shield, Sparkles, Sword, X } from 'lucide-react';
import {
  CLASS_DEFS,
  getUpgradeCost,
  HP_POTION_COST,
  MP_POTION_COST,
  OUTFIT_DEFS,
  REBIRTH_MIN_LEVEL,
} from '../game/rules';
import type { DrawerTab, GearState, HeroClass, HudSnapshot, OutfitId } from '../game/types';
import { ClassIcon, CoinIcon, OreIcon, PotionIcon } from './Icons';

interface MenuDrawerProps {
  tab: DrawerTab;
  hud: HudSnapshot;
  onTabChange: (tab: DrawerTab) => void;
  onClose: () => void;
  onUpgradeGear: (slot: keyof GearState) => void;
  onBuyPotion: (kind: 'hp' | 'mp') => void;
  onSelectOutfit: (id: OutfitId) => void;
  onChangeClass: (heroClass: HeroClass) => void;
  onReincarnate: () => void;
  onNavigateQuest: () => void;
}

export function MenuDrawer({
  tab,
  hud,
  onTabChange,
  onClose,
  onUpgradeGear,
  onBuyPotion,
  onSelectOutfit,
  onChangeClass,
  onReincarnate,
  onNavigateQuest,
}: MenuDrawerProps) {
  if (tab === 'none') return null;

  const gearSlots: Array<{ key: keyof GearState; label: string; stat: string; icon: typeof Sword }> = [
    { key: 'weaponTier', label: 'Weapon', stat: '+ATK & glow', icon: Sword },
    { key: 'armorTier', label: 'Armor', stat: '+HP & DEF', icon: Shield },
    { key: 'ringTier', label: 'Spirit Ring', stat: '+ATK, MP & Crit', icon: Sparkles },
  ];

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-3 bg-black/45">
      <div
        role="dialog"
        aria-label="Character Menu"
        className="pixel-panel w-full max-w-[490px] max-h-[88%] flex flex-col rounded-lg overflow-hidden text-[#f4efe2]"
      >
        {/* Header tabs */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#6e5639] bg-[#1a1612]">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'gear', label: 'Gear & Shop' },
                { id: 'quest', label: 'Quests' },
                { id: 'hero', label: 'Hero & Rebirth' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[#d99126] text-[#181216]'
                    : 'text-[#d6cbb3] hover:text-white hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs font-pixel tabular-nums">
              <span className="flex items-center gap-1 text-[#facc15]">
                <CoinIcon /> {hud.gold}
              </span>
              <span className="flex items-center gap-1 text-[#7dd3fc]">
                <OreIcon /> {hud.ore}
              </span>
            </div>
            <button
              type="button"
              aria-label="Close menu"
              onClick={onClose}
              className="w-7 h-7 rounded flex items-center justify-center hover:bg-white/10 text-[#e7dec8]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-3 overflow-y-auto space-y-3 text-sm">
          {tab === 'gear' && (
            <>
              <div className="flex items-center justify-between text-xs text-[#cbbda0]">
                <span>Blacksmith Upgrades</span>
                <span className="flex items-center gap-2 font-pixel tabular-nums sm:hidden">
                  <span className="text-[#facc15]">{hud.gold}G</span>
                  <span className="text-[#7dd3fc]">{hud.ore} Ore</span>
                </span>
              </div>
              <div className="space-y-1.5">
                {gearSlots.map((slot) => {
                  const tier = hud.gear[slot.key];
                  const cost = getUpgradeCost(slot.key, tier);
                  const canAfford = hud.gold >= cost.gold && hud.ore >= cost.ore;
                  const Icon = slot.icon;
                  return (
                    <div
                      key={slot.key}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded bg-[#2a231c]/80 border border-[#5a4631]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 text-[#f5c15d] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-xs text-[#fff8e6]">
                            {slot.label} +{tier}
                          </div>
                          <div className="text-[11px] text-[#b9ab90]">{slot.stat}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onUpgradeGear(slot.key)}
                        className="pixel-btn px-2.5 py-1.5 rounded text-[11px] font-bold bg-[#d99126] text-[#181216] disabled:opacity-40 whitespace-nowrap tabular-nums"
                      >
                        {cost.gold}G · {cost.ore} Ore
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="pt-1 text-xs text-[#cbbda0]">Merchant Potions</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={hud.gold < HP_POTION_COST}
                  onClick={() => onBuyPotion('hp')}
                  className="pixel-btn flex items-center justify-between px-2.5 py-2 rounded bg-[#2f2220] border border-[#7c3d35] text-xs disabled:opacity-40"
                >
                  <span className="flex items-center gap-1.5">
                    <PotionIcon kind="hp" className="w-4 h-4" />
                    HP ({hud.hpPotions})
                  </span>
                  <span className="font-pixel text-[10px] text-[#facc15] tabular-nums">{HP_POTION_COST}G</span>
                </button>
                <button
                  type="button"
                  disabled={hud.gold < MP_POTION_COST}
                  onClick={() => onBuyPotion('mp')}
                  className="pixel-btn flex items-center justify-between px-2.5 py-2 rounded bg-[#1f2630] border border-[#3a628d] text-xs disabled:opacity-40"
                >
                  <span className="flex items-center gap-1.5">
                    <PotionIcon kind="mp" className="w-4 h-4" />
                    MP ({hud.mpPotions})
                  </span>
                  <span className="font-pixel text-[10px] text-[#facc15] tabular-nums">{MP_POTION_COST}G</span>
                </button>
              </div>
            </>
          )}

          {tab === 'quest' && (
            <div className="space-y-3">
              <div className="p-3 rounded bg-[#2a231c]/85 border border-[#7f6443]">
                <div className="text-[11px] uppercase tracking-wider text-[#f5c15d] font-pixel">
                  Active Quest
                </div>
                <div className="mt-1 text-sm font-bold text-[#fff8e6]">
                  {hud.quest.title}
                </div>
                <div className="mt-1 text-xs text-[#d6cbb3] tabular-nums">
                  {hud.quest.targetLabel}: {hud.questProgress} / {hud.quest.required}
                </div>
                <div className="mt-2 h-2 rounded bg-[#14100d] overflow-hidden border border-[#5a4631]">
                  <div
                    className="h-full bg-[#38bdf8] transition-all duration-150"
                    style={{ width: `${Math.min(100, (hud.questProgress / hud.quest.required) * 100)}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#cbbda0] tabular-nums">
                  <span>Reward: {hud.quest.rewardGold}G · {hud.quest.rewardXp} XP · {hud.quest.rewardOre} Ore</span>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateQuest();
                      onClose();
                    }}
                    className="pixel-btn px-2.5 py-1 rounded bg-[#38bdf8] text-[#0c141c] font-bold whitespace-nowrap"
                  >
                    Walk There
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
                <div className="p-2 rounded bg-[#231d17] border border-[#5a4631]">
                  <div className="text-[10px] text-[#b9ab90]">Kills</div>
                  <div className="font-pixel text-sm text-[#fff8e6]">{hud.kills}</div>
                </div>
                <div className="p-2 rounded bg-[#231d17] border border-[#5a4631]">
                  <div className="text-[10px] text-[#b9ab90]">Bosses</div>
                  <div className="font-pixel text-sm text-[#e879f9]">{hud.bossDefeats}</div>
                </div>
                <div className="p-2 rounded bg-[#231d17] border border-[#5a4631]">
                  <div className="text-[10px] text-[#b9ab90]">Best Score</div>
                  <div className="font-pixel text-sm text-[#facc15]">{hud.bestScore}</div>
                </div>
              </div>
            </div>
          )}

          {tab === 'hero' && (
            <div className="space-y-3">
              <div>
                <div className="text-xs text-[#cbbda0] mb-1.5">Mercenary Class</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['warrior', 'mage', 'rogue'] as HeroClass[]).map((cid) => {
                    const c = CLASS_DEFS[cid];
                    const active = hud.heroClass === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => onChangeClass(cid)}
                        className={`pixel-btn p-2 rounded flex flex-col items-center gap-1 border-2 text-xs ${
                          active
                            ? 'bg-[#362c22] border-[#f5c15d] text-white'
                            : 'bg-[#211c17] border-[#5a4631] text-[#d6cbb3]'
                        }`}
                      >
                        <ClassIcon heroClass={cid} className="w-5 h-5" />
                        <span className="font-semibold">{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs text-[#cbbda0] mb-1.5">Outfits</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(OUTFIT_DEFS) as OutfitId[]).map((oid) => {
                    const o = OUTFIT_DEFS[oid];
                    const owned = hud.unlockedOutfits.includes(oid);
                    const equipped = hud.outfit === oid;
                    return (
                      <button
                        key={oid}
                        type="button"
                        onClick={() => onSelectOutfit(oid)}
                        className={`pixel-btn flex items-center justify-between px-2 py-1.5 rounded border text-left text-[11px] ${
                          equipped
                            ? 'bg-[#382f24] border-[#f5c15d]'
                            : 'bg-[#211c17] border-[#5a4631]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black"
                            style={{ backgroundColor: o.primary }}
                          />
                          <span className="truncate font-semibold">{o.name}</span>
                        </span>
                        <span className="font-pixel text-[9px] text-[#facc15] shrink-0 ml-1">
                          {equipped ? 'ON' : owned ? 'WEAR' : `${o.costGold}G`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-2.5 rounded bg-[#2c2218] border border-[#b58134] flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#fde68a]">
                    <Crown className="w-4 h-4" />
                    Reincarnation ({hud.rebirths})
                  </div>
                  <div className="text-[11px] text-[#cbbda0]">
                    Lv.{REBIRTH_MIN_LEVEL} or 1 Boss · +35% ATK & +28% HP forever
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!hud.canReincarnate}
                  onClick={onReincarnate}
                  className="pixel-btn px-3 py-1.5 rounded bg-[#f5c15d] text-[#181216] font-bold text-xs disabled:opacity-35 whitespace-nowrap"
                >
                  Rebirth
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
