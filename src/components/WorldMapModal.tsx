import { useState } from 'react';
import { Compass, Lock, MapPin, Navigation, X, ZoomIn, ZoomOut } from 'lucide-react';
import { CHUNK_TILES, REGION_LIST, WORLD_COLS, WORLD_ROWS, WORLD_TILE_SIZE } from '../game/content';
import type { BiomeId, HudSnapshot } from '../game/types';

interface WorldMapModalProps {
  open: boolean;
  hud: HudSnapshot;
  onClose: () => void;
  onFastTravel: (region: BiomeId) => void;
}

export function WorldMapModal({ open, hud, onClose, onFastTravel }: WorldMapModalProps) {
  const [zoom, setZoom] = useState(1);

  if (!open) return null;

  const fogSet = new Set(hud.fogChunks);
  const pxPct = Math.max(0, Math.min(100, (hud.playerX / (WORLD_COLS * WORLD_TILE_SIZE)) * 100));
  const pyPct = Math.max(0, Math.min(100, (hud.playerY / (WORLD_ROWS * WORLD_TILE_SIZE)) * 100));
  const qxPct = Math.max(0, Math.min(100, (hud.quest.targetX / (WORLD_COLS * WORLD_TILE_SIZE)) * 100));
  const qyPct = Math.max(0, Math.min(100, (hud.quest.targetY / (WORLD_ROWS * WORLD_TILE_SIZE)) * 100));

  const chunkCols = Math.ceil(WORLD_COLS / CHUNK_TILES);
  const chunkRows = Math.ceil(WORLD_ROWS / CHUNK_TILES);

  // Ordered visually row by row: (0..2, 0..2)
  const ordered = [...REGION_LIST].sort((a, b) => a.gridY - b.gridY || a.gridX - b.gridX);

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-black/60">
      <div
        role="dialog"
        aria-label="Kingdom of Aetheria World Map"
        className="pixel-panel w-full max-w-[640px] max-h-[92%] flex flex-col rounded-lg overflow-hidden text-[#f4efe2]"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#1a1612] border-b border-[#6e5639]">
          <div className="flex items-center gap-2 font-pixel text-xs text-[#f5c15d]">
            <Compass className="w-4 h-4" />
            <span>Aetheria World Map · 9 Regions</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Zoom out map"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
              className="w-7 h-7 rounded bg-[#2a231c] border border-[#6e5639] flex items-center justify-center hover:bg-[#3a3026]"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-pixel text-[10px] text-[#cbbda0] w-8 text-center tabular-nums">
              {zoom}x
            </span>
            <button
              type="button"
              aria-label="Zoom in map"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.5).toFixed(1))))}
              className="w-7 h-7 rounded bg-[#2a231c] border border-[#6e5639] flex items-center justify-center hover:bg-[#3a3026]"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Close world map"
              onClick={onClose}
              className="w-7 h-7 rounded flex items-center justify-center hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-2.5 sm:p-3 overflow-auto flex-1 space-y-2.5">
          <div className="overflow-auto rounded border-2 border-[#7f6443] bg-[#14110f]">
            <div
              className="relative grid grid-cols-3 grid-rows-3 gap-0.5 transition-all"
              style={{ width: `${zoom * 100}%`, minHeight: `${Math.round(210 * zoom)}px` }}
            >
              {ordered.map((reg) => {
                const unlocked = hud.unlockedRegions.includes(reg.id) || hud.discoveredWaypoints.includes(reg.id) || reg.id === 'village';
                const isHere = hud.biome === reg.id && !hud.inDungeon;
                const bossDead = reg.bossKind ? hud.defeatedBosses.includes(reg.bossKind) : false;

                return (
                  <button
                    key={reg.id}
                    type="button"
                    onClick={() => {
                      if (unlocked) {
                        onFastTravel(reg.id);
                        onClose();
                      }
                    }}
                    disabled={!unlocked}
                    className={`relative p-2 flex flex-col justify-between text-left border transition-all ${
                      isHere
                        ? 'border-[#fff3c4] ring-1 ring-[#f5c15d]'
                        : unlocked
                          ? 'border-black/40 hover:brightness-110'
                          : 'border-black/70 opacity-65 cursor-not-allowed'
                    }`}
                    style={{ backgroundColor: reg.mapColor }}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="font-pixel text-[9px] sm:text-[10px] text-white hud-text-shadow leading-tight">
                        {reg.name}
                      </span>
                      {!unlocked ? (
                        <Lock className="w-3 h-3 text-[#fca5a5] shrink-0" />
                      ) : isHere ? (
                        <MapPin className="w-3.5 h-3.5 text-[#fff3c4] shrink-0" />
                      ) : (
                        <Navigation className="w-3 h-3 text-[#bae6fd] shrink-0" />
                      )}
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <div className="text-[9px] font-semibold text-[#fef9c3] hud-text-shadow tabular-nums">
                        Lv.{reg.levelRange[0]}–{reg.levelRange[1]}
                      </div>
                      {reg.bossName && (
                        <div className="text-[8.5px] font-medium hud-text-shadow truncate" style={{ color: bossDead ? '#86efac' : '#f5d0fe' }}>
                          {bossDead ? `✓ ${reg.bossName}` : reg.bossName}
                        </div>
                      )}
                      {unlocked && (
                        <div className="text-[8px] font-pixel text-[#e0f2fe] hud-text-shadow">
                          {isHere ? 'YOU ARE HERE' : 'TAP TO TRAVEL'}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}

              {/* Lightweight Fog-of-War overlay per chunk */}
              <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${chunkCols}, 1fr)`, gridTemplateRows: `repeat(${chunkRows}, 1fr)` }}>
                {Array.from({ length: chunkCols * chunkRows }).map((_, idx) => {
                  const cx = idx % chunkCols;
                  const cy = Math.floor(idx / chunkCols);
                  const explored = fogSet.has(`${cx},${cy}`);
                  return (
                    <div
                      key={idx}
                      style={{ backgroundColor: explored ? 'transparent' : 'rgba(10, 12, 20, 0.34)' }}
                    />
                  );
                })}
              </div>

              {/* Quest Objective Pin */}
              <div
                className="pointer-events-none absolute w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f5c15d] border-2 border-[#181216] ring-2 ring-[#f5c15d]/55 shadow"
                style={{ left: `${qxPct}%`, top: `${qyPct}%` }}
                title="Active Quest"
              />

              {/* Player Marker */}
              <div
                className="pointer-events-none absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white border-2 border-[#181216] ring-2 ring-white/50 shadow-md"
                style={{ left: `${pxPct}%`, top: `${pyPct}%` }}
                title="Hero"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#cbbda0]">
            <span className="flex items-center gap-3">
              <span>Tap any unlocked region to Fast Travel.</span>
              <span className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-white inline-block border border-black" /> You</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#f5c15d] inline-block border border-black" /> Quest</span>
              </span>
            </span>
            <span className="font-pixel text-[#f5c15d] tabular-nums">
              {hud.fogChunks.length}/{chunkCols * chunkRows} Explored · {hud.bossRelics.length}/8 Relics
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
