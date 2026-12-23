import type {
  GameMode,
  HeroId,
  LeaderboardEntry,
  MapId,
  PlayerProfile,
  TeamId,
} from '../../shared/types.ts';

const PLAYER_ID_KEY = 'last_district_player_id_v1';

export function getLocalPlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const generated = `ld_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    localStorage.setItem(PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `ld_session_${Math.random().toString(36).slice(2, 10)}`;
  }
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || 'Request failed');
  }
  return data as T;
}

export const api = {
  getPlayer: (playerId: string) =>
    reqJson<PlayerProfile>(`/api/player/${encodeURIComponent(playerId)}`),

  updatePlayer: (
    playerId: string,
    payload: {
      username?: string;
      avatarId?: string;
      frameColor?: string;
      selectedHeroId?: HeroId;
      selectedMapId?: MapId;
      equipHeroSkin?: { heroId: string; itemId: string | null };
      equipWeaponSkin?: { weaponId: string; itemId: string | null };
      markNotificationsRead?: boolean;
    },
  ) =>
    reqJson<PlayerProfile>(`/api/player/${encodeURIComponent(playerId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  purchaseItem: (playerId: string, itemId: string) =>
    reqJson<{ player: PlayerProfile }>('/api/economy/purchase', {
      method: 'POST',
      body: JSON.stringify({ playerId, itemId }),
    }),

  claimDailyReward: (playerId: string) =>
    reqJson<{ player: PlayerProfile; reward: { day: number; coins: number; label: string } }>(
      '/api/rewards/daily',
      {
        method: 'POST',
        body: JSON.stringify({ playerId }),
      },
    ),

  claimMission: (playerId: string, missionId: string) =>
    reqJson<{ player: PlayerProfile; rewardCoins: number; rewardXp: number }>(
      '/api/missions/claim',
      {
        method: 'POST',
        body: JSON.stringify({ playerId, missionId }),
      },
    ),

  commitMatch: (payload: {
    playerId: string;
    mode: GameMode;
    mapId: MapId;
    heroId: HeroId;
    winner: TeamId | 'survival';
    playerTeam: TeamId;
    blueScore: number;
    redScore: number;
    eliminations: number;
    deaths: number;
    assists: number;
    trainingHits?: number;
    waveReached?: number;
    mvp?: boolean;
  }) =>
    reqJson<{
      player: PlayerProfile;
      xpEarned: number;
      coinsEarned: number;
      leveledUp: boolean;
      newLevel: number;
      missionUpdates: string[];
      newAchievements: string[];
    }>('/api/match/commit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getLeaderboard: (sort: 'level' | 'wins' | 'xp' | 'elims' | 'zombies') =>
    reqJson<LeaderboardEntry[]>(`/api/leaderboard?sort=${encodeURIComponent(sort)}`),

  getOpenRooms: () =>
    reqJson<
      Array<{
        code: string;
        mode: GameMode;
        mapId: MapId;
        botDifficulty: string;
        humans: number;
        bots: number;
      }>
    >('/api/rooms'),
};
