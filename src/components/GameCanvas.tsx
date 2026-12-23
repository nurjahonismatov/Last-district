import React, { useEffect, useRef, useState } from 'react';
import type {
  ActiveMatchConfig,
  GameSettings,
  HeroId,
  HudSnapshot,
  MatchSummary,
  MenuScreen,
} from '../../shared/types.ts';
import { mountFpsEngine, type FpsEngineController } from '../game/fpsEngine.ts';
import { mountMenuScene, type MenuSceneController } from '../game/menuScene.ts';

interface MenuCanvasProps {
  heroId: HeroId;
  screen: MenuScreen;
  skinColor?: string;
  skinSecondary?: string;
  weaponColor?: string;
  previewAssetId?: string | null;
  quality: 'low' | 'medium' | 'high';
}

export const MenuCanvas: React.FC<MenuCanvasProps> = ({
  heroId,
  screen,
  skinColor,
  skinSecondary,
  weaponColor,
  previewAssetId,
  quality,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ctrlRef = useRef<MenuSceneController | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let ctrl: MenuSceneController | null = null;
    try {
      ctrl = mountMenuScene(el);
      ctrlRef.current = ctrl;
      ctrl.setHero(heroId, skinColor, skinSecondary, weaponColor);
      ctrl.setPreviewAsset(previewAssetId ?? null);
      ctrl.setScreen(screen);
      ctrl.setQuality(quality);
    } catch {
      setContextLost(true);
    }
    return () => {
      ctrl?.dispose();
      ctrlRef.current = null;
    };
  }, []);

  useEffect(() => {
    ctrlRef.current?.setHero(heroId, skinColor, skinSecondary, weaponColor);
  }, [heroId, skinColor, skinSecondary, weaponColor]);

  useEffect(() => {
    ctrlRef.current?.setPreviewAsset(previewAssetId ?? null);
  }, [previewAssetId]);

  useEffect(() => {
    ctrlRef.current?.setScreen(screen);
  }, [screen]);

  useEffect(() => {
    ctrlRef.current?.setQuality(quality);
  }, [quality]);

  if (contextLost) {
    return (
      <div className="fixed inset-0 bg-gradient-to-br from-[#070B14] via-[#0F1B33] to-[#081020] flex items-center justify-center">
        <div className="text-center text-slate-400 text-sm">
          3D Viewport unavailable in this browser context.
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />;
};

interface ArenaCanvasProps {
  config: ActiveMatchConfig;
  settings: GameSettings;
  playerName: string;
  playerId: string;
  engineRef: React.MutableRefObject<FpsEngineController | null>;
  onHudUpdate: (hud: HudSnapshot) => void;
  onMatchComplete: (summary: MatchSummary) => void;
  onExitToMenu: () => void;
}

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({
  config,
  settings,
  playerName,
  playerId,
  engineRef,
  onHudUpdate,
  onMatchComplete,
  onExitToMenu,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hudCbRef = useRef(onHudUpdate);
  const doneCbRef = useRef(onMatchComplete);
  const exitCbRef = useRef(onExitToMenu);
  hudCbRef.current = onHudUpdate;
  doneCbRef.current = onMatchComplete;
  exitCbRef.current = onExitToMenu;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const ctrl = mountFpsEngine(el, config, settings, playerName, playerId, {
      onHudUpdate: (h) => hudCbRef.current(h),
      onMatchComplete: (s) => doneCbRef.current(s),
      onExitToMenu: () => exitCbRef.current(),
    });
    engineRef.current = ctrl;
    return () => {
      ctrl.dispose();
      engineRef.current = null;
    };
  }, [config.mode, config.mapId, config.roomCode]);

  useEffect(() => {
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  return <div ref={mountRef} className="fixed inset-0 w-full h-full z-0 cursor-crosshair touch-none" />;
};
