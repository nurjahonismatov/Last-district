import React from 'react';
import { Maximize2, Smartphone } from 'lucide-react';

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

/**
 * Attempts fullscreen + Screen Orientation API landscape lock.
 * Supported on Android Chrome/Edge/installed PWAs; iOS Safari falls back
 * gracefully to the blocking rotate-your-phone overlay.
 */
export async function requestLandscapeLock(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen().catch(() => {});
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      }
    }
  } catch {
    // Fullscreen rejected or unsupported
  }

  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: 'landscape' | 'landscape-primary' | 'landscape-secondary') => Promise<void>;
    };
    if (orientation?.lock) {
      await orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // Orientation lock unsupported (e.g., iOS Safari)
  }
}

interface RotateDeviceOverlayProps {
  visible: boolean;
}

export const RotateDeviceOverlay: React.FC<RotateDeviceOverlayProps> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#070B14] flex flex-col items-center justify-center p-6 text-center select-none touch-none"
      role="dialog"
      aria-modal="true"
      aria-label="Rotate device to landscape"
    >
      <div className="w-24 h-24 rounded-full border border-sky-400/40 bg-sky-500/10 flex items-center justify-center mb-6 shadow-[0_0_40px_rgba(43,140,255,0.22)]">
        <Smartphone
          className="w-12 h-12 text-sky-400 animate-spin"
          style={{ animationDuration: '3.6s' }}
          strokeWidth={1.75}
        />
      </div>

      <h2 className="font-display font-bold text-2xl tracking-wider text-white">
        TELEFONNI <span className="text-[#2B8CFF]">GORIZONTAL</span> BURING
      </h2>
      <p className="text-sm text-slate-300 max-w-xs mt-2.5 leading-relaxed">
        O‘yin faqat gorizontal (landscape) holatda ishlaydi. Davom etish uchun telefoningizni yon tomonga aylantiring.
      </p>

      <button
        type="button"
        onClick={() => {
          void requestLandscapeLock();
        }}
        className="mt-7 inline-flex items-center gap-2.5 px-6 py-3 bg-[#2B8CFF] hover:bg-sky-500 active:scale-95 text-white font-display font-bold text-sm tracking-wider cursor-pointer transition-all shadow-[0_0_24px_rgba(43,140,255,0.4)]"
      >
        <Maximize2 className="w-4 h-4" />
        GORIZONTAL REJIMGA O‘TISH
      </button>

      <p className="text-[11px] font-mono text-slate-500 mt-4 tracking-wide">
        iOS da avtomatik aylanish blokini o‘chiring
      </p>
    </div>
  );
};
