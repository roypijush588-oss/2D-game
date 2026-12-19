import { useEffect, useRef, useState } from 'react';
import { Backpack, Flame, Map, Moon, Music, Pause, Play, RotateCcw, Sun, Volume2, VolumeX } from 'lucide-react';
import { ActionArc } from './components/ActionArc';
import { DialogueModal } from './components/DialogueModal';
import { ClassIcon, CoinIcon, ElementalTitleLockup, OreIcon } from './components/Icons';
import { MenuDrawer } from './components/MenuDrawer';
import { OfflineStatusBadge, PWAInstallButton } from './components/PWAControls';
import { VirtualJoystick } from './components/VirtualJoystick';
import { WorldMapModal } from './components/WorldMapModal';
import { ElementalEngine } from './game/engine';
import { CLASS_DEFS } from './game/rules';
import type { DrawerTab, HeroClass, HudSnapshot } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ElementalEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('none');
  const [mapOpen, setMapOpen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ElementalEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    if (minimapRef.current) {
      engine.setMinimapCanvas(minimapRef.current);
    }
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (engineRef.current && minimapRef.current) {
      engineRef.current.setMinimapCanvas(minimapRef.current);
    }
  }, [hud?.phase]);

  const eng = engineRef.current;
  const hpPct = hud ? Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)) : 100;
  const ghostPct = hud ? Math.max(0, Math.min(100, (hud.ghostHp / Math.max(1, hud.maxHp)) * 100)) : 100;
  const mpPct = hud ? Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100)) : 100;
  const xpPct = hud ? Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpNext)) * 100)) : 0;

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-[#0b1014] overflow-hidden">
      {/* Locked 16:9 Full-Screen Landscape Stage (Free Fire mobile framing) */}
      <div className="stage-16-9 shadow-2xl">
        {/* Isolated 60fps Pixel-Art Canvas */}
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="pixel-canvas block w-full h-full"
        />

        {/* TITLE SCREEN OVERLAY */}
        {hud && hud.phase === 'title' && (
          <div
            className="absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 pointer-events-none"
            style={{
              background: 'linear-gradient(180deg, rgba(12, 18, 16, 0.62) 0%, rgba(12, 18, 16, 0.14) 48%, rgba(12, 18, 16, 0.52) 100%)',
            }}
          >
            {/* Subtle top corner PWA status & install control */}
            <div className="pointer-events-auto absolute top-2.5 left-2.5 sm:top-3 sm:left-3">
              <OfflineStatusBadge showReady={true} />
            </div>
            <div className="pointer-events-auto absolute top-2.5 right-2.5 sm:top-3 sm:right-3">
              <PWAInstallButton />
            </div>

            <div className="flex-1 flex flex-col items-center justify-start pt-1 sm:pt-2 gap-1.5 sm:gap-2">
              <div className="flex flex-col items-center gap-1.5 sm:gap-2 pointer-events-auto">
                <ElementalTitleLockup className="w-[215px] sm:w-[295px] h-auto drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]" />

                {/* Interactive Class Selector */}
                <div className="flex items-center gap-2">
                  {(['warrior', 'mage', 'rogue'] as HeroClass[]).map((cid) => {
                    const cls = CLASS_DEFS[cid];
                    const selected = hud.heroClass === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => eng?.setHeroClass(cid)}
                        className={`pixel-btn px-3 py-1.5 rounded-md flex items-center gap-1.5 text-xs font-bold border-2 transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-[#2c2318]/95 border-[#f5c15d] text-[#fff8e6]'
                            : 'bg-[#1a1816]/85 border-[#64533e] text-[#cbbda0] hover:text-white'
                        }`}
                      >
                        <ClassIcon heroClass={cid} className="w-4 h-4" />
                        <span>{cls.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Primary Start CTA */}
                <button
                  type="button"
                  data-start="true"
                  onClick={() => eng?.startGame()}
                  className="pixel-btn mt-0.5 px-10 py-2.5 rounded-md font-pixel text-sm sm:text-base font-bold tracking-wider bg-[#d99126] hover:bg-[#e8a33a] text-[#181216] border-2 border-[#fff3c4] flex items-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  PLAY
                </button>
              </div>
            </div>

            {/* Single flat control-hint line */}
            <div className="text-center text-[11px] sm:text-xs font-medium text-[#f4efe2] hud-text-shadow">
              Joystick / WASD Move · Tap Attack &amp; Skills · Auto Hunt · Esc Pause
            </div>
          </div>
        )}

        {/* PLAYING HUD OVERLAY (pointer-events-none wrapper, >=85% unobstructed center) */}
        {hud && (hud.phase === 'playing' || hud.phase === 'paused') && (
          <div className="absolute inset-0 z-10 pointer-events-none">
            {/* TOP-LEFT: Hero Vitality, Level, Gold/Ore & Active Quest */}
            <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 flex flex-col items-start gap-1.5">
              <div className="flex items-center gap-2">
                {/* Class portrait emblem + Level */}
                <div className="relative w-10 h-10 rounded-md bg-[#1e1915]/92 border-2 border-[#b58134] flex items-center justify-center shrink-0">
                  <ClassIcon heroClass={hud.heroClass} className="w-6 h-6" />
                  <span className="absolute -bottom-1.5 -right-1 px-1 rounded bg-[#181216] border border-[#f5c15d] font-pixel text-[8px] text-[#f5c15d] tabular-nums leading-tight">
                    Lv.{hud.level}
                  </span>
                </div>

                {/* HP / MP Bars with trailing ghost bar & zero vertical clipping */}
                <div className="flex flex-col gap-1 w-[150px] sm:w-[168px]">
                  <div className="relative h-[18px] rounded-sm bg-[#211515]/92 border border-[#181216] overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-[#fde68a]/85"
                      style={{ width: `${ghostPct}%` }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 bg-[#dc4c3e]"
                      style={{ width: `${hpPct}%` }}
                    />
                    <span className="relative z-10 px-1.5 h-full flex items-center justify-between text-[9px] font-pixel text-[#fff8e6] hud-text-shadow leading-none tabular-nums pt-[1px]">
                      <span>HP</span>
                      <span>
                        {hud.hp}/{hud.maxHp}
                      </span>
                    </span>
                  </div>
                  <div className="relative h-4 rounded-sm bg-[#121c27]/92 border border-[#181216] overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-[#38bdf8]"
                      style={{ width: `${mpPct}%` }}
                    />
                    <span className="relative z-10 px-1.5 h-full flex items-center justify-between text-[8.5px] font-pixel text-[#e0f2fe] hud-text-shadow leading-none tabular-nums pt-[1px]">
                      <span>MP</span>
                      <span>
                        {hud.mp}/{hud.maxMp}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Currency inline readouts */}
              <div className="flex items-center gap-2.5 text-[10px] font-pixel hud-text-shadow tabular-nums pl-0.5">
                <span className="flex items-center gap-1 text-[#facc15]">
                  <CoinIcon className="w-3 h-3" /> {hud.gold}
                </span>
                <span className="flex items-center gap-1 text-[#7dd3fc]">
                  <OreIcon className="w-3 h-3" /> {hud.ore}
                </span>
                {hud.rebirths > 0 && (
                  <span className="text-[#f5c15d]">R{hud.rebirths}</span>
                )}
                {hud.comboCount >= 2 && (
                  <span className="px-1 rounded bg-[#7c2d12]/90 border border-[#fb923c] text-[#fed7aa] text-[8.5px]">
                    {hud.comboCount}x
                  </span>
                )}
              </div>

              {/* Compact Clickable Quest / Dungeon Tracker */}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (hud.inDungeon) setDrawerTab('dungeon');
                  else eng?.navigateToQuest();
                }}
                className={`pointer-events-auto w-fit text-left px-2 py-1 rounded bg-[#181512]/82 border transition-colors ${
                  hud.inDungeon
                    ? 'border-[#c084fc]/85 hover:border-[#f0abfc]'
                    : 'border-[#7f6443]/85 hover:border-[#f5c15d]'
                }`}
              >
                <div className={`flex items-center gap-1 text-[9px] font-pixel leading-tight whitespace-nowrap ${hud.inDungeon ? 'text-[#e879f9]' : 'text-[#f5c15d]'}`}>
                  {Math.sin(hud.timeOfDay * Math.PI * 2) > 0.05 ? (
                    <Sun className="w-2.5 h-2.5 text-[#fde047] shrink-0" />
                  ) : (
                    <Moon className="w-2.5 h-2.5 text-[#93c5fd] shrink-0" />
                  )}
                  <span>{hud.biomeName}</span>
                </div>
                <div className="text-[10px] font-semibold text-[#fff8e6] leading-tight tabular-nums whitespace-nowrap">
                  {hud.inDungeon
                    ? hud.dungeonMode === 'boss_rush'
                      ? `Boss Rush ${hud.bossRushIndex + 1}/8`
                      : hud.dungeonMode === 'survival'
                        ? `Survival Wave ${hud.survivalWave}`
                        : hud.dungeonBossSpawned
                          ? 'Defeat Floor Guardian'
                          : `Wave Left: ${hud.dungeonWaveLeft}`
                    : `${hud.quest.targetLabel} ${hud.questProgress}/${hud.quest.required}`}
                </div>
              </button>
            </div>

            {/* TOP-CENTER: Boss HP Bar or World Event / transient banner */}
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 w-[40%] max-w-[260px]">
              {hud.bossName && (
                <div className="w-full">
                  <div className="flex items-center justify-between gap-1 text-[9px] font-pixel text-[#f5d76e] hud-text-shadow mb-0.5">
                    <span className="truncate">
                      {hud.bossName} <span className="text-[#e879f9]">P{hud.bossPhase}</span>
                    </span>
                    <span className="tabular-nums shrink-0">
                      {hud.bossHp}/{hud.bossMaxHp}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-sm bg-[#1f1324]/90 border border-[#e879f9]/80 overflow-hidden">
                    <div
                      className={`h-full ${hud.bossVulnerable ? 'bg-[#facc15]' : 'bg-[#c026d3]'}`}
                      style={{ width: `${(hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100}%` }}
                    />
                  </div>
                  {hud.bossVulnerable && (
                    <div className="mt-0.5 text-center font-pixel text-[8px] text-[#fde047] hud-text-shadow">
                      VULNERABLE!
                    </div>
                  )}
                </div>
              )}
              {hud.worldEvent && hud.worldEvent.active && !hud.bossName && (
                <div className="px-2.5 py-0.5 rounded bg-[#2a182e]/88 border border-[#c084fc] font-pixel text-[9px] text-[#f5d0fe] whitespace-nowrap tabular-nums">
                  {hud.worldEvent.title} · {hud.worldEvent.remaining} left
                </div>
              )}
              {hud.bannerText && !hud.bossName && !(hud.worldEvent && hud.worldEvent.active) && (
                <div className="px-3 py-1 rounded bg-[#181512]/82 border border-[#b58134] font-pixel text-[10px] text-[#fde68a] whitespace-nowrap">
                  {hud.bannerText}
                </div>
              )}
              <OfflineStatusBadge showReady={false} />
            </div>

            {/* TOP-RIGHT: Live World Minimap + Utility Icon Buttons */}
            <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 flex items-start gap-1.5">
              <div className="grid grid-cols-3 gap-1 pointer-events-auto">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Open Bag and Gear Menu"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setDrawerTab(drawerTab === 'none' ? 'bag' : 'none');
                  }}
                  className="pixel-btn relative w-8 h-8 rounded bg-[#1c1814]/88 border border-[#9e7d53] flex items-center justify-center text-[#f5c15d]"
                >
                  <Backpack className="w-4 h-4" />
                  {hud.inventory.length > 0 && (
                    <span className="absolute -top-1 -right-1 px-1 rounded bg-[#c084fc] text-[#181216] font-pixel text-[7px] font-bold leading-tight tabular-nums">
                      {hud.inventory.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Open World Map"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setMapOpen(true);
                  }}
                  className="pixel-btn w-8 h-8 rounded bg-[#1c2420]/90 border border-[#65a30d] flex items-center justify-center text-[#bef264]"
                >
                  <Map className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Open Rift Dungeon Menu"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setDrawerTab(drawerTab === 'dungeon' ? 'none' : 'dungeon');
                  }}
                  className="pixel-btn w-8 h-8 rounded bg-[#241a2e]/90 border border-[#a855f7] flex items-center justify-center text-[#f0abfc]"
                >
                  <Flame className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    eng?.toggleMute();
                  }}
                  className="pixel-btn w-8 h-8 rounded bg-[#1c1814]/88 border border-[#9e7d53] flex items-center justify-center text-[#e7dec8]"
                >
                  {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Pause game"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    eng?.pauseGame();
                  }}
                  className="pixel-btn w-8 h-8 rounded bg-[#1c1814]/88 border border-[#9e7d53] flex items-center justify-center text-[#e7dec8]"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Expand World Map"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setMapOpen(true);
                }}
                className="pointer-events-auto rounded overflow-hidden border-2 border-[#7f6443] hover:border-[#f5c15d] bg-[#1b2b22] shadow-lg hidden sm:block cursor-pointer"
              >
                <canvas
                  ref={minimapRef}
                  data-testid="minimap-canvas"
                  className="pixel-canvas block"
                  style={{ width: 94, height: 76 }}
                />
              </button>
            </div>

            {/* Context Village NPC / Portal / Chest / Resource quick-action prompt */}
            {hud.nearNpc && drawerTab === 'none' && !mapOpen && !hud.activeCutscene && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (hud.nearNpc === 'portal') setDrawerTab('dungeon');
                  else if (hud.nearNpc === 'blacksmith' || hud.nearNpc === 'merchant') setDrawerTab('gear');
                  else if (hud.nearNpc === 'priest') setDrawerTab('hero');
                  else if (hud.nearNpc === 'shrine') setDrawerTab('quest');
                  else eng?.interactNearby();
                }}
                className={`pointer-events-auto pixel-btn absolute left-1/2 -translate-x-1/2 bottom-5 px-3 py-1 rounded border-2 font-pixel text-[10px] whitespace-nowrap ${
                  hud.nearNpc === 'portal' || hud.nearNpc === 'hidden_portal'
                    ? 'bg-[#2c1a38]/95 border-[#e879f9] text-[#f5d0fe]'
                    : hud.nearNpc === 'chest'
                      ? 'bg-[#332612]/95 border-[#facc15] text-[#fef08a]'
                      : 'bg-[#2c2318]/92 border-[#f5c15d] text-[#fff3c4]'
                }`}
              >
                {hud.nearPromptLabel ||
                  (hud.nearNpc === 'portal'
                    ? 'Enter Rift Dungeon'
                    : hud.nearNpc === 'priest'
                      ? 'Talk: Spirit Priest'
                      : hud.nearNpc === 'blacksmith'
                        ? 'Forge: Blacksmith'
                        : hud.nearNpc === 'merchant'
                          ? 'Shop: Merchant'
                          : 'Clay Shrine · Healing')}
              </button>
            )}

            {/* BOTTOM-LEFT: Floating Virtual Analog Joystick */}
            <div className="absolute bottom-0 left-0">
              <VirtualJoystick onMove={(x, y) => eng?.setJoystick(x, y)} />
            </div>

            {/* BOTTOM-RIGHT: Free Fire-style Attack & Drag-to-Aim Skill Arc */}
            <div className="absolute bottom-2.5 right-2.5 sm:bottom-3.5 sm:right-3.5">
              <ActionArc
                heroClass={hud.heroClass}
                mp={hud.mp}
                cooldowns={hud.skillCooldowns}
                maxCooldowns={hud.skillMaxCooldowns}
                dodgeCooldown={hud.dodgeCooldown}
                hpPotions={hud.hpPotions}
                mpPotions={hud.mpPotions}
                autoHunt={hud.autoHunt}
                onAttackDown={() => eng?.setAttackHeld(true)}
                onAttackUp={() => eng?.setAttackHeld(false)}
                onSkill={(slot, overrideAngle) => eng?.useSkill(slot, overrideAngle)}
                onDodge={() => eng?.dodge()}
                onAimPreview={(active, angle, range, color, canceled) =>
                  eng?.setAimPreview(active, angle, range, color, canceled)
                }
                onPotion={(kind) => eng?.usePotion(kind)}
                onToggleAuto={() => eng?.toggleAutoHunt()}
              />
            </div>

            {/* Ultra-thin XP Bar hugging the very bottom edge */}
            <div className="absolute bottom-0 inset-x-0 h-1 bg-[#12100e]/85">
              <div
                className="h-full bg-[#f5c15d] transition-all duration-150"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        )}

        {/* IN-GAME BAG / FORGE / CRAFT / SKILLS / COMPANION / RIFT / QUEST / HERO DRAWER */}
        {hud && hud.phase === 'playing' && (
          <MenuDrawer
            tab={drawerTab}
            hud={hud}
            onTabChange={setDrawerTab}
            onClose={() => setDrawerTab('none')}
            onUpgradeGear={(slot) => eng?.upgradeGear(slot)}
            onBuyPotion={(kind) => eng?.buyPotion(kind)}
            onSelectOutfit={(oid) => eng?.selectOrBuyOutfit(oid)}
            onChangeClass={(cid) => eng?.setHeroClass(cid)}
            onReincarnate={() => eng?.reincarnate()}
            onNavigateQuest={() => eng?.navigateToQuest()}
            onEquipItem={(id) => eng?.equipItem(id)}
            onSalvageItem={(id) => eng?.salvageItem(id)}
            onEnterDungeon={(floor) => eng?.enterDungeon(floor)}
            onEnterBossRush={() => eng?.enterBossRush()}
            onEnterSurvival={() => eng?.enterSurvival()}
            onExitDungeon={() => eng?.exitDungeon()}
            onUpgradeSkill={(nodeId) => eng?.upgradeSkillNode(nodeId)}
            onCraftRecipe={(recipeId) => eng?.craftRecipe(recipeId)}
            onSelectCompanion={(id) => eng?.selectCompanion(id)}
          />
        )}

        {/* ZOOMABLE 9-REGION WORLD MAP & FAST TRAVEL */}
        {hud && hud.phase === 'playing' && (
          <WorldMapModal
            open={mapOpen}
            hud={hud}
            onClose={() => setMapOpen(false)}
            onFastTravel={(region) => eng?.fastTravelTo(region)}
          />
        )}

        {/* STORY CUTSCENE / NPC DIALOGUE MODAL */}
        {hud && hud.phase === 'playing' && (
          <DialogueModal
            cutscene={hud.activeCutscene}
            onDismiss={() => eng?.dismissCutscene()}
          />
        )}

        {/* PAUSE MODAL */}
        {hud && hud.phase === 'paused' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-3 bg-black/50">
            <div className="pixel-panel w-full max-w-[290px] p-4 rounded-lg text-center space-y-3">
              <h2 className="font-pixel text-base text-[#f5c15d]">PAUSED</h2>
              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div className="p-1.5 rounded bg-[#231d17] border border-[#5a4631]">
                  <div className="text-[10px] text-[#b9ab90]">Level</div>
                  <div className="font-pixel text-sm text-white">{hud.level}</div>
                </div>
                <div className="p-1.5 rounded bg-[#231d17] border border-[#5a4631]">
                  <div className="text-[10px] text-[#b9ab90]">Kills</div>
                  <div className="font-pixel text-sm text-white">{hud.kills}</div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => eng?.resumeGame()}
                  className="pixel-btn w-full py-2 rounded bg-[#d99126] text-[#181216] font-pixel text-xs font-bold border border-[#fff3c4]"
                >
                  RESUME
                </button>
                <button
                  type="button"
                  onClick={() => eng?.toggleMusic()}
                  className="pixel-btn w-full py-2 rounded bg-[#24211d] text-[#e7dec8] font-semibold text-xs border border-[#7f6443] flex items-center justify-center gap-1.5"
                >
                  <Music className="w-3.5 h-3.5 text-[#f5c15d]" />
                  Music: {hud.musicMuted ? 'Off' : 'On'}
                </button>
                <button
                  type="button"
                  onClick={() => (hud.inDungeon ? eng?.exitDungeon() : eng?.respawnPlayer())}
                  className="pixel-btn w-full py-2 rounded bg-[#2d251d] text-[#f4efe2] font-semibold text-xs border border-[#7f6443]"
                >
                  {hud.inDungeon ? 'Exit Rift Dungeon' : 'Return to Clay Village'}
                </button>
                <button
                  type="button"
                  onClick={() => eng?.returnToTitle()}
                  className="pixel-btn w-full py-2 rounded bg-[#1d1814] text-[#cbbda0] font-semibold text-xs border border-[#5a4631]"
                >
                  Title Screen
                </button>
                <PWAInstallButton compact={true} />
                <div className="pt-0.5 flex justify-center">
                  <OfflineStatusBadge showReady={true} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER / DEFEAT MODAL */}
        {hud && hud.phase === 'gameover' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/60">
            <div className="pixel-panel w-full max-w-[330px] p-5 rounded-lg text-center space-y-4">
              <h2 className="font-pixel text-lg text-[#f87171]">DEFEATED</h2>
              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div className="p-2 rounded bg-[#231d17] border border-[#5a4631]">
                  <div className="text-[10px] text-[#b9ab90]">Level</div>
                  <div className="font-pixel text-sm text-white">
                    {hud.lastRunDefeatInfo?.level ?? hud.level}
                  </div>
                </div>
                <div className="p-2 rounded bg-[#231d17] border border-[#5a4631]">
                  <div className="text-[10px] text-[#b9ab90]">Score</div>
                  <div className="font-pixel text-sm text-[#facc15]">
                    {hud.lastRunDefeatInfo?.score ?? hud.score}
                  </div>
                </div>
                <div className="p-2 rounded bg-[#231d17] border border-[#5a4631]">
                  <div className="text-[10px] text-[#b9ab90]">Best</div>
                  <div className="font-pixel text-sm text-[#7dd3fc]">
                    {hud.lastRunDefeatInfo?.bestScore ?? hud.bestScore}
                  </div>
                </div>
              </div>
              {hud.lastRunDefeatInfo?.bossHpPct !== null && hud.lastRunDefeatInfo?.bossHpPct !== undefined && (
                <div className="text-xs text-[#e879f9] tabular-nums">
                  Elemental Titan HP Remaining: {hud.lastRunDefeatInfo.bossHpPct}%
                </div>
              )}
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  data-start="true"
                  onClick={() => eng?.respawnPlayer()}
                  className="pixel-btn w-full py-2.5 rounded bg-[#d99126] text-[#181216] font-pixel text-xs font-bold border border-[#fff3c4] flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  REVIVE AT SHRINE
                </button>
                <button
                  type="button"
                  onClick={() => eng?.resetAllProgress()}
                  className="pixel-btn w-full py-1.5 rounded bg-[#1f1a16] text-[#cbbda0] text-xs border border-[#5a4631]"
                >
                  New Adventure
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
