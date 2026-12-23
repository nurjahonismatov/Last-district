export type TeamId = 'blue' | 'red';

export type GameMode = 'team_battle' | 'zombies' | 'training';

export type BotDifficulty = 'easy' | 'normal' | 'hard' | 'expert';

export type HeroId =
  | 'vex'
  | 'titan'
  | 'shade'
  | 'nova'
  | 'orbit'
  | 'blitz'
  | 'frost'
  | 'spark';

export type WeaponSlot = 1 | 2 | 3;

export type MapId =
  | 'dust_district'
  | 'warehouse_district'
  | 'reactor_district';

export type MenuScreen =
  | 'home'
  | 'play'
  | 'private_room'
  | 'zombies'
  | 'training'
  | 'heroes'
  | 'weapons'
  | 'maps'
  | 'shop'
  | 'missions'
  | 'profile'
  | 'leaderboard'
  | 'settings';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export type ShopCategory =
  | 'hero_skins'
  | 'weapon_skins'
  | 'emotes'
  | 'profile_items'
  | 'special';

export interface HeroAbility {
  key: 'Q' | 'E';
  name: string;
  description: string;
  cooldownSec: number;
  effectType: 'dash' | 'shield' | 'heal' | 'burst' | 'emp' | 'freeze' | 'overdrive' | 'orb';
}

export interface WeaponDef {
  id: string;
  heroId: HeroId;
  name: string;
  family: string;
  rarity: Rarity;
  unlockLevel: number;
  damage: number;
  fireRate: number; // shots per second
  magazineSize: number;
  reloadSec: number;
  projectileSpeed: number;
  spread: number;
  range: number;
  burstCount?: number;
  color: string;
  soundType: 'energy' | 'heavy' | 'shadow' | 'plasma' | 'orb' | 'rapid' | 'frost' | 'electric';
  description: string;
}

export interface HeroDef {
  id: HeroId;
  name: string;
  role: 'Assault' | 'Defender' | 'Scout' | 'Engineer' | 'Controller' | 'Speedster' | 'Support';
  color: string;
  accentColor: string;
  secondaryColor: string;
  health: number;
  speed: number;
  unlockLevel: number;
  unlockCostCoins: number;
  weaponId: string;
  bio: string;
  abilities: [HeroAbility, HeroAbility];
  build: 'sleek' | 'heavy' | 'agile' | 'tactical';
}

export interface MapDef {
  id: MapId;
  name: string;
  description: string;
  modes: GameMode[];
  difficulty: 'Standard' | 'Tactical' | 'Challenging' | 'Intense';
  unlockLevel: number;
  imagePath: string;
  themeColor: string;
  atmosphere: string;
  arenaSize: number;
  widthMeters: number;
  depthMeters: number;
  sectors?: string[];
  assetSummary?: string[];
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  category: ShopCategory;
  rarity: Rarity;
  price: number;
  color: string;
  secondaryColor?: string;
  targetHeroId?: HeroId;
  targetWeaponId?: string;
  avatarCode?: string;
  unlockLevel?: number;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  cycle: 'daily' | 'weekly';
  metric: 'matches' | 'wins' | 'zombies_waves' | 'eliminations' | 'training_hits' | 'assists';
  target: number;
  rewardCoins: number;
  rewardXp: number;
}

export interface PlayerMissionState {
  id: string;
  progress: number;
  claimed: boolean;
  expiresAt: string;
}

export interface CurrencyTransaction {
  id: string;
  reason: string;
  amount: number;
  balanceAfter: number;
  createdAt: string;
}

export interface MatchHistoryRecord {
  id: string;
  mode: GameMode;
  mapId: MapId;
  heroId: HeroId;
  result: 'victory' | 'defeat' | 'survival';
  blueScore: number;
  redScore: number;
  waveReached?: number;
  eliminations: number;
  deaths: number;
  assists: number;
  xpEarned: number;
  coinsEarned: number;
  mvp: boolean;
  playedAt: string;
}

export interface PlayerNotification {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface PlayerProfile {
  id: string;
  username: string;
  avatarId: string;
  frameColor: string;
  level: number;
  xp: number;
  xpRequired: number;
  totalXp: number;
  coins: number;
  selectedHeroId: HeroId;
  selectedMapId: MapId;
  equippedHeroSkins: Record<string, string>;
  equippedWeaponSkins: Record<string, string>;
  ownedItemIds: string[];
  matches: number;
  wins: number;
  losses: number;
  eliminations: number;
  deaths: number;
  assists: number;
  bestZombieWave: number;
  heroUsage: Record<string, number>;
  mapUsage: Record<string, number>;
  achievements: string[];
  dailyStreak: number;
  lastDailyClaimDate: string | null;
  missions: PlayerMissionState[];
  transactions: CurrencyTransaction[];
  recentMatches: MatchHistoryRecord[];
  notifications: PlayerNotification[];
  createdAt: string;
  updatedAt: string;
}

export interface LeaderboardEntry {
  playerId: string;
  username: string;
  avatarId: string;
  frameColor: string;
  level: number;
  totalXp: number;
  wins: number;
  matches: number;
  eliminations: number;
  bestZombieWave: number;
}

export type MobileControlId =
  | 'joystick'
  | 'fire'
  | 'scope'
  | 'reload'
  | 'jump'
  | 'crouch'
  | 'abilityQ'
  | 'abilityE'
  | 'weapons'
  | 'pause';

export interface MobileControlPlacement {
  x: number; // viewport % (0..100)
  y: number; // viewport % (0..100)
  scale: number; // 0.6..1.8
}

export type MobileHudLayout = Record<MobileControlId, MobileControlPlacement>;

export interface GameSettings {
  sensitivity: number;
  fov: number;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  invertY: boolean;
  showFps: boolean;
  graphicsQuality: 'low' | 'medium' | 'high';
  crosshairColor: string;
  crosshairStyle: 'cross' | 'dot' | 'chevron';
  mobileControls: 'auto' | 'on' | 'off';
  mobileLayout: MobileHudLayout;
  keyBindings: {
    forward: string;
    backward: string;
    left: string;
    right: string;
    jump: string;
    sprint: string;
    crouch: string;
    reload: string;
    abilityQ: string;
    abilityE: string;
  };
}

export interface RoomSlot {
  slotIndex: number; // 0..2 blue, 3..5 red (or 0..5 for zombies)
  team: TeamId;
  occupantType: 'empty' | 'human' | 'bot';
  playerId?: string;
  name?: string;
  heroId: HeroId;
  botDifficulty?: BotDifficulty;
  skinColor?: string;
  ready: boolean;
  isHost?: boolean;
}

export interface RoomState {
  code: string;
  hostPlayerId: string;
  mode: GameMode;
  mapId: MapId;
  status: 'lobby' | 'playing' | 'ended';
  botDifficulty: BotDifficulty;
  targetScore: number;
  slots: RoomSlot[];
  blueScore: number;
  redScore: number;
  createdAt: number;
}

export interface MatchCombatantStat {
  id: string;
  name: string;
  team: TeamId;
  heroId: HeroId;
  isBot: boolean;
  isLocal?: boolean;
  eliminations: number;
  deaths: number;
  assists: number;
  damage: number;
  scoreContribution: number;
  isMvp?: boolean;
}

export interface MatchSummary {
  mode: GameMode;
  mapId: MapId;
  heroId: HeroId;
  winner: TeamId | 'survival';
  blueScore: number;
  redScore: number;
  durationSec: number;
  waveReached?: number;
  zombiesDefeated?: number;
  mvpPlayerId: string;
  mvpName: string;
  combatants: MatchCombatantStat[];
  xpEarned: number;
  coinsEarned: number;
  leveledUp: boolean;
  newLevel: number;
  missionUpdates: string[];
  newAchievements: string[];
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  qCooldown: number;
  qMaxCooldown: number;
  eCooldown: number;
  eMaxCooldown: number;
  blueScore: number;
  redScore: number;
  targetScore: number;
  timeRemainingSec: number;
  overtime: boolean;
  wave: number;
  zombiesRemaining: number;
  bossActive: boolean;
  bossHealth: number;
  bossMaxHealth: number;
  bossName: string;
  pointerLocked: boolean;
  paused: boolean;
  hitMarker: 'normal' | 'elim' | null;
  damageFlash: number;
  respawnTimer: number;
  pingMs: number;
  fps: number;
  eliminations: number;
  deaths: number;
  assists: number;
  trainingHits: number;
  killFeed: Array<{
    id: string;
    killer: string;
    killerTeam: TeamId;
    victim: string;
    victimTeam: TeamId;
    weapon: string;
  }>;
  minimapEntities: Array<{
    id: string;
    x: number;
    z: number;
    team: TeamId | 'zombie' | 'target';
    isPlayer?: boolean;
    yaw?: number;
  }>;
  arenaSize: number;
  arenaWidth: number;
  arenaDepth: number;
  activeWeaponName: string;
  activeHeroName: string;
  activeHeroColor: string;
  activeSlot: WeaponSlot;
  slotNames: [string, string, string];
  primaryAmmo: number;
  primaryMaxAmmo: number;
  pistolAmmo: number;
  pistolMaxAmmo: number;
  abilities: [HeroAbility, HeroAbility];
  adsActive: boolean;
  sprinting: boolean;
  crouching: boolean;
  crosshairSpread?: number;
  isTouchMode: boolean;
  onlineCount: number;
}

export interface RemoteActorState {
  playerId: string;
  name: string;
  team: TeamId;
  heroId: HeroId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hp: number;
  crouching: boolean;
  weaponSlot?: WeaponSlot;
  reloading?: boolean;
  grounded?: boolean;
  speed?: number;
}

export type ActiveMatchConfig = {
  mode: GameMode;
  mapId: MapId;
  heroId: HeroId;
  team: TeamId;
  botDifficulty: BotDifficulty;
  roomCode?: string;
  slots?: RoomSlot[];
  isHost?: boolean;
  isMultiplayer?: boolean;
  skinColor?: string;
  weaponSkinColor?: string;
};
