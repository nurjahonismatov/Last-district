import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  HEROES,
  HERO_MAP,
  OVERTIME_DURATION_SEC,
  TEAM_BATTLE_DURATION_SEC,
  TEAM_BATTLE_TARGET_SCORE,
  WEAPONS,
} from '../../shared/constants.ts';
import type {
  ActiveMatchConfig,
  BotDifficulty,
  GameSettings,
  HeroId,
  HudSnapshot,
  MatchCombatantStat,
  MatchSummary,
  RemoteActorState,
  TeamId,
  WeaponSlot,
} from '../../shared/types.ts';
import { wsClient } from '../services/wsClient.ts';
import { soundFx, type ImpactSurface } from './audio.ts';
import {
  buildCatalogAssetMesh,
  buildHeroModel,
  buildKnifeMesh,
  buildWeaponMesh,
  buildZombieModel,
  disposeObject3D,
  type HeroRig,
  type ZombieArchetype,
} from './heroModels.ts';
import { buildArenaMap, resolveMapPhysics, type ColliderBox } from './mapBuilders.ts';
import { WEAPON_ASSET_LIBRARY } from './weaponCatalog.ts';
import {
  afterSoftwareDraw,
  applyRendererQuality,
  configureRenderer,
  createBulletDecalTexture,
  createMuzzleFlashTexture,
  createSmokePuffTexture,
  detectSoftwareGl,
} from './proceduralTextures.ts';

interface BotActor {
  id: string;
  name: string;
  team: TeamId;
  heroId: HeroId;
  difficulty: BotDifficulty;
  rig: HeroRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  fireCooldown: number;
  ammo: number;
  reloadTimer: number;
  state: 'patrol' | 'engage' | 'hunt' | 'retreat';
  waypoint: THREE.Vector3;
  lastKnownPos: THREE.Vector3 | null;
  lastSeenTimer: number;
  strafeSign: number;
  strafeTimer: number;
  steerSign: number;
  stuckTimer: number;
  lastCheckPos: THREE.Vector3;
  eliminations: number;
  deaths: number;
  assists: number;
  damage: number;
  lastDamagedBy?: string;
  hitFlash: number;
  walkPhase: number;
  recoilAnim: number;
  muzzleTimer: number;
  muzzleFlashSprite?: THREE.Sprite;
  lastPos: THREE.Vector3;
}

interface ZombieActor {
  id: string;
  archetype: ZombieArchetype;
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackCooldown: number;
  walkPhase: number;
  hitFlash: number;
  slowTimer: number;
  flankAngle: number;
  steerSign: number;
  stuckTimer: number;
  lastCheckPos: THREE.Vector3;
  specialCooldown: number;
  surgeTimer: number;
}

interface TrainingTarget {
  id: string;
  mesh: THREE.Group;
  basePos: THREE.Vector3;
  pos: THREE.Vector3;
  moving: boolean;
  phase: number;
  hp: number;
  maxHp: number;
  respawnTimer: number;
}

interface RemotePlayer {
  playerId: string;
  name: string;
  team: TeamId;
  heroId: HeroId;
  rig: HeroRig;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  targetPitch: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  crouching: boolean;
  weaponSlot: WeaponSlot;
  reloading: boolean;
  grounded: boolean;
  speed: number;
  walkPhase: number;
  recoilAnim: number;
  muzzleTimer: number;
  muzzleFlashSprite?: THREE.Sprite;
  eliminations: number;
  deaths: number;
  assists: number;
  damage: number;
}

interface TracerVfx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface SparkVfx {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface PuffVfx {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
}

export interface FpsEngineController {
  requestLock: () => void;
  setPaused: (paused: boolean) => void;
  togglePause: () => void;
  updateSettings: (settings: GameSettings) => void;
  switchHero: (heroId: HeroId) => void;
  switchSlot: (slot: WeaponSlot) => void;
  setTouchMove: (x: number, y: number) => void;
  applyTouchLook: (dx: number, dy: number) => void;
  setTouchFire: (active: boolean) => void;
  toggleScope: () => void;
  triggerJump: () => void;
  toggleCrouch: () => void;
  triggerReload: () => void;
  triggerAbility: (slot: 'Q' | 'E') => void;
  finishMatchEarly: () => void;
  dispose: () => void;
}

const BOT_CALLSIGNS = ['VORTEX', 'STRIKER', 'SENTINEL', 'NEXUS', 'KINETIC', 'PULSE'];

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _endPoint = new THREE.Vector3();
const _muzzleWorld = new THREE.Vector3();
const _intersectTmp = new THREE.Vector3();
const _botFrom = new THREE.Vector3();
const _botTo = new THREE.Vector3();
const _ray = new THREE.Ray();
const _box = new THREE.Box3();

const _losDir = new THREE.Vector3();
const _steerTmp = new THREE.Vector3();
const _hitNormal = new THREE.Vector3(0, 1, 0);
const _bestNormal = new THREE.Vector3(0, 1, 0);
const _decalUp = new THREE.Vector3(0, 0, 1);
const _camRight = new THREE.Vector3();
const _audioDelta = new THREE.Vector3();

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function computeBoxNormal(box: ColliderBox, pt: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  const dxMin = Math.abs(pt.x - box.minX);
  const dxMax = Math.abs(pt.x - box.maxX);
  const dyMin = Math.abs(pt.y - box.minY);
  const dyMax = Math.abs(pt.y - box.maxY);
  const dzMin = Math.abs(pt.z - box.minZ);
  const dzMax = Math.abs(pt.z - box.maxZ);
  const m = Math.min(dxMin, dxMax, dyMin, dyMax, dzMin, dzMax);
  if (m === dyMax) return out.set(0, 1, 0);
  if (m === dyMin) return out.set(0, -1, 0);
  if (m === dxMin) return out.set(-1, 0, 0);
  if (m === dxMax) return out.set(1, 0, 0);
  if (m === dzMin) return out.set(0, 0, -1);
  return out.set(0, 0, 1);
}

interface SidearmSpec {
  catalogId: string;
  name: string;
  damage: number;
  fireRate: number;
  magazineSize: number;
  reloadSec: number;
  spread: number;
  range: number;
  color: string;
}

const HERO_SIDEARMS: Record<HeroId, SidearmSpec> = {
  vex: { catalogId: 'pulse_x_electric_sidearm', name: 'Pulse-X Pistol', damage: 22, fireRate: 5.5, magazineSize: 16, reloadSec: 1.05, spread: 0.018, range: 62, color: '#EC4899' },
  titan: { catalogId: 'amber_volt_revolver', name: 'Amber Revolver', damage: 34, fireRate: 3.1, magazineSize: 8, reloadSec: 1.25, spread: 0.014, range: 70, color: '#FACC15' },
  shade: { catalogId: 'ion_needle_pistol', name: 'Ion Needle', damage: 24, fireRate: 5.2, magazineSize: 14, reloadSec: 1.0, spread: 0.012, range: 72, color: '#A855F7' },
  nova: { catalogId: 'hyper_vector_pistol', name: 'Hyper Vector', damage: 20, fireRate: 6.2, magazineSize: 18, reloadSec: 1.0, spread: 0.02, range: 58, color: '#06B6D4' },
  orbit: { catalogId: 'glacial_dart_pistol', name: 'Glacial Dart', damage: 21, fireRate: 5.0, magazineSize: 15, reloadSec: 1.05, spread: 0.013, range: 68, color: '#38BDF8' },
  blitz: { catalogId: 'zephyr_burst_smg', name: 'Zephyr Pistol', damage: 17, fireRate: 8.2, magazineSize: 22, reloadSec: 1.1, spread: 0.026, range: 52, color: '#22D3EE' },
  frost: { catalogId: 'cryo_frost_emitter', name: 'Cryo Sidearm', damage: 20, fireRate: 4.8, magazineSize: 14, reloadSec: 1.15, spread: 0.018, range: 55, color: '#38BDF8' },
  spark: { catalogId: 'crimson_viper_compact', name: 'Crimson Viper', damage: 23, fireRate: 5.8, magazineSize: 16, reloadSec: 1.0, spread: 0.017, range: 60, color: '#EF4444' },
};

function getDifficultyParams(diff: BotDifficulty) {
  switch (diff) {
    case 'easy':
      return { accuracy: 0.44, fireInterval: 0.88, speedMul: 0.82, reactionDmg: 0.65 };
    case 'hard':
      return { accuracy: 0.78, fireInterval: 0.42, speedMul: 1.08, reactionDmg: 1.05 };
    case 'expert':
      return { accuracy: 0.91, fireInterval: 0.32, speedMul: 1.16, reactionDmg: 1.25 };
    default:
      return { accuracy: 0.64, fireInterval: 0.6, speedMul: 0.98, reactionDmg: 0.86 };
  }
}

function detectTouchCapable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

export function mountFpsEngine(
  container: HTMLElement,
  config: ActiveMatchConfig,
  initialSettings: GameSettings,
  localPlayerName: string,
  localPlayerId: string,
  callbacks: {
    onHudUpdate: (hud: HudSnapshot) => void;
    onMatchComplete: (summary: MatchSummary) => void;
    onExitToMenu: () => void;
  },
): FpsEngineController {
  const isSoftwareGl = detectSoftwareGl();
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  let settings: GameSettings = { ...initialSettings };
  configureRenderer(renderer, isSoftwareGl, settings.graphicsQuality);
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  pmrem.dispose();
  let activeHeroId: HeroId = config.heroId;
  let activeHero = HERO_MAP[activeHeroId] || HERO_MAP.vex;
  let activeWeapon = WEAPONS[activeHero.weaponId];
  let activeSidearm = HERO_SIDEARMS[activeHeroId] || HERO_SIDEARMS.vex;
  let activeSlot: WeaponSlot = 1;

  const isTouchDevice = detectTouchCapable();
  const isTouchModeActive = () =>
    settings.mobileControls === 'on' || (settings.mobileControls === 'auto' && isTouchDevice);

  const camera = new THREE.PerspectiveCamera(
    settings.fov,
    (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
    0.1,
    460,
  );
  scene.add(camera);

  const builtMap = buildArenaMap(
    config.mapId,
    renderer.capabilities.getMaxAnisotropy(),
    isSoftwareGl,
  );
  scene.add(builtMap.group);
  scene.background = builtMap.skyColor;
  scene.fog = new THREE.FogExp2(builtMap.fogColor.getHex(), builtMap.fogDensity);

  // First-person 3-slot weapon viewmodel system attached to camera
  const viewmodelAnchor = new THREE.Group();
  camera.add(viewmodelAnchor);

  function buildSlot2Mesh(sidearm: SidearmSpec): THREE.Group {
    const spec = WEAPON_ASSET_LIBRARY.find((s) => s.id === sidearm.catalogId);
    if (spec) return buildCatalogAssetMesh(spec, sidearm.color);
    return buildWeaponMesh('rapid_blaster', sidearm.color);
  }

  let primaryViewMesh = buildWeaponMesh(activeWeapon.id, config.weaponSkinColor);
  let pistolViewMesh = buildSlot2Mesh(activeSidearm);
  let knifeViewMesh = buildKnifeMesh(activeHero.accentColor || '#22D3EE');
  let weaponViewMesh: THREE.Group = primaryViewMesh;
  viewmodelAnchor.add(primaryViewMesh, pistolViewMesh, knifeViewMesh);

  // Shared procedural VFX textures
  const muzzleTex = createMuzzleFlashTexture();
  const smokeTex = createSmokePuffTexture();
  const decalTex = createBulletDecalTexture();

  // Multi-layered muzzle flash (star sprite + core + recycled dynamic PointLight)
  const muzzleFlashMat = new THREE.SpriteMaterial({
    map: muzzleTex,
    color: new THREE.Color(activeWeapon.color),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const muzzleFlash = new THREE.Sprite(muzzleFlashMat);
  muzzleFlash.position.set(0, 0.02, -0.82);
  muzzleFlash.scale.set(0.55, 0.55, 1);
  muzzleFlash.visible = false;
  viewmodelAnchor.add(muzzleFlash);

  const muzzleCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  muzzleCore.position.set(0, 0.02, -0.78);
  muzzleCore.visible = false;
  viewmodelAnchor.add(muzzleCore);

  const muzzleLight = new THREE.PointLight(activeWeapon.color, 0, 8, 2);
  muzzleLight.position.set(0.1, 0.06, -0.85);
  viewmodelAnchor.add(muzzleLight);
  let muzzleFlashTimer = 0;

  function makeActorMuzzleSprite(colorHex: string): THREE.Sprite {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: muzzleTex,
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sp.scale.set(0.55, 0.55, 1);
    sp.visible = false;
    return sp;
  }

  function orientViewmodel() {
    primaryViewMesh.rotation.set(0, Math.PI, 0);
    primaryViewMesh.position.set(0.28, -0.24, -0.48);
    pistolViewMesh.rotation.set(0, Math.PI, 0);
    pistolViewMesh.position.set(0.25, -0.22, -0.42);
    pistolViewMesh.scale.setScalar(0.82);
    knifeViewMesh.rotation.set(0.18, Math.PI + 0.35, -0.48);
    knifeViewMesh.position.set(0.3, -0.22, -0.4);
    knifeViewMesh.scale.setScalar(0.85);
    primaryViewMesh.visible = activeSlot === 1;
    pistolViewMesh.visible = activeSlot === 2;
    knifeViewMesh.visible = activeSlot === 3;
    weaponViewMesh = activeSlot === 1 ? primaryViewMesh : activeSlot === 2 ? pistolViewMesh : knifeViewMesh;
  }
  orientViewmodel();

  // Player state
  const spawnList = config.team === 'red' ? builtMap.redSpawns : builtMap.blueSpawns;
  const playerSpawn = config.mode === 'zombies' ? new THREE.Vector3(0, 0.1, 14) : spawnList[1].clone();
  const playerPos = playerSpawn.clone();
  const playerVel = new THREE.Vector3();
  let yaw = config.team === 'red' ? Math.PI / 2 : -Math.PI / 2;
  let pitch = 0;
  let onGround = true;
  let playerHealth = activeHero.health;
  let playerMaxHealth = activeHero.health;
  let playerRespawnTimer = 0;
  let primaryAmmo = activeWeapon.magazineSize;
  let pistolAmmo = activeSidearm.magazineSize;
  let reloading = false;
  let reloadTimer = 0;
  let reloadDuration = activeWeapon.reloadSec;
  let fireTimer = 0;
  let swapAnimTimer = 0;
  let knifeSwingTimer = 0;
  let qCooldown = 0;
  let eCooldown = 0;
  let overdriveTimer = 0;
  let shieldBonus = 0;
  let recoilKick = 0;
  let recoilPitch = 0;
  let recoilRoll = 0;
  let swayX = 0;
  let swayY = 0;
  let walkBobTime = 0;
  let lastBobSin = 0;
  let currentEyeHeight = 1.72;
  let wasOnGround = true;
  let prevVelY = 0;
  let landingDip = 0;
  let strafeRoll = 0;
  let crosshairSpread = 6;
  let hitMarker: 'normal' | 'elim' | null = null;
  let hitMarkerTimer = 0;
  let damageFlash = 0;
  let adsActive = false;
  let firingHeld = false;
  let touchMoveX = 0;
  let touchMoveY = 0;
  let touchFireHeld = false;
  let touchJumpQueued = false;
  let coyoteTimer = 0;
  let jumpBufferTimer = 0;
  let crouchToggled = false;
  let pointerLocked = false;
  let paused = false;
  let matchEnded = false;
  let matchElapsedSec = 0;
  let timeRemainingSec = config.mode === 'team_battle' ? TEAM_BATTLE_DURATION_SEC : 0;
  let overtime = false;
  let blueScore = 0;
  let redScore = 0;
  let playerElims = 0;
  let playerDeaths = 0;
  let playerAssists = 0;
  let playerDamage = 0;
  let trainingHits = 0;
  let wave = 1;
  let zombiesKilled = 0;
  let nextWaveDelay = 0;
  const killFeed: HudSnapshot['killFeed'] = [];

  function pushKillFeed(
    killer: string,
    killerTeam: TeamId,
    victim: string,
    victimTeam: TeamId,
    weaponName: string,
  ) {
    killFeed.unshift({
      id: `${Date.now()}_${Math.random()}`,
      killer,
      killerTeam,
      victim,
      victimTeam,
      weapon: weaponName,
    });
    if (killFeed.length > 5) killFeed.length = 5;
  }

  // Entities
  const bots: BotActor[] = [];
  const zombies: ZombieActor[] = [];
  const targets: TrainingTarget[] = [];
  const remotePlayers = new Map<string, RemotePlayer>();
  const tracers: TracerVfx[] = [];
  const sparks: SparkVfx[] = [];

  // Pre-allocated zero-GC VFX object pools (eliminates per-shot geometry/material stalls!)
  const sharedTracerGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 5);
  sharedTracerGeo.rotateX(Math.PI / 2);
  const sharedSparkGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);

  const tracerPool: TracerVfx[] = [];
  for (let i = 0; i < 28; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(sharedTracerGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    tracerPool.push({ mesh, life: 0, maxLife: 0.085 });
  }
  let tracerCursor = 0;

  const sparkPool: SparkVfx[] = [];
  for (let i = 0; i < 48; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const mesh = new THREE.Mesh(sharedSparkGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    sparkPool.push({ mesh, vel: new THREE.Vector3(), life: 0 });
  }
  let sparkCursor = 0;

  // Smoke & dust puff pool (muzzle smoke + surface impact dust clouds)
  const puffs: PuffVfx[] = [];
  const puffPool: PuffVfx[] = [];
  for (let i = 0; i < 36; i++) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      color: 0xdbe2ea,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    scene.add(sprite);
    puffPool.push({
      sprite,
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 0.6,
      startScale: 0.25,
      endScale: 0.9,
      baseOpacity: 0.36,
    });
  }
  let puffCursor = 0;

  // Normal-aligned bullet impact decals ring-buffer pool
  const sharedDecalGeo = new THREE.PlaneGeometry(0.26, 0.26);
  const sharedDecalMat = new THREE.MeshBasicMaterial({
    map: decalTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const decalPool: THREE.Mesh[] = [];
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(sharedDecalGeo, sharedDecalMat);
    m.visible = false;
    scene.add(m);
    decalPool.push(m);
  }
  let decalCursor = 0;

  // Ambient atmospheric dust / energy motes (subtle depth & realism, hidden on Low quality)
  const moteCount = config.mapId === 'reactor_district' ? 140 : 120;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * Math.min(builtMap.arenaHalfW * 2, 110);
    motePositions[i * 3 + 1] = 0.6 + Math.random() * 11;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * Math.min(builtMap.arenaHalfD * 2, 110);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteColor =
    config.mapId === 'dust_district'
      ? 0xf6dfc2
      : config.mapId === 'reactor_district'
        ? 0x67e8f9
        : 0xcbd5e1;
  const moteMat = new THREE.PointsMaterial({
    color: moteColor,
    size: config.mapId === 'reactor_district' ? 0.22 : 0.18,
    transparent: true,
    opacity: config.mapId === 'reactor_district' ? 0.55 : 0.34,
    depthWrite: false,
  });
  const ambientMotes = new THREE.Points(moteGeo, moteMat);
  ambientMotes.visible = settings.graphicsQuality !== 'low';
  scene.add(ambientMotes);

  function pickWaypoint(team: TeamId): THREE.Vector3 {
    if (builtMap.coverPoints.length > 0 && Math.random() < 0.72) {
      return builtMap.coverPoints[Math.floor(Math.random() * builtMap.coverPoints.length)].clone();
    }
    const spread = builtMap.arenaHalf * 0.65;
    return new THREE.Vector3(
      (Math.random() - 0.5) * spread * 2,
      0,
      (Math.random() - 0.5) * spread * 2 + (team === 'blue' ? 4 : -4),
    );
  }

  // Initialize Team Battle 3v3 slots (humans from private room + AI bots filling remaining slots)
  if (config.mode === 'team_battle') {
    const slotDefs = config.slots && config.slots.length === 6
      ? config.slots
      : Array.from({ length: 6 }, (_, i) => ({
          slotIndex: i,
          team: (i < 3 ? 'blue' : 'red') as TeamId,
          occupantType: (i === 1 ? 'human' : 'bot') as 'human' | 'bot',
          playerId: i === 1 ? localPlayerId : `bot_${i}`,
          name: i === 1 ? localPlayerName : BOT_CALLSIGNS[i % BOT_CALLSIGNS.length],
          heroId: HEROES[(i + 1) % HEROES.length].id,
          botDifficulty: config.botDifficulty,
          ready: true,
        }));

    slotDefs.forEach((slot, idx) => {
      if (slot.occupantType === 'human' && slot.playerId === localPlayerId) {
        return; // local player
      }
      if (slot.occupantType === 'human' && config.isMultiplayer && slot.playerId) {
        // Real remote human player (synced via WebSocket)
        const rig = buildHeroModel(slot.heroId, { teamRing: slot.team, includeShadow: true });
        const sp = (slot.team === 'blue' ? builtMap.blueSpawns : builtMap.redSpawns)[idx % 3];
        rig.root.position.copy(sp);
        const hDef = HERO_MAP[slot.heroId] || HERO_MAP.vex;
        const mSprite = makeActorMuzzleSprite(hDef.color);
        rig.weaponMuzzle.add(mSprite);
        scene.add(rig.root);
        remotePlayers.set(slot.playerId, {
          playerId: slot.playerId,
          name: slot.name || 'PLAYER',
          team: slot.team,
          heroId: slot.heroId,
          rig,
          pos: sp.clone(),
          targetPos: sp.clone(),
          yaw: 0,
          targetYaw: 0,
          targetPitch: 0,
          hp: hDef.health,
          maxHp: hDef.health,
          alive: true,
          crouching: false,
          weaponSlot: 1,
          reloading: false,
          grounded: true,
          speed: 0,
          walkPhase: Math.random() * 6,
          recoilAnim: 0,
          muzzleTimer: 0,
          muzzleFlashSprite: mSprite,
          eliminations: 0,
          deaths: 0,
          assists: 0,
          damage: 0,
        });
        return;
      }

      if (slot.occupantType === 'bot' || (!config.isMultiplayer && slot.occupantType === 'empty')) {
        const heroId = slot.heroId || HEROES[idx % HEROES.length].id;
        const hDef = HERO_MAP[heroId] || HERO_MAP.vex;
        const rig = buildHeroModel(heroId, { teamRing: slot.team, includeShadow: true });
        const sp = (slot.team === 'blue' ? builtMap.blueSpawns : builtMap.redSpawns)[idx % 3].clone();
        rig.root.position.copy(sp);
        const mSprite = makeActorMuzzleSprite(hDef.color);
        rig.weaponMuzzle.add(mSprite);
        scene.add(rig.root);
        bots.push({
          id: `bot_${idx}`,
          name: slot.name || BOT_CALLSIGNS[idx % BOT_CALLSIGNS.length],
          team: slot.team,
          heroId,
          difficulty: slot.botDifficulty || config.botDifficulty,
          rig,
          pos: sp,
          vel: new THREE.Vector3(),
          yaw: slot.team === 'blue' ? Math.PI : 0,
          hp: hDef.health,
          maxHp: hDef.health,
          alive: true,
          respawnTimer: 0,
          fireCooldown: 0.55 + Math.random() * 0.65,
          ammo: WEAPONS[hDef.weaponId]?.magazineSize || 20,
          reloadTimer: 0,
          state: 'patrol',
          waypoint: pickWaypoint(slot.team),
          lastKnownPos: null,
          lastSeenTimer: 0,
          strafeSign: Math.random() < 0.5 ? -1 : 1,
          strafeTimer: 1.1 + Math.random() * 0.8,
          steerSign: idx % 2 === 0 ? 1 : -1,
          stuckTimer: 0,
          lastCheckPos: sp.clone(),
          eliminations: 0,
          deaths: 0,
          assists: 0,
          damage: 0,
          hitFlash: 0,
          walkPhase: Math.random() * 6,
          recoilAnim: 0,
          muzzleTimer: 0,
          muzzleFlashSprite: mSprite,
          lastPos: sp.clone(),
        });
      }
    });
  } else if (config.mode === 'training') {
    // Spawn holographic training target bots at multiple ranges
    const positions: Array<[number, number, number, boolean]> = [
      [-6, 0, -4, false],
      [0, 0, -6, true],
      [6, 0, -4, false],
      [-12, 0, -14, true],
      [12, 0, -14, true],
      [0, 2.2, 0, false],
    ];
    positions.forEach(([tx, ty, tz, moving], idx) => {
      const rig = buildHeroModel(HEROES[idx % HEROES.length].id, {
        overrideColor: '#38BDF8',
        overrideSecondary: '#0F172A',
        teamRing: 'red',
        includeShadow: true,
      });
      rig.root.position.set(tx, ty, tz);
      scene.add(rig.root);
      targets.push({
        id: `target_${idx}`,
        mesh: rig.root,
        basePos: new THREE.Vector3(tx, ty, tz),
        pos: new THREE.Vector3(tx, ty, tz),
        moving,
        phase: idx * 1.1,
        hp: 100,
        maxHp: 100,
        respawnTimer: 0,
      });
    });
  } else if (config.mode === 'zombies') {
    spawnZombieWave(1);
  }

  function spawnZombieWave(waveNum: number) {
    wave = waveNum;
    const isBossWave = waveNum % 3 === 0;
    const count = 4 + waveNum * 2;
    for (let i = 0; i < count; i++) {
      const sp = builtMap.zombieSpawns[i % builtMap.zombieSpawns.length].clone();
      sp.x += (Math.random() - 0.5) * 4;
      sp.z += (Math.random() - 0.5) * 4;

      let archetype: ZombieArchetype = 'walker';
      if (isBossWave && i === 0) archetype = 'boss';
      else if (waveNum >= 2 && i % 4 === 1) archetype = 'runner';
      else if (waveNum >= 2 && i % 5 === 2) archetype = 'brute';

      const hp =
        archetype === 'boss'
          ? 380 + waveNum * 65
          : archetype === 'brute'
            ? 145 + waveNum * 18
            : archetype === 'runner'
              ? 60 + waveNum * 8
              : 80 + waveNum * 10;
      const speed =
        archetype === 'boss'
          ? 4.6
          : archetype === 'brute'
            ? 3.7
            : archetype === 'runner'
              ? 7.2
              : 4.5 + Math.min(2.0, waveNum * 0.18);
      const dmg = archetype === 'boss' ? 24 : archetype === 'brute' ? 18 : 11;

      const built = buildZombieModel(archetype);
      built.root.position.copy(sp);
      scene.add(built.root);
      zombies.push({
        id: `z_${waveNum}_${i}_${Date.now()}`,
        archetype,
        ...built,
        pos: sp,
        hp,
        maxHp: hp,
        speed,
        damage: dmg,
        attackCooldown: 0.75,
        walkPhase: Math.random() * Math.PI * 2,
        hitFlash: 0,
        slowTimer: 0,
        flankAngle: ((i % 6) - 2.5) * 0.42,
        steerSign: i % 2 === 0 ? 1 : -1,
        stuckTimer: 0,
        lastCheckPos: sp.clone(),
        specialCooldown: archetype === 'boss' ? 4.2 : archetype === 'brute' ? 3.5 : 99,
        surgeTimer: 0,
      });
    }
  }

  /**
   * Zero-GC Line-of-Sight check against map colliders at chest height (+1.25m).
   */
  function hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3): boolean {
    _losDir.set(to.x - from.x, to.y - from.y, to.z - from.z);
    const maxDist = _losDir.length();
    if (maxDist < 0.2) return true;
    _losDir.divideScalar(maxDist);
    _ray.set(from, _losDir);
    for (const c of builtMap.colliders) {
      if (c.maxY < from.y - 0.8 && c.maxY < to.y - 0.8) continue;
      _box.min.set(c.minX, c.minY, c.minZ);
      _box.max.set(c.maxX, c.maxY, c.maxZ);
      if (_ray.intersectBox(_box, _intersectTmp)) {
        const d = from.distanceTo(_intersectTmp);
        if (d < maxDist - 0.6) return false;
      }
    }
    return true;
  }

  /**
   * Zero-GC obstacle whisker steering so bots & zombies smoothly flank around walls/corners.
   */
  function steerAroundObstacle(
    pos: THREE.Vector3,
    dir: THREE.Vector3,
    steerSign: number,
  ): void {
    const probeDist = 2.6;
    const hitAhead = (dx: number, dz: number): boolean => {
      const px = pos.x + dx * probeDist;
      const pz = pos.z + dz * probeDist;
      for (const c of builtMap.colliders) {
        if (c.maxY - c.minY < 0.9 || c.minY > pos.y + 1.8) continue;
        if (px > c.minX - 0.55 && px < c.maxX + 0.55 && pz > c.minZ - 0.55 && pz < c.maxZ + 0.55) {
          return true;
        }
      }
      return false;
    };

    if (!hitAhead(dir.x, dir.z)) return;
    const ang = 0.88 * steerSign;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const rx = dir.x * cosA - dir.z * sinA;
    const rz = dir.x * sinA + dir.z * cosA;
    if (!hitAhead(rx, rz)) {
      dir.set(rx, 0, rz).normalize();
      return;
    }
    const lx = dir.x * cosA + dir.z * sinA;
    const lz = -dir.x * sinA + dir.z * cosA;
    if (!hitAhead(lx, lz)) {
      dir.set(lx, 0, lz).normalize();
      return;
    }
    // Perpendicular fallback
    dir.set(-dir.z * steerSign, 0, dir.x * steerSign).normalize();
  }

  function spawnTracer(from: THREE.Vector3, to: THREE.Vector3, colorHex: string) {
    const tr = tracerPool[tracerCursor];
    tracerCursor = (tracerCursor + 1) % tracerPool.length;
    const dist = Math.max(0.5, from.distanceTo(to));
    const mat = tr.mesh.material as THREE.MeshBasicMaterial;
    mat.color.set(colorHex);
    mat.opacity = 0.96;
    mat.blending = THREE.AdditiveBlending;
    // Sleek, crisp energy bolt stretching accurately from barrel tip to impact point
    tr.mesh.scale.set(0.62, 0.62, dist);
    tr.mesh.position.copy(from).addScaledVector(_vecB.copy(to).sub(from), 0.5);
    tr.mesh.lookAt(to);
    tr.mesh.visible = true;
    tr.life = 0.105;
    tr.maxLife = 0.105;
    if (!tracers.includes(tr)) tracers.push(tr);
  }

  function spawnImpactSparks(at: THREE.Vector3, colorHex: string, count = 6) {
    for (let i = 0; i < count; i++) {
      const sp = sparkPool[sparkCursor];
      sparkCursor = (sparkCursor + 1) % sparkPool.length;
      (sp.mesh.material as THREE.MeshBasicMaterial).color.set(colorHex);
      sp.mesh.position.copy(at);
      sp.mesh.visible = true;
      sp.vel.set(
        (Math.random() - 0.5) * 9,
        Math.random() * 6 + 1,
        (Math.random() - 0.5) * 9,
      );
      sp.life = 0.24 + Math.random() * 0.16;
      if (!sparks.includes(sp)) sparks.push(sp);
    }
  }

  function spawnPuff(
    at: THREE.Vector3,
    colorHex: string | number,
    vel: THREE.Vector3,
    startScale: number,
    endScale: number,
    maxLife: number,
    opacity = 0.34,
  ) {
    if (settings.graphicsQuality === 'low') return;
    const p = puffPool[puffCursor];
    puffCursor = (puffCursor + 1) % puffPool.length;
    const mat = p.sprite.material as THREE.SpriteMaterial;
    mat.color.set(colorHex);
    mat.opacity = opacity;
    p.sprite.position.copy(at);
    p.sprite.scale.setScalar(startScale);
    p.sprite.visible = true;
    p.vel.copy(vel);
    p.startScale = startScale;
    p.endScale = endScale;
    p.maxLife = maxLife;
    p.life = maxLife;
    p.baseOpacity = opacity;
    if (!puffs.includes(p)) puffs.push(p);
  }

  function placeBulletDecal(point: THREE.Vector3, normal: THREE.Vector3) {
    const cap = settings.graphicsQuality === 'low' ? 12 : settings.graphicsQuality === 'medium' ? 24 : 36;
    const idx = decalCursor % cap;
    decalCursor = (decalCursor + 1) % cap;
    const m = decalPool[idx];
    m.position.copy(point).addScaledVector(normal, 0.018);
    m.quaternion.setFromUnitVectors(_decalUp, normal);
    m.rotateZ(Math.random() * Math.PI * 2);
    const s = 0.72 + Math.random() * 0.45;
    m.scale.set(s, s, 1);
    m.visible = true;
  }

  function getSpatialAudioParams(worldPos: THREE.Vector3): { vol: number; pan: number } {
    _audioDelta.copy(worldPos).sub(camera.position);
    const dist = _audioDelta.length();
    if (dist > 65) return { vol: 0, pan: 0 };
    const vol = Math.max(0.08, Math.pow(1 - dist / 65, 1.4));
    _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const pan = dist > 0.2 ? THREE.MathUtils.clamp(_audioDelta.dot(_camRight) / dist, -1, 1) : 0;
    return { vol, pan };
  }

  function spawnSurfaceImpact(point: THREE.Vector3, normal: THREE.Vector3, surface: ImpactSurface, weaponColor: string) {
    if (surface === 'metal') {
      spawnImpactSparks(point, '#FFE08A', 7);
      spawnPuff(point, 0xd1d5db, _vecB.copy(normal).multiplyScalar(1.2), 0.14, 0.45, 0.28, 0.2);
    } else if (surface === 'sand') {
      spawnImpactSparks(point, weaponColor, 2);
      spawnPuff(
        point,
        0xd8bc8b,
        _vecB.copy(normal).multiplyScalar(1.5).add(_vecA.set((Math.random() - 0.5) * 0.6, 0.9, (Math.random() - 0.5) * 0.6)),
        0.22,
        0.85,
        0.55,
        0.42,
      );
    } else if (surface === 'concrete') {
      spawnImpactSparks(point, '#E2E8F0', 4);
      spawnPuff(
        point,
        0xb8c0ca,
        _vecB.copy(normal).multiplyScalar(1.4).add(_vecA.set(0, 0.6, 0)),
        0.18,
        0.68,
        0.44,
        0.34,
      );
    } else {
      spawnImpactSparks(point, weaponColor, 6);
    }
  }

  function inferColliderSurface(c: ColliderBox): ImpactSurface {
    if (c.surface) return c.surface === 'energy' ? 'energy' : c.surface;
    if (config.mapId === 'dust_district') return 'sand';
    if (config.mapId === 'reactor_district') return 'metal';
    // Warehouse has metal containers & concrete walls
    return c.maxY - c.minY < 4.5 ? 'metal' : 'concrete';
  }

  function damagePlayer(amount: number, attackerName: string, attackerTeam: TeamId) {
    if (playerRespawnTimer > 0 || matchEnded) return;
    let remaining = amount;
    if (shieldBonus > 0) {
      const absorbed = Math.min(shieldBonus, remaining);
      shieldBonus -= absorbed;
      remaining -= absorbed;
    }
    playerHealth -= remaining;
    damageFlash = 0.65;
    soundFx.playDamage();

    if (playerHealth <= 0) {
      playerHealth = 0;
      playerDeaths += 1;
      if (config.mode === 'zombies') {
        finishMatch();
        return;
      }
      if (attackerTeam !== config.team) {
        if (attackerTeam === 'blue') blueScore += 1;
        else redScore += 1;
      }
      pushKillFeed(attackerName, attackerTeam, localPlayerName, config.team, 'Pulse Fire');
      playerRespawnTimer = 3.0;
      checkScoreWin();
    }
  }

  function performKnifeSlash() {
    if (paused || matchEnded || playerRespawnTimer > 0 || fireTimer > 0) return;
    fireTimer = overdriveTimer > 0 ? 0.28 : 0.38;
    knifeSwingTimer = 0.26;
    soundFx.playKnifeSlash();

    // Subtle forward lunge feel when slashing close
    _forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _forward.y = 0;
    _forward.normalize();
    playerVel.x += _forward.x * 5.2;
    playerVel.z += _forward.z * 5.2;

    const meleeRange = 3.6;
    const meleeDmg = 68;
    let landed = false;

    for (const bot of [...bots]) {
      if (!bot.alive || bot.team === config.team) continue;
      _vecB.copy(bot.pos).sub(playerPos);
      _vecB.y = 0;
      const d = _vecB.length();
      if (d <= meleeRange) {
        if (d > 0.01) _vecB.divideScalar(d);
        if (_vecB.dot(_forward) > 0.25 || d < 1.8) {
          bot.hp -= meleeDmg;
          bot.hitFlash = 0.18;
          bot.lastDamagedBy = localPlayerId;
          playerDamage += meleeDmg;
          spawnImpactSparks(_vecA.copy(bot.pos).setY(bot.pos.y + 1.25), activeHero.accentColor, 10);
          landed = true;
          if (bot.hp <= 0) {
            eliminateBot(bot, localPlayerName, config.team, 'Plasma Blade', true);
          } else {
            hitMarker = 'normal';
            hitMarkerTimer = 0.2;
            soundFx.playHit(false);
          }
        }
      }
    }

    for (const z of [...zombies]) {
      _vecB.copy(z.pos).sub(playerPos);
      _vecB.y = 0;
      const d = _vecB.length();
      const extraR = z.archetype === 'boss' ? 1.1 : 0.4;
      if (d <= meleeRange + extraR) {
        if (d > 0.01) _vecB.divideScalar(d);
        if (_vecB.dot(_forward) > 0.2 || d < 2.0) {
          z.hp -= meleeDmg + 12;
          z.hitFlash = 0.18;
          z.pos.addScaledVector(_forward, 0.9); // Crisp knockback!
          playerDamage += meleeDmg + 12;
          spawnImpactSparks(_vecA.copy(z.pos).setY(z.pos.y + 1.2), '#10B981', 10);
          landed = true;
          if (z.hp <= 0) {
            eliminateZombie(z);
          } else {
            hitMarker = 'normal';
            hitMarkerTimer = 0.2;
            soundFx.playHit(false);
          }
        }
      }
    }

    for (const t of targets) {
      if (t.respawnTimer > 0) continue;
      _vecB.copy(t.pos).sub(playerPos);
      _vecB.y = 0;
      const d = _vecB.length();
      if (d <= meleeRange + 0.5) {
        trainingHits += 1;
        t.hp -= meleeDmg;
        hitMarker = t.hp <= 0 ? 'elim' : 'normal';
        hitMarkerTimer = 0.22;
        soundFx.playHit(t.hp <= 0);
        if (t.hp <= 0) {
          t.mesh.visible = false;
          t.respawnTimer = 2.0;
          spawnImpactSparks(_vecA.copy(t.pos).setY(t.pos.y + 1.2), '#38BDF8', 12);
        }
        landed = true;
      }
    }

    for (const rp of remotePlayers.values()) {
      if (!rp.alive || rp.team === config.team) continue;
      const d = rp.pos.distanceTo(playerPos);
      if (d <= meleeRange) {
        playerDamage += meleeDmg;
        wsClient.sendMatchHit(rp.playerId, meleeDmg);
        hitMarker = 'normal';
        hitMarkerTimer = 0.2;
        soundFx.playHit(false);
        landed = true;
      }
    }

    if (!landed) {
      _endPoint.copy(camera.position).addScaledVector(_forward, 1.5);
      spawnImpactSparks(_endPoint, activeHero.accentColor, 3);
    }
  }

  function firePrimary() {
    if (paused || matchEnded || playerRespawnTimer > 0 || fireTimer > 0) return;
    if (activeSlot === 3) {
      performKnifeSlash();
      return;
    }
    if (reloading) return;

    const isPistol = activeSlot === 2;
    if (isPistol) {
      if (pistolAmmo <= 0) {
        startReload();
        return;
      }
      pistolAmmo -= 1;
    } else {
      if (primaryAmmo <= 0) {
        startReload();
        return;
      }
      primaryAmmo -= 1;
    }

    const wDamage = isPistol ? activeSidearm.damage : activeWeapon.damage;
    const wRate = (isPistol ? activeSidearm.fireRate : activeWeapon.fireRate) * (overdriveTimer > 0 ? 1.45 : 1);
    const wSpread = isPistol ? activeSidearm.spread : activeWeapon.spread;
    const wRange = isPistol ? activeSidearm.range : activeWeapon.range;
    const wColor = isPistol ? activeSidearm.color : config.weaponSkinColor || activeWeapon.color;
    const wName = isPistol ? activeSidearm.name : activeWeapon.name;

    fireTimer = 1 / wRate;
    const isHeavy = !isPistol && (activeWeapon.soundType === 'heavy' || activeWeapon.soundType === 'orb');
    recoilKick = isPistol ? 0.062 : isHeavy ? 0.115 : 0.085;
    recoilPitch = Math.min(0.12, recoilPitch + (isPistol ? 0.018 : isHeavy ? 0.036 : 0.024) * (adsActive ? 0.65 : 1));
    recoilRoll += (Math.random() - 0.5) * (isPistol ? 0.018 : 0.03) * (adsActive ? 0.5 : 1);

    // Position muzzle flash strictly at the active weapon's REAL barrel tip!
    const muzzleX = adsActive ? 0 : isPistol ? 0.25 : 0.28;
    const muzzleY = adsActive ? (isPistol ? -0.17 : -0.14) : isPistol ? -0.16 : -0.17;
    const muzzleZ = adsActive ? (isPistol ? -0.62 : -0.78) : isPistol ? -0.72 : -0.96;
    muzzleFlash.position.set(muzzleX, muzzleY, muzzleZ);
    muzzleCore.position.set(muzzleX, muzzleY, muzzleZ + 0.03);
    muzzleLight.position.set(muzzleX, muzzleY + 0.06, muzzleZ);

    const hideScopeFlash = adsActive && !isPistol;
    muzzleFlashTimer = 0.048;
    muzzleFlash.visible = !hideScopeFlash;
    muzzleCore.visible = !hideScopeFlash;
    muzzleFlashMat.color.set(wColor);
    const fScale = (isPistol ? 0.42 : isHeavy ? 0.68 : 0.54) * (0.88 + Math.random() * 0.24);
    muzzleFlash.scale.set(fScale, fScale, 1);
    muzzleFlashMat.rotation = Math.random() * Math.PI * 2;
    if (settings.graphicsQuality !== 'low') {
      muzzleLight.color.set(wColor);
      muzzleLight.intensity = hideScopeFlash ? 1.1 : isHeavy ? 2.6 : 1.9;
    }
    soundFx.playShoot(isPistol ? 'rapid' : activeWeapon.soundType);

    _origin.copy(camera.position);
    _dir.set(0, 0, -1).applyQuaternion(camera.quaternion);
    // Razor-sharp dead-center accuracy when scoped/ADS!
    const spread = adsActive ? wSpread * (isPistol ? 0.18 : 0.08) : wSpread * (onGround ? 1 : 1.45);
    _dir.x += (Math.random() - 0.5) * spread;
    _dir.y += (Math.random() - 0.5) * spread;
    _dir.z += (Math.random() - 0.5) * spread;
    _dir.normalize();

    _endPoint.copy(_origin).addScaledVector(_dir, wRange);
    let bestDist = wRange;
    let hitType: 'none' | 'wall' | 'bot' | 'zombie' | 'target' | 'remote' = 'none';
    let hitSurface: ImpactSurface = builtMap.groundSurface;
    let hitBot: BotActor | null = null;
    let hitZombie: ZombieActor | null = null;
    let hitTarget: TrainingTarget | null = null;
    let hitRemote: RemotePlayer | null = null;

    _ray.set(_origin, _dir);
    for (const c of builtMap.colliders) {
      _box.min.set(c.minX, c.minY, c.minZ);
      _box.max.set(c.maxX, c.maxY, c.maxZ);
      if (_ray.intersectBox(_box, _intersectTmp)) {
        const d = _origin.distanceTo(_intersectTmp);
        if (d < bestDist) {
          bestDist = d;
          _endPoint.copy(_intersectTmp);
          hitType = 'wall';
          hitSurface = inferColliderSurface(c);
          computeBoxNormal(c, _intersectTmp, _bestNormal);
        }
      }
    }

    // Check ground plane hit (y = 0) if shot angles downward
    if (_dir.y < -0.001) {
      const tg = -_origin.y / _dir.y;
      if (tg > 0.2 && tg < bestDist) {
        bestDist = tg;
        _endPoint.copy(_origin).addScaledVector(_dir, tg);
        hitType = 'wall';
        hitSurface = builtMap.groundSurface;
        _bestNormal.set(0, 1, 0);
      }
    }

    for (const bot of bots) {
      if (!bot.alive || bot.team === config.team) continue;
      _box.min.set(bot.pos.x - 0.58, bot.pos.y, bot.pos.z - 0.58);
      _box.max.set(bot.pos.x + 0.58, bot.pos.y + 2.05, bot.pos.z + 0.58);
      if (_ray.intersectBox(_box, _intersectTmp)) {
        const d = _origin.distanceTo(_intersectTmp);
        if (d < bestDist) {
          bestDist = d;
          _endPoint.copy(_intersectTmp);
          hitType = 'bot';
          hitBot = bot;
        }
      }
    }

    for (const rp of remotePlayers.values()) {
      if (!rp.alive || rp.team === config.team) continue;
      _box.min.set(rp.pos.x - 0.58, rp.pos.y, rp.pos.z - 0.58);
      _box.max.set(rp.pos.x + 0.58, rp.pos.y + 2.05, rp.pos.z + 0.58);
      if (_ray.intersectBox(_box, _intersectTmp)) {
        const d = _origin.distanceTo(_intersectTmp);
        if (d < bestDist) {
          bestDist = d;
          _endPoint.copy(_intersectTmp);
          hitType = 'remote';
          hitRemote = rp;
        }
      }
    }

    for (const z of zombies) {
      const r = z.archetype === 'boss' ? 1.15 : z.archetype === 'brute' ? 0.85 : 0.62;
      const h = z.archetype === 'boss' ? 3.8 : z.archetype === 'brute' ? 2.6 : 2.05;
      _box.min.set(z.pos.x - r, z.pos.y, z.pos.z - r);
      _box.max.set(z.pos.x + r, z.pos.y + h, z.pos.z + r);
      if (_ray.intersectBox(_box, _intersectTmp)) {
        const d = _origin.distanceTo(_intersectTmp);
        if (d < bestDist) {
          bestDist = d;
          _endPoint.copy(_intersectTmp);
          hitType = 'zombie';
          hitZombie = z;
        }
      }
    }

    for (const t of targets) {
      if (t.respawnTimer > 0) continue;
      _box.min.set(t.pos.x - 0.6, t.pos.y, t.pos.z - 0.6);
      _box.max.set(t.pos.x + 0.6, t.pos.y + 2.05, t.pos.z + 0.6);
      if (_ray.intersectBox(_box, _intersectTmp)) {
        const d = _origin.distanceTo(_intersectTmp);
        if (d < bestDist) {
          bestDist = d;
          _endPoint.copy(_intersectTmp);
          hitType = 'target';
          hitTarget = t;
        }
      }
    }

    muzzleFlash.updateWorldMatrix(true, false);
    muzzleFlash.getWorldPosition(_muzzleWorld);
    spawnTracer(_muzzleWorld, _endPoint, wColor);
    // Subtle barrel smoke puff rising after firing
    spawnPuff(
      _muzzleWorld,
      0xcbd5e1,
      _vecB.set((Math.random() - 0.5) * 0.4, 0.75 + Math.random() * 0.3, (Math.random() - 0.5) * 0.4),
      0.1,
      0.34,
      0.32,
      0.19,
    );
    if (hitType === 'wall') {
      spawnSurfaceImpact(_endPoint, _bestNormal, hitSurface, wColor);
      placeBulletDecal(_endPoint, _bestNormal);
      const spAudio = getSpatialAudioParams(_endPoint);
      if (spAudio.vol > 0.08) soundFx.playSurfaceImpact(hitSurface, spAudio.vol * 0.85, spAudio.pan);
    } else if (hitType !== 'none') {
      spawnImpactSparks(_endPoint, wColor, 6);
    }

    if (config.isMultiplayer) {
      wsClient.sendMatchShoot(
        [_muzzleWorld.x, _muzzleWorld.y, _muzzleWorld.z],
        [_dir.x, _dir.y, _dir.z],
        wColor,
      );
    }

    if (hitType === 'bot' && hitBot) {
      hitBot.hp -= wDamage;
      hitBot.hitFlash = 0.14;
      hitBot.lastDamagedBy = localPlayerId;
      hitBot.lastKnownPos = playerPos.clone();
      hitBot.lastSeenTimer = 4.0;
      playerDamage += wDamage;
      if (hitBot.hp <= 0) {
        eliminateBot(hitBot, localPlayerName, config.team, wName, true);
      } else {
        hitMarker = 'normal';
        hitMarkerTimer = 0.18;
        soundFx.playHit(false);
      }
    } else if (hitType === 'remote' && hitRemote) {
      playerDamage += wDamage;
      wsClient.sendMatchHit(hitRemote.playerId, wDamage);
      hitMarker = 'normal';
      hitMarkerTimer = 0.18;
      soundFx.playHit(false);
    } else if (hitType === 'zombie' && hitZombie) {
      hitZombie.hp -= wDamage;
      hitZombie.hitFlash = 0.14;
      if (activeWeapon.soundType === 'frost' || activeHeroId === 'frost') {
        hitZombie.slowTimer = 1.6;
      }
      playerDamage += wDamage;
      if (hitZombie.hp <= 0) {
        eliminateZombie(hitZombie);
      } else {
        hitMarker = 'normal';
        hitMarkerTimer = 0.18;
        soundFx.playHit(false);
      }
    } else if (hitType === 'target' && hitTarget) {
      trainingHits += 1;
      hitTarget.hp -= wDamage;
      hitMarker = hitTarget.hp <= 0 ? 'elim' : 'normal';
      hitMarkerTimer = 0.2;
      soundFx.playHit(hitTarget.hp <= 0);
      if (hitTarget.hp <= 0) {
        hitTarget.mesh.visible = false;
        hitTarget.respawnTimer = 2.0;
        spawnImpactSparks(_vecA.copy(hitTarget.pos).setY(hitTarget.pos.y + 1.1), '#38BDF8', 12);
      }
    }

    if ((isPistol && pistolAmmo <= 0) || (!isPistol && primaryAmmo <= 0)) {
      startReload();
    }
  }

  function eliminateBot(
    bot: BotActor,
    killerName: string,
    killerTeam: TeamId,
    weaponName: string,
    byLocal: boolean,
  ) {
    bot.alive = false;
    bot.hp = 0;
    bot.deaths += 1;
    bot.respawnTimer = 3.2;
    bot.rig.root.visible = false;
    spawnImpactSparks(bot.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), '#F59E0B', 14);

    if (killerTeam !== bot.team) {
      if (killerTeam === 'blue') blueScore += 1;
      else redScore += 1;
    }

    if (byLocal) {
      playerElims += 1;
      hitMarker = 'elim';
      hitMarkerTimer = 0.24;
      soundFx.playHit(true);
    } else if (bot.lastDamagedBy === localPlayerId && killerTeam === config.team) {
      playerAssists += 1;
    }

    pushKillFeed(killerName, killerTeam, bot.name, bot.team, weaponName);
    if (config.isMultiplayer) {
      wsClient.sendMatchElim({
        killerName,
        killerTeam,
        victimName: bot.name,
        victimTeam: bot.team,
        weapon: weaponName,
      });
    }
    checkScoreWin();
  }

  function eliminateZombie(z: ZombieActor) {
    const idx = zombies.indexOf(z);
    if (idx !== -1) zombies.splice(idx, 1);
    scene.remove(z.root);
    spawnImpactSparks(
      z.pos.clone().add(new THREE.Vector3(0, 1.1, 0)),
      z.archetype === 'boss' ? '#F43F5E' : '#10B981',
      z.archetype === 'boss' ? 24 : 12,
    );
    zombiesKilled += 1;
    playerElims += 1;
    hitMarker = 'elim';
    hitMarkerTimer = 0.24;
    soundFx.playHit(true);
    if (zombies.length === 0) {
      nextWaveDelay = 2.6;
    }
  }

  function switchSlot(slot: WeaponSlot) {
    if (slot === activeSlot) return;
    activeSlot = slot;
    reloading = false;
    reloadTimer = 0;
    if (slot === 3) adsActive = false;
    swapAnimTimer = 0.22;
    muzzleFlash.visible = false;
    muzzleCore.visible = false;
    muzzleLight.intensity = 0;
    soundFx.playWeaponSwap();
    orientViewmodel();
  }

  function startReload() {
    if (activeSlot === 3 || reloading) return;
    if (activeSlot === 1 && primaryAmmo >= activeWeapon.magazineSize) return;
    if (activeSlot === 2 && pistolAmmo >= activeSidearm.magazineSize) return;
    reloading = true;
    reloadDuration = activeSlot === 2 ? activeSidearm.reloadSec : activeWeapon.reloadSec;
    reloadTimer = reloadDuration;
    soundFx.playReload();
  }

  function triggerAbility(slot: 'Q' | 'E') {
    if (paused || matchEnded || playerRespawnTimer > 0) return;
    const ability = slot === 'Q' ? activeHero.abilities[0] : activeHero.abilities[1];
    if (slot === 'Q' && qCooldown > 0) return;
    if (slot === 'E' && eCooldown > 0) return;

    if (slot === 'Q') qCooldown = ability.cooldownSec;
    else eCooldown = ability.cooldownSec;
    soundFx.playAbility();

    if (ability.effectType === 'dash') {
      _forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
      _forward.y = 0;
      _forward.normalize();
      playerVel.x += _forward.x * 26;
      playerVel.z += _forward.z * 26;
      if (activeHeroId === 'spark') {
        primaryAmmo = activeWeapon.magazineSize;
        pistolAmmo = activeSidearm.magazineSize;
        reloading = false;
      }
    } else if (ability.effectType === 'heal') {
      playerHealth = Math.min(playerMaxHealth, playerHealth + 50);
      primaryAmmo = activeWeapon.magazineSize;
      pistolAmmo = activeSidearm.magazineSize;
      reloading = false;
    } else if (ability.effectType === 'shield') {
      shieldBonus = Math.min(70, shieldBonus + 55);
    } else if (ability.effectType === 'overdrive') {
      overdriveTimer = 4.2;
    } else if (
      ability.effectType === 'burst' ||
      ability.effectType === 'emp' ||
      ability.effectType === 'freeze' ||
      ability.effectType === 'orb'
    ) {
      const blastCenter = playerPos.clone().add(new THREE.Vector3(0, 1.2, 0));
      spawnImpactSparks(blastCenter, activeHero.color, 18);
      const radius = 9.5;
      const dmg = ability.effectType === 'burst' ? 52 : 42;
      for (const bot of [...bots]) {
        if (!bot.alive || bot.team === config.team) continue;
        if (bot.pos.distanceTo(playerPos) <= radius) {
          bot.hp -= dmg;
          bot.lastDamagedBy = localPlayerId;
          playerDamage += dmg;
          if (bot.hp <= 0) {
            eliminateBot(bot, localPlayerName, config.team, ability.name, true);
          }
        }
      }
      for (const z of [...zombies]) {
        if (z.pos.distanceTo(playerPos) <= radius + 1.5) {
          z.hp -= dmg;
          if (ability.effectType === 'freeze') z.slowTimer = 3.2;
          if (z.hp <= 0) eliminateZombie(z);
        }
      }
    }
  }

  function checkScoreWin() {
    if (config.mode !== 'team_battle' || matchEnded) return;
    if (blueScore >= TEAM_BATTLE_TARGET_SCORE || redScore >= TEAM_BATTLE_TARGET_SCORE) {
      finishMatch();
    }
  }

  function finishMatch() {
    if (matchEnded) return;
    matchEnded = true;
    if (document.pointerLockElement === renderer.domElement) {
      document.exitPointerLock?.();
    }

    const winner: TeamId | 'survival' =
      config.mode === 'zombies'
        ? 'survival'
        : blueScore >= redScore
          ? 'blue'
          : 'red';

    const combatants: MatchCombatantStat[] = [];
    combatants.push({
      id: localPlayerId,
      name: localPlayerName,
      team: config.team,
      heroId: activeHeroId,
      isBot: false,
      isLocal: true,
      eliminations: playerElims,
      deaths: playerDeaths,
      assists: playerAssists,
      damage: Math.round(playerDamage),
      scoreContribution: playerElims * 100 + playerAssists * 50 + Math.round(playerDamage * 0.2),
    });

    for (const bot of bots) {
      combatants.push({
        id: bot.id,
        name: bot.name,
        team: bot.team,
        heroId: bot.heroId,
        isBot: true,
        eliminations: bot.eliminations,
        deaths: bot.deaths,
        assists: bot.assists,
        damage: Math.round(bot.damage),
        scoreContribution: bot.eliminations * 100 + bot.assists * 50 + Math.round(bot.damage * 0.2),
      });
    }

    for (const rp of remotePlayers.values()) {
      combatants.push({
        id: rp.playerId,
        name: rp.name,
        team: rp.team,
        heroId: rp.heroId,
        isBot: false,
        eliminations: rp.eliminations,
        deaths: rp.deaths,
        assists: rp.assists,
        damage: Math.round(rp.damage),
        scoreContribution: rp.eliminations * 100 + rp.assists * 50 + Math.round(rp.damage * 0.2),
      });
    }

    combatants.sort((a, b) => b.scoreContribution - a.scoreContribution);
    if (combatants[0]) combatants[0].isMvp = true;

    const didWin = config.mode === 'team_battle' && winner === config.team;
    if (didWin) soundFx.playVictory();
    else if (config.mode === 'team_battle') soundFx.playDefeat();

    callbacks.onMatchComplete({
      mode: config.mode,
      mapId: config.mapId,
      heroId: activeHeroId,
      winner,
      blueScore,
      redScore,
      durationSec: Math.round(matchElapsedSec),
      waveReached: config.mode === 'zombies' ? wave : undefined,
      zombiesDefeated: config.mode === 'zombies' ? zombiesKilled : undefined,
      mvpPlayerId: combatants[0]?.id || localPlayerId,
      mvpName: combatants[0]?.name || localPlayerName,
      combatants,
      xpEarned: 0,
      coinsEarned: 0,
      leveledUp: false,
      newLevel: 1,
      missionUpdates: [],
      newAchievements: [],
    });
  }

  // Input listeners
  const keys = new Set<string>();
  let draggingLook = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape') {
      if (!matchEnded) {
        paused = !paused;
        if (paused && document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
      }
      return;
    }
    keys.add(e.code);
    if (e.code === 'Digit1') switchSlot(1);
    if (e.code === 'Digit2') switchSlot(2);
    if (e.code === 'Digit3') switchSlot(3);
    if (e.code === settings.keyBindings.reload) startReload();
    if (e.code === settings.keyBindings.abilityQ) triggerAbility('Q');
    if (e.code === settings.keyBindings.abilityE) triggerAbility('E');
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  const onWheel = (e: WheelEvent) => {
    if (paused || matchEnded) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    const next = (((activeSlot - 1 + dir + 3) % 3) + 1) as WeaponSlot;
    switchSlot(next);
  };

  const applyLookDelta = (dx: number, dy: number) => {
    const sens = 0.0022 * settings.sensitivity * (adsActive ? 0.56 : 1);
    yaw -= dx * sens;
    const signY = settings.invertY ? -1 : 1;
    pitch = THREE.MathUtils.clamp(pitch - dy * sens * signY, -1.42, 1.42);
    // Subtle inertial weapon look-sway lag
    swayX = THREE.MathUtils.clamp(swayX - dx * 0.00055, -0.045, 0.045);
    swayY = THREE.MathUtils.clamp(swayY + dy * 0.00045 * signY, -0.035, 0.035);
  };

  const onMouseMove = (e: MouseEvent) => {
    if (paused || matchEnded || isTouchModeActive()) return;
    if (pointerLocked) {
      applyLookDelta(e.movementX, e.movementY);
    } else if (draggingLook) {
      applyLookDelta(e.clientX - lastPointerX, e.clientY - lastPointerY);
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    }
  };

  const onMouseDown = (e: MouseEvent) => {
    soundFx.unlock();
    if (paused || matchEnded || isTouchModeActive()) return;
    if (e.button === 2) {
      if (activeSlot !== 3) {
        adsActive = true;
        soundFx.playScopeToggle(true);
      }
      return;
    }
    if (!pointerLocked && !isTouchDevice) {
      try {
        renderer.domElement.requestPointerLock?.();
      } catch {
        // Fallback drag look remains active
      }
      draggingLook = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    }
    if (e.button === 0) {
      firingHeld = true;
      firePrimary();
    }
  };

  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 2) adsActive = false;
    if (e.button === 0) firingHeld = false;
    draggingLook = false;
  };

  const onContextMenu = (e: MouseEvent) => e.preventDefault();

  const onPointerLockChange = () => {
    pointerLocked = document.pointerLockElement === renderer.domElement;
  };

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('mousemove', onMouseMove);
  renderer.domElement.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  renderer.domElement.addEventListener('contextmenu', onContextMenu);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  window.addEventListener('resize', onResize);

  // WebSocket live multiplayer listeners
  const unsubs: Array<() => void> = [];
  if (config.isMultiplayer) {
    unsubs.push(
      wsClient.on('matchState', (state: RemoteActorState) => {
        let rp = remotePlayers.get(state.playerId);
        if (!rp) {
          const rig = buildHeroModel(state.heroId, { teamRing: state.team, includeShadow: true });
          const hDef = HERO_MAP[state.heroId] || HERO_MAP.vex;
          const mSprite = makeActorMuzzleSprite(hDef.color);
          rig.weaponMuzzle.add(mSprite);
          scene.add(rig.root);
          rp = {
            playerId: state.playerId,
            name: state.name,
            team: state.team,
            heroId: state.heroId,
            rig,
            pos: new THREE.Vector3(state.x, state.y, state.z),
            targetPos: new THREE.Vector3(state.x, state.y, state.z),
            yaw: state.yaw,
            targetYaw: state.yaw,
            targetPitch: state.pitch || 0,
            hp: state.hp,
            maxHp: hDef.health,
            alive: state.hp > 0,
            crouching: Boolean(state.crouching),
            weaponSlot: state.weaponSlot || 1,
            reloading: Boolean(state.reloading),
            grounded: state.grounded !== false,
            speed: state.speed || 0,
            walkPhase: Math.random() * 6,
            recoilAnim: 0,
            muzzleTimer: 0,
            muzzleFlashSprite: mSprite,
            eliminations: 0,
            deaths: 0,
            assists: 0,
            damage: 0,
          };
          remotePlayers.set(state.playerId, rp);
        }
        rp.targetPos.set(state.x, state.y, state.z);
        rp.targetYaw = state.yaw;
        rp.targetPitch = state.pitch || 0;
        rp.hp = state.hp;
        rp.alive = state.hp > 0;
        rp.crouching = Boolean(state.crouching);
        rp.weaponSlot = state.weaponSlot || 1;
        rp.reloading = Boolean(state.reloading);
        rp.grounded = state.grounded !== false;
        rp.speed = state.speed || 0;
        rp.rig.root.visible = rp.alive;
      }),
    );

    unsubs.push(
      wsClient.on('matchShoot', (evt) => {
        const from = new THREE.Vector3(...evt.origin);
        const dir = new THREE.Vector3(...evt.dir).normalize();
        let endDist = 55;
        let hitWall = false;
        let hitSurf: ImpactSurface = builtMap.groundSurface;
        _ray.set(from, dir);
        for (const c of builtMap.colliders) {
          _box.min.set(c.minX, c.minY, c.minZ);
          _box.max.set(c.maxX, c.maxY, c.maxZ);
          if (_ray.intersectBox(_box, _intersectTmp)) {
            const d = from.distanceTo(_intersectTmp);
            if (d < endDist) {
              endDist = d;
              hitWall = true;
              hitSurf = inferColliderSurface(c);
              computeBoxNormal(c, _intersectTmp, _hitNormal);
            }
          }
        }
        const to = from.clone().addScaledVector(dir, endDist);
        spawnTracer(from, to, evt.color);
        if (hitWall) {
          spawnSurfaceImpact(to, _hitNormal, hitSurf, evt.color);
          placeBulletDecal(to, _hitNormal);
        }
        // Trigger recoil + muzzle flash on matching remote player
        const shooter = remotePlayers.get(evt.playerId);
        if (shooter) {
          shooter.recoilAnim = 1;
          shooter.muzzleTimer = 0.06;
          if (shooter.muzzleFlashSprite) {
            (shooter.muzzleFlashSprite.material as THREE.SpriteMaterial).color.set(evt.color);
            shooter.muzzleFlashSprite.visible = true;
          }
        }
        const spAudio = getSpatialAudioParams(from);
        if (spAudio.vol > 0.06) {
          soundFx.playShoot('plasma', spAudio.vol * 0.65, spAudio.pan);
        }
      }),
    );

    unsubs.push(
      wsClient.on('matchHit', (evt) => {
        if (evt.targetPlayerId === localPlayerId) {
          damagePlayer(evt.damage, 'RIVAL', config.team === 'blue' ? 'red' : 'blue');
        }
      }),
    );

    unsubs.push(
      wsClient.on('matchElim', (evt) => {
        blueScore = evt.blueScore;
        redScore = evt.redScore;
        pushKillFeed(evt.killerName, evt.killerTeam, evt.victimName, evt.victimTeam, evt.weapon);
        checkScoreWin();
      }),
    );
  }

  // Loop
  let disposed = false;
  let frameId = 0;
  let timeoutId = 0;
  let lastTime = performance.now();
  const startTime = lastTime;
  let hudAccum = 0;
  let netAccum = 0;
  let fpsSmooth = 60;

  const scheduleNext = () => {
    if (disposed) return;
    if (isSoftwareGl) {
      afterSoftwareDraw(renderer, tick, (fn, delay) => {
        timeoutId = window.setTimeout(fn, delay);
        return timeoutId;
      });
    } else {
      frameId = requestAnimationFrame(tick);
    }
  };

  function tick() {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const t = (now - startTime) / 1000;
    fpsSmooth = THREE.MathUtils.lerp(fpsSmooth, Math.min(240, 1 / dt), 0.08);

    // Animated environment props + distance-based optimization
    for (const fn of builtMap.animatedProps) fn(t, dt, camera.position);

    if (!paused && !matchEnded) {
      matchElapsedSec += dt;

      // Match timer / overtime
      if (config.mode === 'team_battle') {
        timeRemainingSec = Math.max(0, timeRemainingSec - dt);
        if (timeRemainingSec <= 0) {
          if (blueScore === redScore && !overtime) {
            overtime = true;
            timeRemainingSec = OVERTIME_DURATION_SEC;
          } else {
            finishMatch();
          }
        }
      }

      // Cooldowns & timers
      if (fireTimer > 0) fireTimer -= dt;
      if (qCooldown > 0) qCooldown = Math.max(0, qCooldown - dt);
      if (eCooldown > 0) eCooldown = Math.max(0, eCooldown - dt);
      if (overdriveTimer > 0) overdriveTimer = Math.max(0, overdriveTimer - dt);
      if (muzzleFlashTimer > 0) {
        muzzleFlashTimer -= dt;
        if (muzzleFlashTimer <= 0) {
          muzzleFlash.visible = false;
          muzzleCore.visible = false;
        }
      }
      if (muzzleLight.intensity > 0.01) {
        muzzleLight.intensity = THREE.MathUtils.damp(muzzleLight.intensity, 0, 28, dt);
      }
      if (hitMarkerTimer > 0) {
        hitMarkerTimer -= dt;
        if (hitMarkerTimer <= 0) hitMarker = null;
      }
      if (damageFlash > 0) damageFlash = Math.max(0, damageFlash - dt * 2.2);
      if (recoilKick > 0) recoilKick = Math.max(0, recoilKick - dt * 0.72);
      recoilPitch = THREE.MathUtils.damp(recoilPitch, 0, 12, dt);
      recoilRoll = THREE.MathUtils.damp(recoilRoll, 0, 14, dt);
      swayX = THREE.MathUtils.damp(swayX, 0, 11, dt);
      swayY = THREE.MathUtils.damp(swayY, 0, 11, dt);
      landingDip = THREE.MathUtils.damp(landingDip, 0, 10, dt);

      // Gentle ambient mote drift
      if (ambientMotes.visible) {
        ambientMotes.rotation.y += dt * 0.012;
        ambientMotes.position.y = Math.sin(t * 0.35) * 0.35;
      }

      if (swapAnimTimer > 0) swapAnimTimer = Math.max(0, swapAnimTimer - dt);
      if (knifeSwingTimer > 0) knifeSwingTimer = Math.max(0, knifeSwingTimer - dt);

      if (reloading) {
        reloadTimer -= dt;
        if (reloadTimer <= 0) {
          reloading = false;
          if (activeSlot === 1) primaryAmmo = activeWeapon.magazineSize;
          else if (activeSlot === 2) pistolAmmo = activeSidearm.magazineSize;
        }
      }

      // Respawn logic
      if (playerRespawnTimer > 0) {
        playerRespawnTimer -= dt;
        if (playerRespawnTimer <= 0) {
          const sp = spawnList[Math.floor(Math.random() * spawnList.length)];
          playerPos.copy(sp);
          playerVel.set(0, 0, 0);
          playerHealth = playerMaxHealth;
          shieldBonus = 0;
          primaryAmmo = activeWeapon.magazineSize;
          pistolAmmo = activeSidearm.magazineSize;
          reloading = false;
          adsActive = false;
        }
      } else {
        // Movement: Keyboard + Analog Virtual Joystick (touch)
        const touchMag = Math.hypot(touchMoveX, touchMoveY);
        const sprinting =
          (keys.has(settings.keyBindings.sprint) || touchMag > 0.88) && !adsActive && !crouchToggled;
        const crouching =
          crouchToggled ||
          keys.has('ControlLeft') ||
          keys.has('ControlRight') ||
          keys.has(settings.keyBindings.crouch);
        const knifeBonus = activeSlot === 3 ? 1.12 : activeSlot === 2 ? 1.04 : 1.0;
        const speedBase = activeHero.speed * knifeBonus * (overdriveTimer > 0 ? 1.24 : 1);
        const moveSpeed = speedBase * (crouching ? 0.54 : sprinting ? 1.24 : adsActive ? 0.62 : 1);

        _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        _right.set(Math.cos(yaw), 0, -Math.sin(yaw));
        _vecA.set(0, 0, 0);
        if (keys.has(settings.keyBindings.forward)) _vecA.add(_forward);
        if (keys.has(settings.keyBindings.backward)) _vecA.sub(_forward);
        if (keys.has(settings.keyBindings.right)) _vecA.add(_right);
        if (keys.has(settings.keyBindings.left)) _vecA.sub(_right);
        if (touchMag > 0.08) {
          _vecA.addScaledVector(_forward, touchMoveY);
          _vecA.addScaledVector(_right, touchMoveX);
        }
        const lenSq = _vecA.lengthSq();
        let strafeInput = 0;
        if (lenSq > 0.001) {
          if (lenSq > 1) _vecA.normalize();
          strafeInput = _vecA.dot(_right);
          _vecA.multiplyScalar(moveSpeed);
        }

        // Smooth acceleration vs crisp deceleration (eliminates ground sliding)
        const accelRate = !onGround ? 4.8 : lenSq > 0.001 ? 14 : 17;
        playerVel.x = THREE.MathUtils.damp(playerVel.x, _vecA.x, accelRate, dt);
        playerVel.z = THREE.MathUtils.damp(playerVel.z, _vecA.z, accelRate, dt);
        const horizSpeed = Math.hypot(playerVel.x, playerVel.z);

        if (onGround && horizSpeed > 1.2) {
          walkBobTime += dt * (sprinting ? 12.2 : crouching ? 7.4 : 9.4);
          const curSin = Math.sin(walkBobTime);
          if (lastBobSin <= 0 && curSin > 0) {
            soundFx.playFootstep(builtMap.groundSurface, sprinting);
          }
          lastBobSin = curSin;
        }

        // Smooth coyote time & jump buffer so jumping feels crisp near ledges
        if (onGround) coyoteTimer = 0.12;
        else coyoteTimer = Math.max(0, coyoteTimer - dt);

        if (keys.has(settings.keyBindings.jump) || touchJumpQueued) {
          jumpBufferTimer = 0.12;
          touchJumpQueued = false;
        } else {
          jumpBufferTimer = Math.max(0, jumpBufferTimer - dt);
        }

        if (jumpBufferTimer > 0 && coyoteTimer > 0) {
          playerVel.y = 8.4;
          onGround = false;
          coyoteTimer = 0;
          jumpBufferTimer = 0;
          soundFx.playJump();
        }
        prevVelY = playerVel.y;
        playerVel.y -= 21.5 * dt;

        playerPos.x += playerVel.x * dt;
        playerPos.z += playerVel.z * dt;
        playerPos.y += playerVel.y * dt;

        const targetEye = crouching ? 1.12 : 1.72;
        currentEyeHeight = THREE.MathUtils.damp(currentEyeHeight, targetEye, 13, dt);
        const phys = resolveMapPhysics(
          playerPos,
          0.55,
          currentEyeHeight + 0.15,
          builtMap.colliders,
          builtMap.arenaHalfW,
          builtMap.arenaHalfD,
        );
        if (phys.hitCeiling && playerVel.y > 0) {
          playerVel.y = -0.8;
        }
        if (playerPos.y <= phys.groundY) {
          if (!wasOnGround && prevVelY < -3.5) {
            const intensity = THREE.MathUtils.clamp(-prevVelY / 11, 0.3, 1.0);
            landingDip = THREE.MathUtils.clamp(-prevVelY * 0.024, 0.08, 0.26);
            soundFx.playLand(intensity, builtMap.groundSurface);
            spawnPuff(
              _vecB.set(playerPos.x, playerPos.y + 0.08, playerPos.z),
              builtMap.groundSurface === 'sand' ? 0xd8bc8b : 0xb8c0ca,
              _vecA.set(0, 0.4, 0),
              0.3,
              0.95,
              0.45,
              0.24 * intensity,
            );
          }
          playerPos.y = phys.groundY;
          playerVel.y = 0;
          onGround = true;
        } else {
          onGround = false;
        }
        wasOnGround = onGround;

        // Subtle head bob & strafe camera roll
        const bobAmp = onGround && horizSpeed > 1.2 && !adsActive ? (sprinting ? 0.048 : 0.028) : 0;
        const bobY = Math.sin(walkBobTime * 2) * bobAmp;
        strafeRoll = THREE.MathUtils.damp(strafeRoll, -strafeInput * 0.022, 10, dt);

        camera.position.set(playerPos.x, playerPos.y + currentEyeHeight - landingDip + bobY, playerPos.z);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = yaw;
        camera.rotation.x = pitch + recoilPitch * 0.65 + recoilKick * 0.25;
        camera.rotation.z = strafeRoll + recoilRoll * 0.45;

        // Dynamic crosshair spread readout
        const baseSpread = adsActive || activeSlot === 3
          ? 0
          : !onGround
            ? 22
            : sprinting && horizSpeed > 4
              ? 16
              : horizSpeed > 1.2
                ? 11
                : crouching
                  ? 4
                  : 6;
        crosshairSpread = THREE.MathUtils.damp(
          crosshairSpread,
          baseSpread + recoilKick * 90,
          14,
          dt,
        );

        // Dynamic FOV for Scope/ADS & Sprint
        const zoomOffset = activeSlot === 1 ? 24 : activeSlot === 2 ? 12 : 0;
        const targetFov = adsActive && activeSlot !== 3
          ? settings.fov - zoomOffset
          : sprinting && horizSpeed > 3.5
            ? settings.fov + 5.5
            : settings.fov;
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 11, dt);
          camera.updateProjectionMatrix();
        }

        // First-person weapon animations (idle breathing, look sway, sprint cant, multi-phase reload, recoil, landing bounce!)
        const swapDrop = swapAnimTimer > 0 ? Math.pow(swapAnimTimer / 0.22, 1.4) * 0.3 : 0;
        const breathY = Math.sin(t * 1.9) * 0.0045;
        const breathX = Math.cos(t * 0.95) * 0.0025;
        const moveRatio = THREE.MathUtils.clamp(horizSpeed / 8.5, 0, 1);
        const sprintBlend = sprinting && onGround && !adsActive && !reloading && horizSpeed > 3.5 ? 1 : 0;
        if (activeSlot === 3) {
          const swingP = knifeSwingTimer > 0 ? Math.sin((1 - knifeSwingTimer / 0.26) * Math.PI) : 0;
          knifeViewMesh.position.x = THREE.MathUtils.damp(
            knifeViewMesh.position.x,
            0.3 - swingP * 0.34 + swayX + Math.sin(walkBobTime) * 0.015 * moveRatio,
            18,
            dt,
          );
          knifeViewMesh.position.y = THREE.MathUtils.damp(
            knifeViewMesh.position.y,
            -0.22 + swingP * 0.06 + breathY + swayY - landingDip * 0.22 - swapDrop,
            18,
            dt,
          );
          knifeViewMesh.position.z = THREE.MathUtils.damp(
            knifeViewMesh.position.z,
            -0.4 - swingP * 0.22,
            18,
            dt,
          );
          knifeViewMesh.rotation.set(
            0.18 + swingP * 0.65,
            Math.PI + 0.35 + swingP * 1.15,
            -0.48 - swingP * 0.7,
          );
        } else {
          // Clean Scope/ADS visibility: hide bulky primary rifles inside optic lens to prevent clipping!
          const hideForOptic = adsActive && activeSlot === 1 && camera.fov < settings.fov - 10;
          primaryViewMesh.visible = activeSlot === 1 && !hideForOptic;
          pistolViewMesh.visible = activeSlot === 2;
          knifeViewMesh.visible = false;

          const baseX = activeSlot === 2 ? 0.25 : 0.28;
          const baseY = activeSlot === 2 ? -0.22 : -0.24;
          const baseZ = activeSlot === 2 ? -0.42 : -0.48;
          const relP = reloading ? 1 - reloadTimer / Math.max(0.1, reloadDuration) : 0;
          // Smooth multi-phase reload dip -> roll -> snap-back
          const relDip = reloading ? Math.sin(relP * Math.PI) : 0;
          const targetX = adsActive
            ? swayX * 0.16
            : baseX +
              breathX +
              swayX +
              Math.sin(walkBobTime) * 0.013 * moveRatio -
              sprintBlend * 0.08;
          const targetY =
            (adsActive ? (activeSlot === 2 ? -0.195 : -0.2) : baseY) +
            breathY * (adsActive ? 0.2 : 1) +
            swayY * (adsActive ? 0.15 : 1) +
            Math.abs(Math.cos(walkBobTime)) * 0.013 * moveRatio -
            relDip * 0.16 -
            sprintBlend * 0.055 -
            landingDip * 0.24 -
            swapDrop;
          const targetZ = adsActive
            ? baseZ + (activeSlot === 2 ? 0.05 : 0.08) + recoilKick * 0.14
            : baseZ + recoilKick * 0.36;
          weaponViewMesh.position.x = THREE.MathUtils.damp(weaponViewMesh.position.x, targetX, 14, dt);
          weaponViewMesh.position.y = THREE.MathUtils.damp(weaponViewMesh.position.y, targetY, 14, dt);
          weaponViewMesh.position.z = THREE.MathUtils.damp(weaponViewMesh.position.z, targetZ, 20, dt);
          weaponViewMesh.rotation.x = THREE.MathUtils.damp(
            weaponViewMesh.rotation.x,
            reloading ? 0.38 * relDip : adsActive ? (activeSlot === 2 ? -0.02 : 0) + recoilKick * 0.4 : sprintBlend * -0.18 + recoilKick * 0.85,
            14,
            dt,
          );
          weaponViewMesh.rotation.z = THREE.MathUtils.damp(
            weaponViewMesh.rotation.z,
            reloading ? 0.42 * relDip : adsActive ? recoilRoll * 0.5 : sprintBlend * 0.36 + recoilRoll * 1.4,
            14,
            dt,
          );
          weaponViewMesh.rotation.y = THREE.MathUtils.damp(
            weaponViewMesh.rotation.y,
            Math.PI + (adsActive ? 0 : sprintBlend * 0.32) - (reloading ? 0.2 * relDip : 0),
            12,
            dt,
          );
        }

        if (Array.isArray(weaponViewMesh.userData.spinParts)) {
          for (const sp of weaponViewMesh.userData.spinParts as THREE.Object3D[]) {
            sp.rotation.z += dt * (overdriveTimer > 0 ? 5.2 : 2.4);
          }
        }

        if (firingHeld || touchFireHeld) firePrimary();
      }

      // High-IQ Tactical Bot FSM (LOS checks, flanking, wall avoidance, reload cover, separation)
      for (const bot of bots) {
        if (!bot.alive) {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            const sp = (bot.team === 'blue' ? builtMap.blueSpawns : builtMap.redSpawns)[
              Math.floor(Math.random() * 3)
            ];
            bot.pos.copy(sp);
            bot.lastCheckPos.copy(sp);
            bot.hp = bot.maxHp;
            bot.ammo = WEAPONS[HERO_MAP[bot.heroId]?.weaponId || 'energy_blaster']?.magazineSize || 20;
            bot.reloadTimer = 0;
            bot.alive = true;
            bot.rig.root.visible = true;
            bot.state = 'patrol';
            bot.lastKnownPos = null;
            bot.lastSeenTimer = 0;
            bot.waypoint = pickWaypoint(bot.team);
          }
          continue;
        }

        const params = getDifficultyParams(bot.difficulty);
        bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
        bot.hitFlash = Math.max(0, bot.hitFlash - dt);
        if (bot.lastSeenTimer > 0) bot.lastSeenTimer -= dt;
        if (bot.reloadTimer > 0) {
          bot.reloadTimer -= dt;
          if (bot.reloadTimer <= 0) {
            bot.ammo = WEAPONS[HERO_MAP[bot.heroId]?.weaponId || 'energy_blaster']?.magazineSize || 20;
          }
        }

        // Find nearest visible enemy (actual LOS verification!)
        let targetPos: THREE.Vector3 | null = null;
        let targetIsPlayer = false;
        let targetBotRef: BotActor | null = null;
        let nearestDist = builtMap.arenaHalf > 80 ? 80 : 50;

        _botFrom.set(bot.pos.x, bot.pos.y + 1.35, bot.pos.z);

        if (bot.team !== config.team && playerRespawnTimer <= 0) {
          const d = bot.pos.distanceTo(playerPos);
          if (d < nearestDist) {
            _botTo.set(playerPos.x, playerPos.y + 1.25, playerPos.z);
            if (hasLineOfSight(_botFrom, _botTo)) {
              nearestDist = d;
              targetPos = playerPos;
              targetIsPlayer = true;
            }
          }
        }
        for (const other of bots) {
          if (!other.alive || other.team === bot.team) continue;
          const d = bot.pos.distanceTo(other.pos);
          if (d < nearestDist) {
            _botTo.set(other.pos.x, other.pos.y + 1.25, other.pos.z);
            if (hasLineOfSight(_botFrom, _botTo)) {
              nearestDist = d;
              targetPos = other.pos;
              targetIsPlayer = false;
              targetBotRef = other;
            }
          }
        }

        if (targetPos) {
          if (!bot.lastKnownPos) bot.lastKnownPos = targetPos.clone();
          else bot.lastKnownPos.copy(targetPos);
          bot.lastSeenTimer = 4.2;
        }

        if ((bot.hp < bot.maxHp * 0.34 || bot.reloadTimer > 0) && targetPos) {
          bot.state = 'retreat';
        } else if (targetPos) {
          bot.state = 'engage';
        } else if (bot.lastKnownPos && bot.lastSeenTimer > 0) {
          bot.state = 'hunt';
        } else {
          bot.state = 'patrol';
        }

        const hSpeed = (HERO_MAP[bot.heroId]?.speed || 9.5) * params.speedMul * 0.76;
        if (bot.state === 'engage' && targetPos) {
          bot.strafeTimer -= dt;
          if (bot.strafeTimer <= 0) {
            bot.strafeSign *= -1;
            bot.strafeTimer = 0.9 + Math.random() * 1.1;
          }
          _vecA.copy(targetPos).sub(bot.pos);
          _vecA.y = 0;
          const dist = _vecA.length();
          if (dist > 0.01) {
            _vecA.divideScalar(dist);
            bot.yaw = Math.atan2(_vecA.x, _vecA.z);
            const optimalRange = bot.heroId === 'titan' ? 12 : bot.heroId === 'shade' ? 10 : 16;
            const approach = dist > optimalRange + 3 ? 0.75 : dist < optimalRange - 4 ? -0.65 : 0;
            const sx = -_vecA.z * bot.strafeSign;
            const sz = _vecA.x * bot.strafeSign;
            _steerTmp.set(_vecA.x * approach + sx * 0.85, 0, _vecA.z * approach + sz * 0.85).normalize();
            steerAroundObstacle(bot.pos, _steerTmp, bot.steerSign);
            bot.pos.addScaledVector(_steerTmp, hSpeed * dt);
          }

          if (bot.fireCooldown <= 0 && bot.reloadTimer <= 0 && dist < 38) {
            bot.ammo -= 1;
            if (bot.ammo <= 0) {
              bot.reloadTimer = 1.45;
            }
            bot.fireCooldown = params.fireInterval + Math.random() * 0.16;
            _botTo.set(targetPos.x, targetPos.y + 1.25, targetPos.z);
            const distAcc = THREE.MathUtils.clamp(1 - dist * 0.009, 0.45, 1.0);
            const hit = Math.random() < params.accuracy * distAcc;
            if (!hit) {
              _botTo.x += (Math.random() - 0.5) * 2.4;
              _botTo.y += (Math.random() - 0.5) * 1.4;
            }
            bot.recoilAnim = 1;
            bot.muzzleTimer = 0.055;
            if (bot.muzzleFlashSprite) bot.muzzleFlashSprite.visible = true;
            spawnTracer(_botFrom, _botTo, bot.team === 'blue' ? '#2B8CFF' : '#FF4655');
            const spAudio = getSpatialAudioParams(_botFrom);
            if (spAudio.vol > 0.08) soundFx.playShoot('plasma', spAudio.vol * 0.45, spAudio.pan);
            if (hit) {
              const dmg = Math.round(10 * params.reactionDmg);
              if (targetIsPlayer) {
                damagePlayer(dmg, bot.name, bot.team);
              } else if (targetBotRef) {
                targetBotRef.hp -= dmg;
                targetBotRef.lastDamagedBy = bot.id;
                bot.damage += dmg;
                if (targetBotRef.hp <= 0) {
                  bot.eliminations += 1;
                  eliminateBot(targetBotRef, bot.name, bot.team, HERO_MAP[bot.heroId].weaponId.replace('_', ' '), false);
                }
              }
            }
          }
        } else if (bot.state === 'retreat' && targetPos) {
          // Strafe backwards diagonally to break line of sight behind cover
          _vecA.copy(bot.pos).sub(targetPos);
          _vecA.y = 0;
          if (_vecA.lengthSq() > 0.01) {
            _vecA.normalize();
            const sx = -_vecA.z * bot.steerSign;
            const sz = _vecA.x * bot.steerSign;
            _steerTmp.set(_vecA.x * 0.8 + sx * 0.55, 0, _vecA.z * 0.8 + sz * 0.55).normalize();
            steerAroundObstacle(bot.pos, _steerTmp, bot.steerSign);
            bot.yaw = Math.atan2(_vecA.x, _vecA.z);
            bot.pos.addScaledVector(_steerTmp, hSpeed * 1.08 * dt);
          }
        } else if (bot.state === 'hunt' && bot.lastKnownPos) {
          _vecA.copy(bot.lastKnownPos).sub(bot.pos);
          _vecA.y = 0;
          if (_vecA.length() < 2.2) {
            bot.lastKnownPos = null;
          } else {
            _vecA.normalize();
            steerAroundObstacle(bot.pos, _vecA, bot.steerSign);
            bot.yaw = Math.atan2(_vecA.x, _vecA.z);
            bot.pos.addScaledVector(_vecA, hSpeed * 0.96 * dt);
          }
        } else {
          _vecA.copy(bot.waypoint).sub(bot.pos);
          _vecA.y = 0;
          if (_vecA.length() < 2.4) {
            bot.waypoint = pickWaypoint(bot.team);
          } else {
            _vecA.normalize();
            steerAroundObstacle(bot.pos, _vecA, bot.steerSign);
            bot.yaw = Math.atan2(_vecA.x, _vecA.z);
            bot.pos.addScaledVector(_vecA, hSpeed * dt);
          }
        }

        // Anti-clumping separation between allied/rival bots
        for (const other of bots) {
          if (other === bot || !other.alive) continue;
          const dx = bot.pos.x - other.pos.x;
          const dz = bot.pos.z - other.pos.z;
          const dSq = dx * dx + dz * dz;
          if (dSq > 0.001 && dSq < 2.9) {
            const push = (1.7 - Math.sqrt(dSq)) * 2.2 * dt;
            bot.pos.x += dx * push;
            bot.pos.z += dz * push;
          }
        }

        // Anti-stuck recovery
        bot.stuckTimer += dt;
        if (bot.stuckTimer >= 0.7) {
          if (bot.pos.distanceToSquared(bot.lastCheckPos) < 0.25 && bot.state !== 'engage') {
            bot.steerSign *= -1;
            bot.waypoint = pickWaypoint(bot.team);
          }
          bot.lastCheckPos.copy(bot.pos);
          bot.stuckTimer = 0;
        }

        const phys = resolveMapPhysics(
          bot.pos,
          0.55,
          1.9,
          builtMap.colliders,
          builtMap.arenaHalfW,
          builtMap.arenaHalfD,
        );
        bot.pos.y = phys.groundY;
        if (phys.hitWall) {
          bot.steerSign *= -1;
          if (bot.state === 'patrol') bot.waypoint = pickWaypoint(bot.team);
        }

        const moveDist = Math.hypot(bot.pos.x - bot.lastPos.x, bot.pos.z - bot.lastPos.z);
        const botSpeed = moveDist / Math.max(0.001, dt);
        bot.lastPos.copy(bot.pos);
        bot.recoilAnim = Math.max(0, bot.recoilAnim - dt * 6);
        if (bot.muzzleTimer > 0) {
          bot.muzzleTimer -= dt;
          if (bot.muzzleTimer <= 0 && bot.muzzleFlashSprite) bot.muzzleFlashSprite.visible = false;
        }
        bot.rig.root.position.copy(bot.pos);
        bot.rig.root.rotation.y = lerpAngle(bot.rig.root.rotation.y, bot.yaw, Math.min(1, dt * 14));
        if (botSpeed > 0.5) {
          bot.walkPhase += dt * Math.min(13, botSpeed * 1.85);
          const swing = Math.sin(bot.walkPhase) * Math.min(0.58, botSpeed * 0.08);
          bot.rig.leftLeg.rotation.x = swing;
          bot.rig.rightLeg.rotation.x = -swing;
          bot.rig.leftArm.rotation.x = -swing * 0.45;
          bot.rig.body.position.y = THREE.MathUtils.damp(
            bot.rig.body.position.y,
            (bot.state === 'retreat' ? -0.18 : 0) + Math.abs(Math.cos(bot.walkPhase)) * 0.04,
            12,
            dt,
          );
        } else {
          // Calm idle breathing
          bot.rig.leftLeg.rotation.x = THREE.MathUtils.damp(bot.rig.leftLeg.rotation.x, 0, 10, dt);
          bot.rig.rightLeg.rotation.x = THREE.MathUtils.damp(bot.rig.rightLeg.rotation.x, 0, 10, dt);
          bot.rig.leftArm.rotation.x = THREE.MathUtils.damp(bot.rig.leftArm.rotation.x, 0, 10, dt);
          bot.rig.body.position.y = Math.sin(t * 2.2 + bot.pos.x) * 0.02;
        }
        bot.rig.rightArm.rotation.x = -bot.recoilAnim * 0.35 - (bot.reloadTimer > 0 ? 0.55 : 0);
        bot.rig.body.rotation.z = THREE.MathUtils.damp(
          bot.rig.body.rotation.z,
          bot.reloadTimer > 0 ? 0.14 : 0,
          10,
          dt,
        );
        for (const sp of bot.rig.spinParts) {
          sp.rotation.z += dt * 2.2;
        }
      }

      // High-IQ Zombies AI (flanking ring, obstacle steering, stuck recovery, brute charge, boss leap!)
      if (config.mode === 'zombies') {
        if (zombies.length === 0 && nextWaveDelay > 0) {
          nextWaveDelay -= dt;
          if (nextWaveDelay <= 0) {
            playerHealth = Math.min(playerMaxHealth, playerHealth + 35);
            spawnZombieWave(wave + 1);
          }
        }
        for (let zi = 0; zi < zombies.length; zi++) {
          const z = zombies[zi];
          if (z.slowTimer > 0) z.slowTimer -= dt;
          if (z.attackCooldown > 0) z.attackCooldown -= dt;
          if (z.specialCooldown > 0) z.specialCooldown -= dt;
          if (z.surgeTimer > 0) z.surgeTimer -= dt;

          _vecA.copy(playerPos).sub(z.pos);
          _vecA.y = 0;
          const dist = _vecA.length();

          // Special archetype intelligence:
          // Brute shock-charge & Boss apex plasma lunge
          if (z.archetype === 'brute' && dist < 13 && dist > 3.2 && z.specialCooldown <= 0) {
            z.surgeTimer = 1.4;
            z.specialCooldown = 5.2;
          } else if (z.archetype === 'boss' && dist < 18 && dist > 4.0 && z.specialCooldown <= 0) {
            z.surgeTimer = 1.5;
            z.specialCooldown = 4.6;
            spawnImpactSparks(_vecB.copy(z.pos).setY(z.pos.y + 1.5), '#F43F5E', 10);
          }

          const surgeMul = z.surgeTimer > 0 ? (z.archetype === 'boss' ? 1.9 : 1.75) : 1;
          const speed = z.speed * surgeMul * (z.slowTimer > 0 ? 0.45 : 1);

          if (dist > 1.38) {
            _vecA.divideScalar(Math.max(0.01, dist));
            // Smart flanking offset when far so horde surrounds player naturally
            if (dist > 5.5) {
              const weave =
                z.archetype === 'runner'
                  ? Math.sin(t * 4.2 + z.walkPhase) * 0.65
                  : z.flankAngle * 0.55;
              const cosF = Math.cos(weave);
              const sinF = Math.sin(weave);
              const fx = _vecA.x * cosF - _vecA.z * sinF;
              const fz = _vecA.x * sinF + _vecA.z * cosF;
              _vecA.set(fx, 0, fz).normalize();
            }
            steerAroundObstacle(z.pos, _vecA, z.steerSign);
            z.pos.addScaledVector(_vecA, speed * dt);
            z.root.rotation.y = Math.atan2(_vecA.x, _vecA.z);
          } else if (z.attackCooldown <= 0) {
            z.attackCooldown = z.archetype === 'runner' ? 0.78 : 1.02;
            damagePlayer(z.damage, z.archetype.toUpperCase(), 'red');
          }

          // Zombie-to-zombie separation so horde fans out visibly
          for (let zj = zi + 1; zj < zombies.length; zj++) {
            const other = zombies[zj];
            const dx = z.pos.x - other.pos.x;
            const dz = z.pos.z - other.pos.z;
            const dSq = dx * dx + dz * dz;
            if (dSq > 0.001 && dSq < 2.2) {
              const push = (1.48 - Math.sqrt(dSq)) * 2.5 * dt;
              z.pos.x += dx * push;
              z.pos.z += dz * push;
              other.pos.x -= dx * push;
              other.pos.z -= dz * push;
            }
          }

          // Corner stuck recovery
          z.stuckTimer += dt;
          if (z.stuckTimer >= 0.65) {
            if (z.pos.distanceToSquared(z.lastCheckPos) < 0.18 && dist > 2.2) {
              z.steerSign *= -1;
            }
            z.lastCheckPos.copy(z.pos);
            z.stuckTimer = 0;
          }

          const phys = resolveMapPhysics(
            z.pos,
            0.58,
            1.9,
            builtMap.colliders,
            builtMap.arenaHalfW,
            builtMap.arenaHalfD,
          );
          z.pos.y = phys.groundY;
          if (phys.hitWall) z.steerSign *= -1;
          z.walkPhase += dt * speed * 1.4;
          z.root.position.copy(z.pos);
          const swing = Math.sin(z.walkPhase) * 0.55;
          z.leftLeg.rotation.x = swing;
          z.rightLeg.rotation.x = -swing;
          z.leftArm.rotation.x = -1.25 + Math.cos(z.walkPhase) * 0.25;
          z.rightArm.rotation.x = -1.15 - Math.cos(z.walkPhase) * 0.25;
        }
      }

      // Training target animation
      for (const tr of targets) {
        if (tr.respawnTimer > 0) {
          tr.respawnTimer -= dt;
          if (tr.respawnTimer <= 0) {
            tr.hp = tr.maxHp;
            tr.mesh.visible = true;
          }
          continue;
        }
        if (tr.moving) {
          tr.pos.x = tr.basePos.x + Math.sin(t * 1.5 + tr.phase) * 5.2;
          tr.mesh.position.copy(tr.pos);
        }
        tr.mesh.lookAt(playerPos.x, tr.pos.y, playerPos.z);
      }

      // Remote player interpolation & expressive third-person animation
      for (const rp of remotePlayers.values()) {
        const prevX = rp.pos.x;
        const prevZ = rp.pos.z;
        rp.pos.lerp(rp.targetPos, Math.min(1, dt * 12));
        rp.yaw = lerpAngle(rp.yaw, rp.targetYaw, Math.min(1, dt * 12));
        const rpSpeed = Math.max(rp.speed, Math.hypot(rp.pos.x - prevX, rp.pos.z - prevZ) / Math.max(0.001, dt));
        rp.recoilAnim = Math.max(0, rp.recoilAnim - dt * 6);
        if (rp.muzzleTimer > 0) {
          rp.muzzleTimer -= dt;
          if (rp.muzzleTimer <= 0 && rp.muzzleFlashSprite) rp.muzzleFlashSprite.visible = false;
        }
        rp.rig.root.position.copy(rp.pos);
        rp.rig.root.rotation.y = rp.yaw + Math.PI;
        if (!rp.grounded) {
          rp.rig.leftLeg.rotation.x = THREE.MathUtils.damp(rp.rig.leftLeg.rotation.x, 0.35, 10, dt);
          rp.rig.rightLeg.rotation.x = THREE.MathUtils.damp(rp.rig.rightLeg.rotation.x, -0.25, 10, dt);
        } else if (rpSpeed > 0.5) {
          rp.walkPhase += dt * Math.min(13, rpSpeed * 1.85);
          const swing = Math.sin(rp.walkPhase) * Math.min(0.6, rpSpeed * 0.085);
          rp.rig.leftLeg.rotation.x = swing;
          rp.rig.rightLeg.rotation.x = -swing;
          rp.rig.leftArm.rotation.x = -swing * 0.45;
        } else {
          rp.rig.leftLeg.rotation.x = THREE.MathUtils.damp(rp.rig.leftLeg.rotation.x, 0, 10, dt);
          rp.rig.rightLeg.rotation.x = THREE.MathUtils.damp(rp.rig.rightLeg.rotation.x, 0, 10, dt);
          rp.rig.leftArm.rotation.x = THREE.MathUtils.damp(rp.rig.leftArm.rotation.x, 0, 10, dt);
        }
        rp.rig.body.position.y = THREE.MathUtils.damp(
          rp.rig.body.position.y,
          rp.crouching ? -0.34 : Math.sin(t * 2.1 + rp.pos.z) * 0.018,
          12,
          dt,
        );
        rp.rig.rightArm.rotation.x = -rp.recoilAnim * 0.38 - (rp.reloading ? 0.55 : 0);
        rp.rig.body.rotation.z = THREE.MathUtils.damp(rp.rig.body.rotation.z, rp.reloading ? 0.14 : 0, 10, dt);
        for (const sp of rp.rig.spinParts) {
          sp.rotation.z += dt * 2.2;
        }
      }

      // Zero-GC pooled VFX fade & recycle
      for (let i = tracers.length - 1; i >= 0; i--) {
        const tr = tracers[i];
        tr.life -= dt;
        if (tr.life <= 0) {
          tr.mesh.visible = false;
          tracers.splice(i, 1);
        } else {
          (tr.mesh.material as THREE.MeshBasicMaterial).opacity = tr.life / tr.maxLife;
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life -= dt;
        sp.vel.y -= 18 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        if (sp.life <= 0) {
          sp.mesh.visible = false;
          sparks.splice(i, 1);
        }
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life -= dt;
        if (p.life <= 0) {
          p.sprite.visible = false;
          puffs.splice(i, 1);
        } else {
          const frac = 1 - p.life / p.maxLife;
          p.sprite.position.addScaledVector(p.vel, dt);
          p.vel.multiplyScalar(0.94);
          const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, frac);
          p.sprite.scale.setScalar(sc);
          (p.sprite.material as THREE.SpriteMaterial).opacity = p.baseOpacity * (1 - frac);
        }
      }

      // Send local player transform over WebSocket (~15Hz)
      if (config.isMultiplayer) {
        netAccum += dt;
        if (netAccum >= 0.065) {
          netAccum = 0;
          wsClient.sendMatchState({
            x: playerPos.x,
            y: playerPos.y,
            z: playerPos.z,
            yaw,
            pitch,
            hp: Math.round(playerHealth),
            crouching:
              crouchToggled ||
              keys.has('ControlLeft') ||
              keys.has('ControlRight') ||
              keys.has(settings.keyBindings.crouch),
            weaponSlot: activeSlot,
            reloading,
            grounded: onGround,
            speed: Math.hypot(playerVel.x, playerVel.z),
          });
        }
      }
    }

    // Push HUD snapshot (~12Hz — smooth UI with far less React reconciliation overhead)
    hudAccum += dt;
    if (hudAccum >= 0.085) {
      hudAccum = 0;
      const boss = zombies.find((z) => z.archetype === 'boss');
      const minimapEntities: HudSnapshot['minimapEntities'] = [
        {
          id: localPlayerId,
          x: playerPos.x,
          z: playerPos.z,
          team: config.team,
          isPlayer: true,
          yaw,
        },
        ...bots
          .filter((b) => b.alive)
          .map((b) => ({ id: b.id, x: b.pos.x, z: b.pos.z, team: b.team })),
        ...Array.from(remotePlayers.values())
          .filter((r) => r.alive)
          .map((r) => ({ id: r.playerId, x: r.pos.x, z: r.pos.z, team: r.team })),
        ...zombies.map((z) => ({ id: z.id, x: z.pos.x, z: z.pos.z, team: 'zombie' as const })),
        ...targets
          .filter((tr) => tr.respawnTimer <= 0)
          .map((tr) => ({ id: tr.id, x: tr.pos.x, z: tr.pos.z, team: 'target' as const })),
      ];

      callbacks.onHudUpdate({
        health: Math.round(playerHealth + shieldBonus),
        maxHealth: playerMaxHealth,
        ammo: activeSlot === 3 ? 1 : activeSlot === 2 ? pistolAmmo : primaryAmmo,
        maxAmmo: activeSlot === 3 ? 1 : activeSlot === 2 ? activeSidearm.magazineSize : activeWeapon.magazineSize,
        reloading,
        reloadProgress: reloading ? 1 - reloadTimer / Math.max(0.1, reloadDuration) : 1,
        qCooldown,
        qMaxCooldown: activeHero.abilities[0].cooldownSec,
        eCooldown,
        eMaxCooldown: activeHero.abilities[1].cooldownSec,
        blueScore,
        redScore,
        targetScore: TEAM_BATTLE_TARGET_SCORE,
        timeRemainingSec,
        overtime,
        wave,
        zombiesRemaining: zombies.length,
        bossActive: Boolean(boss),
        bossHealth: boss ? Math.max(0, Math.round(boss.hp)) : 0,
        bossMaxHealth: boss ? boss.maxHp : 1,
        bossName: 'APEX MUTANT',
        pointerLocked,
        paused,
        hitMarker,
        damageFlash,
        respawnTimer: playerRespawnTimer,
        pingMs: wsClient.pingMs,
        fps: Math.round(fpsSmooth),
        eliminations: playerElims,
        deaths: playerDeaths,
        assists: playerAssists,
        trainingHits,
        killFeed,
        minimapEntities,
        arenaSize: builtMap.arenaHalf * 2,
        arenaWidth: builtMap.arenaHalfW * 2,
        arenaDepth: builtMap.arenaHalfD * 2,
        activeWeaponName:
          activeSlot === 3 ? 'Plasma Blade' : activeSlot === 2 ? activeSidearm.name : activeWeapon.name,
        activeHeroName: activeHero.name,
        activeHeroColor: activeHero.color,
        activeSlot,
        slotNames: [activeWeapon.name, activeSidearm.name, 'Plasma Blade'],
        primaryAmmo,
        primaryMaxAmmo: activeWeapon.magazineSize,
        pistolAmmo,
        pistolMaxAmmo: activeSidearm.magazineSize,
        abilities: activeHero.abilities,
        adsActive,
        sprinting:
          (keys.has(settings.keyBindings.sprint) || Math.hypot(touchMoveX, touchMoveY) > 0.88) &&
          !crouchToggled,
        crouching:
          crouchToggled ||
          keys.has('ControlLeft') ||
          keys.has('ControlRight') ||
          keys.has(settings.keyBindings.crouch),
        isTouchMode: isTouchModeActive(),
        onlineCount: wsClient.onlineCount,
        crosshairSpread,
      });
    }

    renderer.render(scene, camera);
    scheduleNext();
  }

  renderer.render(scene, camera);
  scheduleNext();

  return {
    requestLock() {
      paused = false;
      soundFx.unlock();
      if (!isTouchModeActive()) {
        try {
          renderer.domElement.requestPointerLock?.();
        } catch {
          // Fallback drag look stays enabled
        }
      }
    },
    setPaused(val) {
      paused = val;
      if (val && document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
    },
    togglePause() {
      paused = !paused;
      if (paused && document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
    },
    updateSettings(next) {
      settings = { ...next };
      soundFx.applySettings(next.masterVolume, next.sfxVolume, next.musicVolume, next.muted);
      applyRendererQuality(renderer, next.graphicsQuality, isSoftwareGl);
      ambientMotes.visible = next.graphicsQuality !== 'low';
      if (next.graphicsQuality === 'low') {
        muzzleLight.intensity = 0;
        for (let i = 12; i < decalPool.length; i++) decalPool[i].visible = false;
      }
      camera.fov = next.fov;
      camera.updateProjectionMatrix();
    },
    switchHero(heroId) {
      activeHeroId = heroId;
      activeHero = HERO_MAP[heroId] || HERO_MAP.vex;
      activeWeapon = WEAPONS[activeHero.weaponId];
      activeSidearm = HERO_SIDEARMS[heroId] || HERO_SIDEARMS.vex;
      playerMaxHealth = activeHero.health;
      playerHealth = activeHero.health;
      primaryAmmo = activeWeapon.magazineSize;
      pistolAmmo = activeSidearm.magazineSize;
      reloading = false;
      adsActive = false;
      viewmodelAnchor.remove(primaryViewMesh, pistolViewMesh, knifeViewMesh);
      disposeObject3D(primaryViewMesh);
      disposeObject3D(pistolViewMesh);
      disposeObject3D(knifeViewMesh);
      primaryViewMesh = buildWeaponMesh(activeWeapon.id, config.weaponSkinColor);
      pistolViewMesh = buildSlot2Mesh(activeSidearm);
      knifeViewMesh = buildKnifeMesh(activeHero.accentColor || '#22D3EE');
      viewmodelAnchor.add(primaryViewMesh, pistolViewMesh, knifeViewMesh);
      muzzleFlashMat.color.set(config.weaponSkinColor || activeWeapon.color);
      muzzleLight.color.set(config.weaponSkinColor || activeWeapon.color);
      orientViewmodel();
    },
    switchSlot,
    setTouchMove(x, y) {
      touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
      touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
    },
    applyTouchLook(dx, dy) {
      if (paused || matchEnded) return;
      applyLookDelta(dx * 1.45, dy * 1.35);
    },
    setTouchFire(active) {
      soundFx.unlock();
      touchFireHeld = active;
      if (active) firePrimary();
    },
    toggleScope() {
      if (activeSlot === 3) return;
      adsActive = !adsActive;
      soundFx.playScopeToggle(adsActive);
    },
    triggerJump() {
      if (onGround && !paused && !matchEnded) {
        touchJumpQueued = true;
      }
    },
    toggleCrouch() {
      crouchToggled = !crouchToggled;
    },
    triggerReload() {
      startReload();
    },
    triggerAbility(slot) {
      triggerAbility(slot);
    },
    finishMatchEarly() {
      finishMatch();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timeoutId);
      for (const unsub of unsubs) unsub();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('resize', onResize);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      disposeObject3D(primaryViewMesh);
      disposeObject3D(pistolViewMesh);
      disposeObject3D(knifeViewMesh);
      sharedTracerGeo.dispose();
      sharedSparkGeo.dispose();
      sharedDecalGeo.dispose();
      sharedDecalMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      muzzleTex.dispose();
      smokeTex.dispose();
      decalTex.dispose();
      muzzleFlashMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
