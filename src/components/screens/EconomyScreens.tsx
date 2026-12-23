import React, { useEffect, useState } from 'react';
import { Check, Coins, Gift, Save, Sliders, Trophy } from 'lucide-react';
import {
  ACHIEVEMENTS,
  AVATAR_OPTIONS,
  DAILY_REWARDS,
  DEFAULT_MOBILE_LAYOUT,
  HERO_MAP,
  MAP_MAP,
  MISSIONS,
  SHOP_ITEMS,
} from '../../../shared/constants.ts';
import type {
  GameSettings,
  LeaderboardEntry,
  PlayerProfile,
  ShopCategory,
} from '../../../shared/types.ts';
import { api } from '../../services/api.ts';
import { MobileHudEditor } from '../MobileHudEditor.tsx';

const RARITY_TEXT: Record<string, string> = {
  common: 'text-slate-300',
  rare: 'text-sky-400',
  epic: 'text-purple-400',
  legendary: 'text-amber-400',
};

interface ShopScreenProps {
  profile: PlayerProfile;
  onPurchase: (itemId: string) => Promise<void>;
}

export const ShopScreen: React.FC<ShopScreenProps> = ({ profile, onPurchase }) => {
  const [cat, setCat] = useState<'all' | ShopCategory>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const items = SHOP_ITEMS.filter((i) => cat === 'all' || i.category === cat);

  const handleBuy = async (itemId: string, name: string) => {
    setBusyId(itemId);
    setFeedback(null);
    try {
      await onPurchase(itemId);
      setFeedback(`Unlocked ${name}`);
    } catch (e) {
      setFeedback((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl font-display font-bold text-white tracking-wide">SHOP</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Cosmetics processed and validated on the server with District Coins. Zero pay-to-win items.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-amber-400 font-bold text-lg">
          <Coins className="w-5 h-5" />
          {profile.coins.toLocaleString()}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', 'All Items'],
            ['hero_skins', 'Hero Skins'],
            ['weapon_skins', 'Weapon Skins'],
            ['emotes', 'Emotes'],
            ['profile_items', 'Profile'],
            ['special', 'Special'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setCat(id)}
            className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer transition-colors ${
              cat === id
                ? 'bg-[#2B8CFF] border-[#2B8CFF] text-white'
                : 'bg-[#0B1222] border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="bg-slate-900 border border-amber-500/35 px-3.5 py-2 text-xs text-amber-300">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((item) => {
          const owned = profile.ownedItemIds.includes(item.id);
          const canAfford = profile.coins >= item.price;
          return (
            <div
              key={item.id}
              className="bg-[#0B1222]/92 border border-white/12 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div
                  className="h-20 w-full mb-3 flex items-center justify-center relative overflow-hidden border border-white/10"
                  style={{
                    background: `linear-gradient(135deg, ${item.color}33, #0B1222 70%)`,
                  }}
                >
                  <div
                    className="w-10 h-10 rotate-45 border-2 border-white/60"
                    style={{ backgroundColor: item.color }}
                  />
                </div>
                <div className={`text-[10px] font-semibold uppercase ${RARITY_TEXT[item.rarity]}`}>
                  {item.rarity}
                </div>
                <div className="font-display font-bold text-white text-base leading-tight mt-0.5">
                  {item.name}
                </div>
                <p className="text-xs text-slate-400 mt-1">{item.description}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <span className="font-mono font-bold text-amber-400 text-sm">
                  {item.price} Coins
                </span>
                {owned ? (
                  <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Owned
                  </span>
                ) : (
                  <button
                    disabled={!canAfford || busyId === item.id}
                    onClick={() => handleBuy(item.id, item.name)}
                    className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-display font-bold text-xs cursor-pointer"
                  >
                    {busyId === item.id ? 'Processing...' : 'BUY'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface MissionsScreenProps {
  profile: PlayerProfile;
  onClaimDaily: () => Promise<void>;
  onClaimMission: (missionId: string) => Promise<void>;
}

export const MissionsScreen: React.FC<MissionsScreenProps> = ({
  profile,
  onClaimDaily,
  onClaimMission,
}) => {
  const [msg, setMsg] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const canClaimDaily = profile.lastDailyClaimDate !== today;

  const handleDaily = async () => {
    try {
      await onClaimDaily();
      setMsg('Daily reward claimed and saved to your account.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const handleMission = async (id: string) => {
    try {
      await onClaimMission(id);
      setMsg('Mission reward claimed.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-display font-bold text-white tracking-wide">
          MISSIONS & DAILY REWARDS
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          All claims are validated server-side to prevent duplicate rewards.
        </p>
      </div>

      {msg && (
        <div className="bg-emerald-500/15 border border-emerald-500/35 px-4 py-2 text-xs text-emerald-300">
          {msg}
        </div>
      )}

      {/* 7-Day Daily Calendar */}
      <div className="bg-[#0B1222]/92 border border-white/12 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-bold text-white">
            <Gift className="w-5 h-5 text-amber-400" />
            7-Day Login Rewards (Streak: {profile.dailyStreak})
          </div>
          <button
            disabled={!canClaimDaily}
            onClick={handleDaily}
            className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display font-bold text-xs cursor-pointer"
          >
            {canClaimDaily ? 'CLAIM TODAY' : 'CLAIMED TODAY'}
          </button>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {DAILY_REWARDS.map((r) => {
            const done = r.day <= profile.dailyStreak;
            return (
              <div
                key={r.day}
                className={`p-2.5 border text-center ${
                  done
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-white/10 bg-slate-950/70 text-slate-300'
                }`}
              >
                <div className="text-[10px] font-mono text-slate-400">DAY {r.day}</div>
                <div className="text-xs font-mono font-bold mt-1">{r.coins}</div>
                <div className="text-[9px] text-slate-400 mt-0.5">
                  {done ? 'Claimed' : 'Coins'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mission List */}
      <div className="space-y-2.5">
        {MISSIONS.map((def) => {
          const st = profile.missions.find((m) => m.id === def.id);
          const prog = st?.progress || 0;
          const pct = Math.min(100, Math.round((prog / def.target) * 100));
          const ready = prog >= def.target && !st?.claimed;
          return (
            <div
              key={def.id}
              className="bg-[#0B1222]/92 border border-white/12 p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex-1 min-w-[200px]">
                <div className="flex items-center gap-2 text-[11px] text-slate-400 uppercase font-semibold">
                  <span>{def.cycle}</span>
                  <span>·</span>
                  <span className="text-amber-400">{def.rewardCoins} Coins</span>
                  <span>·</span>
                  <span className="text-sky-400">{def.rewardXp} XP</span>
                </div>
                <div className="font-display font-bold text-white text-base mt-0.5">
                  {def.title}
                </div>
                <div className="text-xs text-slate-400">{def.description}</div>
                <div className="flex items-center gap-3 mt-2">
                  <div className="flex-1 h-1.5 bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full ${st?.claimed ? 'bg-emerald-500' : 'bg-[#2B8CFF]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono text-slate-300">
                    {prog} / {def.target}
                  </span>
                </div>
              </div>
              {st?.claimed ? (
                <span className="text-xs font-semibold text-emerald-400">Claimed</span>
              ) : (
                <button
                  disabled={!ready}
                  onClick={() => handleMission(def.id)}
                  className="px-4 py-2 bg-[#2B8CFF] hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-display font-bold text-xs cursor-pointer"
                >
                  {ready ? 'CLAIM REWARD' : 'IN PROGRESS'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface ProfileScreenProps {
  profile: PlayerProfile;
  onUpdateIdentity: (username: string, avatarId: string) => Promise<void>;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  onUpdateIdentity,
}) => {
  const [nameInput, setNameInput] = useState(profile.username);
  const [avatarId, setAvatarId] = useState(profile.avatarId);
  const [saved, setSaved] = useState(false);

  const winRate =
    profile.matches > 0 ? Math.round((profile.wins / profile.matches) * 100) : 0;
  const favHeroEntry = Object.entries(profile.heroUsage).sort((a, b) => b[1] - a[1])[0];
  const favMapEntry = Object.entries(profile.mapUsage).sort((a, b) => b[1] - a[1])[0];

  const handleSave = async () => {
    await onUpdateIdentity(nameInput, avatarId);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="space-y-5">
      <h2 className="text-3xl font-display font-bold text-white tracking-wide">PROFILE</h2>

      {/* Identity editor */}
      <div className="bg-[#0B1222]/92 border border-white/12 p-4 space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs text-slate-400 block mb-1">Username</label>
            <input
              value={nameInput}
              maxLength={20}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-white/15 text-white text-sm"
            />
          </div>
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-[#2B8CFF] hover:bg-sky-500 text-white text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {saved ? 'Saved' : 'Save Profile'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {AVATAR_OPTIONS.map((av) => (
            <button
              key={av.id}
              onClick={() => setAvatarId(av.id)}
              className={`px-3 py-1.5 text-xs border flex items-center gap-1.5 cursor-pointer ${
                avatarId === av.id
                  ? 'border-white bg-slate-800 text-white'
                  : 'border-white/10 text-slate-400'
              }`}
            >
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: av.color }} />
              {av.label}
            </button>
          ))}
        </div>
      </div>

      {/* Real Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
        {[
          ['LEVEL', profile.level],
          ['WIN RATE', `${winRate}%`],
          ['MATCHES', profile.matches],
          ['WINS / LOSSES', `${profile.wins} / ${profile.losses}`],
          ['ELIMINATIONS', profile.eliminations],
          ['ASSISTS', profile.assists],
          ['BEST WAVE', profile.bestZombieWave],
          ['TOTAL XP', profile.totalXp.toLocaleString()],
        ].map(([label, val]) => (
          <div key={String(label)} className="bg-[#0B1222]/90 border border-white/10 p-3">
            <div className="text-[10px] text-slate-400 font-sans font-semibold">{label}</div>
            <div className="text-xl font-bold text-white mt-0.5">{val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs bg-[#0B1222]/90 border border-white/10 p-3.5">
        <div>
          <span className="text-slate-400">Favorite Hero: </span>
          <span className="text-white font-semibold">
            {favHeroEntry ? HERO_MAP[favHeroEntry[0]]?.name : 'Play a match'}
          </span>
        </div>
        <div>
          <span className="text-slate-400">Favorite Map: </span>
          <span className="text-white font-semibold">
            {favMapEntry ? MAP_MAP[favMapEntry[0]]?.name : 'Play a match'}
          </span>
        </div>
      </div>

      {/* Achievements */}
      <div>
        <div className="text-xs font-semibold text-slate-400 mb-2">
          Achievements ({profile.achievements.length} / {ACHIEVEMENTS.length})
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {ACHIEVEMENTS.map((a) => {
            const unlocked = profile.achievements.includes(a.id);
            return (
              <div
                key={a.id}
                className={`p-2.5 border text-xs ${
                  unlocked
                    ? 'border-amber-500/40 bg-amber-500/10 text-white'
                    : 'border-white/10 bg-[#0B1222]/70 text-slate-500'
                }`}
              >
                <div className="font-display font-bold">{a.title}</div>
                <div className="text-[11px] mt-0.5 opacity-80">{a.description}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Transactions */}
      {profile.transactions.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-slate-400 mb-2">Recent Coin Transactions</div>
          <div className="bg-[#0B1222]/90 border border-white/10 divide-y divide-white/5 max-h-40 overflow-y-auto ld-scroll">
            {profile.transactions.slice(0, 8).map((tx) => (
              <div key={tx.id} className="px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-slate-300">{tx.reason}</span>
                <span
                  className={`font-mono font-bold ${
                    tx.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const LeaderboardScreen: React.FC<{ currentPlayerId: string }> = ({
  currentPlayerId,
}) => {
  const [sort, setSort] = useState<'level' | 'wins' | 'xp' | 'elims' | 'zombies'>('level');
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getLeaderboard(sort)
      .then((data) => setRows(data))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [sort]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl font-display font-bold text-white tracking-wide flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-400" />
            LEADERBOARD
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Live rankings computed directly from saved server accounts.
          </p>
        </div>
        <div className="flex gap-1 bg-slate-900 border border-white/10 p-1">
          {(
            [
              ['level', 'Level'],
              ['wins', 'Wins'],
              ['xp', 'XP'],
              ['elims', 'Elims'],
              ['zombies', 'Wave'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSort(id)}
              className={`px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                sort === id ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#0B1222]/92 border border-white/12 overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading rankings...</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No ranked players recorded yet. Play a match to appear here.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-400 border-b border-white/10 bg-slate-950/60">
                <th className="py-2.5 px-3 text-left font-semibold">#</th>
                <th className="py-2.5 px-3 text-left font-semibold">Player</th>
                <th className="py-2.5 px-3 text-right font-semibold">Lvl</th>
                <th className="py-2.5 px-3 text-right font-semibold">Wins</th>
                <th className="py-2.5 px-3 text-right font-semibold">XP</th>
                <th className="py-2.5 px-3 text-right font-semibold">Elims</th>
                <th className="py-2.5 px-3 text-right font-semibold">Wave</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr
                  key={r.playerId}
                  className={`border-b border-white/5 ${
                    r.playerId === currentPlayerId ? 'bg-[#2B8CFF]/15' : ''
                  }`}
                >
                  <td className="py-2.5 px-3 font-mono text-slate-400">{i + 1}</td>
                  <td className="py-2.5 px-3 font-semibold text-white">{r.username}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-sky-400">{r.level}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-white">{r.wins}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-300">
                    {r.totalXp.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-300">
                    {r.eliminations}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-emerald-400">
                    {r.bestZombieWave}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

interface SettingsScreenProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onReset: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onChange,
  onReset,
}) => {
  const [bindingKey, setBindingKey] = useState<keyof GameSettings['keyBindings'] | null>(null);
  const [editingHud, setEditingHud] = useState(false);
  const [layoutSaved, setLayoutSaved] = useState(false);

  useEffect(() => {
    if (!bindingKey) return;
    const handler = (e: KeyboardEvent) => {
      e.preventDefault();
      onChange({
        ...settings,
        keyBindings: {
          ...settings.keyBindings,
          [bindingKey]: e.code,
        },
      });
      setBindingKey(null);
    };
    window.addEventListener('keydown', handler, { once: true });
    return () => window.removeEventListener('keydown', handler);
  }, [bindingKey, settings, onChange]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-display font-bold text-white tracking-wide">SETTINGS</h2>
        <button
          onClick={onReset}
          className="px-3.5 py-1.5 border border-white/15 text-xs text-slate-300 hover:bg-white/5 cursor-pointer"
        >
          Reset Defaults
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#0B1222]/92 border border-white/12 p-4 space-y-4">
          <div className="font-display font-bold text-white text-sm">Controls & Video</div>
          <label className="block text-xs">
            <div className="flex justify-between mb-1">
              <span className="text-slate-400">Mouse Sensitivity</span>
              <span className="font-mono text-white">{settings.sensitivity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={2.5}
              step={0.05}
              value={settings.sensitivity}
              onChange={(e) => onChange({ ...settings, sensitivity: Number(e.target.value) })}
              className="w-full accent-[#2B8CFF]"
            />
          </label>
          <label className="block text-xs">
            <div className="flex justify-between mb-1">
              <span className="text-slate-400">Field of View (FOV)</span>
              <span className="font-mono text-white">{settings.fov}°</span>
            </div>
            <input
              type="range"
              min={60}
              max={105}
              step={1}
              value={settings.fov}
              onChange={(e) => onChange({ ...settings, fov: Number(e.target.value) })}
              className="w-full accent-[#2B8CFF]"
            />
          </label>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Graphics Quality</span>
            <select
              value={settings.graphicsQuality}
              onChange={(e) =>
                onChange({
                  ...settings,
                  graphicsQuality: e.target.value as 'low' | 'medium' | 'high',
                })
              }
              className="bg-slate-950 border border-white/15 px-2.5 py-1 text-white"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Mobile Controls</span>
            <select
              value={settings.mobileControls}
              onChange={(e) =>
                onChange({
                  ...settings,
                  mobileControls: e.target.value as 'auto' | 'on' | 'off',
                })
              }
              className="bg-slate-950 border border-white/15 px-2.5 py-1 text-white"
            >
              <option value="auto">Auto (Touch Devices)</option>
              <option value="on">Always On</option>
              <option value="off">Off</option>
            </select>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Button Layout</span>
            <button
              type="button"
              onClick={() => setEditingHud(true)}
              className="px-3 py-1.5 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {layoutSaved ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Sliders className="w-3.5 h-3.5" />}
              {layoutSaved ? 'Layout Saved!' : 'Customize Buttons'}
            </button>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Invert Y-Axis</span>
            <input
              type="checkbox"
              checked={settings.invertY}
              onChange={(e) => onChange({ ...settings, invertY: e.target.checked })}
              className="accent-[#2B8CFF]"
            />
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Show FPS Counter</span>
            <input
              type="checkbox"
              checked={settings.showFps}
              onChange={(e) => onChange({ ...settings, showFps: e.target.checked })}
              className="accent-[#2B8CFF]"
            />
          </div>
        </div>

        <div className="bg-[#0B1222]/92 border border-white/12 p-4 space-y-4">
          <div className="font-display font-bold text-white text-sm">Audio & Crosshair</div>
          <label className="block text-xs">
            <div className="flex justify-between mb-1">
              <span className="text-slate-400">Master Volume</span>
              <span className="font-mono text-white">{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => onChange({ ...settings, masterVolume: Number(e.target.value) })}
              className="w-full accent-[#2B8CFF]"
            />
          </label>
          <label className="block text-xs">
            <div className="flex justify-between mb-1">
              <span className="text-slate-400">SFX Volume</span>
              <span className="font-mono text-white">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onChange({ ...settings, sfxVolume: Number(e.target.value) })}
              className="w-full accent-[#2B8CFF]"
            />
          </label>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Mute All Audio</span>
            <input
              type="checkbox"
              checked={settings.muted}
              onChange={(e) => onChange({ ...settings, muted: e.target.checked })}
              className="accent-[#2B8CFF]"
            />
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Crosshair Style</span>
            <select
              value={settings.crosshairStyle}
              onChange={(e) =>
                onChange({ ...settings, crosshairStyle: e.target.value as 'cross' | 'dot' })
              }
              className="bg-slate-950 border border-white/15 px-2.5 py-1 text-white"
            >
              <option value="cross">Tactical Cross</option>
              <option value="dot">Precision Dot</option>
            </select>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Crosshair Color</span>
            <input
              type="color"
              value={settings.crosshairColor}
              onChange={(e) => onChange({ ...settings, crosshairColor: e.target.value })}
              className="w-8 h-6 bg-transparent border border-white/20 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Key Bindings */}
      <div className="bg-[#0B1222]/92 border border-white/12 p-4">
        <div className="font-display font-bold text-white text-sm mb-3">
          Key Bindings (Click to rebind)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {(Object.entries(settings.keyBindings) as Array<[keyof GameSettings['keyBindings'], string]>).map(
            ([action, code]) => (
              <button
                key={action}
                onClick={() => setBindingKey(action)}
                className={`p-2 border text-left cursor-pointer ${
                  bindingKey === action
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-white/10 bg-slate-950/70 hover:border-white/30'
                }`}
              >
                <div className="text-[10px] text-slate-400 uppercase">{action}</div>
                <div className="text-xs font-mono text-white font-semibold mt-0.5">
                  {bindingKey === action ? 'Press key...' : code.replace('Key', '')}
                </div>
              </button>
            ),
          )}
        </div>
      </div>

      {editingHud && (
        <MobileHudEditor
          layout={settings.mobileLayout || DEFAULT_MOBILE_LAYOUT}
          onSave={(mobileLayout) => {
            onChange({ ...settings, mobileLayout });
            setEditingHud(false);
            setLayoutSaved(true);
            setTimeout(() => setLayoutSaved(false), 2000);
          }}
          onCancel={() => setEditingHud(false)}
        />
      )}
    </div>
  );
};
