import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import {
  DAILY_REWARDS,
  HEROES,
  HERO_MAP,
  MAP_MAP,
  MISSIONS,
  SHOP_ITEMS,
  STARTER_COINS,
  TEAM_BATTLE_TARGET_SCORE,
  XP_FOR_LEVEL,
} from './shared/constants.ts';
import type {
  BotDifficulty,
  GameMode,
  HeroId,
  LeaderboardEntry,
  MapId,
  PlayerProfile,
  RoomSlot,
  RoomState,
  TeamId,
} from './shared/types.ts';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'last-district-store.json');
const BOT_NAMES = ['CYBER-01', 'VORTEX', 'STRIKER', 'SENTINEL', 'NEXUS-AI', 'VALKYRIE', 'KINETIC', 'PULSE-7'];

interface StoreData {
  players: Record<string, PlayerProfile>;
}

let store: StoreData = { players: {} };

function loadStore(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as StoreData;
      if (parsed && typeof parsed.players === 'object') {
        store = parsed;
      }
    }
  } catch (err) {
    console.warn('Could not load store, starting fresh:', err);
    store = { players: {} };
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
    } catch (err) {
      console.warn('Failed to persist store:', err);
    }
  }, 150);
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function createInitialMissions() {
  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  const nextWeek = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  return MISSIONS.map((m) => ({
    id: m.id,
    progress: 0,
    claimed: false,
    expiresAt: m.cycle === 'daily' ? tomorrow : nextWeek,
  }));
}

function ensureMissionsCurrent(player: PlayerProfile): void {
  const now = Date.now();
  const existing = new Map(player.missions.map((m) => [m.id, m]));
  player.missions = MISSIONS.map((def) => {
    const cur = existing.get(def.id);
    if (cur && new Date(cur.expiresAt).getTime() > now) {
      return cur;
    }
    return {
      id: def.id,
      progress: 0,
      claimed: false,
      expiresAt: new Date(
        now + (def.cycle === 'daily' ? 24 : 7 * 24) * 3600 * 1000,
      ).toISOString(),
    };
  });
}

function sanitizeId(raw: unknown): string {
  const s = String(raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return s.slice(0, 48) || `player_${crypto.randomBytes(4).toString('hex')}`;
}

function sanitizeUsername(raw: unknown, fallback: string): string {
  const s = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_ -]/g, '')
    .slice(0, 20);
  return s.length >= 2 ? s : fallback;
}

function getOrCreatePlayer(rawId: string): PlayerProfile {
  const id = sanitizeId(rawId);
  const existing = store.players[id];
  if (existing) {
    ensureMissionsCurrent(existing);
    existing.xpRequired = XP_FOR_LEVEL(existing.level);
    return existing;
  }

  const nowIso = new Date().toISOString();
  const suffix = id.slice(-4).toUpperCase();
  const profile: PlayerProfile = {
    id,
    username: `PLAYER_${suffix}`,
    avatarId: 'ranger',
    frameColor: '#2B8CFF',
    level: 1,
    xp: 0,
    xpRequired: XP_FOR_LEVEL(1),
    totalXp: 0,
    coins: STARTER_COINS,
    selectedHeroId: 'vex',
    selectedMapId: 'dust_district',
    equippedHeroSkins: {},
    equippedWeaponSkins: {},
    ownedItemIds: [],
    matches: 0,
    wins: 0,
    losses: 0,
    eliminations: 0,
    deaths: 0,
    assists: 0,
    bestZombieWave: 0,
    heroUsage: {},
    mapUsage: {},
    achievements: [],
    dailyStreak: 0,
    lastDailyClaimDate: null,
    missions: createInitialMissions(),
    transactions: [
      {
        id: crypto.randomUUID(),
        reason: 'Welcome District Starter Grant',
        amount: STARTER_COINS,
        balanceAfter: STARTER_COINS,
        createdAt: nowIso,
      },
    ],
    recentMatches: [],
    notifications: [
      {
        id: crypto.randomUUID(),
        title: 'Welcome to LAST DISTRICT',
        message: `Starter grant of ${STARTER_COINS} District Coins added. Claim your Day 1 Daily Reward in Missions.`,
        read: false,
        createdAt: nowIso,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.players[id] = profile;
  scheduleSave();
  return profile;
}

function applyCoins(player: PlayerProfile, amount: number, reason: string): void {
  player.coins = Math.max(0, player.coins + Math.round(amount));
  player.transactions.unshift({
    id: crypto.randomUUID(),
    reason,
    amount: Math.round(amount),
    balanceAfter: player.coins,
    createdAt: new Date().toISOString(),
  });
  if (player.transactions.length > 50) {
    player.transactions.length = 50;
  }
}

function applyXp(player: PlayerProfile, amount: number): { leveledUp: boolean; levelsGained: number } {
  const safe = Math.max(0, Math.round(amount));
  player.xp += safe;
  player.totalXp += safe;
  let levelsGained = 0;
  while (player.xp >= XP_FOR_LEVEL(player.level)) {
    player.xp -= XP_FOR_LEVEL(player.level);
    player.level += 1;
    levelsGained += 1;
    player.notifications.unshift({
      id: crypto.randomUUID(),
      title: `Level ${player.level} Reached`,
      message: `Unlocked level ${player.level} prestige rewards and +${100 + player.level * 15} bonus District Coins.`,
      read: false,
      createdAt: new Date().toISOString(),
    });
    applyCoins(player, 100 + player.level * 15, `Level ${player.level} Bonus`);
  }
  player.xpRequired = XP_FOR_LEVEL(player.level);
  if (player.notifications.length > 25) {
    player.notifications.length = 25;
  }
  return { leveledUp: levelsGained > 0, levelsGained };
}

function checkAchievements(player: PlayerProfile): string[] {
  const unlocked: string[] = [];
  const grant = (id: string, title: string) => {
    if (!player.achievements.includes(id)) {
      player.achievements.push(id);
      unlocked.push(title);
      player.notifications.unshift({
        id: crypto.randomUUID(),
        title: `Achievement Unlocked`,
        message: title,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
  };
  if (player.matches >= 1) grant('first_match', 'First Deployment');
  if (player.wins >= 1) grant('first_win', 'District Victor');
  if (player.eliminations >= 25) grant('sharpshooter', 'Sharpshooter');
  if (player.bestZombieWave >= 5) grant('zombie_hunter', 'Containment Breaker');
  if (player.ownedItemIds.length >= 3) grant('collector', 'Style Icon');
  if (player.level >= 5) grant('veteran', 'Rising Legend');
  return unlocked;
}

function updateMissionProgress(
  player: PlayerProfile,
  metric: 'matches' | 'wins' | 'zombies_waves' | 'eliminations' | 'training_hits' | 'assists',
  delta: number,
): string[] {
  ensureMissionsCurrent(player);
  const updates: string[] = [];
  if (delta <= 0) return updates;
  for (const def of MISSIONS) {
    if (def.metric !== metric) continue;
    const state = player.missions.find((m) => m.id === def.id);
    if (!state || state.claimed || state.progress >= def.target) continue;
    const prev = state.progress;
    state.progress = Math.min(def.target, state.progress + delta);
    if (state.progress !== prev) {
      updates.push(`${def.title}: ${state.progress}/${def.target}`);
    }
  }
  return updates;
}

function buildLeaderboard(sortBy: string): LeaderboardEntry[] {
  const entries: LeaderboardEntry[] = Object.values(store.players).map((p) => ({
    playerId: p.id,
    username: p.username,
    avatarId: p.avatarId,
    frameColor: p.frameColor,
    level: p.level,
    totalXp: p.totalXp,
    wins: p.wins,
    matches: p.matches,
    eliminations: p.eliminations,
    bestZombieWave: p.bestZombieWave,
  }));

  entries.sort((a, b) => {
    if (sortBy === 'wins') return b.wins - a.wins || b.totalXp - a.totalXp;
    if (sortBy === 'xp') return b.totalXp - a.totalXp;
    if (sortBy === 'elims') return b.eliminations - a.eliminations;
    if (sortBy === 'zombies') return b.bestZombieWave - a.bestZombieWave;
    return b.level - a.level || b.totalXp - a.totalXp;
  });

  return entries.slice(0, 50);
}

// ============================================================================
// REAL WEBSOCKET MULTIPLAYER ROOMS
// ============================================================================

interface WsClient {
  ws: WebSocket;
  playerId: string;
  name: string;
  roomCode: string | null;
}

const rooms = new Map<string, RoomState>();
const clients = new Set<WsClient>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  if (rooms.has(code)) return generateRoomCode();
  return code;
}

function createEmptySlots(): RoomSlot[] {
  const slots: RoomSlot[] = [];
  for (let i = 0; i < 6; i++) {
    slots.push({
      slotIndex: i,
      team: i < 3 ? 'blue' : 'red',
      occupantType: 'empty',
      heroId: 'vex',
      ready: false,
    });
  }
  return slots;
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(roomCode: string, payload: unknown, exceptPlayerId?: string): void {
  for (const c of clients) {
    if (c.roomCode === roomCode && c.playerId !== exceptPlayerId) {
      sendJson(c.ws, payload);
    }
  }
}

function broadcastPresence(): void {
  const payload = { type: 'presence', onlineCount: clients.size };
  for (const c of clients) {
    sendJson(c.ws, payload);
  }
}

function leaveCurrentRoom(client: WsClient): void {
  if (!client.roomCode) return;
  const code = client.roomCode;
  client.roomCode = null;
  const room = rooms.get(code);
  if (!room) return;

  for (const slot of room.slots) {
    if (slot.occupantType === 'human' && slot.playerId === client.playerId) {
      slot.occupantType = 'empty';
      slot.playerId = undefined;
      slot.name = undefined;
      slot.ready = false;
      slot.isHost = false;
    }
  }

  const remainingHumans = room.slots.filter((s) => s.occupantType === 'human');
  if (remainingHumans.length === 0) {
    rooms.delete(code);
    return;
  }

  if (room.hostPlayerId === client.playerId) {
    const newHost = remainingHumans[0];
    room.hostPlayerId = newHost.playerId || '';
    newHost.isHost = true;
  }

  broadcastRoom(code, { type: 'room:state', room });
}

function handleWsMessage(client: WsClient, raw: string): void {
  let msg: Record<string, unknown>;
  try {
    msg = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return;
  }

  const type = String(msg.type || '');

  if (type === 'auth') {
    client.playerId = sanitizeId(msg.playerId);
    const p = getOrCreatePlayer(client.playerId);
    client.name = p.username;
    sendJson(client.ws, {
      type: 'auth:ok',
      playerId: client.playerId,
      name: client.name,
      onlineCount: clients.size,
    });
    return;
  }

  if (type === 'ping') {
    sendJson(client.ws, { type: 'pong', ts: msg.ts });
    return;
  }

  if (type === 'room:create') {
    leaveCurrentRoom(client);
    const mode: GameMode =
      msg.mode === 'zombies' || msg.mode === 'training' ? msg.mode : 'team_battle';
    const defaultMap: MapId = mode === 'zombies' ? 'reactor_district' : 'dust_district';
    const requestedMap = String(msg.mapId || defaultMap) as MapId;
    const mapId: MapId = MAP_MAP[requestedMap] ? requestedMap : defaultMap;
    const botDifficulty: BotDifficulty =
      msg.botDifficulty === 'easy' ||
      msg.botDifficulty === 'hard' ||
      msg.botDifficulty === 'expert'
        ? msg.botDifficulty
        : 'normal';
    const heroId: HeroId = HERO_MAP[String(msg.heroId || 'vex')]
      ? (String(msg.heroId) as HeroId)
      : 'vex';

    const code = generateRoomCode();
    const slots = createEmptySlots();
    slots[0] = {
      slotIndex: 0,
      team: 'blue',
      occupantType: 'human',
      playerId: client.playerId,
      name: client.name,
      heroId,
      ready: true,
      isHost: true,
    };

    const room: RoomState = {
      code,
      hostPlayerId: client.playerId,
      mode,
      mapId,
      status: 'lobby',
      botDifficulty,
      targetScore: TEAM_BATTLE_TARGET_SCORE,
      slots,
      blueScore: 0,
      redScore: 0,
      createdAt: Date.now(),
    };
    rooms.set(code, room);
    client.roomCode = code;
    sendJson(client.ws, { type: 'room:state', room });
    return;
  }

  if (type === 'room:join') {
    const code = String(msg.code || '')
      .trim()
      .toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      sendJson(client.ws, { type: 'room:error', error: `Room "${code}" not found.` });
      return;
    }
    leaveCurrentRoom(client);

    // Try empty slot first, otherwise replace a bot if full
    let openSlot = room.slots.find((s) => s.occupantType === 'empty');
    if (!openSlot) {
      openSlot = room.slots.find((s) => s.occupantType === 'bot');
    }
    if (!openSlot) {
      sendJson(client.ws, { type: 'room:error', error: 'Room is full (6/6 humans).' });
      return;
    }
    const heroId: HeroId = HERO_MAP[String(msg.heroId || 'vex')]
      ? (String(msg.heroId) as HeroId)
      : 'vex';
    openSlot.occupantType = 'human';
    openSlot.playerId = client.playerId;
    openSlot.name = client.name;
    openSlot.heroId = heroId;
    openSlot.botDifficulty = undefined;
    openSlot.ready = true;
    openSlot.isHost = room.hostPlayerId === client.playerId;

    client.roomCode = code;
    broadcastRoom(code, { type: 'room:state', room });
    return;
  }

  if (type === 'room:leave') {
    leaveCurrentRoom(client);
    sendJson(client.ws, { type: 'room:left' });
    return;
  }

  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  if (!room) return;

  if (type === 'room:select_team') {
    const targetTeam: TeamId = msg.team === 'red' ? 'red' : 'blue';
    const current = room.slots.find(
      (s) => s.occupantType === 'human' && s.playerId === client.playerId,
    );
    if (!current || current.team === targetTeam) return;
    const free = room.slots.find(
      (s) => s.team === targetTeam && s.occupantType === 'empty',
    );
    if (!free) {
      sendJson(client.ws, {
        type: 'room:error',
        error: `${targetTeam.toUpperCase()} team has no open slots.`,
      });
      return;
    }
    free.occupantType = 'human';
    free.playerId = current.playerId;
    free.name = current.name;
    free.heroId = current.heroId;
    free.ready = current.ready;
    free.isHost = current.isHost;

    current.occupantType = 'empty';
    current.playerId = undefined;
    current.name = undefined;
    current.ready = false;
    current.isHost = false;

    broadcastRoom(room.code, { type: 'room:state', room });
    return;
  }

  if (type === 'room:select_hero') {
    const heroId = String(msg.heroId || '');
    if (!HERO_MAP[heroId]) return;
    const slot = room.slots.find(
      (s) => s.occupantType === 'human' && s.playerId === client.playerId,
    );
    if (!slot) return;
    slot.heroId = heroId as HeroId;
    broadcastRoom(room.code, { type: 'room:state', room });
    return;
  }

  if (type === 'room:update_config' && room.hostPlayerId === client.playerId) {
    if (msg.mapId && MAP_MAP[String(msg.mapId)]) {
      room.mapId = String(msg.mapId) as MapId;
    }
    if (
      msg.mode === 'team_battle' ||
      msg.mode === 'zombies' ||
      msg.mode === 'training'
    ) {
      room.mode = msg.mode;
    }
    if (
      msg.botDifficulty === 'easy' ||
      msg.botDifficulty === 'normal' ||
      msg.botDifficulty === 'hard' ||
      msg.botDifficulty === 'expert'
    ) {
      room.botDifficulty = msg.botDifficulty;
      for (const s of room.slots) {
        if (s.occupantType === 'bot') {
          s.botDifficulty = room.botDifficulty;
        }
      }
    }
    broadcastRoom(room.code, { type: 'room:state', room });
    return;
  }

  if (type === 'room:add_bot' && room.hostPlayerId === client.playerId) {
    const team: TeamId = msg.team === 'red' ? 'red' : 'blue';
    const slot = room.slots.find((s) => s.team === team && s.occupantType === 'empty');
    if (!slot) return;
    const botIndex = room.slots.filter((s) => s.occupantType === 'bot').length;
    const hero = HEROES[(botIndex + slot.slotIndex) % HEROES.length];
    slot.occupantType = 'bot';
    slot.playerId = `bot_${slot.slotIndex}`;
    slot.name = BOT_NAMES[slot.slotIndex % BOT_NAMES.length];
    slot.heroId = hero.id;
    slot.botDifficulty = room.botDifficulty;
    slot.ready = true;
    broadcastRoom(room.code, { type: 'room:state', room });
    return;
  }

  if (type === 'room:remove_bot' && room.hostPlayerId === client.playerId) {
    const slotIndex = Number(msg.slotIndex);
    const slot = room.slots[slotIndex];
    if (!slot || slot.occupantType !== 'bot') return;
    slot.occupantType = 'empty';
    slot.playerId = undefined;
    slot.name = undefined;
    slot.botDifficulty = undefined;
    slot.ready = false;
    broadcastRoom(room.code, { type: 'room:state', room });
    return;
  }

  if (type === 'room:start' && room.hostPlayerId === client.playerId) {
    room.status = 'playing';
    room.blueScore = 0;
    room.redScore = 0;
    broadcastRoom(room.code, { type: 'room:started', room });
    return;
  }

  // Real-time match synchronization relay
  if (type === 'match:state') {
    const slot = room.slots.find(
      (s) => s.occupantType === 'human' && s.playerId === client.playerId,
    );
    broadcastRoom(
      room.code,
      {
        type: 'match:state',
        playerId: client.playerId,
        name: client.name,
        team: slot?.team || 'blue',
        heroId: slot?.heroId || 'vex',
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
        z: Number(msg.z) || 0,
        yaw: Number(msg.yaw) || 0,
        pitch: Number(msg.pitch) || 0,
        hp: Number(msg.hp) || 100,
        crouching: Boolean(msg.crouching),
        weaponSlot: msg.weaponSlot === 2 ? 2 : msg.weaponSlot === 3 ? 3 : 1,
        reloading: Boolean(msg.reloading),
        grounded: msg.grounded !== false,
        speed: Math.min(20, Math.max(0, Number(msg.speed) || 0)),
      },
      client.playerId,
    );
    return;
  }

  if (type === 'match:shoot') {
    broadcastRoom(
      room.code,
      {
        type: 'match:shoot',
        playerId: client.playerId,
        origin: msg.origin,
        dir: msg.dir,
        color: msg.color,
      },
      client.playerId,
    );
    return;
  }

  if (type === 'match:hit') {
    const targetPlayerId = String(msg.targetPlayerId || '');
    const damage = Math.min(60, Math.max(1, Number(msg.damage) || 0));
    broadcastRoom(room.code, {
      type: 'match:hit',
      attackerId: client.playerId,
      targetPlayerId,
      damage,
    });
    return;
  }

  if (type === 'match:elim') {
    const victimTeam: TeamId = msg.victimTeam === 'blue' ? 'blue' : 'red';
    const killerTeam: TeamId = msg.killerTeam === 'red' ? 'red' : 'blue';
    if (killerTeam !== victimTeam && room.mode === 'team_battle') {
      if (killerTeam === 'blue') room.blueScore += 1;
      else room.redScore += 1;
    }
    broadcastRoom(room.code, {
      type: 'match:elim',
      killerName: String(msg.killerName || client.name),
      killerTeam,
      victimName: String(msg.victimName || 'TARGET'),
      victimTeam,
      weapon: String(msg.weapon || 'Blaster'),
      blueScore: room.blueScore,
      redScore: room.redScore,
    });
    return;
  }

  if (type === 'match:return_lobby') {
    room.status = 'lobby';
    broadcastRoom(room.code, { type: 'room:state', room });
  }
}

// ============================================================================
// EXPRESS APP & API ROUTES
// ============================================================================

async function startServer() {
  loadStore();

  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, online: clients.size, activeRooms: rooms.size });
  });

  app.get('/api/player/:id', (req, res) => {
    const player = getOrCreatePlayer(req.params.id);
    res.json(player);
  });

  app.patch('/api/player/:id', (req, res) => {
    const player = getOrCreatePlayer(req.params.id);
    const body = req.body as Record<string, unknown>;

    if (typeof body.username === 'string') {
      player.username = sanitizeUsername(body.username, player.username);
      for (const c of clients) {
        if (c.playerId === player.id) c.name = player.username;
      }
    }
    if (typeof body.avatarId === 'string') {
      player.avatarId = body.avatarId.slice(0, 32);
    }
    if (typeof body.frameColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.frameColor)) {
      player.frameColor = body.frameColor;
    }
    if (typeof body.selectedHeroId === 'string' && HERO_MAP[body.selectedHeroId]) {
      player.selectedHeroId = body.selectedHeroId as HeroId;
    }
    if (typeof body.selectedMapId === 'string' && MAP_MAP[body.selectedMapId]) {
      player.selectedMapId = body.selectedMapId as MapId;
    }
    if (body.equipHeroSkin && typeof body.equipHeroSkin === 'object') {
      const { heroId, itemId } = body.equipHeroSkin as { heroId: string; itemId: string | null };
      if (HERO_MAP[heroId]) {
        if (!itemId) {
          delete player.equippedHeroSkins[heroId];
        } else if (player.ownedItemIds.includes(itemId)) {
          player.equippedHeroSkins[heroId] = itemId;
        }
      }
    }
    if (body.equipWeaponSkin && typeof body.equipWeaponSkin === 'object') {
      const { weaponId, itemId } = body.equipWeaponSkin as { weaponId: string; itemId: string | null };
      if (!itemId) {
        delete player.equippedWeaponSkins[weaponId];
      } else if (player.ownedItemIds.includes(itemId)) {
        player.equippedWeaponSkins[weaponId] = itemId;
      }
    }
    if (body.markNotificationsRead) {
      for (const n of player.notifications) n.read = true;
    }

    player.updatedAt = new Date().toISOString();
    scheduleSave();
    res.json(player);
  });

  app.post('/api/economy/purchase', (req, res) => {
    const { playerId, itemId } = req.body as { playerId?: string; itemId?: string };
    const player = getOrCreatePlayer(String(playerId || ''));
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }
    if (player.ownedItemIds.includes(item.id)) {
      res.status(409).json({ error: 'Item already owned.' });
      return;
    }
    if (player.coins < item.price) {
      res.status(400).json({ error: 'Insufficient District Coins.' });
      return;
    }

    applyCoins(player, -item.price, `Purchased ${item.name}`);
    player.ownedItemIds.push(item.id);
    if (item.category === 'hero_skins' && item.targetHeroId) {
      player.equippedHeroSkins[item.targetHeroId] = item.id;
    }
    if (item.category === 'profile_items' && item.id.startsWith('profile_frame_')) {
      player.frameColor = item.color;
    }
    if (item.avatarCode) {
      player.avatarId = item.avatarCode;
    }
    checkAchievements(player);
    player.updatedAt = new Date().toISOString();
    scheduleSave();
    res.json({ player, item });
  });

  app.post('/api/rewards/daily', (req, res) => {
    const { playerId } = req.body as { playerId?: string };
    const player = getOrCreatePlayer(String(playerId || ''));
    const today = todayKey();
    if (player.lastDailyClaimDate === today) {
      res.status(409).json({ error: 'Daily reward already claimed today.' });
      return;
    }

    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const nextStreak =
      player.lastDailyClaimDate === yesterday ? (player.dailyStreak % 7) + 1 : 1;
    const reward = DAILY_REWARDS.find((r) => r.day === nextStreak) || DAILY_REWARDS[0];

    player.dailyStreak = nextStreak;
    player.lastDailyClaimDate = today;
    applyCoins(player, reward.coins, `Daily Reward — Day ${nextStreak}`);
    if (reward.bonusItemId && !player.ownedItemIds.includes(reward.bonusItemId)) {
      player.ownedItemIds.push(reward.bonusItemId);
    }
    player.updatedAt = new Date().toISOString();
    scheduleSave();
    res.json({ player, reward });
  });

  app.post('/api/missions/claim', (req, res) => {
    const { playerId, missionId } = req.body as { playerId?: string; missionId?: string };
    const player = getOrCreatePlayer(String(playerId || ''));
    ensureMissionsCurrent(player);

    const def = MISSIONS.find((m) => m.id === missionId);
    const state = player.missions.find((m) => m.id === missionId);
    if (!def || !state) {
      res.status(404).json({ error: 'Mission not found.' });
      return;
    }
    if (state.claimed) {
      res.status(409).json({ error: 'Mission reward already claimed.' });
      return;
    }
    if (state.progress < def.target) {
      res.status(400).json({ error: 'Mission objective not yet completed.' });
      return;
    }

    state.claimed = true;
    applyCoins(player, def.rewardCoins, `Mission: ${def.title}`);
    const xpResult = applyXp(player, def.rewardXp);
    checkAchievements(player);
    player.updatedAt = new Date().toISOString();
    scheduleSave();
    res.json({ player, rewardCoins: def.rewardCoins, rewardXp: def.rewardXp, xpResult });
  });

  app.post('/api/match/commit', (req, res) => {
    const body = req.body as {
      playerId?: string;
      mode?: GameMode;
      mapId?: MapId;
      heroId?: HeroId;
      winner?: TeamId | 'survival';
      playerTeam?: TeamId;
      blueScore?: number;
      redScore?: number;
      eliminations?: number;
      deaths?: number;
      assists?: number;
      trainingHits?: number;
      waveReached?: number;
      mvp?: boolean;
    };

    const player = getOrCreatePlayer(String(body.playerId || ''));
    const mode: GameMode =
      body.mode === 'zombies' || body.mode === 'training' ? body.mode : 'team_battle';
    const mapId: MapId = MAP_MAP[String(body.mapId || 'dust_district')]
      ? (String(body.mapId) as MapId)
      : 'dust_district';
    const heroId: HeroId = HERO_MAP[String(body.heroId || 'vex')]
      ? (String(body.heroId) as HeroId)
      : 'vex';

    // Clamp stats defensively (server-authoritative reward calculation)
    const eliminations = Math.min(80, Math.max(0, Math.round(Number(body.eliminations) || 0)));
    const deaths = Math.min(80, Math.max(0, Math.round(Number(body.deaths) || 0)));
    const assists = Math.min(60, Math.max(0, Math.round(Number(body.assists) || 0)));
    const trainingHits = Math.min(100, Math.max(0, Math.round(Number(body.trainingHits) || 0)));
    const waveReached = Math.min(50, Math.max(0, Math.round(Number(body.waveReached) || 0)));
    const blueScore = Math.min(45, Math.max(0, Math.round(Number(body.blueScore) || 0)));
    const redScore = Math.min(45, Math.max(0, Math.round(Number(body.redScore) || 0)));

    let xpEarned = 0;
    let coinsEarned = 0;
    const missionUpdates: string[] = [];

    if (mode === 'training') {
      // Training does not alter competitive stats
      xpEarned = Math.min(80, trainingHits * 3);
      coinsEarned = Math.min(40, Math.floor(trainingHits * 1.5));
      missionUpdates.push(...updateMissionProgress(player, 'training_hits', trainingHits));
    } else if (mode === 'zombies') {
      player.matches += 1;
      player.eliminations += eliminations;
      player.deaths += deaths;
      if (waveReached > player.bestZombieWave) {
        player.bestZombieWave = waveReached;
      }
      player.heroUsage[heroId] = (player.heroUsage[heroId] || 0) + 1;
      player.mapUsage[mapId] = (player.mapUsage[mapId] || 0) + 1;

      xpEarned = 80 + waveReached * 65 + Math.min(250, eliminations * 6);
      coinsEarned = 50 + waveReached * 35 + Math.min(120, eliminations * 2);

      missionUpdates.push(...updateMissionProgress(player, 'matches', 1));
      missionUpdates.push(...updateMissionProgress(player, 'zombies_waves', waveReached));
      missionUpdates.push(...updateMissionProgress(player, 'eliminations', eliminations));

      player.recentMatches.unshift({
        id: crypto.randomUUID(),
        mode,
        mapId,
        heroId,
        result: 'survival',
        blueScore: waveReached,
        redScore: 0,
        waveReached,
        eliminations,
        deaths,
        assists: 0,
        xpEarned,
        coinsEarned,
        mvp: false,
        playedAt: new Date().toISOString(),
      });
    } else {
      const playerTeam: TeamId = body.playerTeam === 'red' ? 'red' : 'blue';
      const won = body.winner === playerTeam;
      const mvp = Boolean(body.mvp);

      player.matches += 1;
      if (won) player.wins += 1;
      else player.losses += 1;
      player.eliminations += eliminations;
      player.deaths += deaths;
      player.assists += assists;
      player.heroUsage[heroId] = (player.heroUsage[heroId] || 0) + 1;
      player.mapUsage[mapId] = (player.mapUsage[mapId] || 0) + 1;

      xpEarned =
        110 +
        (won ? 90 : 0) +
        (mvp ? 45 : 0) +
        Math.min(220, eliminations * 12 + assists * 6);
      coinsEarned =
        65 + (won ? 55 : 0) + (mvp ? 35 : 0) + Math.min(100, eliminations * 4);

      missionUpdates.push(...updateMissionProgress(player, 'matches', 1));
      if (won) missionUpdates.push(...updateMissionProgress(player, 'wins', 1));
      missionUpdates.push(...updateMissionProgress(player, 'eliminations', eliminations));
      missionUpdates.push(...updateMissionProgress(player, 'assists', assists));

      player.recentMatches.unshift({
        id: crypto.randomUUID(),
        mode,
        mapId,
        heroId,
        result: won ? 'victory' : 'defeat',
        blueScore,
        redScore,
        eliminations,
        deaths,
        assists,
        xpEarned,
        coinsEarned,
        mvp,
        playedAt: new Date().toISOString(),
      });
    }

    if (player.recentMatches.length > 20) {
      player.recentMatches.length = 20;
    }

    const xpRes = applyXp(player, xpEarned);
    if (coinsEarned > 0) {
      applyCoins(
        player,
        coinsEarned,
        mode === 'zombies'
          ? `Zombies Wave ${waveReached}`
          : mode === 'training'
            ? 'Training Session'
            : 'Team Battle Reward',
      );
    }
    const newAchievements = checkAchievements(player);
    player.updatedAt = new Date().toISOString();
    scheduleSave();

    res.json({
      player,
      xpEarned,
      coinsEarned,
      leveledUp: xpRes.leveledUp,
      newLevel: player.level,
      missionUpdates,
      newAchievements,
    });
  });

  app.get('/api/leaderboard', (req, res) => {
    const sortBy = String(req.query.sort || 'level');
    res.json(buildLeaderboard(sortBy));
  });

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values())
      .filter((r) => r.status === 'lobby')
      .map((r) => ({
        code: r.code,
        mode: r.mode,
        mapId: r.mapId,
        botDifficulty: r.botDifficulty,
        humans: r.slots.filter((s) => s.occupantType === 'human').length,
        bots: r.slots.filter((s) => s.occupantType === 'bot').length,
      }));
    res.json(list);
  });

  // HTTP server shared between Express and WebSocketServer
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const client: WsClient = {
      ws,
      playerId: `guest_${crypto.randomBytes(3).toString('hex')}`,
      name: 'PLAYER',
      roomCode: null,
    };
    clients.add(client);
    broadcastPresence();

    ws.on('message', (data) => {
      handleWsMessage(client, String(data));
    });

    ws.on('close', () => {
      leaveCurrentRoom(client);
      clients.delete(client);
      broadcastPresence();
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`LAST DISTRICT server running on http://localhost:${PORT}`);
  });
}

startServer();
