import { Crown, Flame, FlaskConical, PawPrint, Shield, Sparkles, Sword, Trash2, X, Zap } from 'lucide-react';
import {
  BOSS_RELICS,
  COMPANIONS,
  CRAFTING_RECIPES,
  RESOURCE_COLORS,
  RESOURCE_LABELS,
  SIDE_QUESTS,
  SKILL_TREES,
} from '../game/content';
import {
  CLASS_DEFS,
  ENEMY_CONFIGS,
  getDungeonFloorConfig,
  getGearPower,
  getSalvageValue,
  getUpgradeCost,
  HP_POTION_COST,
  MP_POTION_COST,
  OUTFIT_DEFS,
  RARITY_COLORS,
  RARITY_LABELS,
  REBIRTH_MIN_LEVEL,
} from '../game/rules';
import type {
  CompanionId,
  DrawerTab,
  GearItem,
  GearSlot,
  GearState,
  HeroClass,
  HudSnapshot,
  OutfitId,
  ResourceKind,
} from '../game/types';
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
  onEquipItem: (itemId: string) => void;
  onSalvageItem: (itemId: string) => void;
  onEnterDungeon: (floor: number) => void;
  onEnterBossRush: () => void;
  onEnterSurvival: () => void;
  onExitDungeon: () => void;
  onUpgradeSkill: (nodeId: string) => void;
  onCraftRecipe: (recipeId: string) => void;
  onSelectCompanion: (id: CompanionId) => void;
}

function formatItemStats(it: GearItem): string {
  const parts: string[] = [];
  if (it.atk > 0) parts.push(`+${it.atk} ATK`);
  if (it.hp > 0) parts.push(`+${it.hp} HP`);
  if (it.def > 0) parts.push(`+${it.def} DEF`);
  if (it.mp > 0) parts.push(`+${it.mp} MP`);
  if (it.critPct > 0) parts.push(`+${it.critPct}% Crit`);
  return parts.join(' · ');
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
  onEquipItem,
  onSalvageItem,
  onEnterDungeon,
  onEnterBossRush,
  onEnterSurvival,
  onExitDungeon,
  onUpgradeSkill,
  onCraftRecipe,
  onSelectCompanion,
}: MenuDrawerProps) {
  if (tab === 'none') return null;

  const gearSlots: Array<{ key: keyof GearState; label: string; stat: string; icon: typeof Sword }> = [
    { key: 'weaponTier', label: 'Weapon', stat: '+ATK & glow', icon: Sword },
    { key: 'armorTier', label: 'Armor', stat: '+HP & DEF', icon: Shield },
    { key: 'ringTier', label: 'Spirit Ring', stat: '+ATK, MP & Crit', icon: Sparkles },
  ];

  const equipSlots: Array<{ slot: GearSlot; label: string }> = [
    { slot: 'weapon', label: 'Weapon' },
    { slot: 'armor', label: 'Armor' },
    { slot: 'ring', label: 'Ring' },
  ];

  const dungeonFloors = [
    Math.max(1, hud.highestDungeonFloor - 2),
    Math.max(1, hud.highestDungeonFloor - 1),
    hud.highestDungeonFloor,
  ].filter((v, i, arr) => arr.indexOf(v) === i);

  const classSkills = SKILL_TREES.filter((n) => n.heroClass === hud.heroClass);

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 bg-black/50">
      <div
        role="dialog"
        aria-label="Character Menu"
        className="pixel-panel w-full max-w-[580px] max-h-[92%] flex flex-col rounded-lg overflow-hidden text-[#f4efe2]"
      >
        {/* Header tabs */}
        <div className="flex items-center justify-between gap-2 px-2.5 py-2 border-b border-[#6e5639] bg-[#1a1612]">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'bag', label: `Bag (${hud.inventory.length})` },
                { id: 'gear', label: 'Forge' },
                { id: 'craft', label: 'Craft' },
                { id: 'skills', label: hud.skillPoints > 0 ? `Skills (${hud.skillPoints})` : 'Skills' },
                { id: 'companion', label: 'Pets' },
                { id: 'dungeon', label: 'Rift' },
                { id: 'quest', label: 'Quests' },
                { id: 'hero', label: 'Hero' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[#d99126] text-[#181216]'
                    : 'text-[#d6cbb3] hover:text-white hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 shrink-0">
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
          {tab === 'bag' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[#cbbda0]">
                <span>Equipped Relics</span>
                <span className="tabular-nums text-[#f5c15d] font-pixel text-[10px]">
                  ATK {hud.atk} · DEF {hud.def} · {hud.critChance}% CRIT
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {equipSlots.map(({ slot, label }) => {
                  const it = hud.equipped[slot];
                  const col = it ? RARITY_COLORS[it.rarity] : '#5a4631';
                  return (
                    <div
                      key={slot}
                      className="p-2 rounded bg-[#231d17] border-2"
                      style={{ borderColor: col }}
                    >
                      <div className="text-[10px] text-[#b9ab90]">{label}</div>
                      {it ? (
                        <>
                          <div className="text-xs font-bold truncate" style={{ color: col }}>
                            {it.name}
                          </div>
                          <div className="text-[10px] text-[#d6cbb3] leading-tight mt-0.5">
                            {formatItemStats(it)}
                          </div>
                        </>
                      ) : (
                        <div className="text-[11px] text-[#7c7060] mt-1">Empty</div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="text-xs text-[#cbbda0]">Looted Drops</div>
              {hud.inventory.length === 0 ? (
                <div className="p-4 text-center rounded bg-[#201a15] border border-[#4a3b2a] text-xs text-[#b9ab90]">
                  Defeat monsters or clear Rift Dungeon floors to collect Rare, Epic, and Mythic gear.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {hud.inventory.map((it) => {
                    const col = RARITY_COLORS[it.rarity];
                    const curPower = getGearPower(hud.equipped[it.slot]);
                    const newPower = getGearPower(it);
                    const delta = newPower - curPower;
                    const salv = getSalvageValue(it);
                    return (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded bg-[#251f19] border"
                        style={{ borderColor: col }}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold truncate" style={{ color: col }}>
                              {it.name}
                            </span>
                            <span className="text-[10px] text-[#cbbda0] capitalize">
                              {RARITY_LABELS[it.rarity]} {it.slot}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#d6cbb3] tabular-nums">
                            {formatItemStats(it)}{' '}
                            <span className={delta >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}>
                              ({delta >= 0 ? `+${delta}` : delta})
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEquipItem(it.id)}
                            className="pixel-btn px-2.5 py-1 rounded bg-[#d99126] text-[#181216] font-bold text-[11px]"
                          >
                            Equip
                          </button>
                          <button
                            type="button"
                            aria-label={`Salvage ${it.name} for ${salv.gold} gold`}
                            onClick={() => onSalvageItem(it.id)}
                            className="pixel-btn px-1.5 py-1 rounded bg-[#362624] border border-[#7c3d35] text-[#fca5a5] text-[10px] flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{salv.gold}G</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-1 border-t border-[#4a3b2a]">
                <div className="flex items-center justify-between text-xs text-[#cbbda0] mb-1.5">
                  <span className="flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-[#f5c15d]" />
                    Boss Relics ({hud.bossRelics.length}/{Object.keys(BOSS_RELICS).length})
                  </span>
                  {hud.dawnheartCrafted && (
                    <span className="text-[10px] font-pixel text-[#4ade80]">Dawnheart Blessed</span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {Object.values(BOSS_RELICS).map((relic) => {
                    const owned = hud.bossRelics.includes(relic.id);
                    return (
                      <div
                        key={relic.id}
                        className={`p-1.5 rounded border text-[10px] ${
                          owned
                            ? 'bg-[#2a2117] border-[#f5c15d] text-[#fff8e6]'
                            : 'bg-[#1b1612] border-[#3d3124] text-[#7c7060]'
                        }`}
                      >
                        <div className="font-bold truncate">{owned ? relic.name : '???'}</div>
                        <div className="text-[9px] truncate">
                          {owned ? relic.effectText : `Defeat ${ENEMY_CONFIGS[relic.bossKind]?.name ?? relic.bossKind}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'craft' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[#cbbda0]">
                <span className="flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5 text-[#4ade80]" />
                  Alchemy &amp; Relic Crafting
                </span>
                <span className="font-pixel text-[10px] tabular-nums text-[#facc15]">
                  {hud.gold}G · {hud.ore} Ore
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(RESOURCE_LABELS) as ResourceKind[]).map((rk) => (
                  <div
                    key={rk}
                    className="px-2 py-1 rounded bg-[#201a15] border border-[#4a3b2a] flex items-center gap-1.5 text-[10px] tabular-nums"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: RESOURCE_COLORS[rk] }}
                    />
                    <span className="text-[#d6cbb3]">{RESOURCE_LABELS[rk]}</span>
                    <span className="font-pixel text-white">{hud.resources[rk] ?? 0}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                {CRAFTING_RECIPES.map((r) => {
                  const isDawn = Boolean(r.isDawnheartElixir);
                  const alreadyCrafted = isDawn && hud.dawnheartCrafted;
                  const canAffordGold = hud.gold >= r.costGold;
                  const canAffordOre = hud.ore >= r.costOre;
                  const resourceEntries = Object.entries(r.costResources) as Array<[ResourceKind, number]>;
                  const canAffordRes = resourceEntries.every(([rk, qty]) => (hud.resources[rk] ?? 0) >= qty);
                  const canCraft = !alreadyCrafted && canAffordGold && canAffordOre && canAffordRes;

                  return (
                    <div
                      key={r.id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded border ${
                        isDawn
                          ? 'bg-[#2a2216] border-[#f5c15d]'
                          : 'bg-[#231d17] border-[#5a4631]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-bold truncate ${isDawn ? 'text-[#fde68a]' : 'text-[#fff8e6]'}`}>
                            {r.name}
                          </span>
                          {r.resultRarity && (
                            <span
                              className="text-[9px] font-pixel capitalize"
                              style={{ color: RARITY_COLORS[r.resultRarity] }}
                            >
                              {RARITY_LABELS[r.resultRarity]}
                            </span>
                          )}
                          {alreadyCrafted && (
                            <span className="text-[9px] font-pixel text-[#4ade80]">AWAKENED</span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#cbbda0] leading-tight">{r.description}</div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] mt-0.5 tabular-nums">
                          <span className={canAffordGold ? 'text-[#facc15]' : 'text-[#f87171]'}>
                            {r.costGold}G
                          </span>
                          {r.costOre > 0 && (
                            <span className={canAffordOre ? 'text-[#7dd3fc]' : 'text-[#f87171]'}>
                              {r.costOre} Ore
                            </span>
                          )}
                          {resourceEntries.map(([rk, qty]) => {
                            const have = hud.resources[rk] ?? 0;
                            return (
                              <span
                                key={rk}
                                className={have >= qty ? 'text-[#d6cbb3]' : 'text-[#f87171]'}
                              >
                                {have}/{qty} {RESOURCE_LABELS[rk].split(' ')[0]}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canCraft}
                        onClick={() => onCraftRecipe(r.id)}
                        className={`pixel-btn px-2.5 py-1.5 rounded text-[11px] font-bold whitespace-nowrap disabled:opacity-40 ${
                          isDawn
                            ? 'bg-[#f5c15d] text-[#181216] border border-[#fff3c4]'
                            : 'bg-[#d99126] text-[#181216]'
                        }`}
                      >
                        {alreadyCrafted ? 'Done' : 'Craft'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'skills' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-[#cbbda0]">
                  <Zap className="w-3.5 h-3.5 text-[#38bdf8]" />
                  {CLASS_DEFS[hud.heroClass].name} Mastery Tree
                </span>
                <span className="px-2 py-0.5 rounded bg-[#1f2630] border border-[#38bdf8] font-pixel text-[10px] text-[#7dd3fc] tabular-nums">
                  {hud.skillPoints} SP
                </span>
              </div>

              <div className="space-y-2">
                {classSkills.map((node) => {
                  const rank = hud.skillRanks[node.id] ?? 0;
                  const maxed = rank >= node.maxRank;
                  const canUpgrade = !maxed && hud.skillPoints > 0;
                  return (
                    <div
                      key={node.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded bg-[#231d17] border border-[#5a4631]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#fff8e6]">{node.name}</span>
                          <span className="font-pixel text-[9px] text-[#38bdf8] tabular-nums">
                            {rank}/{node.maxRank}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#cbbda0] leading-tight mt-0.5">
                          {node.description}
                        </div>
                        <div className="text-[10px] text-[#4ade80] font-semibold mt-0.5">
                          {node.bonusPerRank} per rank
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canUpgrade}
                        onClick={() => onUpgradeSkill(node.id)}
                        className="pixel-btn px-2.5 py-1.5 rounded bg-[#38bdf8] text-[#0c141c] font-bold text-[11px] disabled:opacity-35 whitespace-nowrap"
                      >
                        {maxed ? 'MAX' : '+ Upgrade'}
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="text-[11px] text-[#b9ab90] text-center">
                Earn +1 Skill Point each time you level up.
              </div>
            </div>
          )}

          {tab === 'companion' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[#cbbda0]">
                <span className="flex items-center gap-1.5">
                  <PawPrint className="w-3.5 h-3.5 text-[#f5c15d]" />
                  Elemental Companions
                </span>
                <span className="font-pixel text-[10px] text-[#facc15] tabular-nums">
                  {hud.gold}G
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {COMPANIONS.map((c) => {
                  const unlocked = hud.unlockedCompanions.includes(c.id);
                  const active = hud.activeCompanion === c.id;
                  const bossCleared = !c.unlockBoss || hud.defeatedBosses.includes(c.unlockBoss);
                  const canAfford = hud.gold >= c.costGold;
                  const bossLabel = c.unlockBoss ? ENEMY_CONFIGS[c.unlockBoss]?.name ?? c.unlockBoss : null;

                  return (
                    <div
                      key={c.id}
                      className={`p-2.5 rounded border-2 flex flex-col justify-between gap-2 ${
                        active
                          ? 'bg-[#2c2318] border-[#f5c15d]'
                          : 'bg-[#211c17] border-[#5a4631]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black shrink-0"
                              style={{ backgroundColor: c.color, boxShadow: `0 0 6px ${c.accent}` }}
                            />
                            <span className="text-xs font-bold text-[#fff8e6]">{c.name}</span>
                          </span>
                          {active && (
                            <span className="text-[9px] font-pixel text-[#4ade80]">ACTIVE</span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#cbbda0] mt-1 leading-tight">{c.role}</div>
                        {!unlocked && !bossCleared && bossLabel && (
                          <div className="text-[10px] text-[#fca5a5] mt-1">
                            Requires: Defeat {bossLabel}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!unlocked && (!bossCleared || !canAfford)}
                        onClick={() => onSelectCompanion(c.id)}
                        className={`pixel-btn w-full py-1.5 rounded text-[11px] font-bold disabled:opacity-35 ${
                          active
                            ? 'bg-[#3d3228] text-[#fde68a] border border-[#7f6443]'
                            : unlocked
                              ? 'bg-[#4ade80] text-[#0b1710]'
                              : 'bg-[#d99126] text-[#181216]'
                        }`}
                      >
                        {active ? 'Dismiss' : unlocked ? 'Summon' : `Buy · ${c.costGold}G`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'dungeon' && (
            <div className="space-y-3">
              <div className="p-3 rounded bg-[#261c2e]/90 border-2 border-[#a855f7] flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 font-pixel text-xs text-[#f0abfc]">
                    <Flame className="w-4 h-4" />
                    Elemental Rift Dungeon
                  </div>
                  <div className="text-xs text-[#e2d4ec] mt-0.5">
                    Clear dense monster waves and defeat the Floor Guardian for guaranteed high-rarity loot.
                  </div>
                </div>
                {hud.inDungeon && (
                  <button
                    type="button"
                    onClick={() => {
                      onExitDungeon();
                      onClose();
                    }}
                    className="pixel-btn px-3 py-1.5 rounded bg-[#4b3859] text-white text-xs font-bold border border-[#c084fc] whitespace-nowrap"
                  >
                    Exit Rift
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {dungeonFloors.map((floor) => {
                  const cfg = getDungeonFloorConfig(floor);
                  const rCol = RARITY_COLORS[cfg.minRarity];
                  return (
                    <div
                      key={floor}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded bg-[#241e26] border border-[#6e527c]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#fff8e6]">{cfg.name}</div>
                        <div className="text-[11px] text-[#cbbda0] tabular-nums">
                          Boss: {cfg.bossName} · {cfg.rewardGold}G · {cfg.rewardOre} Ore ·{' '}
                          <span style={{ color: rCol }}>{RARITY_LABELS[cfg.minRarity]}+ Drop</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onEnterDungeon(floor);
                          onClose();
                        }}
                        className="pixel-btn px-3 py-1.5 rounded bg-[#a855f7] text-white font-pixel text-[10px] font-bold whitespace-nowrap border border-[#f5d0fe]"
                      >
                        ENTER
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-[#4a3b2a]">
                <div className="p-2.5 rounded bg-[#2c1a28] border border-[#f472b6]/80 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#fbcfe8]">Boss Rush</div>
                    <div className="text-[10px] text-[#e2d4ec] tabular-nums">
                      All 8 bosses · Best {hud.bossRushBest}/8
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onEnterBossRush();
                      onClose();
                    }}
                    className="pixel-btn px-2.5 py-1.5 rounded bg-[#ec4899] text-white font-pixel text-[10px] font-bold border border-[#fbcfe8] whitespace-nowrap"
                  >
                    PLAY
                  </button>
                </div>

                <div className="p-2.5 rounded bg-[#1c262b] border border-[#38bdf8]/80 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#bae6fd]">Survival Waves</div>
                    <div className="text-[10px] text-[#cbd5e1] tabular-nums">
                      Endless waves · Best W{hud.bestSurvivalWave}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onEnterSurvival();
                      onClose();
                    }}
                    className="pixel-btn px-2.5 py-1.5 rounded bg-[#0284c7] text-white font-pixel text-[10px] font-bold border border-[#bae6fd] whitespace-nowrap"
                  >
                    PLAY
                  </button>
                </div>
              </div>
            </div>
          )}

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
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] uppercase tracking-wider text-[#f5c15d] font-pixel">
                    Ch. {hud.questChapter} · Active Quest
                  </div>
                  <span className={`text-[10px] font-pixel ${hud.dawnheartCrafted ? 'text-[#4ade80]' : 'text-[#cbbda0]'}`}>
                    {hud.storyComplete
                      ? 'Story Complete'
                      : hud.dawnheartCrafted
                        ? 'Dawnheart Ready'
                        : 'Elixir Pending'}
                  </span>
                </div>
                <div className="mt-1 text-sm font-bold text-[#fff8e6]">{hud.quest.title}</div>
                {hud.quest.description && (
                  <div className="mt-0.5 text-[11px] text-[#d6cbb3] leading-snug">
                    {hud.quest.description}
                  </div>
                )}
                <div className="mt-1 text-xs text-[#fde68a] tabular-nums">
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
                  <div className="text-[10px] text-[#b9ab90]">Best Rift</div>
                  <div className="font-pixel text-sm text-[#c084fc]">F{hud.highestDungeonFloor}</div>
                </div>
              </div>

              <div className="pt-1 border-t border-[#4a3b2a]">
                <div className="text-xs text-[#cbbda0] mb-1.5">Side Bounties</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {SIDE_QUESTS.map((sq) => (
                    <div
                      key={sq.id}
                      className="p-2 rounded bg-[#201a15] border border-[#4a3b2a] text-[11px]"
                    >
                      <div className="font-semibold text-[#fff8e6] truncate">{sq.title}</div>
                      <div className="text-[10px] text-[#b9ab90] tabular-nums">
                        {sq.targetLabel}: {sq.required} · {sq.rewardGold}G · {sq.rewardOre} Ore
                      </div>
                    </div>
                  ))}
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
                          equipped ? 'bg-[#382f24] border-[#f5c15d]' : 'bg-[#211c17] border-[#5a4631]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black" style={{ backgroundColor: o.primary }} />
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
