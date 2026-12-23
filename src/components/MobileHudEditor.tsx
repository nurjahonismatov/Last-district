import React, { useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUp,
  Check,
  Crosshair,
  Eye,
  Minus,
  Pause,
  Plus,
  RotateCcw,
  RotateCw,
  Swords,
  X,
} from 'lucide-react';
import { DEFAULT_MOBILE_LAYOUT } from '../../shared/constants.ts';
import type { MobileControlId, MobileHudLayout } from '../../shared/types.ts';

interface MobileHudEditorProps {
  layout: MobileHudLayout;
  heroColor?: string;
  onSave: (next: MobileHudLayout) => void;
  onCancel: () => void;
}

const CONTROL_LABELS: Record<MobileControlId, string> = {
  joystick: 'Joystick',
  fire: 'Shot Button',
  scope: 'Scope (ADS)',
  reload: 'Reload',
  jump: 'Jump',
  crouch: 'Crouch',
  abilityQ: 'Ability Q',
  abilityE: 'Ability E',
  weapons: '1 / 2 / 3 Weapons',
  pause: 'Pause',
};

const CONTROL_ORDER: MobileControlId[] = [
  'joystick',
  'fire',
  'scope',
  'reload',
  'jump',
  'crouch',
  'abilityQ',
  'abilityE',
  'weapons',
  'pause',
];

function cloneLayout(src: MobileHudLayout): MobileHudLayout {
  const out = {} as MobileHudLayout;
  for (const id of CONTROL_ORDER) {
    const fallback = DEFAULT_MOBILE_LAYOUT[id];
    const cur = src[id] || fallback;
    out[id] = { x: cur.x, y: cur.y, scale: cur.scale };
  }
  return out;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const MobileHudEditor: React.FC<MobileHudEditorProps> = ({
  layout,
  heroColor = '#38BDF8',
  onSave,
  onCancel,
}) => {
  const [draft, setDraft] = useState<MobileHudLayout>(() => cloneLayout(layout));
  const [selected, setSelected] = useState<MobileControlId>('fire');
  const dragRef = useRef<{
    id: MobileControlId;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const selectedPlacement = draft[selected];

  const handleControlDown = (id: MobileControlId, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setSelected(id);
    const cur = draft[id];
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: cur.x,
      origY: cur.y,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
  };

  const handleControlMove = (id: MobileControlId, e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== id || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const nx = clamp(d.origX + ((e.clientX - d.startX) / w) * 100, 4, 96);
    const ny = clamp(d.origY + ((e.clientY - d.startY) / h) * 100, 5, 95);
    setDraft((prev) => ({
      ...prev,
      [id]: { ...prev[id], x: Number(nx.toFixed(1)), y: Number(ny.toFixed(1)) },
    }));
  };

  const handleControlUp = (id: MobileControlId, e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== id || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const setScale = (nextScale: number) => {
    const clamped = Number(clamp(nextScale, 0.6, 1.8).toFixed(2));
    setDraft((prev) => ({
      ...prev,
      [selected]: { ...prev[selected], scale: clamped },
    }));
  };

  const handleReset = () => {
    setDraft(cloneLayout(DEFAULT_MOBILE_LAYOUT));
  };

  const renderControlVisual = (id: MobileControlId) => {
    switch (id) {
      case 'joystick':
        return (
          <div className="relative w-32 h-32 rounded-full border-2 border-sky-400/70 bg-[#070B14]/55 flex items-center justify-center">
            <div className="absolute inset-3 rounded-full border border-dashed border-white/20" />
            <div
              className="w-12 h-12 rounded-full border-2 flex items-center justify-center bg-slate-900/90"
              style={{ borderColor: heroColor }}
            >
              <div className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: heroColor }} />
            </div>
            <span className="absolute -bottom-5 text-[9px] font-mono font-bold tracking-wider text-sky-300">
              MOVE
            </span>
          </div>
        );
      case 'fire':
        return (
          <div className="w-[76px] h-[76px] rounded-full border-2 border-rose-400 bg-rose-500/30 text-white flex flex-col items-center justify-center">
            <Crosshair className="w-7 h-7" strokeWidth={2.2} />
            <span className="text-[9px] font-mono font-bold tracking-widest mt-0.5">SHOT</span>
          </div>
        );
      case 'scope':
        return (
          <div className="w-13 h-13 rounded-full border-2 border-white/40 bg-[#070B14]/78 text-slate-100 flex flex-col items-center justify-center">
            <Eye className="w-5 h-5" />
            <span className="text-[8px] font-mono font-bold tracking-wider mt-0.5">SCOPE</span>
          </div>
        );
      case 'reload':
        return (
          <div className="w-12 h-12 rounded-full border border-white/40 bg-[#070B14]/78 text-white flex flex-col items-center justify-center">
            <RotateCw className="w-4 h-4" />
            <span className="text-[7px] font-mono font-bold mt-0.5">RLD</span>
          </div>
        );
      case 'jump':
        return (
          <div className="w-12 h-12 rounded-full border border-white/40 bg-[#070B14]/78 text-white flex flex-col items-center justify-center">
            <ArrowUp className="w-5 h-5" />
            <span className="text-[7px] font-mono font-bold tracking-wider">JMP</span>
          </div>
        );
      case 'crouch':
        return (
          <div className="w-12 h-12 rounded-full border-2 border-amber-400/70 bg-[#070B14]/78 text-amber-200 flex flex-col items-center justify-center">
            <ArrowDownToLine className="w-4 h-4" />
            <span className="text-[7px] font-mono font-bold tracking-wider mt-0.5">CRH</span>
          </div>
        );
      case 'abilityQ':
        return (
          <div className="w-11 h-11 rounded-full border border-sky-400/80 bg-[#070B14]/80 text-white flex flex-col items-center justify-center">
            <span className="text-[10px] font-mono font-bold text-amber-300 leading-none">Q</span>
            <span className="text-[8px] font-mono leading-none mt-0.5">GO</span>
          </div>
        );
      case 'abilityE':
        return (
          <div className="w-11 h-11 rounded-full border border-sky-400/80 bg-[#070B14]/80 text-white flex flex-col items-center justify-center">
            <span className="text-[10px] font-mono font-bold text-amber-300 leading-none">E</span>
            <span className="text-[8px] font-mono leading-none mt-0.5">GO</span>
          </div>
        );
      case 'weapons':
        return (
          <div className="flex items-center gap-1.5 bg-[#070B14]/80 p-1 border border-white/20">
            {[
              { n: '1', label: 'Primary' },
              { n: '2', label: 'Pistol' },
              { n: '3', label: 'Blade', knife: true },
            ].map((w) => (
              <div
                key={w.n}
                className="flex items-center gap-1 px-2 py-1 border border-white/20 bg-[#0C172B]/90 text-white"
              >
                <span className="w-4 h-4 flex items-center justify-center text-[10px] font-mono font-bold border border-sky-400/70">
                  {w.n}
                </span>
                <span className="text-[9px] font-display font-bold flex items-center gap-0.5">
                  {w.knife && <Swords className="w-2.5 h-2.5 text-emerald-300" />}
                  {w.label}
                </span>
              </div>
            ))}
          </div>
        );
      case 'pause':
        return (
          <div className="w-10 h-10 rounded-full bg-[#070B14]/82 border border-white/35 text-white flex items-center justify-center">
            <Pause className="w-4 h-4" />
          </div>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050912]/88 select-none touch-none overflow-hidden"
      style={{
        backgroundImage:
          'linear-gradient(rgba(56,189,248,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.08) 1px, transparent 1px)',
        backgroundSize: '36px 36px',
      }}
    >
      {/* Top Floating Inspector Panel (zero blur) */}
      <div className="fixed top-[max(0.65rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-20 w-[min(96vw,560px)] bg-[#0B1222]/96 border border-sky-400/45 px-3 py-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.6)]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
          <div>
            <div className="text-xs font-display font-bold tracking-wider text-white">
              CUSTOMIZE BUTTONS
            </div>
            <div className="text-[10px] text-slate-400">
              Drag any button to move · Tap to resize · Save keeps it for every match
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReset}
              className="px-2.5 py-1.5 border border-white/15 bg-slate-900 hover:bg-slate-800 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-2.5 py-1.5 border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSave(draft)}
              className="px-3 py-1.5 bg-[#2B8CFF] hover:bg-sky-500 text-white text-[11px] font-display font-bold tracking-wider flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              SAVE
            </button>
          </div>
        </div>

        {/* Selected control size slider */}
        <div className="flex items-center gap-3 pt-2">
          <div className="text-[11px] font-mono text-sky-300 font-bold min-w-[116px] truncate">
            {CONTROL_LABELS[selected]}
          </div>
          <button
            type="button"
            onClick={() => setScale(selectedPlacement.scale - 0.1)}
            aria-label="Decrease size"
            className="w-7 h-7 border border-white/20 bg-slate-900 text-white flex items-center justify-center cursor-pointer active:scale-95"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={0.6}
            max={1.8}
            step={0.05}
            value={selectedPlacement.scale}
            onChange={(e) => setScale(Number(e.target.value))}
            className="flex-1 accent-[#2B8CFF]"
          />
          <button
            type="button"
            onClick={() => setScale(selectedPlacement.scale + 0.1)}
            aria-label="Increase size"
            className="w-7 h-7 border border-white/20 bg-slate-900 text-white flex items-center justify-center cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <div className="text-xs font-mono text-white font-bold w-11 text-right">
            {Math.round(selectedPlacement.scale * 100)}%
          </div>
        </div>
      </div>

      {/* Center crosshair reference so players don't cover aim */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-35">
        <div className="w-8 h-8 rounded-full border border-sky-400 flex items-center justify-center">
          <div className="w-1.5 h-1.5 rounded-full bg-sky-400" />
        </div>
      </div>

      {/* Draggable Controls */}
      {CONTROL_ORDER.map((id) => {
        const p = draft[id];
        const isSel = selected === id;
        return (
          <div
            key={id}
            onPointerDown={(e) => handleControlDown(id, e)}
            onPointerMove={(e) => handleControlMove(id, e)}
            onPointerUp={(e) => handleControlUp(id, e)}
            onPointerCancel={(e) => handleControlUp(id, e)}
            className={`fixed touch-none cursor-grab active:cursor-grabbing ${
              isSel ? 'z-15' : 'z-10'
            }`}
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              transform: `translate(-50%, -50%) scale(${p.scale})`,
            }}
          >
            <div
              className={`relative p-1 transition-colors ${
                isSel
                  ? 'ring-2 ring-dashed ring-sky-400 bg-sky-500/10 rounded-full'
                  : ''
              }`}
            >
              {renderControlVisual(id)}
              {isSel && (
                <div className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap bg-sky-500 text-slate-950 font-mono font-bold text-[9px] px-1.5 py-0.5 pointer-events-none">
                  {CONTROL_LABELS[id]} · {Math.round(p.scale * 100)}%
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
