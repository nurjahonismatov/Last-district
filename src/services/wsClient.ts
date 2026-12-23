import type {
  BotDifficulty,
  GameMode,
  HeroId,
  MapId,
  RemoteActorState,
  RoomState,
  TeamId,
} from '../../shared/types.ts';

type WsEventMap = {
  connected: { onlineCount: number };
  disconnected: void;
  presence: { onlineCount: number };
  roomState: { room: RoomState };
  roomStarted: { room: RoomState };
  roomLeft: void;
  roomError: { error: string };
  matchState: RemoteActorState;
  matchShoot: {
    playerId: string;
    origin: [number, number, number];
    dir: [number, number, number];
    color: string;
  };
  matchHit: { attackerId: string; targetPlayerId: string; damage: number };
  matchElim: {
    killerName: string;
    killerTeam: TeamId;
    victimName: string;
    victimTeam: TeamId;
    weapon: string;
    blueScore: number;
    redScore: number;
  };
  pong: { rttMs: number };
};

type Listener<K extends keyof WsEventMap> = (data: WsEventMap[K]) => void;

class DistrictWsClient {
  private ws: WebSocket | null = null;
  private playerId = '';
  private listeners: Partial<Record<keyof WsEventMap, Set<Listener<never>>>> = {};
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  public onlineCount = 1;
  public pingMs = 18;
  public connected = false;

  public connect(playerId: string): void {
    this.playerId = playerId;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        this.send({ type: 'auth', playerId: this.playerId });
        this.startPingLoop();
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
          this.handleMessage(msg);
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        this.connected = false;
        this.ws = null;
        this.stopPingLoop();
        this.emit('disconnected', undefined as void);
        if (!this.reconnectTimer) {
          this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connect(this.playerId);
          }, 2500);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      this.connected = false;
    }
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.pingTimer = setInterval(() => {
      this.send({ type: 'ping', ts: performance.now() });
    }, 4000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private handleMessage(msg: Record<string, unknown>): void {
    const type = String(msg.type || '');
    if (type === 'auth:ok') {
      this.onlineCount = Number(msg.onlineCount) || 1;
      this.emit('connected', { onlineCount: this.onlineCount });
    } else if (type === 'presence') {
      this.onlineCount = Number(msg.onlineCount) || 1;
      this.emit('presence', { onlineCount: this.onlineCount });
    } else if (type === 'room:state') {
      this.emit('roomState', { room: msg.room as RoomState });
    } else if (type === 'room:started') {
      this.emit('roomStarted', { room: msg.room as RoomState });
    } else if (type === 'room:left') {
      this.emit('roomLeft', undefined as void);
    } else if (type === 'room:error') {
      this.emit('roomError', { error: String(msg.error || 'Room error') });
    } else if (type === 'match:state') {
      this.emit('matchState', msg as unknown as RemoteActorState);
    } else if (type === 'match:shoot') {
      this.emit('matchShoot', msg as unknown as WsEventMap['matchShoot']);
    } else if (type === 'match:hit') {
      this.emit('matchHit', msg as unknown as WsEventMap['matchHit']);
    } else if (type === 'match:elim') {
      this.emit('matchElim', msg as unknown as WsEventMap['matchElim']);
    } else if (type === 'pong') {
      const rtt = Math.max(1, Math.round(performance.now() - Number(msg.ts || 0)));
      this.pingMs = rtt;
      this.emit('pong', { rttMs: rtt });
    }
  }

  public on<K extends keyof WsEventMap>(event: K, fn: Listener<K>): () => void {
    if (!this.listeners[event]) {
      this.listeners[event] = new Set();
    }
    const set = this.listeners[event] as Set<Listener<K>>;
    set.add(fn);
    return () => {
      set.delete(fn);
    };
  }

  private emit<K extends keyof WsEventMap>(event: K, data: WsEventMap[K]): void {
    const set = this.listeners[event] as Set<Listener<K>> | undefined;
    if (!set) return;
    for (const fn of set) fn(data);
  }

  public send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public createRoom(mode: GameMode, mapId: MapId, botDifficulty: BotDifficulty, heroId: HeroId): void {
    this.send({ type: 'room:create', mode, mapId, botDifficulty, heroId });
  }

  public joinRoom(code: string, heroId: HeroId): void {
    this.send({ type: 'room:join', code, heroId });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
  }

  public selectTeam(team: TeamId): void {
    this.send({ type: 'room:select_team', team });
  }

  public selectHero(heroId: HeroId): void {
    this.send({ type: 'room:select_hero', heroId });
  }

  public updateConfig(cfg: { mapId?: MapId; mode?: GameMode; botDifficulty?: BotDifficulty }): void {
    this.send({ type: 'room:update_config', ...cfg });
  }

  public addBot(team: TeamId): void {
    this.send({ type: 'room:add_bot', team });
  }

  public removeBot(slotIndex: number): void {
    this.send({ type: 'room:remove_bot', slotIndex });
  }

  public startRoomMatch(): void {
    this.send({ type: 'room:start' });
  }

  public sendMatchState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    hp: number;
    crouching: boolean;
    weaponSlot?: 1 | 2 | 3;
    reloading?: boolean;
    grounded?: boolean;
    speed?: number;
  }): void {
    this.send({ type: 'match:state', ...state });
  }

  public sendMatchShoot(
    origin: [number, number, number],
    dir: [number, number, number],
    color: string,
  ): void {
    this.send({ type: 'match:shoot', origin, dir, color });
  }

  public sendMatchHit(targetPlayerId: string, damage: number): void {
    this.send({ type: 'match:hit', targetPlayerId, damage });
  }

  public sendMatchElim(payload: {
    killerName: string;
    killerTeam: TeamId;
    victimName: string;
    victimTeam: TeamId;
    weapon: string;
  }): void {
    this.send({ type: 'match:elim', ...payload });
  }

  public returnToLobby(): void {
    this.send({ type: 'match:return_lobby' });
  }
}

export const wsClient = new DistrictWsClient();
