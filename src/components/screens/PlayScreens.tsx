import React, { useState } from 'react';
import {
  Check,
  Copy,
  Crosshair,
  Lock,
  Play,
  Plus,
  Shield,
  Skull,
  Trash2,
  Users,
} from 'lucide-react';
import { HEROES, HERO_MAP, MAPS, MAP_MAP, SHOP_ITEMS, WEAPONS } from '../../../shared/constants.ts';
import type {
  ActiveMatchConfig,
  BotDifficulty,
  HeroId,
  MapId,
  PlayerProfile,
  RoomState,
  TeamId,
} from '../../../shared/types.ts';
import { USER_REF_ASSETS } from '../../game/weaponCatalog.ts';
import { wsClient } from '../../services/wsClient.ts';
import { TacticalMapSvg } from '../TacticalMapSvg.tsx';

const DIFFICULTIES: BotDifficulty[] = ['easy', 'normal', 'hard', 'expert'];

interface PlayScreenProps {
  profile: PlayerProfile;
  onStartMatch: (cfg: ActiveMatchConfig) => void;
  onSelectHero?: (heroId: HeroId) => void;
  onEquipSkin?: (heroId: string, itemId: string | null) => void;
  onEquipWeaponSkin?: (weaponId: string, itemId: string | null) => void;
}

export const PlayScreen: React.FC<PlayScreenProps> = ({
  profile,
  onStartMatch,
  onSelectHero,
  onEquipSkin,
  onEquipWeaponSkin,
}) => {
  const tbMaps = MAPS.filter((m) => m.modes.includes('team_battle'));
  const [mapId, setMapId] = useState<MapId>(
    tbMaps.some((m) => m.id === profile.selectedMapId) ? profile.selectedMapId : 'dust_district',
  );
  const [team, setTeam] = useState<TeamId>('blue');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('normal');

  const hero = HERO_MAP[profile.selectedHeroId] || HERO_MAP.vex;
  const weapon = WEAPONS[hero.weaponId];
  const heroSkins = SHOP_ITEMS.filter(
    (s) => s.category === 'hero_skins' && s.targetHeroId === hero.id,
  );
  const weaponSkins = SHOP_ITEMS.filter((s) => s.category === 'weapon_skins');
  const activeHeroSkinId = profile.equippedHeroSkins[hero.id] || null;
  const activeWeaponSkinId = profile.equippedWeaponSkins[weapon.id] || null;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-3xl font-display font-bold text-white tracking-wide">
          TEAM BATTLE · 3 VS 3
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Choose your team, hero, skin variant, weapon finish, and exact-scale battlefield.
        </p>
      </div>

      {/* Team & Bot Difficulty */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-[#0B1222]/90 border border-white/10 p-3.5">
          <div className="text-[11px] font-semibold text-slate-400 mb-2">Choose Team</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setTeam('blue')}
              className={`py-2 text-xs font-display font-bold border cursor-pointer transition-colors ${
                team === 'blue'
                  ? 'bg-[#2B8CFF]/25 border-[#2B8CFF] text-white'
                  : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              FORCES (Blue)
            </button>
            <button
              onClick={() => setTeam('red')}
              className={`py-2 text-xs font-display font-bold border cursor-pointer transition-colors ${
                team === 'red'
                  ? 'bg-[#FF4655]/25 border-[#FF4655] text-white'
                  : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              RAIDERS (Red)
            </button>
          </div>
        </div>

        <div className="bg-[#0B1222]/90 border border-white/10 p-3.5">
          <div className="text-[11px] font-semibold text-slate-400 mb-2">Bot AI Difficulty</div>
          <div className="grid grid-cols-4 gap-1.5">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                onClick={() => setBotDifficulty(d)}
                className={`py-2 text-[11px] font-display font-semibold uppercase border cursor-pointer transition-colors ${
                  botDifficulty === d
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hero (Person) Selector right during team selection */}
      <div className="bg-[#0B1222]/90 border border-white/10 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-semibold text-slate-400">
            Select Hero (Person) · <span className="text-white">{hero.name}</span>
          </div>
          <div className="text-[10px] font-mono text-sky-400">{weapon.name}</div>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
          {HEROES.map((h) => {
            const active = h.id === hero.id;
            const portrait = USER_REF_ASSETS[h.id as keyof typeof USER_REF_ASSETS];
            return (
              <button
                key={h.id}
                onClick={() => onSelectHero?.(h.id)}
                className={`p-1 border text-center cursor-pointer transition-colors ${
                  active
                    ? team === 'blue'
                      ? 'bg-[#2B8CFF]/20 border-[#2B8CFF] text-white'
                      : 'bg-[#FF4655]/20 border-[#FF4655] text-white'
                    : 'bg-slate-950/80 border-white/10 text-slate-400 hover:border-white/30'
                }`}
              >
                <img
                  src={portrait}
                  alt={h.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-11 object-cover object-top bg-slate-900"
                />
                <div className="text-[10px] font-display font-bold mt-1 truncate">{h.name}</div>
              </button>
            );
          })}
        </div>

        {/* Hero Skin & Weapon Finish Variants */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
          <div>
            <div className="text-[10px] font-mono text-slate-400 mb-1.5">HERO VARIANT</div>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => onEquipSkin?.(hero.id, null)}
                className={`px-2 py-1 text-[10px] border cursor-pointer ${
                  !activeHeroSkinId
                    ? 'border-white bg-slate-800 text-white'
                    : 'border-white/10 text-slate-400'
                }`}
              >
                Default
              </button>
              {heroSkins.map((sk) => {
                const owned = profile.ownedItemIds.includes(sk.id);
                const eq = activeHeroSkinId === sk.id;
                return (
                  <button
                    key={sk.id}
                    disabled={!owned}
                    onClick={() => onEquipSkin?.(hero.id, sk.id)}
                    className={`px-2 py-1 text-[10px] border flex items-center gap-1 cursor-pointer disabled:opacity-45 ${
                      eq
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-white/10 text-slate-300'
                    }`}
                  >
                    <span className="w-2 h-2" style={{ backgroundColor: sk.color }} />
                    <span className="truncate max-w-[100px]">{sk.name.split(' ')[0]}</span>
                    {!owned && <Lock className="w-2.5 h-2.5 text-slate-500" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-mono text-slate-400 mb-1.5">WEAPON SKIN</div>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => onEquipWeaponSkin?.(weapon.id, null)}
                className={`px-2 py-1 text-[10px] border cursor-pointer ${
                  !activeWeaponSkinId
                    ? 'border-white bg-slate-800 text-white'
                    : 'border-white/10 text-slate-400'
                }`}
              >
                Factory
              </button>
              {weaponSkins.map((sk) => {
                const owned = profile.ownedItemIds.includes(sk.id);
                const eq = activeWeaponSkinId === sk.id;
                return (
                  <button
                    key={sk.id}
                    disabled={!owned}
                    onClick={() => onEquipWeaponSkin?.(weapon.id, sk.id)}
                    className={`px-2 py-1 text-[10px] border flex items-center gap-1 cursor-pointer disabled:opacity-45 ${
                      eq
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-white/10 text-slate-300'
                    }`}
                  >
                    <span className="w-2 h-2" style={{ backgroundColor: sk.color }} />
                    <span className="truncate max-w-[85px]">{sk.name.split(' ')[0]}</span>
                    {!owned && <Lock className="w-2.5 h-2.5 text-slate-500" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 3 Original Arena Selector with live Tactical SVG Blueprints */}
      <div>
        <div className="text-[11px] font-semibold text-slate-400 mb-2">
          Select District Map (Exact Dimensions)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {tbMaps.map((m) => (
            <button
              key={m.id}
              onClick={() => setMapId(m.id)}
              className={`border text-left cursor-pointer transition-colors bg-[#0B1222]/90 overflow-hidden ${
                mapId === m.id ? 'border-[#2B8CFF]' : 'border-white/10 hover:border-white/30'
              }`}
            >
              <div className="h-28 p-2 flex items-center justify-center bg-slate-950/90">
                <TacticalMapSvg mapId={m.id} compact />
              </div>
              <div className="p-2.5 flex items-center justify-between gap-2 border-t border-white/10">
                <div className="min-w-0">
                  <div className="font-display font-bold text-white text-xs truncate">
                    {m.name}
                  </div>
                  <div className="text-[10px] font-mono text-amber-400">
                    {m.widthMeters}m × {m.depthMeters}m
                  </div>
                </div>
                {mapId === m.id && <Check className="w-4 h-4 text-[#2B8CFF] shrink-0" />}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Launch Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0B1222]/95 border border-white/15 p-3.5">
        <div className="flex items-center gap-3">
          <img
            src={USER_REF_ASSETS[hero.id as keyof typeof USER_REF_ASSETS]}
            alt={hero.name}
            referrerPolicy="no-referrer"
            className="w-10 h-10 object-cover object-top border border-white/20"
          />
          <div>
            <div className="text-[10px] text-slate-400 uppercase font-mono">
              {team === 'blue' ? 'BLUE · FORCES' : 'RED · RAIDERS'}
            </div>
            <div className="font-display font-bold text-white text-sm">
              {hero.name} · <span className="text-slate-300 font-normal text-xs">{weapon.name}</span>
            </div>
          </div>
        </div>
        <button
          onClick={() =>
            onStartMatch({
              mode: 'team_battle',
              mapId,
              heroId: hero.id,
              team,
              botDifficulty,
            })
          }
          className={`px-7 py-2.5 text-white font-display font-bold tracking-wider text-xs flex items-center gap-2 cursor-pointer transition-colors ${
            team === 'blue' ? 'bg-[#2B8CFF] hover:bg-sky-500' : 'bg-[#FF4655] hover:bg-rose-500'
          }`}
        >
          <Play className="w-4 h-4 fill-current" />
          DEPLOY TO {MAP_MAP[mapId]?.name}
        </button>
      </div>
    </div>
  );
};

interface PrivateRoomScreenProps {
  profile: PlayerProfile;
  room: RoomState | null;
  roomError: string | null;
  wsConnected: boolean;
  onlineCount: number;
}

export const PrivateRoomScreen: React.FC<PrivateRoomScreenProps> = ({
  profile,
  room,
  roomError,
  wsConnected,
  onlineCount,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const isHost = room?.hostPlayerId === profile.id;

  const copyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!room) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-display font-bold text-white tracking-wide">
            PRIVATE ROOM
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Real WebSocket multiplayer rooms across Dust District, Warehouse District, and Reactor District.
          </p>
          <div className="text-xs text-slate-400 mt-2 font-mono">
            {wsConnected ? `Connected · ${onlineCount} online` : 'Connecting to room server...'}
          </div>
        </div>

        {roomError && (
          <div className="bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm px-4 py-2.5">
            {roomError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#0B1222]/90 border border-white/15 p-5 flex flex-col justify-between gap-4">
            <div>
              <Users className="w-7 h-7 text-[#2B8CFF] mb-3" />
              <h3 className="text-xl font-display font-bold text-white">Create Private Room</h3>
              <p className="text-xs text-slate-400 mt-1">
                Host a 3v3 Team Battle or Co-op Zombies room with a shareable 6-character code.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                onClick={() =>
                  wsClient.createRoom('team_battle', 'dust_district', 'normal', profile.selectedHeroId)
                }
                disabled={!wsConnected}
                className="w-full py-2.5 bg-[#2B8CFF] hover:bg-sky-500 disabled:opacity-40 text-white font-display font-bold text-sm tracking-wider cursor-pointer transition-colors"
              >
                CREATE TEAM BATTLE ROOM
              </button>
              <button
                onClick={() =>
                  wsClient.createRoom('zombies', 'reactor_district', 'normal', profile.selectedHeroId)
                }
                disabled={!wsConnected}
                className="w-full py-2.5 bg-emerald-600/80 hover:bg-emerald-500 disabled:opacity-40 text-white font-display font-bold text-sm tracking-wider cursor-pointer transition-colors"
              >
                CREATE ZOMBIES CO-OP ROOM
              </button>
            </div>
          </div>

          <div className="bg-[#0B1222]/90 border border-white/15 p-5 flex flex-col justify-between gap-4">
            <div>
              <Shield className="w-7 h-7 text-amber-400 mb-3" />
              <h3 className="text-xl font-display font-bold text-white">Join by Room Code</h3>
              <p className="text-xs text-slate-400 mt-1">
                Enter the 6-character room code shared by your friend.
              </p>
            </div>
            <div className="space-y-2">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="EX: AB7K9P"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-white/20 text-white font-mono text-lg tracking-widest uppercase focus:outline-none focus:border-[#2B8CFF]"
              />
              <button
                onClick={() => wsClient.joinRoom(joinCode, profile.selectedHeroId)}
                disabled={!wsConnected || joinCode.trim().length < 4}
                className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-display font-bold text-sm tracking-wider cursor-pointer transition-colors"
              >
                JOIN ROOM
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const blueSlots = room.slots.filter((s) => s.team === 'blue');
  const redSlots = room.slots.filter((s) => s.team === 'red');

  const renderSlot = (slot: RoomState['slots'][number]) => (
    <div
      key={slot.slotIndex}
      className="flex items-center justify-between gap-2 bg-slate-950/75 border border-white/10 px-3 py-2"
    >
      <div className="min-w-0">
        {slot.occupantType === 'empty' ? (
          <span className="text-xs text-slate-500">Empty Slot</span>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-white truncate">
              {slot.name || 'PLAYER'}
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              {HERO_MAP[slot.heroId]?.name}
            </span>
            {slot.occupantType === 'bot' && (
              <span className="text-[10px] text-amber-400 font-mono uppercase">
                Bot ({slot.botDifficulty})
              </span>
            )}
            {slot.isHost && <span className="text-[10px] text-sky-400 font-semibold">HOST</span>}
          </div>
        )}
      </div>
      {isHost && slot.occupantType === 'bot' && (
        <button
          onClick={() => wsClient.removeBot(slot.slotIndex)}
          className="text-slate-400 hover:text-rose-400 cursor-pointer p-1"
          title="Remove bot"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="text-xs text-slate-400">Private Room Code</div>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="text-3xl font-mono font-bold text-amber-400 tracking-widest">
              {room.code}
            </span>
            <button
              onClick={copyCode}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs text-white flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Code'}
            </button>
          </div>
        </div>
        <button
          onClick={() => wsClient.leaveRoom()}
          className="px-4 py-2 border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 text-xs font-display font-semibold cursor-pointer"
        >
          LEAVE ROOM
        </button>
      </div>

      {/* Host Config Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#0B1222]/90 border border-white/10 p-3.5">
        <div>
          <div className="text-[11px] text-slate-400 mb-1">District Map</div>
          <select
            disabled={!isHost}
            value={room.mapId}
            onChange={(e) => wsClient.updateConfig({ mapId: e.target.value as MapId })}
            className="w-full bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white disabled:opacity-60"
          >
            {MAPS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.widthMeters}×{m.depthMeters}m)
              </option>
            ))}
          </select>
        </div>
        <div>
          <div className="text-[11px] text-slate-400 mb-1">Your Hero</div>
          <select
            value={room.slots.find((s) => s.playerId === profile.id)?.heroId || profile.selectedHeroId}
            onChange={(e) => wsClient.selectHero(e.target.value as HeroId)}
            className="w-full bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white"
          >
            {HEROES.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} — {h.role}
              </option>
            ))}
          </select>
        </div>
        <div>
          <div className="text-[11px] text-slate-400 mb-1">Bot Difficulty</div>
          <select
            disabled={!isHost}
            value={room.botDifficulty}
            onChange={(e) =>
              wsClient.updateConfig({ botDifficulty: e.target.value as BotDifficulty })
            }
            className="w-full bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white uppercase disabled:opacity-60"
          >
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Team Slots */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#2B8CFF]/8 border border-[#2B8CFF]/35 p-3.5 space-y-2">
          <div className="flex items-center justify-between mb-1">
            <span className="font-display font-bold text-blue-400 text-sm">BLUE · FORCES</span>
            <div className="flex gap-2">
              <button
                onClick={() => wsClient.selectTeam('blue')}
                className="text-[11px] text-blue-300 hover:underline cursor-pointer"
              >
                Join Team
              </button>
              {isHost && (
                <button
                  onClick={() => wsClient.addBot('blue')}
                  className="text-[11px] text-amber-300 flex items-center gap-0.5 hover:underline cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Bot
                </button>
              )}
            </div>
          </div>
          {blueSlots.map(renderSlot)}
        </div>

        <div className="bg-[#FF4655]/8 border border-[#FF4655]/35 p-3.5 space-y-2">
          <div className="flex items-center justify-between mb-1">
            <span className="font-display font-bold text-rose-400 text-sm">RED · RAIDERS</span>
            <div className="flex gap-2">
              <button
                onClick={() => wsClient.selectTeam('red')}
                className="text-[11px] text-rose-300 hover:underline cursor-pointer"
              >
                Join Team
              </button>
              {isHost && (
                <button
                  onClick={() => wsClient.addBot('red')}
                  className="text-[11px] text-amber-300 flex items-center gap-0.5 hover:underline cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Bot
                </button>
              )}
            </div>
          </div>
          {redSlots.map(renderSlot)}
        </div>
      </div>

      {isHost ? (
        <button
          onClick={() => wsClient.startRoomMatch()}
          className="w-full py-3 bg-[#2B8CFF] hover:bg-sky-500 text-white font-display font-bold tracking-wider text-sm cursor-pointer transition-colors"
        >
          START ROOM MATCH
        </button>
      ) : (
        <div className="text-center text-xs text-slate-400 py-2">
          Waiting for host to launch match...
        </div>
      )}
    </div>
  );
};

export const ZombiesScreen: React.FC<PlayScreenProps> = ({ profile, onStartMatch }) => {
  const zMaps = MAPS.filter((m) => m.modes.includes('zombies'));
  const [mapId, setMapId] = useState<MapId>('reactor_district');

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-3xl font-display font-bold text-emerald-400 tracking-wide">
          ZOMBIES SURVIVAL
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Hold out against escalating waves across any of the three District arenas with boss encounters every third wave.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {[
          { name: 'WALKER', desc: 'Balanced patrol units', color: 'text-emerald-400' },
          { name: 'RUNNER', desc: 'Fast flank sprinters', color: 'text-amber-400' },
          { name: 'BRUTE', desc: 'High-integrity tanks', color: 'text-lime-400' },
          { name: 'BOSS', desc: 'Every 3rd wave threat', color: 'text-rose-400' },
        ].map((z) => (
          <div key={z.name} className="bg-[#0B1222]/90 border border-white/10 p-3">
            <div className={`font-display font-bold ${z.color}`}>{z.name}</div>
            <div className="text-slate-400 mt-0.5">{z.desc}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {zMaps.map((m) => (
          <button
            key={m.id}
            onClick={() => setMapId(m.id)}
            className={`border text-left cursor-pointer transition-colors bg-[#0B1222]/90 overflow-hidden ${
              mapId === m.id ? 'border-emerald-400' : 'border-white/10 hover:border-white/30'
            }`}
          >
            <div className="h-28 p-2 flex items-center justify-center bg-slate-950/90">
              <TacticalMapSvg mapId={m.id} compact />
            </div>
            <div className="p-3 border-t border-white/10">
              <div className="font-display font-bold text-white text-sm">{m.name}</div>
              <div className="text-[10px] font-mono text-emerald-400 mt-0.5">
                {m.widthMeters}m × {m.depthMeters}m
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between bg-[#0B1222]/95 border border-emerald-500/30 p-4">
        <div className="text-xs text-slate-300">
          Best Wave Survived:{' '}
          <span className="font-mono font-bold text-emerald-400 text-sm">
            Wave {profile.bestZombieWave}
          </span>
        </div>
        <button
          onClick={() =>
            onStartMatch({
              mode: 'zombies',
              mapId,
              heroId: profile.selectedHeroId,
              team: 'blue',
              botDifficulty: 'normal',
            })
          }
          className="px-7 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold text-sm tracking-wider flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Skull className="w-4 h-4" />
          ENTER {MAP_MAP[mapId]?.name}
        </button>
      </div>
    </div>
  );
};

export const TrainingScreen: React.FC<PlayScreenProps> = ({ profile, onStartMatch }) => {
  const trMaps = MAPS.filter((m) => m.modes.includes('training'));
  const [mapId, setMapId] = useState<MapId>('dust_district');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-display font-bold text-sky-400 tracking-wide">
          TRAINING RANGE
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Test all eight heroes, signature weapons, abilities, movement, and Ctrl crouch across any District map.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs bg-[#0B1222]/90 border border-white/10 p-4">
        {[
          ['WASD', 'Move'],
          ['Mouse', 'Aim / Look'],
          ['Left Click', 'Primary Fire'],
          ['Right Click', 'Aim Down Sights'],
          ['Space', 'Jump'],
          ['Shift', 'Sprint'],
          ['Ctrl', 'Crouch'],
          ['Q / E / R', 'Abilities / Reload'],
        ].map(([k, label]) => (
          <div key={k}>
            <div className="font-mono text-amber-400 font-semibold">{k}</div>
            <div className="text-slate-400">{label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {trMaps.map((m) => (
          <button
            key={m.id}
            onClick={() => setMapId(m.id)}
            className={`border text-left cursor-pointer bg-[#0B1222]/90 overflow-hidden ${
              mapId === m.id ? 'border-sky-400' : 'border-white/10 hover:border-white/30'
            }`}
          >
            <div className="h-28 p-2 flex items-center justify-center bg-slate-950/90">
              <TacticalMapSvg mapId={m.id} compact />
            </div>
            <div className="p-2.5 border-t border-white/10 flex items-center justify-between">
              <span className="font-display font-bold text-white text-xs">{m.name}</span>
              <span className="font-mono text-[10px] text-sky-400">
                {m.widthMeters}×{m.depthMeters}m
              </span>
            </div>
          </button>
        ))}
      </div>

      <div className="flex justify-end">
        <button
          onClick={() =>
            onStartMatch({
              mode: 'training',
              mapId,
              heroId: profile.selectedHeroId,
              team: 'blue',
              botDifficulty: 'easy',
            })
          }
          className="px-7 py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-sm tracking-wider flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Crosshair className="w-4 h-4" />
          LAUNCH TRAINING
        </button>
      </div>
    </div>
  );
};
