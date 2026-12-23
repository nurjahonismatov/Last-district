import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_MOBILE_LAYOUT, DEFAULT_SETTINGS, HERO_MAP, SHOP_ITEMS } from '../shared/constants.ts';
import type {
  ActiveMatchConfig,
  GameSettings,
  HeroId,
  HudSnapshot,
  MapId,
  MatchSummary,
  MenuScreen,
  PlayerProfile,
  RoomState,
} from '../shared/types.ts';
import { ArenaCanvas, MenuCanvas } from './components/GameCanvas.tsx';
import { HudOverlay, ResultsOverlay } from './components/HudOverlay.tsx';
import { MainMenu } from './components/MainMenu.tsx';
import {
  RotateDeviceOverlay,
  isTouchDevice,
  requestLandscapeLock,
} from './components/RotateDeviceOverlay.tsx';
import { soundFx } from './game/audio.ts';
import type { FpsEngineController } from './game/fpsEngine.ts';
import { api, getLocalPlayerId } from './services/api.ts';
import { wsClient } from './services/wsClient.ts';

const SETTINGS_STORAGE_KEY = 'last_district_settings_v1';

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      mobileLayout: {
        ...DEFAULT_MOBILE_LAYOUT,
        ...(parsed.mobileLayout || {}),
      },
      keyBindings: {
        ...DEFAULT_SETTINGS.keyBindings,
        ...(parsed.keyBindings || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [playerId] = useState<string>(() => getLocalPlayerId());
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [screen, setScreen] = useState<MenuScreen>('home');
  const [previewAssetId, setPreviewAssetId] = useState<string | null>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());

  // Real WebSocket room state
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);

  // Active Match state
  const [activeMatch, setActiveMatch] = useState<ActiveMatchConfig | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [matchSummary, setMatchSummary] = useState<MatchSummary | null>(null);
  const engineRef = useRef<FpsEngineController | null>(null);
  const wasAutoPausedByRotate = useRef(false);

  // Enforce landscape-only orientation on mobile / touch devices
  const [isPortraitBlocked, setIsPortraitBlocked] = useState(() => {
    if (typeof window === 'undefined') return false;
    return isTouchDevice() && window.innerHeight > window.innerWidth;
  });

  useEffect(() => {
    const updateOrientation = () => {
      const mobile = settings.mobileControls === 'on' || (settings.mobileControls === 'auto' && isTouchDevice());
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortraitBlocked(mobile && portrait);
    };
    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, [settings.mobileControls]);

  // Try automatic landscape lock on the first touch interaction on mobile
  useEffect(() => {
    const onFirstTouch = () => {
      if (isTouchDevice()) {
        void requestLandscapeLock();
      }
      window.removeEventListener('pointerdown', onFirstTouch);
    };
    window.addEventListener('pointerdown', onFirstTouch, { passive: true });
    return () => window.removeEventListener('pointerdown', onFirstTouch);
  }, []);

  // Hard-pause any active match while device is held vertically so portrait play is impossible
  useEffect(() => {
    if (!activeMatch) return;
    if (isPortraitBlocked) {
      wasAutoPausedByRotate.current = true;
      engineRef.current?.setPaused(true);
    } else if (wasAutoPausedByRotate.current) {
      wasAutoPausedByRotate.current = false;
      engineRef.current?.setPaused(false);
    }
  }, [activeMatch, isPortraitBlocked]);

  // Fetch persistent player profile from server
  useEffect(() => {
    api
      .getPlayer(playerId)
      .then((p) => {
        setProfile(p);
      })
      .catch((err) => {
        setLoadError((err as Error).message || 'Could not reach game server.');
      });
  }, [playerId]);

  // Connect real WebSocket server
  useEffect(() => {
    wsClient.connect(playerId);
    const unsubs = [
      wsClient.on('connected', (d) => {
        setWsConnected(true);
        setOnlineCount(d.onlineCount);
      }),
      wsClient.on('disconnected', () => setWsConnected(false)),
      wsClient.on('presence', (d) => setOnlineCount(d.onlineCount)),
      wsClient.on('roomState', (d) => {
        setRoomError(null);
        setRoom(d.room);
      }),
      wsClient.on('roomLeft', () => {
        setRoom(null);
      }),
      wsClient.on('roomError', (d) => {
        setRoomError(d.error);
      }),
      wsClient.on('roomStarted', (d) => {
        const mySlot = d.room.slots.find((s) => s.playerId === playerId);
        setRoom(d.room);
        setMatchSummary(null);
        if (isTouchDevice()) void requestLandscapeLock();
        setActiveMatch({
          mode: d.room.mode,
          mapId: d.room.mapId,
          heroId: mySlot?.heroId || 'vex',
          team: mySlot?.team || 'blue',
          botDifficulty: d.room.botDifficulty,
          roomCode: d.room.code,
          slots: d.room.slots,
          isHost: d.room.hostPlayerId === playerId,
          isMultiplayer: true,
        });
      }),
    ];
    return () => {
      for (const u of unsubs) u();
    };
  }, [playerId]);

  // Persist & apply audio/graphics settings
  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    soundFx.applySettings(next.masterVolume, next.sfxVolume, next.musicVolume, next.muted);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  // Resolve equipped skin colors for live 3D rendering
  const activeHeroId: HeroId = profile?.selectedHeroId || 'vex';
  const equippedHeroSkinId = profile?.equippedHeroSkins[activeHeroId];
  const equippedHeroSkin = equippedHeroSkinId
    ? SHOP_ITEMS.find((s) => s.id === equippedHeroSkinId)
    : undefined;
  const activeWeaponId = HERO_MAP[activeHeroId]?.weaponId || 'energy_blaster';
  const equippedWepSkinId = profile?.equippedWeaponSkins[activeWeaponId];
  const equippedWepSkin = equippedWepSkinId
    ? SHOP_ITEMS.find((s) => s.id === equippedWepSkinId)
    : undefined;

  const handleStartMatch = useCallback(
    (cfg: ActiveMatchConfig) => {
      soundFx.unlock();
      if (isTouchDevice()) void requestLandscapeLock();
      setMatchSummary(null);
      setHud(null);
      setActiveMatch({
        ...cfg,
        skinColor: equippedHeroSkin?.color,
        weaponSkinColor: equippedWepSkin?.color,
      });
    },
    [equippedHeroSkin?.color, equippedWepSkin?.color],
  );

  const handleMatchComplete = useCallback(
    async (rawSummary: MatchSummary) => {
      const localStat = rawSummary.combatants.find((c) => c.isLocal);
      try {
        const res = await api.commitMatch({
          playerId,
          mode: rawSummary.mode,
          mapId: rawSummary.mapId,
          heroId: rawSummary.heroId,
          winner: rawSummary.winner,
          playerTeam: localStat?.team || 'blue',
          blueScore: rawSummary.blueScore,
          redScore: rawSummary.redScore,
          eliminations: localStat?.eliminations || 0,
          deaths: localStat?.deaths || 0,
          assists: localStat?.assists || 0,
          trainingHits: hud?.trainingHits || 0,
          waveReached: rawSummary.waveReached,
          mvp: rawSummary.mvpPlayerId === playerId,
        });
        setProfile(res.player);
        setMatchSummary({
          ...rawSummary,
          xpEarned: res.xpEarned,
          coinsEarned: res.coinsEarned,
          leveledUp: res.leveledUp,
          newLevel: res.newLevel,
          missionUpdates: res.missionUpdates,
          newAchievements: res.newAchievements,
        });
      } catch {
        setMatchSummary(rawSummary);
      }
    },
    [playerId, hud?.trainingHits],
  );

  const handleSelectHero = async (heroId: HeroId) => {
    const updated = await api.updatePlayer(playerId, { selectedHeroId: heroId });
    setProfile(updated);
  };

  const handleSelectMap = async (mapId: MapId) => {
    const updated = await api.updatePlayer(playerId, { selectedMapId: mapId });
    setProfile(updated);
  };

  const handleEquipSkin = async (heroId: string, itemId: string | null) => {
    const updated = await api.updatePlayer(playerId, { equipHeroSkin: { heroId, itemId } });
    setProfile(updated);
  };

  const handleEquipWeaponSkin = async (weaponId: string, itemId: string | null) => {
    const updated = await api.updatePlayer(playerId, { equipWeaponSkin: { weaponId, itemId } });
    setProfile(updated);
  };

  const handlePurchase = async (itemId: string) => {
    const res = await api.purchaseItem(playerId, itemId);
    setProfile(res.player);
  };

  const handleClaimDaily = async () => {
    const res = await api.claimDailyReward(playerId);
    setProfile(res.player);
  };

  const handleClaimMission = async (missionId: string) => {
    const res = await api.claimMission(playerId, missionId);
    setProfile(res.player);
  };

  const handleUpdateIdentity = async (username: string, avatarId: string) => {
    const updated = await api.updatePlayer(playerId, { username, avatarId });
    setProfile(updated);
    wsClient.send({ type: 'auth', playerId });
  };

  const handleMarkNotificationsRead = async () => {
    const updated = await api.updatePlayer(playerId, { markNotificationsRead: true });
    setProfile(updated);
  };

  if (loadError) {
    return (
      <div className="fixed inset-0 bg-[#070B14] flex items-center justify-center p-6 text-center">
        <div className="max-w-md border border-rose-500/40 bg-[#0B1222] p-6">
          <h1 className="font-display font-bold text-2xl text-white">CONNECTION ERROR</h1>
          <p className="text-sm text-slate-400 mt-2">{loadError}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-5 py-2 bg-[#2B8CFF] text-white font-display font-bold text-xs cursor-pointer"
          >
            RETRY
          </button>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="fixed inset-0 bg-[#070B14] flex items-center justify-center">
        <div className="text-center">
          <div className="font-display font-bold text-4xl tracking-wider text-white">
            LAST <span className="text-[#2B8CFF]">DISTRICT</span>
          </div>
          <div className="text-xs text-slate-400 tracking-widest mt-2">
            LOADING DISTRICT SYSTEMS
          </div>
        </div>
      </div>
    );
  }

  // Active 3D Match View
  if (activeMatch) {
    return (
      <div className="fixed inset-0 overflow-hidden bg-[#070B14] touch-none">
        <ArenaCanvas
          config={activeMatch}
          settings={settings}
          playerName={profile.username}
          playerId={playerId}
          engineRef={engineRef}
          onHudUpdate={setHud}
          onMatchComplete={handleMatchComplete}
          onExitToMenu={() => {
            if (activeMatch.isMultiplayer) wsClient.returnToLobby();
            setActiveMatch(null);
            setMatchSummary(null);
          }}
        />
        {hud && !matchSummary && (
          <HudOverlay
            hud={hud}
            config={activeMatch}
            settings={settings}
            onResume={() =>
              hud.isTouchMode ? engineRef.current?.setPaused(false) : engineRef.current?.requestLock()
            }
            onOpenSettings={() => setScreen('settings')}
            onExit={() => {
              if (activeMatch.isMultiplayer) wsClient.returnToLobby();
              setActiveMatch(null);
              setHud(null);
            }}
            onFinishEarly={() => engineRef.current?.finishMatchEarly()}
            onSwitchHero={(heroId) => engineRef.current?.switchHero(heroId)}
            onSwitchSlot={(slot) => engineRef.current?.switchSlot(slot)}
            onToggleScope={() => engineRef.current?.toggleScope()}
            onJump={() => engineRef.current?.triggerJump()}
            onToggleCrouch={() => engineRef.current?.toggleCrouch()}
            onReload={() => engineRef.current?.triggerReload()}
            onAbility={(slot) => engineRef.current?.triggerAbility(slot)}
            onPause={() => engineRef.current?.togglePause()}
            onTouchMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
            onTouchLook={(dx, dy) => engineRef.current?.applyTouchLook(dx, dy)}
            onTouchFire={(active) => engineRef.current?.setTouchFire(active)}
            onSaveMobileLayout={(mobileLayout) =>
              handleSettingsChange({ ...settings, mobileLayout })
            }
          />
        )}
        {matchSummary && (
          <ResultsOverlay
            summary={matchSummary}
            localTeam={activeMatch.team}
            onPlayAgain={() => handleStartMatch({ ...activeMatch })}
            onReturnMenu={() => {
              if (activeMatch.isMultiplayer) wsClient.returnToLobby();
              setActiveMatch(null);
              setMatchSummary(null);
              setHud(null);
            }}
          />
        )}
        <RotateDeviceOverlay visible={isPortraitBlocked} />
      </div>
    );
  }

  // Main Menu with Live 3D City & Hero Showcase
  return (
    <div className="fixed inset-0 overflow-hidden bg-[#070B14]">
      <MenuCanvas
        heroId={profile.selectedHeroId}
        screen={screen}
        skinColor={equippedHeroSkin?.color}
        skinSecondary={equippedHeroSkin?.secondaryColor}
        weaponColor={equippedWepSkin?.color}
        previewAssetId={screen === 'weapons' ? previewAssetId : null}
        quality={settings.graphicsQuality}
      />
      <MainMenu
        screen={screen}
        onSelectScreen={(next) => {
          setScreen(next);
          if (next !== 'weapons') setPreviewAssetId(null);
        }}
        profile={profile}
        settings={settings}
        room={room}
        roomError={roomError}
        wsConnected={wsConnected}
        onlineCount={onlineCount}
        onStartMatch={handleStartMatch}
        onSelectHero={handleSelectHero}
        onSelectMap={handleSelectMap}
        onEquipSkin={handleEquipSkin}
        onEquipWeaponSkin={handleEquipWeaponSkin}
        onPurchase={handlePurchase}
        onClaimDaily={handleClaimDaily}
        onClaimMission={handleClaimMission}
        onUpdateIdentity={handleUpdateIdentity}
        onMarkNotificationsRead={handleMarkNotificationsRead}
        onChangeSettings={handleSettingsChange}
        onResetSettings={() => handleSettingsChange(DEFAULT_SETTINGS)}
        previewAssetId={previewAssetId}
        onPreviewAsset={setPreviewAssetId}
      />
      <RotateDeviceOverlay visible={isPortraitBlocked} />
    </div>
  );
}
