import React, { useState } from 'react';
import {
  Bell,
  Coins,
  Crosshair,
  Map as MapIcon,
  Play,
  Settings as SettingsIcon,
  Shield,
  ShoppingBag,
  Skull,
  Target,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { AVATAR_OPTIONS, HERO_MAP } from '../../shared/constants.ts';
import type {
  ActiveMatchConfig,
  GameSettings,
  HeroId,
  MapId,
  MenuScreen,
  PlayerProfile,
  RoomState,
} from '../../shared/types.ts';
import { soundFx } from '../game/audio.ts';
import { HeroesScreen, MapsScreen, WeaponsScreen } from './screens/ArmoryScreens.tsx';
import {
  LeaderboardScreen,
  MissionsScreen,
  ProfileScreen,
  SettingsScreen,
  ShopScreen,
} from './screens/EconomyScreens.tsx';
import {
  PlayScreen,
  PrivateRoomScreen,
  TrainingScreen,
  ZombiesScreen,
} from './screens/PlayScreens.tsx';

const NAV_ITEMS: Array<{
  id: MenuScreen;
  label: string;
  icon: React.FC<{ className?: string }>;
  group: 'play' | 'armory' | 'meta';
}> = [
  { id: 'play', label: 'PLAY', icon: Play, group: 'play' },
  { id: 'private_room', label: 'PRIVATE ROOM', icon: Users, group: 'play' },
  { id: 'zombies', label: 'ZOMBIES', icon: Skull, group: 'play' },
  { id: 'training', label: 'TRAINING', icon: Target, group: 'play' },
  { id: 'heroes', label: 'HEROES', icon: Shield, group: 'armory' },
  { id: 'weapons', label: 'WEAPONS', icon: Crosshair, group: 'armory' },
  { id: 'maps', label: 'MAPS', icon: MapIcon, group: 'armory' },
  { id: 'shop', label: 'SHOP', icon: ShoppingBag, group: 'meta' },
  { id: 'missions', label: 'MISSIONS', icon: Trophy, group: 'meta' },
  { id: 'profile', label: 'PROFILE', icon: User, group: 'meta' },
  { id: 'leaderboard', label: 'LEADERBOARD', icon: Trophy, group: 'meta' },
  { id: 'settings', label: 'SETTINGS', icon: SettingsIcon, group: 'meta' },
];

interface MainMenuProps {
  screen: MenuScreen;
  onSelectScreen: (s: MenuScreen) => void;
  profile: PlayerProfile;
  settings: GameSettings;
  room: RoomState | null;
  roomError: string | null;
  wsConnected: boolean;
  onlineCount: number;
  onStartMatch: (cfg: ActiveMatchConfig) => void;
  onSelectHero: (heroId: HeroId) => void;
  onSelectMap: (mapId: MapId) => void;
  onEquipSkin: (heroId: string, itemId: string | null) => void;
  onEquipWeaponSkin: (weaponId: string, itemId: string | null) => void;
  onPurchase: (itemId: string) => Promise<void>;
  onClaimDaily: () => Promise<void>;
  onClaimMission: (missionId: string) => Promise<void>;
  onUpdateIdentity: (username: string, avatarId: string) => Promise<void>;
  onMarkNotificationsRead: () => void;
  onChangeSettings: (next: GameSettings) => void;
  onResetSettings: () => void;
  previewAssetId: string | null;
  onPreviewAsset: (specId: string | null) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  screen,
  onSelectScreen,
  profile,
  settings,
  room,
  roomError,
  wsConnected,
  onlineCount,
  onStartMatch,
  onSelectHero,
  onSelectMap,
  onEquipSkin,
  onEquipWeaponSkin,
  onPurchase,
  onClaimDaily,
  onClaimMission,
  onUpdateIdentity,
  onMarkNotificationsRead,
  onChangeSettings,
  onResetSettings,
  previewAssetId,
  onPreviewAsset,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);

  const hero = HERO_MAP[profile.selectedHeroId] || HERO_MAP.vex;
  const xpPct = Math.min(100, Math.round((profile.xp / Math.max(1, profile.xpRequired)) * 100));
  const unreadCount = profile.notifications.filter((n) => !n.read).length;
  const avatarColor =
    AVATAR_OPTIONS.find((a) => a.id === profile.avatarId)?.color || '#2B8CFF';

  const handleNav = (s: MenuScreen) => {
    soundFx.playUiClick();
    onSelectScreen(s);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 px-5 md:px-7 py-4 bg-gradient-to-b from-[#070B14]/92 via-[#070B14]/55 to-transparent pointer-events-auto">
        <button
          onClick={() => handleNav('home')}
          className="text-left group cursor-pointer whitespace-nowrap shrink-0"
        >
          <span className="font-display font-bold text-2xl md:text-3xl tracking-wider text-white group-hover:text-sky-300 transition-colors">
            LAST <span className="text-[#2B8CFF]">DISTRICT</span>
          </span>
        </button>

        {/* Real Player Information Strip */}
        <div className="flex items-center gap-3 md:gap-5 bg-[#070B14]/88 border border-white/12 px-3 md:px-4 py-2">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 flex items-center justify-center font-display font-bold text-xs text-slate-950 shrink-0"
              style={{
                backgroundColor: avatarColor,
                boxShadow: `0 0 0 2px ${profile.frameColor}`,
              }}
            >
              {profile.username.slice(0, 2).toUpperCase()}
            </div>
            <div className="hidden sm:block">
              <div className="text-xs font-bold text-white leading-none truncate max-w-[140px]">
                {profile.username}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] font-mono text-sky-400 font-semibold">
                  LVL {profile.level}
                </span>
                <div className="w-20 h-1.5 bg-slate-800 overflow-hidden">
                  <div className="h-full bg-[#2B8CFF]" style={{ width: `${xpPct}%` }} />
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  {profile.xp}/{profile.xpRequired}
                </span>
              </div>
            </div>
          </div>

          <div className="h-6 w-px bg-white/10" />

          <div className="flex items-center gap-1.5 font-mono text-amber-400 font-bold text-sm">
            <Coins className="w-4 h-4 shrink-0" />
            <span>{profile.coins.toLocaleString()}</span>
          </div>

          <button
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              if (next && unreadCount > 0) onMarkNotificationsRead();
            }}
            className="relative p-1 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-rose-500 text-[9px] font-bold text-white flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Notifications Popover */}
      {notifOpen && (
        <div className="fixed top-16 right-6 z-40 w-80 max-w-[90vw] bg-[#0B1222] border border-white/15 p-3 pointer-events-auto shadow-2xl">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
            <span className="text-xs font-display font-bold text-white">NOTIFICATIONS</span>
            <button
              onClick={() => setNotifOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto ld-scroll">
            {profile.notifications.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">No notifications</div>
            ) : (
              profile.notifications.slice(0, 8).map((n) => (
                <div key={n.id} className="text-xs bg-slate-950/70 p-2.5 border border-white/5">
                  <div className="font-semibold text-white">{n.title}</div>
                  <div className="text-slate-400 mt-0.5">{n.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Body Layout: Left Navigation Rail + Active Screen Panel OR Open 3D Home View */}
      <div className="flex-1 flex min-h-0 px-5 md:px-7 pb-6 pt-2 gap-6 overflow-hidden">
        {/* Left Navigation Rail (All 12 Menu Items) */}
        <nav className="w-48 md:w-52 shrink-0 flex flex-col justify-between pointer-events-auto overflow-y-auto ld-scroll pr-1">
          <div className="space-y-1">
            {NAV_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const active = screen === item.id;
              const isPrimaryPlay = item.id === 'play';
              const showDivider = idx === 4 || idx === 7;
              return (
                <React.Fragment key={item.id}>
                  {showDivider && <div className="h-px bg-white/10 my-2" />}
                  <button
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2 text-left text-xs font-display font-bold tracking-wider whitespace-nowrap cursor-pointer transition-all duration-150 ${
                      isPrimaryPlay
                        ? active
                          ? 'bg-[#2B8CFF] text-white'
                          : 'bg-[#2B8CFF]/90 hover:bg-[#2B8CFF] text-white mb-1'
                        : active
                          ? 'bg-slate-800/95 text-white border border-sky-400/50'
                          : 'bg-[#070B14]/72 hover:bg-slate-900/90 text-slate-300 hover:text-white border border-transparent'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          <div className="hidden md:block pt-3 text-[11px] text-slate-400 font-mono">
            {wsConnected ? `${onlineCount} online in District` : 'Local mode active'}
          </div>
        </nav>

        {/* Right / Main Content Slot */}
        {screen === 'home' ? (
          <div className="flex-1 flex flex-col justify-end items-end pb-2">
            <div className="max-w-md text-right pointer-events-auto">
              <div
                className="text-xs font-semibold tracking-widest uppercase mb-1"
                style={{ color: hero.color }}
              >
                {hero.name} · {hero.role}
              </div>
              <h1 className="text-4xl md:text-5xl font-display font-bold text-white leading-[1.05] text-balance">
                OWN THE <span className="text-[#2B8CFF]">DISTRICT</span>
              </h1>
              <p className="text-xs md:text-sm text-slate-300 mt-2 tracking-wide">
                CHOOSE YOUR HERO. BUILD YOUR LEGACY. OWN THE DISTRICT.
              </p>
              <div className="flex items-center justify-end gap-3 mt-5">
                <button
                  onClick={() => handleNav('heroes')}
                  className="px-4 py-2.5 bg-[#070B14]/82 hover:bg-slate-900 border border-white/20 text-white font-display font-semibold text-xs tracking-wider cursor-pointer transition-colors"
                >
                  CUSTOMIZE HERO
                </button>
                <button
                  onClick={() =>
                    onStartMatch({
                      mode: 'team_battle',
                      mapId: profile.selectedMapId || 'dust_district',
                      heroId: profile.selectedHeroId,
                      team: 'blue',
                      botDifficulty: 'normal',
                    })
                  }
                  className="px-7 py-2.5 bg-[#2B8CFF] hover:bg-sky-500 text-white font-display font-bold text-sm tracking-wider flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  QUICK PLAY
                </button>
              </div>
            </div>
          </div>
        ) : (
          <main
            className={`ld-panel-enter pointer-events-auto overflow-y-auto ld-scroll bg-[#070B14]/88 border border-white/12 p-5 md:p-6 ${
              screen === 'heroes' || screen === 'weapons'
                ? 'w-full max-w-[580px]'
                : 'flex-1 max-w-4xl'
            }`}
          >
            {screen === 'play' && (
              <PlayScreen
                profile={profile}
                onStartMatch={onStartMatch}
                onSelectHero={onSelectHero}
                onEquipSkin={onEquipSkin}
                onEquipWeaponSkin={onEquipWeaponSkin}
              />
            )}
            {screen === 'private_room' && (
              <PrivateRoomScreen
                profile={profile}
                room={room}
                roomError={roomError}
                wsConnected={wsConnected}
                onlineCount={onlineCount}
              />
            )}
            {screen === 'zombies' && (
              <ZombiesScreen profile={profile} onStartMatch={onStartMatch} />
            )}
            {screen === 'training' && (
              <TrainingScreen profile={profile} onStartMatch={onStartMatch} />
            )}
            {screen === 'heroes' && (
              <HeroesScreen
                profile={profile}
                onSelectHero={onSelectHero}
                onEquipSkin={onEquipSkin}
              />
            )}
            {screen === 'weapons' && (
              <WeaponsScreen
                profile={profile}
                previewAssetId={previewAssetId}
                onPreviewAsset={onPreviewAsset}
                onSelectHero={onSelectHero}
                onEquipWeaponSkin={onEquipWeaponSkin}
              />
            )}
            {screen === 'maps' && (
              <MapsScreen
                profile={profile}
                onSelectMap={onSelectMap}
                onQuickPlayMap={(mapId, isZombie) =>
                  onStartMatch({
                    mode: isZombie ? 'zombies' : 'team_battle',
                    mapId,
                    heroId: profile.selectedHeroId,
                    team: 'blue',
                    botDifficulty: 'normal',
                  })
                }
              />
            )}
            {screen === 'shop' && (
              <ShopScreen profile={profile} onPurchase={onPurchase} />
            )}
            {screen === 'missions' && (
              <MissionsScreen
                profile={profile}
                onClaimDaily={onClaimDaily}
                onClaimMission={onClaimMission}
              />
            )}
            {screen === 'profile' && (
              <ProfileScreen
                profile={profile}
                onUpdateIdentity={onUpdateIdentity}
              />
            )}
            {screen === 'leaderboard' && (
              <LeaderboardScreen currentPlayerId={profile.id} />
            )}
            {screen === 'settings' && (
              <SettingsScreen
                settings={settings}
                onChange={onChangeSettings}
                onReset={onResetSettings}
              />
            )}
          </main>
        )}
      </div>
    </div>
  );
};
