import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUp,
  Crosshair,
  Eye,
  Pause,
  RotateCw,
  Swords,
} from 'lucide-react';
import { DEFAULT_MOBILE_LAYOUT, PORTRAIT_MOBILE_LAYOUT } from '../../shared/constants.ts';
import type { HeroAbility, MobileHudLayout, WeaponSlot } from '../../shared/types.ts';

interface MobileControlsProps {
  activeSlot: WeaponSlot;
  adsActive: boolean;
  crouching: boolean;
  reloading: boolean;
  reloadProgress: number;
  qCooldown: number;
  eCooldown: number;
  abilities: [HeroAbility, HeroAbility];
  heroColor: string;
  layout?: MobileHudLayout;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onFire: (active: boolean) => void;
  onToggleScope: () => void;
  onJump: () => void;
  onToggleCrouch: () => void;
  onReload: () => void;
  onAbility: (slot: 'Q' | 'E') => void;
  onPause: () => void;
}

const JOY_RADIUS = 50;

export const MobileControls: React.FC<MobileControlsProps> = ({
  activeSlot,
  adsActive,
  crouching,
  reloading,
  reloadProgress,
  qCooldown,
  eCooldown,
  abilities,
  heroColor,
  layout,
  onMove,
  onLook,
  onFire,
  onToggleScope,
  onJump,
  onToggleCrouch,
  onReload,
  onAbility,
  onPause,
}) => {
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
    !layout ||
    (Math.abs(layout.joystick.x - DEFAULT_MOBILE_LAYOUT.joystick.x) < 0.5 &&
      Math.abs(layout.fire.x - DEFAULT_MOBILE_LAYOUT.fire.x) < 0.5 &&
      Math.abs(layout.scope.y - DEFAULT_MOBILE_LAYOUT.scope.y) < 0.5);
  const lay = isPortrait && isDefaultLayout ? PORTRAIT_MOBILE_LAYOUT : layout || DEFAULT_MOBILE_LAYOUT;
  // Joystick pointer state
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyScaleRef = useRef(1);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number; active: boolean; sprinting: boolean }>({
    x: 0,
    y: 0,
    active: false,
    sprinting: false,
  });

  // Right-side look pad pointer state
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Fire button visual active state
  const firePointerId = useRef<number | null>(null);
  const [firing, setFiring] = useState(false);

  const isKnife = activeSlot === 3;

  const posStyle = (id: keyof MobileHudLayout): React.CSSProperties => {
    const p = lay[id] || (isPortrait ? PORTRAIT_MOBILE_LAYOUT[id] : DEFAULT_MOBILE_LAYOUT[id]);
    const safeX = Math.min(93, Math.max(7, p.x));
    const safeY = Math.min(94, Math.max(6, p.y));
    return {
      left: `${safeX}%`,
      top: `${safeY}%`,
      transform: `translate(-50%, -50%) scale(${p.scale})`,
    };
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    joyScaleRef.current = Math.max(0.5, (lay.joystick || DEFAULT_MOBILE_LAYOUT.joystick).scale);
    joyPointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    updateJoystick(e.clientX, e.clientY);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const sc = joyScaleRef.current;
    const dx = (clientX - joyCenter.current.x) / sc;
    const dy = (clientY - joyCenter.current.y) / sc;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(JOY_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    const normX = kx / JOY_RADIUS;
    const normY = -ky / JOY_RADIUS; // forward = +1
    const mag = Math.min(1, dist / JOY_RADIUS);
    setJoyKnob({ x: kx, y: ky, active: true, sprinting: mag > 0.8 && normY > 0.35 });
    onMove(normX, normY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setJoyKnob({ x: 0, y: 0, active: false, sprinting: false });
    onMove(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLook(dx, dy);
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (firePointerId.current !== null) return;
    firePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setFiring(true);
    onFire(true);
  };

  const handleFireEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    firePointerId.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setFiring(false);
    onFire(false);
  };

  const qReady = qCooldown <= 0.05;
  const eReady = eCooldown <= 0.05;

  return (
    <div className="fixed inset-0 z-25 pointer-events-none select-none touch-none">
      {/* Right-half multitouch camera drag pad (behind buttons) */}
      <div
        className="fixed top-0 bottom-0 right-0 w-[54%] pointer-events-auto touch-none"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
      />

      {/* Customizable Pause button */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          onPause();
        }}
        aria-label="Pause"
        style={posStyle('pause')}
        className="fixed pointer-events-auto touch-none w-10 h-10 rounded-full bg-[#070B14]/75 border border-white/25 text-white flex items-center justify-center active:border-sky-400"
      >
        <Pause className="w-4 h-4" />
      </button>

      {/* Customizable Virtual Analog Joystick */}
      <div
        className="fixed pointer-events-auto touch-none"
        style={posStyle('joystick')}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
      >
        <div
          className={`relative w-32 h-32 rounded-full border-2 flex items-center justify-center transition-colors ${
            joyKnob.sprinting
              ? 'border-amber-400/90 bg-[#070B14]/45 shadow-[0_0_22px_rgba(251,191,36,0.35)]'
              : joyKnob.active
                ? 'border-sky-400/80 bg-[#070B14]/45 shadow-[0_0_18px_rgba(56,189,248,0.28)]'
                : 'border-white/25 bg-[#070B14]/38'
          }`}
        >
          {/* Inner tactical ring */}
          <div className="absolute inset-3 rounded-full border border-dashed border-white/15 pointer-events-none" />
          {/* Cardinal ticks */}
          <span className="absolute top-1.5 w-1 h-2 bg-white/40 pointer-events-none" />
          <span className="absolute bottom-1.5 w-1 h-2 bg-white/40 pointer-events-none" />
          <span className="absolute left-1.5 h-1 w-2 bg-white/40 pointer-events-none" />
          <span className="absolute right-1.5 h-1 w-2 bg-white/40 pointer-events-none" />
          {joyKnob.sprinting && (
            <span className="absolute -top-5 text-[9px] font-mono font-bold tracking-widest text-amber-300">
              SPRINT
            </span>
          )}
          {/* Floating thumb knob */}
          <div
            className="w-12 h-12 rounded-full border-2 flex items-center justify-center pointer-events-none"
            style={{
              transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              backgroundColor: joyKnob.active ? 'rgba(15, 23, 42, 0.92)' : 'rgba(15, 23, 42, 0.72)',
              borderColor: joyKnob.sprinting ? '#FBBF24' : heroColor,
              boxShadow: joyKnob.active ? `0 0 14px ${joyKnob.sprinting ? '#FBBF24' : heroColor}88` : 'none',
            }}
          >
            <div
              className="w-3.5 h-3.5 rounded-full"
              style={{ backgroundColor: joyKnob.sprinting ? '#FBBF24' : heroColor }}
            />
          </div>
        </div>
      </div>

      {/* Customizable Ability Q */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          onAbility('Q');
        }}
        aria-label={abilities[0].name}
        style={posStyle('abilityQ')}
        className={`fixed pointer-events-auto touch-none w-11 h-11 rounded-full border flex flex-col items-center justify-center ${
          qReady
            ? 'bg-[#070B14]/78 border-sky-400/80 text-white shadow-[0_0_12px_rgba(56,189,248,0.28)]'
            : 'bg-[#070B14]/55 border-white/15 text-slate-400'
        }`}
      >
        <span className="text-[10px] font-mono font-bold text-amber-300 leading-none">Q</span>
        <span className="text-[9px] font-mono leading-none mt-0.5">
          {qReady ? 'GO' : `${qCooldown.toFixed(0)}s`}
        </span>
      </button>

      {/* Customizable Ability E */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          onAbility('E');
        }}
        aria-label={abilities[1].name}
        style={posStyle('abilityE')}
        className={`fixed pointer-events-auto touch-none w-11 h-11 rounded-full border flex flex-col items-center justify-center ${
          eReady
            ? 'bg-[#070B14]/78 border-sky-400/80 text-white shadow-[0_0_12px_rgba(56,189,248,0.28)]'
            : 'bg-[#070B14]/55 border-white/15 text-slate-400'
        }`}
      >
        <span className="text-[10px] font-mono font-bold text-amber-300 leading-none">E</span>
        <span className="text-[9px] font-mono leading-none mt-0.5">
          {eReady ? 'GO' : `${eCooldown.toFixed(0)}s`}
        </span>
      </button>

      {/* Customizable SCOPE (ADS) Toggle */}
      <button
        type="button"
        disabled={isKnife}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (!isKnife) onToggleScope();
        }}
        aria-label="Scope"
        style={posStyle('scope')}
        className={`fixed pointer-events-auto touch-none w-13 h-13 rounded-full border-2 flex flex-col items-center justify-center transition-colors ${
          isKnife
            ? 'bg-[#070B14]/35 border-white/10 text-slate-600'
            : adsActive
              ? 'bg-sky-500/35 border-sky-300 text-white shadow-[0_0_18px_rgba(56,189,248,0.45)]'
              : 'bg-[#070B14]/72 border-white/30 text-slate-200'
        }`}
      >
        <Eye className="w-5 h-5" />
        <span className="text-[8px] font-mono font-bold tracking-wider mt-0.5">SCOPE</span>
      </button>

      {/* Customizable RELOAD Button */}
      <button
        type="button"
        disabled={isKnife}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (!isKnife) onReload();
        }}
        aria-label="Reload"
        style={posStyle('reload')}
        className={`fixed pointer-events-auto touch-none w-12 h-12 rounded-full border flex flex-col items-center justify-center overflow-hidden ${
          isKnife
            ? 'bg-[#070B14]/35 border-white/10 text-slate-600'
            : reloading
              ? 'bg-[#070B14]/82 border-amber-400 text-amber-300'
              : 'bg-[#070B14]/72 border-white/30 text-white'
        }`}
      >
        {reloading && (
          <div
            className="absolute bottom-0 left-0 right-0 bg-amber-400/25 pointer-events-none"
            style={{ height: `${Math.round(reloadProgress * 100)}%` }}
          />
        )}
        <RotateCw className={`w-4 h-4 relative z-10 ${reloading ? 'animate-spin' : ''}`} />
        <span className="text-[7px] font-mono font-bold relative z-10 mt-0.5">
          {reloading ? `${Math.round(reloadProgress * 100)}%` : 'RLD'}
        </span>
      </button>

      {/* Customizable JUMP Button */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          onJump();
        }}
        aria-label="Jump"
        style={posStyle('jump')}
        className="fixed pointer-events-auto touch-none w-12 h-12 rounded-full bg-[#070B14]/72 border border-white/30 text-white flex flex-col items-center justify-center active:border-sky-400 active:bg-sky-500/25"
      >
        <ArrowUp className="w-5 h-5" />
        <span className="text-[7px] font-mono font-bold tracking-wider">JMP</span>
      </button>

      {/* Customizable CROUCH Toggle Button */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          onToggleCrouch();
        }}
        aria-label="Crouch"
        style={posStyle('crouch')}
        className={`fixed pointer-events-auto touch-none w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center ${
          crouching
            ? 'bg-amber-500/30 border-amber-400 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.35)]'
            : 'bg-[#070B14]/72 border-white/30 text-slate-200'
        }`}
      >
        <ArrowDownToLine className="w-4 h-4" />
        <span className="text-[7px] font-mono font-bold tracking-wider mt-0.5">
          {crouching ? 'LOW' : 'CRH'}
        </span>
      </button>

      {/* Customizable PRIMARY SHOT / SLASH Button */}
      <button
        type="button"
        onPointerDown={handleFireDown}
        onPointerUp={handleFireEnd}
        onPointerCancel={handleFireEnd}
        aria-label={isKnife ? 'Slash' : 'Fire'}
        style={posStyle('fire')}
        className={`fixed pointer-events-auto touch-none w-[76px] h-[76px] rounded-full border-2 flex flex-col items-center justify-center ${
          isKnife
            ? firing
              ? 'bg-emerald-500/45 border-emerald-300 text-white shadow-[0_0_26px_rgba(52,211,153,0.65)]'
              : 'bg-emerald-500/22 border-emerald-400/90 text-emerald-100 shadow-[0_0_18px_rgba(52,211,153,0.35)]'
            : firing
              ? 'bg-rose-500/50 border-rose-300 text-white shadow-[0_0_28px_rgba(244,63,94,0.7)]'
              : 'bg-rose-500/28 border-rose-400/95 text-white shadow-[0_0_20px_rgba(244,63,94,0.38)]'
        }`}
      >
        {isKnife ? (
          <Swords className="w-7 h-7" strokeWidth={2.2} />
        ) : (
          <Crosshair className="w-7 h-7" strokeWidth={2.2} />
        )}
        <span className="text-[9px] font-mono font-bold tracking-widest mt-0.5">
          {isKnife ? 'SLASH' : 'SHOT'}
        </span>
      </button>
    </div>
  );
};
