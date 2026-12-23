import React, { useEffect, useState } from 'react';
import { Award, Crosshair, RotateCcw, Shield, Sliders, Swords, Trophy, X } from 'lucide-react';
import { DEFAULT_MOBILE_LAYOUT, HEROES, HERO_MAP, MAP_MAP, PORTRAIT_MOBILE_LAYOUT } from '../../shared/constants.ts';
import type {
  ActiveMatchConfig,
  GameSettings,
  HeroId,
  HudSnapshot,
  MatchSummary,
  MobileHudLayout,
  WeaponSlot,
} from '../../shared/types.ts';
import { MobileControls } from './MobileControls.tsx';
import { MobileHudEditor } from './MobileHudEditor.tsx';
import { TacticalMapSvg } from './TacticalMapSvg.tsx';

interface HudOverlayProps {
  hud: HudSnapshot;
  config: ActiveMatchConfig;
  settings: GameSettings;
  onResume: () => void;
  onOpenSettings: () => void;
  onExit: () => void;
  onFinishEarly: () => void;
  onSwitchHero: (heroId: HeroId) => void;
  onSwitchSlot?: (slot: WeaponSlot) => void;
  onToggleScope?: () => void;
  onJump?: () => void;
  onToggleCrouch?: () => void;
  onReload?: () => void;
  onAbility?: (slot: 'Q' | 'E') => void;
  onPause?: () => void;
  onTouchMove?: (x: number, y: number) => void;
  onTouchLook?: (dx: number, dy: number) => void;
  onTouchFire?: (active: boolean) => void;
  onSaveMobileLayout?: (layout: MobileHudLayout) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  config,
  settings,
  onResume,
  onExit,
  onFinishEarly,
  onSwitchHero,
  onSwitchSlot,
  onToggleScope,
  onJump,
  onToggleCrouch,
  onReload,
  onAbility,
  onPause,
  onTouchMove,
  onTouchLook,
  onTouchFire,
  onSaveMobileLayout,
}) => {
  const [editingHud, setEditingHud] = useState(false);
  const [isPortrait, setIsPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth,
  );
  useEffect(() => {
    const check = () => setIsPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);
  const isDefaultLayout =
    !settings.mobileLayout ||
    (Math.abs(settings.mobileLayout.joystick.x - DEFAULT_MOBILE_LAYOUT.joystick.x) < 0.5 &&
      Math.abs(settings.mobileLayout.fire.x - DEFAULT_MOBILE_LAYOUT.fire.x) < 0.5 &&
      Math.abs(settings.mobileLayout.scope.y - DEFAULT_MOBILE_LAYOUT.scope.y) < 0.5);
  const activeMobileLayout = isPortrait && isDefaultLayout
    ? PORTRAIT_MOBILE_LAYOUT
    : settings.mobileLayout || DEFAULT_MOBILE_LAYOUT;
  const hpPct = Math.min(100, Math.max(0, (hud.health / Math.max(1, hud.maxHealth)) * 100));
  const halfW = Math.max(1, (hud.arenaWidth || hud.arenaSize) / 2);
  const halfD = Math.max(1, (hud.arenaDepth || hud.arenaSize) / 2);
  const showScope = hud.adsActive && !hud.paused && hud.respawnTimer <= 0 && hud.activeSlot !== 3;
  const isTouch = hud.isTouchMode;

  const slotCards: Array<{ slot: WeaponSlot; label: string; sub: string; isKnife?: boolean }> = [
    {
      slot: 1,
      label: hud.slotNames[0] || hud.activeWeaponName,
      sub: `${hud.primaryAmmo}/${hud.primaryMaxAmmo}`,
    },
    {
      slot: 2,
      label: hud.slotNames[1] || 'Sidearm',
      sub: `${hud.pistolAmmo}/${hud.pistolMaxAmmo}`,
    },
    {
      slot: 3,
      label: hud.slotNames[2] || 'Plasma Blade',
      sub: '∞',
      isKnife: true,
    },
  ];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none font-sans select-none">
      {/* Zero-blur futuristic Scope / ADS overlay */}
      {showScope && (
        <div
          className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center"
          style={{
            background:
              hud.activeSlot === 1
                ? 'radial-gradient(circle at center, transparent 28%, rgba(3, 7, 18, 0.90) 64%)'
                : 'radial-gradient(circle at center, transparent 42%, rgba(3, 7, 18, 0.58) 80%)',
          }}
        >
          <div
            className={`relative rounded-full border border-sky-400/70 shadow-[0_0_24px_rgba(56,189,248,0.22)] ${
              hud.activeSlot === 1
                ? 'w-[min(76vw,340px)] h-[min(76vw,340px)]'
                : 'w-[min(54vw,190px)] h-[min(54vw,190px)]'
            }`}
          >
            {/* Outer corner arcs */}
            <div className="absolute -inset-2 rounded-full border border-dashed border-sky-300/25" />
            {/* Rangefinder lines */}
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[36%] h-[1px] bg-sky-300/60" />
            <span className="absolute right-0 top-1/2 -translate-y-1/2 w-[36%] h-[1px] bg-sky-300/60" />
            <span className="absolute top-0 left-1/2 -translate-x-1/2 h-[36%] w-[1px] bg-sky-300/60" />
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[36%] w-[1px] bg-sky-300/60" />
            {/* Elevation ticks */}
            <span className="absolute left-1/2 -translate-x-1/2 top-[60%] w-4 h-[1px] bg-sky-200/70" />
            <span className="absolute left-1/2 -translate-x-1/2 top-[66%] w-2.5 h-[1px] bg-sky-200/55" />
            <span className="absolute left-1/2 -translate-x-1/2 top-[72%] w-1.5 h-[1px] bg-sky-200/40" />
            {/* Zoom readout */}
            <div className="absolute bottom-3 right-6 text-[10px] font-mono font-bold tracking-widest text-sky-300/90">
              {hud.activeSlot === 1 ? '2.0X' : '1.3X'}
            </div>
            <div className="absolute bottom-3 left-6 text-[10px] font-mono tracking-wider text-slate-300/80">
              {hud.activeSlot === 1 ? 'OPTIC' : 'ADS'}
            </div>
          </div>
        </div>
      )}

      {/* Subtle damage vignette */}
      {hud.damageFlash > 0.01 && (
        <div
          className="fixed inset-0 border-[8px] sm:border-[10px] border-red-500/80 transition-opacity duration-75"
          style={{ opacity: hud.damageFlash * 0.7 }}
        />
      )}

      {/* Top scoreboard bar — neatly reflowed on portrait vertical mobile */}
      <div
        className={`flex ${isTouch && isPortrait ? 'flex-wrap' : ''} items-start justify-between gap-2 px-3 sm:px-5 pt-[max(0.65rem,env(safe-area-inset-top))] ${
          isTouch ? 'pr-14 sm:pr-16' : ''
        }`}
      >
        <div className="hidden sm:flex items-center gap-3 text-xs text-slate-300 bg-[#070B14]/80 px-3 py-1.5 border border-white/10">
          <span className="font-mono">{MAP_MAP[config.mapId]?.name || config.mapId}</span>
          <span className="text-slate-600">·</span>
          <span className="font-mono">{hud.pingMs} ms</span>
          {settings.showFps && (
            <>
              <span className="text-slate-600">·</span>
              <span className="font-mono">{hud.fps} FPS</span>
            </>
          )}
        </div>

        {/* Compact mobile map/fps pill + minimap */}
        {isTouch && (
          <div className={`flex items-start gap-2 ${isPortrait ? 'order-2 w-full mt-1' : ''}`}>
            <div
              className="relative w-16 sm:w-24 bg-[#070B14]/82 border border-white/20 overflow-hidden shrink-0"
              style={{ aspectRatio: `${halfW} / ${halfD}` }}
            >
              <TacticalMapSvg mapId={config.mapId} compact />
              {hud.minimapEntities.map((ent) => {
                const px = ((ent.x + halfW) / (halfW * 2)) * 100;
                const pz = ((ent.z + halfD) / (halfD * 2)) * 100;
                const color = ent.isPlayer
                  ? 'bg-white ring-1 ring-sky-400'
                  : ent.team === 'blue'
                    ? 'bg-blue-400'
                    : ent.team === 'zombie'
                      ? 'bg-emerald-400'
                      : ent.team === 'target'
                        ? 'bg-sky-300'
                        : 'bg-rose-400';
                return (
                  <div
                    key={ent.id}
                    className={`absolute w-1.5 h-1.5 rounded-full -translate-x-1/2 -translate-y-1/2 ${color}`}
                    style={{ left: `${Math.min(96, Math.max(4, px))}%`, top: `${Math.min(96, Math.max(4, pz))}%` }}
                  />
                );
              })}
            </div>
            <div className="bg-[#070B14]/82 border border-white/15 px-2.5 py-1.5 min-w-[106px]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-display font-bold text-white truncate max-w-[64px]">
                  {hud.activeHeroName}
                </span>
                <span className="font-mono font-bold text-sm text-white leading-none">{hud.health}</span>
              </div>
              <div className="h-1.5 bg-slate-800 overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor: hud.health < 35 ? '#EF4444' : hud.activeHeroColor,
                  }}
                />
              </div>
              {settings.showFps && (
                <div className="text-[8px] font-mono text-slate-400 mt-1">{hud.fps} FPS · {hud.pingMs}ms</div>
              )}
            </div>
          </div>
        )}

        {/* Center Match Score */}
        {config.mode === 'team_battle' ? (
          <div className="flex items-center gap-0 border border-white/15 bg-[#070B14]/85 overflow-hidden">
            <div className="px-2.5 sm:px-4 py-1 sm:py-1.5 bg-[#2B8CFF]/20 border-r border-white/10 text-right">
              <div className="text-[8px] sm:text-[10px] tracking-wider text-blue-300 font-semibold">FORCES</div>
              <div className="text-lg sm:text-2xl leading-none font-display font-bold text-white font-mono">
                {hud.blueScore}
              </div>
            </div>
            <div className="px-2.5 sm:px-4 py-1 sm:py-1.5 text-center min-w-[60px] sm:min-w-[82px]">
              <div className="text-[8px] sm:text-[10px] text-amber-400 font-semibold whitespace-nowrap">
                {hud.overtime ? 'OT' : `TO ${hud.targetScore}`}
              </div>
              <div className="text-sm sm:text-lg font-mono font-bold text-slate-100 leading-tight">
                {formatClock(hud.timeRemainingSec)}
              </div>
            </div>
            <div className="px-2.5 sm:px-4 py-1 sm:py-1.5 bg-[#FF4655]/20 border-l border-white/10 text-left">
              <div className="text-[8px] sm:text-[10px] tracking-wider text-rose-300 font-semibold">RAIDERS</div>
              <div className="text-lg sm:text-2xl leading-none font-display font-bold text-white font-mono">
                {hud.redScore}
              </div>
            </div>
          </div>
        ) : config.mode === 'zombies' ? (
          <div className="flex items-center gap-3 sm:gap-5 border border-emerald-500/30 bg-[#070B14]/85 px-3 sm:px-6 py-1.5 sm:py-2">
            <div>
              <div className="text-[8px] sm:text-[10px] text-emerald-300 font-semibold tracking-wider">WAVE</div>
              <div className="text-lg sm:text-2xl font-display font-bold font-mono text-white leading-none">
                {hud.wave}
              </div>
            </div>
            <div className="h-6 sm:h-7 w-px bg-white/15" />
            <div>
              <div className="text-[8px] sm:text-[10px] text-slate-400 font-semibold tracking-wider">LEFT</div>
              <div className="text-lg sm:text-2xl font-display font-bold font-mono text-emerald-400 leading-none">
                {hud.zombiesRemaining}
              </div>
            </div>
            <div className="h-6 sm:h-7 w-px bg-white/15" />
            <div>
              <div className="text-[8px] sm:text-[10px] text-slate-400 font-semibold tracking-wider">ELIMS</div>
              <div className="text-lg sm:text-2xl font-display font-bold font-mono text-amber-400 leading-none">
                {hud.eliminations}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 sm:gap-5 border border-sky-500/30 bg-[#070B14]/85 px-3 sm:px-6 py-1.5 sm:py-2">
            <div>
              <div className="text-[8px] sm:text-[10px] text-sky-300 font-semibold tracking-wider">TRAINING</div>
              <div className="text-sm sm:text-lg font-display font-bold text-white leading-tight">
                {hud.activeHeroName}
              </div>
            </div>
            <div className="h-6 sm:h-7 w-px bg-white/15" />
            <div>
              <div className="text-[8px] sm:text-[10px] text-slate-400 font-semibold">HITS</div>
              <div className="text-lg sm:text-2xl font-mono font-bold text-amber-400 leading-none">
                {hud.trainingHits}
              </div>
            </div>
          </div>
        )}

        {/* Top-right Kill Feed & KDA */}
        <div className="flex flex-col items-end gap-1 sm:gap-1.5 min-w-[90px] sm:min-w-[220px]">
          <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-slate-300 bg-[#070B14]/80 px-2 sm:px-3 py-1 sm:py-1.5 border border-white/10">
            <span className="font-mono">E {hud.eliminations}</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono">D {hud.deaths}</span>
            <span className="hidden sm:inline text-slate-600">·</span>
            <span className="hidden sm:inline font-mono">A {hud.assists}</span>
          </div>
          {hud.killFeed.slice(0, isTouch ? 2 : 4).map((k) => (
            <div
              key={k.id}
              className="text-[10px] sm:text-xs px-2 sm:px-2.5 py-0.5 sm:py-1 bg-[#070B14]/82 border border-white/10 flex items-center gap-1.5"
            >
              <span className={k.killerTeam === 'blue' ? 'text-blue-400 font-semibold' : 'text-rose-400 font-semibold'}>
                {k.killer}
              </span>
              <span className="text-slate-500">→</span>
              <span className={k.victimTeam === 'blue' ? 'text-blue-300' : 'text-rose-300'}>
                {k.victim}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Boss Bar in Zombies */}
      {hud.bossActive && (
        <div className="mx-auto mt-2 w-[320px] sm:w-[380px] max-w-[82vw] bg-[#070B14]/85 border border-rose-500/40 px-3 py-1.5">
          <div className="flex justify-between text-[10px] sm:text-xs font-semibold mb-1">
            <span className="text-rose-400 tracking-wide">{hud.bossName}</span>
            <span className="font-mono text-white">
              {hud.bossHealth} / {hud.bossMaxHealth}
            </span>
          </div>
          <div className="h-1.5 sm:h-2 bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-rose-500 transition-all duration-100"
              style={{ width: `${Math.min(100, (hud.bossHealth / Math.max(1, hud.bossMaxHealth)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Center Crosshair + Hitmarker */}
      {!hud.paused && hud.respawnTimer <= 0 && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center z-15">
          <div className="relative w-8 h-8 flex items-center justify-center">
            {hud.activeSlot === 3 ? (
              <div className="w-5 h-5 border border-emerald-400/80 rotate-45 flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
              </div>
            ) : settings.crosshairStyle === 'dot' || showScope ? (
              <div
                className="w-1.5 h-1.5 rounded-full shadow-[0_0_8px_rgba(56,189,248,0.8)]"
                style={{ backgroundColor: showScope ? '#38BDF8' : settings.crosshairColor }}
              />
            ) : (
              (() => {
                const gap = Math.round(Math.min(18, Math.max(2, hud.crosshairSpread ?? 6)));
                return (
                  <>
                    <span
                      className="absolute w-[2px] h-2.5 left-1/2 -translate-x-1/2 transition-transform duration-75"
                      style={{
                        backgroundColor: settings.crosshairColor,
                        bottom: `calc(50% + ${gap}px)`,
                      }}
                    />
                    <span
                      className="absolute w-[2px] h-2.5 left-1/2 -translate-x-1/2 transition-transform duration-75"
                      style={{
                        backgroundColor: settings.crosshairColor,
                        top: `calc(50% + ${gap}px)`,
                      }}
                    />
                    <span
                      className="absolute h-[2px] w-2.5 top-1/2 -translate-y-1/2 transition-transform duration-75"
                      style={{
                        backgroundColor: settings.crosshairColor,
                        right: `calc(50% + ${gap}px)`,
                      }}
                    />
                    <span
                      className="absolute h-[2px] w-2.5 top-1/2 -translate-y-1/2 transition-transform duration-75"
                      style={{
                        backgroundColor: settings.crosshairColor,
                        left: `calc(50% + ${gap}px)`,
                      }}
                    />
                    <span
                      className="w-1 h-1 rounded-full"
                      style={{ backgroundColor: settings.crosshairColor }}
                    />
                  </>
                );
              })()
            )}
            {hud.hitMarker && (
              <div
                className={`ld-hitmarker absolute inset-0 flex items-center justify-center ${
                  hud.hitMarker === 'elim' ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                <Crosshair className="w-6 h-6 rotate-45" strokeWidth={2.5} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Respawn overlay */}
      {hud.respawnTimer > 0 && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/35">
          <div className="bg-[#070B14]/90 border border-white/15 px-8 py-5 text-center">
            <div className="text-xs tracking-wider text-rose-400 font-semibold">ELIMINATED</div>
            <div className="text-4xl font-display font-bold font-mono text-white mt-1">
              {hud.respawnTimer.toFixed(1)}s
            </div>
            <div className="text-xs text-slate-400 mt-1">Redeploying to squad zone</div>
          </div>
        </div>
      )}

      {/* Mobile Touch Controls Layer (iOS & Android + forced On mode) */}
      {isTouch && !hud.paused && !editingHud && hud.respawnTimer <= 0 && (
        <MobileControls
          activeSlot={hud.activeSlot}
          adsActive={hud.adsActive}
          crouching={hud.crouching}
          reloading={hud.reloading}
          reloadProgress={hud.reloadProgress}
          qCooldown={hud.qCooldown}
          eCooldown={hud.eCooldown}
          abilities={hud.abilities}
          heroColor={hud.activeHeroColor}
          layout={settings.mobileLayout}
          onMove={(x, y) => onTouchMove?.(x, y)}
          onLook={(dx, dy) => onTouchLook?.(dx, dy)}
          onFire={(active) => onTouchFire?.(active)}
          onToggleScope={() => onToggleScope?.()}
          onJump={() => onJump?.()}
          onToggleCrouch={() => onToggleCrouch?.()}
          onReload={() => onReload?.()}
          onAbility={(slot) => onAbility?.(slot)}
          onPause={() => onPause?.()}
        />
      )}

      {/* Prominent Bottom Center 1 / 2 / 3 Weapon Switch Dock (Mobile + Desktop) */}
      {!hud.paused && !editingHud && hud.respawnTimer <= 0 && (
        <div
          className={
            isTouch
              ? 'fixed z-30 flex flex-col items-center gap-1.5 pointer-events-none'
              : 'fixed bottom-[max(0.6rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 pointer-events-none'
          }
          style={
            isTouch
              ? {
                  left: `${activeMobileLayout.weapons.x}%`,
                  top: `${activeMobileLayout.weapons.y}%`,
                  transform: `translate(-50%, -50%) scale(${activeMobileLayout.weapons.scale})`,
                }
              : undefined
          }
        >
          {!isTouch && !hud.pointerLocked && (
            <div className="bg-[#070B14]/82 border border-sky-400/35 px-3.5 py-1 text-[11px] text-slate-200 whitespace-nowrap">
              Click arena to aim · WASD move · 1/2/3 weapons · RMB scope · Ctrl crouch · ESC menu
            </div>
          )}
          <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto touch-none">
            {slotCards.map((item) => {
              const active = hud.activeSlot === item.slot;
              const accent = item.isKnife ? '#34D399' : hud.activeHeroColor;
              return (
                <button
                  key={item.slot}
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSwitchSlot?.(item.slot);
                  }}
                  aria-label={`Weapon ${item.slot}: ${item.label}`}
                  className={`relative flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 border transition-all cursor-pointer active:scale-95 ${
                    active
                      ? 'bg-[#0C172B]/92 text-white -translate-y-0.5'
                      : 'bg-[#070B14]/75 border-white/15 text-slate-300 hover:border-white/35'
                  }`}
                  style={
                    active
                      ? {
                          borderColor: accent,
                          boxShadow: `0 0 16px ${accent}55`,
                        }
                      : undefined
                  }
                >
                  <span
                    className="w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center font-mono font-bold text-xs sm:text-sm border"
                    style={{
                      borderColor: active ? accent : 'rgba(255,255,255,0.2)',
                      backgroundColor: active ? `${accent}28` : 'rgba(15,23,42,0.7)',
                      color: active ? '#FFFFFF' : '#CBD5E1',
                    }}
                  >
                    {item.slot}
                  </span>
                  <div className="text-left leading-none">
                    <div className="text-[9px] sm:text-[10px] font-display font-bold tracking-wide truncate max-w-[64px] sm:max-w-[92px] flex items-center gap-1">
                      {item.isKnife && <Swords className="w-2.5 h-2.5 text-emerald-300 shrink-0" />}
                      <span className="truncate">{item.label}</span>
                    </div>
                    <div className="text-[9px] sm:text-[10px] font-mono text-slate-400 mt-0.5">
                      {item.sub}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Desktop Bottom HUD Bar (hidden on touch mode where joystick/action buttons sit) */}
      {!isTouch && (
        <div className="fixed bottom-4 left-0 right-0 flex items-end justify-between px-5">
          {/* Bottom Left: Minimap + Health */}
          <div className="flex items-end gap-4">
            <div
              className="relative w-32 bg-[#070B14]/88 border border-white/20 overflow-hidden"
              style={{ aspectRatio: `${halfW} / ${halfD}` }}
            >
              <TacticalMapSvg mapId={config.mapId} compact />
              {hud.minimapEntities.map((ent) => {
                const px = ((ent.x + halfW) / (halfW * 2)) * 100;
                const pz = ((ent.z + halfD) / (halfD * 2)) * 100;
                const color = ent.isPlayer
                  ? 'bg-white ring-2 ring-sky-400'
                  : ent.team === 'blue'
                    ? 'bg-blue-400'
                    : ent.team === 'zombie'
                      ? 'bg-emerald-400'
                      : ent.team === 'target'
                        ? 'bg-sky-300'
                        : 'bg-rose-400';
                return (
                  <div
                    key={ent.id}
                    className={`absolute w-2 h-2 rounded-full -translate-x-1/2 -translate-y-1/2 ${color}`}
                    style={{ left: `${Math.min(96, Math.max(4, px))}%`, top: `${Math.min(96, Math.max(4, pz))}%` }}
                  />
                );
              })}
              <span className="absolute bottom-0.5 left-1 text-[8px] text-white/80 font-mono font-semibold tracking-wider drop-shadow">
                {Math.round(halfW * 2)}×{Math.round(halfD * 2)}m
              </span>
            </div>

            <div className="bg-[#070B14]/85 border border-white/15 px-4 py-3 min-w-[205px]">
              <div className="flex items-baseline justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Shield className="w-4 h-4" style={{ color: hud.activeHeroColor }} />
                  <span className="font-display font-bold text-white text-sm tracking-wide">
                    {hud.activeHeroName}
                  </span>
                </div>
                <span className="font-mono font-bold text-xl text-white leading-none">
                  {hud.health}
                </span>
              </div>
              <div className="h-2.5 bg-slate-800 overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor: hud.health < 35 ? '#EF4444' : hud.activeHeroColor,
                  }}
                />
              </div>
              {hud.crouching && (
                <div className="text-[9px] font-mono text-amber-300 tracking-widest mt-1">CROUCHING</div>
              )}
            </div>
          </div>

          {/* Bottom Right: Abilities + Weapon Ammo */}
          <div className="flex items-end gap-3">
            <div className="flex items-center gap-2">
              {hud.abilities.map((ab, i) => {
                const cd = i === 0 ? hud.qCooldown : hud.eCooldown;
                const ready = cd <= 0.05;
                return (
                  <div
                    key={ab.key}
                    className={`w-16 h-16 border flex flex-col items-center justify-center bg-[#070B14]/85 ${
                      ready ? 'border-sky-400/60 text-white' : 'border-white/10 text-slate-400'
                    }`}
                  >
                    <span className="text-[10px] font-mono text-amber-400 font-semibold">{ab.key}</span>
                    <span className="text-xs font-mono font-bold mt-0.5">
                      {ready ? 'READY' : `${cd.toFixed(1)}s`}
                    </span>
                    <span className="text-[9px] text-slate-400 truncate max-w-[56px]">{ab.name}</span>
                  </div>
                );
              })}
            </div>

            <div className="bg-[#070B14]/85 border border-white/15 px-4 py-3 min-w-[165px] text-right">
              <div className="text-[10px] text-slate-400 font-semibold truncate max-w-[160px]">
                {hud.activeWeaponName}
              </div>
              {hud.activeSlot === 3 ? (
                <div className="font-mono font-bold text-xl text-emerald-300 leading-tight mt-0.5">
                  MELEE ∞
                </div>
              ) : hud.reloading ? (
                <div className="mt-1">
                  <div className="text-xs font-mono text-amber-400 font-semibold">RECHARGING</div>
                  <div className="h-1.5 bg-slate-800 mt-1 overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="font-mono font-bold text-2xl text-white leading-tight">
                  {hud.ammo}
                  <span className="text-sm text-slate-400 font-normal"> / {hud.maxAmmo}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Training quick hero switcher inside pause */}
      {hud.paused && (
        <div className="fixed inset-0 z-30 bg-[#070B14]/75 flex items-center justify-center pointer-events-auto">
          <div className="w-[460px] max-w-[92vw] bg-[#0B1222] border border-white/15 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-2xl font-display font-bold text-white tracking-wide">PAUSED</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {MAP_MAP[config.mapId]?.name} · {config.mode.replace('_', ' ')}
                </p>
              </div>
              <button
                onClick={onResume}
                className="p-2 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Resume"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {config.mode === 'training' && (
              <div className="mb-5">
                <div className="text-xs text-slate-400 font-semibold mb-2">Switch Hero</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {HEROES.map((h) => (
                    <button
                      key={h.id}
                      onClick={() => onSwitchHero(h.id)}
                      className={`px-2 py-1.5 text-xs font-display font-semibold border cursor-pointer transition-colors ${
                        hud.activeHeroName === h.name
                          ? 'bg-sky-500/25 border-sky-400 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      {h.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                onClick={onResume}
                className="w-full py-2.5 bg-[#2B8CFF] hover:bg-sky-500 text-white font-display font-semibold tracking-wider text-sm cursor-pointer transition-colors"
              >
                RESUME MATCH
              </button>
              <button
                onClick={() => setEditingHud(true)}
                className="w-full py-2.5 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/50 text-sky-200 font-display font-semibold tracking-wider text-sm cursor-pointer transition-colors flex items-center justify-center gap-2"
              >
                <Sliders className="w-4 h-4" />
                CUSTOMIZE BUTTONS
              </button>
              <button
                onClick={onFinishEarly}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 font-display font-semibold tracking-wider text-sm cursor-pointer transition-colors"
              >
                {config.mode === 'training' ? 'FINISH & COLLECT REWARD' : 'END MATCH & VIEW RESULTS'}
              </button>
              <button
                onClick={onExit}
                className="w-full py-2.5 bg-transparent hover:bg-rose-500/15 border border-rose-500/40 text-rose-300 font-display font-semibold tracking-wider text-sm cursor-pointer transition-colors"
              >
                EXIT TO MAIN MENU
              </button>
            </div>
          </div>
        </div>
      )}

      {editingHud && (
        <div className="pointer-events-auto">
          <MobileHudEditor
            layout={settings.mobileLayout || DEFAULT_MOBILE_LAYOUT}
            heroColor={hud.activeHeroColor}
            onSave={(next) => {
              onSaveMobileLayout?.(next);
              setEditingHud(false);
            }}
            onCancel={() => setEditingHud(false)}
          />
        </div>
      )}
    </div>
  );
};

interface ResultsModalProps {
  summary: MatchSummary;
  localTeam: 'blue' | 'red';
  onPlayAgain: () => void;
  onReturnMenu: () => void;
}

export const ResultsOverlay: React.FC<ResultsModalProps> = ({
  summary,
  localTeam,
  onPlayAgain,
  onReturnMenu,
}) => {
  const isVictory = summary.winner === localTeam;
  const isSurvival = summary.mode === 'zombies';

  return (
    <div className="fixed inset-0 z-40 bg-[#070B14]/92 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#0C1426] border border-white/15 p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="text-xs font-semibold tracking-wider text-slate-400">
              {MAP_MAP[summary.mapId]?.name} · {summary.mode.replace('_', ' ').toUpperCase()}
            </div>
            <h2
              className={`text-4xl font-display font-bold mt-1 ${
                isSurvival
                  ? 'text-emerald-400'
                  : isVictory
                    ? 'text-[#2B8CFF]'
                    : 'text-[#FF4655]'
              }`}
            >
              {isSurvival
                ? `SURVIVED TO WAVE ${summary.waveReached || 1}`
                : summary.mode === 'training'
                  ? 'TRAINING COMPLETE'
                  : isVictory
                    ? 'FORCES VICTORY'
                    : 'RAIDERS VICTORY'}
            </h2>
          </div>

          {summary.mode === 'team_battle' && (
            <div className="flex items-center gap-4 font-mono">
              <div className="text-right">
                <div className="text-[10px] text-blue-400">FORCES</div>
                <div className="text-3xl font-bold text-white">{summary.blueScore}</div>
              </div>
              <span className="text-slate-600 text-xl">—</span>
              <div className="text-left">
                <div className="text-[10px] text-rose-400">RAIDERS</div>
                <div className="text-3xl font-bold text-white">{summary.redScore}</div>
              </div>
            </div>
          )}
        </div>

        {/* MVP & Reward Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-5">
          <div className="bg-amber-500/10 border border-amber-500/35 p-4 flex items-center gap-3">
            <Trophy className="w-8 h-8 text-amber-400 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-amber-300">MATCH MVP</div>
              <div className="text-xl font-display font-bold text-white">{summary.mvpName}</div>
            </div>
          </div>

          <div className="bg-slate-900/70 border border-white/10 p-4 flex items-center gap-3">
            <Award className="w-7 h-7 text-sky-400 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-slate-400">XP EARNED</div>
              <div className="text-2xl font-mono font-bold text-sky-400">
                +{summary.xpEarned} XP
                {summary.leveledUp && (
                  <span className="text-xs text-amber-300 ml-2">LVL {summary.newLevel}!</span>
                )}
              </div>
            </div>
          </div>

          <div className="bg-slate-900/70 border border-white/10 p-4 flex items-center gap-3">
            <RotateCcw className="w-7 h-7 text-amber-400 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-slate-400">DISTRICT COINS</div>
              <div className="text-2xl font-mono font-bold text-amber-400">
                +{summary.coinsEarned}
              </div>
            </div>
          </div>
        </div>

        {/* Combatants Table */}
        <div className="overflow-x-auto border border-white/10">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-900 text-xs text-slate-400 border-b border-white/10">
                <th className="py-2.5 px-3 text-left font-semibold">Player</th>
                <th className="py-2.5 px-3 text-left font-semibold">Hero</th>
                <th className="py-2.5 px-3 text-right font-semibold">Elims</th>
                <th className="py-2.5 px-3 text-right font-semibold">Deaths</th>
                <th className="py-2.5 px-3 text-right font-semibold">Assists</th>
                <th className="py-2.5 px-3 text-right font-semibold">Damage</th>
              </tr>
            </thead>
            <tbody>
              {summary.combatants.map((c) => (
                <tr
                  key={c.id}
                  className={`border-b border-white/5 ${
                    c.isLocal ? 'bg-sky-500/10' : 'bg-transparent'
                  }`}
                >
                  <td className="py-2 px-3 font-medium">
                    <span className={c.team === 'blue' ? 'text-blue-400' : 'text-rose-400'}>
                      {c.name}
                    </span>
                    {c.isMvp && (
                      <span className="ml-2 text-xs text-amber-400 font-semibold">MVP</span>
                    )}
                    {c.isBot && <span className="ml-2 text-xs text-slate-500">Bot</span>}
                  </td>
                  <td className="py-2 px-3 text-slate-300">{HERO_MAP[c.heroId]?.name || c.heroId}</td>
                  <td className="py-2 px-3 text-right font-mono text-white">{c.eliminations}</td>
                  <td className="py-2 px-3 text-right font-mono text-slate-300">{c.deaths}</td>
                  <td className="py-2 px-3 text-right font-mono text-slate-300">{c.assists}</td>
                  <td className="py-2 px-3 text-right font-mono text-slate-300">{c.damage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(summary.missionUpdates.length > 0 || summary.newAchievements.length > 0) && (
          <div className="mt-4 text-xs text-emerald-300 flex flex-wrap gap-3">
            {summary.newAchievements.map((a) => (
              <span key={a}>Achievement unlocked: {a}</span>
            ))}
            {summary.missionUpdates.map((m) => (
              <span key={m} className="text-sky-300">
                {m}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 mt-6">
          <button
            onClick={onReturnMenu}
            className="px-5 py-2.5 border border-white/15 text-slate-200 hover:bg-white/5 font-display font-semibold text-sm tracking-wider cursor-pointer transition-colors"
          >
            RETURN TO MENU
          </button>
          <button
            onClick={onPlayAgain}
            className="px-6 py-2.5 bg-[#2B8CFF] hover:bg-sky-500 text-white font-display font-semibold text-sm tracking-wider cursor-pointer transition-colors"
          >
            PLAY AGAIN
          </button>
        </div>
      </div>
    </div>
  );
};
