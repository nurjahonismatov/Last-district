import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { HeroId, MenuScreen } from '../../shared/types.ts';
import {
  buildCatalogAssetMesh,
  buildHeroModel,
  buildOrbGadget,
  buildWeaponMesh,
  disposeObject3D,
  type HeroRig,
} from './heroModels.ts';
import { WEAPON_ASSET_LIBRARY } from './weaponCatalog.ts';
import {
  afterSoftwareDraw,
  applyRendererQuality,
  configureRenderer,
  createBuildingFacadeTexture,
  createGradientSkyDome,
  createGridFloorTexture,
  createNeonSignTexture,
  detectSoftwareGl,
  getPbrLibrary,
} from './proceduralTextures.ts';

export interface MenuSceneController {
  setHero: (heroId: HeroId, skinColor?: string, skinSecondary?: string, weaponColor?: string) => void;
  setScreen: (screen: MenuScreen) => void;
  setPreviewAsset: (specId: string | null) => void;
  setQuality: (quality: 'low' | 'medium' | 'high') => void;
  dispose: () => void;
}

function buildTieredTower(
  w: number,
  h: number,
  facadeMat: THREE.Material,
  metalMat: THREE.Material,
  accentColor: number,
  addHelipad = false,
): { group: THREE.Group; beacon?: THREE.Mesh } {
  const g = new THREE.Group();
  const glowMat = new THREE.MeshBasicMaterial({ color: accentColor });

  // Podium base
  const podiumH = Math.max(4, h * 0.22);
  const podium = new THREE.Mesh(new THREE.BoxGeometry(w * 1.24, podiumH, w * 1.24), metalMat);
  podium.position.y = podiumH * 0.5;
  g.add(podium);

  // Main shaft
  const shaftH = h * 0.58;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, shaftH, w), facadeMat);
  shaft.position.y = podiumH + shaftH * 0.5;
  g.add(shaft);

  // Vertical titanium corner ribs
  const finGeo = new THREE.BoxGeometry(0.45, shaftH + 1.2, 0.45);
  const off = w * 0.5;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, metalMat);
      fin.position.set(sx * off, podiumH + shaftH * 0.5, sz * off);
      g.add(fin);
    }
  }

  // Luminous mid-band trim
  const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.42, w + 0.35), glowMat);
  band.position.y = podiumH + shaftH * 0.58;
  g.add(band);

  // Setback upper crown
  const crownH = Math.max(3.5, h * 0.2);
  const crownW = w * 0.72;
  const crown = new THREE.Mesh(new THREE.BoxGeometry(crownW, crownH, crownW), facadeMat);
  crown.position.y = podiumH + shaftH + crownH * 0.5;
  g.add(crown);

  const roofY = podiumH + shaftH + crownH;
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(crownW + 0.35, 0.38, crownW + 0.35), glowMat);
  roofTrim.position.y = roofY;
  g.add(roofTrim);

  let beacon: THREE.Mesh | undefined;
  if (addHelipad) {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(crownW * 0.38, crownW * 0.38, 0.25, 24),
      metalMat,
    );
    pad.position.y = roofY + 0.14;
    g.add(pad);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(crownW * 0.3, 0.1, 8, 24),
      glowMat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = roofY + 0.28;
    g.add(ring);
  } else {
    // Tapered architectural spire
    const spireH = Math.max(5, h * 0.24);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, crownW * 0.18, spireH, 6), metalMat);
    spire.position.y = roofY + spireH * 0.5;
    g.add(spire);

    beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), glowMat);
    beacon.position.y = roofY + spireH + 0.3;
    g.add(beacon);
  }

  return { group: g, beacon };
}

export function mountMenuScene(container: HTMLElement): MenuSceneController {
  const isSoftwareGl = detectSoftwareGl();
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  configureRenderer(renderer, isSoftwareGl);
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1b3e);
  scene.fog = new THREE.FogExp2(0x162b56, 0.0085);

  // Rich twilight gradient sky dome
  const skyDome = createGradientSkyDome('#07122e', '#1e3e7a', '#f28056', 235);
  scene.add(skyDome);

  // Studio PBR reflection environment
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const pbr = getPbrLibrary();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const camera = new THREE.PerspectiveCamera(
    44,
    (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
    0.1,
    300,
  );
  camera.position.set(2.4, 2.25, 5.8);

  // Dramatic 3-point + bounce lighting rig tailored for clearcoat & metallic PBR materials
  const hemi = new THREE.HemisphereLight(0x88c5ff, 0x26203a, 1.15);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffeed8, 2.8);
  keyLight.position.set(6, 11, 7.5);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0008;
  }
  scene.add(keyLight);

  const rimBlue = new THREE.DirectionalLight(0x38bdf8, 1.9);
  rimBlue.position.set(-7, 6, -5);
  scene.add(rimBlue);

  const rimWarm = new THREE.PointLight(0xff8c52, 18, 22, 1.5);
  rimWarm.position.set(5.2, 3.6, -3.2);
  scene.add(rimWarm);

  const underGlow = new THREE.PointLight(0x22d3ee, 8, 9, 1.8);
  underGlow.position.set(1.15, 0.8, 0.8);
  scene.add(underGlow);

  // Rooftop sky-deck floor with brushed titanium sheen
  const deckTex = createGridFloorTexture('#15223e', 'rgba(84,162,255,0.28)', '#38BDF8', 12, maxAniso);
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(68, 68),
    new THREE.MeshStandardMaterial({
      map: deckTex,
      bumpMap: pbr.titaniumBump,
      bumpScale: 0.008,
      roughness: 0.34,
      metalness: 0.52,
    }),
  );
  deck.rotation.x = -Math.PI / 2;
  deck.receiveShadow = true;
  scene.add(deck);

  // Perimeter illuminated glass balcony posts along the far deck edge
  const railPostMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.9,
    roughness: 0.24,
  });
  const glassPaneMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.18,
    roughness: 0.08,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  const railInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), railPostMat, 11);
  const paneInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.26, 0.82), glassPaneMat, 10);
  const rDummy = new THREE.Object3D();
  for (let i = -5; i <= 5; i++) {
    rDummy.position.set(i * 3.4, 0.52, -11.5);
    rDummy.updateMatrix();
    railInst.setMatrixAt(i + 5, rDummy.matrix);
    if (i < 5) {
      rDummy.position.set(i * 3.4 + 1.7, 0.58, -11.5);
      rDummy.updateMatrix();
      paneInst.setMatrixAt(i + 5, rDummy.matrix);
    }
  }
  scene.add(railInst, paneInst);
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(34.5, 0.08, 0.18), railPostMat);
  topRail.position.set(0, 1.08, -11.5);
  scene.add(topRail);

  // Upgraded brushed-titanium multi-tier hero dais
  const dais = new THREE.Group();
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x3b495e,
    map: pbr.titaniumAlbedo,
    bumpMap: pbr.titaniumBump,
    bumpScale: 0.012,
    roughness: 0.26,
    metalness: 0.88,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161d29,
    map: pbr.carbonAlbedo,
    bumpMap: pbr.carbonBump,
    bumpScale: 0.015,
    roughness: 0.48,
    metalness: 0.38,
  });

  const daisLower = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.6, 0.14, 8), carbonMat);
  daisLower.position.y = 0.07;
  daisLower.receiveShadow = true;
  dais.add(daisLower);

  const daisBase = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 2.15, 0.16, 12), titaniumMat);
  daisBase.position.y = 0.2;
  daisBase.receiveShadow = true;
  dais.add(daisBase);

  const daisRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.78, 0.045, 12, 36),
    new THREE.MeshStandardMaterial({
      color: 0x2b8cff,
      emissive: 0x2b8cff,
      emissiveIntensity: 2.0,
      roughness: 0.15,
    }),
  );
  daisRing.rotation.x = Math.PI / 2;
  daisRing.position.y = 0.29;
  dais.add(daisRing);

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(2.65, 2.74, 48),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    }),
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.025;
  dais.add(outerRing);

  // Subtle corner dais light fins
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.48), titaniumMat);
    fin.position.set(Math.cos(a) * 2.18, 0.15, Math.sin(a) * 2.18);
    fin.rotation.y = -a + Math.PI / 2;
    dais.add(fin);
  }
  scene.add(dais);

  // Futuristic architectural skyline
  const cityGroup = new THREE.Group();
  const facadeA = createBuildingFacadeTexture('#152647', '#38BDF8', '#FF9F68', maxAniso, 1);
  const facadeB = createBuildingFacadeTexture('#10203d', '#22D3EE', '#C084FC', maxAniso, 5);
  const towerMatA = new THREE.MeshStandardMaterial({
    map: facadeA,
    roughness: 0.36,
    metalness: 0.56,
  });
  const towerMatB = new THREE.MeshStandardMaterial({
    map: facadeB,
    roughness: 0.4,
    metalness: 0.52,
  });
  const towerMetal = new THREE.MeshStandardMaterial({
    color: 0x2a364b,
    bumpMap: pbr.titaniumBump,
    bumpScale: 0.01,
    roughness: 0.3,
    metalness: 0.82,
  });

  // Batched InstancedMesh skyline (cuts ~350 draw calls down to 6 while preserving exact tiered silhouettes!)
  const towerSpecs: Array<{ x: number; z: number; w: number; h: number; rot: number; color: number }> = [];
  const accents = [0x38bdf8, 0x22d3ee, 0xf59e0b, 0xa855f7];
  for (let i = 0; i < 30; i++) {
    const spreadAngle = (i / 30) * Math.PI * 2;
    const dist = 34 + (i % 4) * 16;
    const bx = Math.cos(spreadAngle) * dist;
    const bz = Math.sin(spreadAngle) * dist - 18;
    if (bz > 8 && Math.abs(bx) < 22) continue;
    towerSpecs.push({
      x: bx,
      z: bz,
      w: 6.5 + ((i * 5) % 8),
      h: 28 + ((i * 17) % 48),
      rot: (i * 0.41) % (Math.PI * 2),
      color: accents[i % accents.length],
    });
  }

  const count = towerSpecs.length;
  const podiumInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), towerMetal, count);
  const shaftInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), towerMatA, count);
  const crownInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), towerMatB, count);
  const bandInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    count * 2,
  );
  const spireInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.9, 1, 6), towerMetal, count);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const beacons: THREE.Mesh[] = [];
  const tDummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  towerSpecs.forEach((s, i) => {
    const podiumH = Math.max(4, s.h * 0.22);
    const shaftH = s.h * 0.58;
    const crownH = Math.max(3.5, s.h * 0.2);
    const crownW = s.w * 0.72;
    const roofY = -14 + podiumH + shaftH + crownH;
    const spireH = Math.max(5, s.h * 0.22);

    tDummy.rotation.set(0, s.rot, 0);
    tDummy.position.set(s.x, -14 + podiumH * 0.5, s.z);
    tDummy.scale.set(s.w * 1.24, podiumH, s.w * 1.24);
    tDummy.updateMatrix();
    podiumInst.setMatrixAt(i, tDummy.matrix);

    tDummy.position.set(s.x, -14 + podiumH + shaftH * 0.5, s.z);
    tDummy.scale.set(s.w, shaftH, s.w);
    tDummy.updateMatrix();
    shaftInst.setMatrixAt(i, tDummy.matrix);

    tDummy.position.set(s.x, -14 + podiumH + shaftH + crownH * 0.5, s.z);
    tDummy.scale.set(crownW, crownH, crownW);
    tDummy.updateMatrix();
    crownInst.setMatrixAt(i, tDummy.matrix);

    cTmp.setHex(s.color);
    tDummy.position.set(s.x, -14 + podiumH + shaftH * 0.58, s.z);
    tDummy.scale.set(s.w + 0.35, 0.45, s.w + 0.35);
    tDummy.updateMatrix();
    bandInst.setMatrixAt(i * 2, tDummy.matrix);
    bandInst.setColorAt(i * 2, cTmp);

    tDummy.position.set(s.x, roofY, s.z);
    tDummy.scale.set(crownW + 0.35, 0.42, crownW + 0.35);
    tDummy.updateMatrix();
    bandInst.setMatrixAt(i * 2 + 1, tDummy.matrix);
    bandInst.setColorAt(i * 2 + 1, cTmp);

    tDummy.position.set(s.x, roofY + spireH * 0.5, s.z);
    tDummy.scale.set(1, spireH, 1);
    tDummy.updateMatrix();
    spireInst.setMatrixAt(i, tDummy.matrix);
  });
  cityGroup.add(podiumInst, shaftInst, crownInst, bandInst, spireInst);

  // Subtle single beacon on the citadel top
  const citadelBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), beaconMat);
  citadelBeacon.position.set(-4, 72, -58);
  cityGroup.add(citadelBeacon);
  beacons.push(citadelBeacon);

  // Central District Citadel Spire with counter-rotating holographic rings & floating Orb Core
  const citadel = new THREE.Group();
  citadel.position.set(-4, -14, -58);
  const citadelMain = buildTieredTower(14, 72, towerMatA, towerMetal, 0x22d3ee, false);
  citadel.add(citadelMain.group);

  const holoRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
  });
  const holoRingMatB = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.62,
  });
  const holoRingA = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.28, 8, 64), holoRingMat);
  holoRingA.position.y = 64;
  holoRingA.rotation.x = Math.PI / 2.6;
  citadel.add(holoRingA);

  const holoRingB = new THREE.Mesh(new THREE.TorusGeometry(10.2, 0.22, 8, 64), holoRingMatB);
  holoRingB.position.y = 64;
  holoRingB.rotation.set(Math.PI / 3, 0.6, 0.4);
  citadel.add(holoRingB);

  const citadelOrb = buildOrbGadget();
  citadelOrb.scale.setScalar(11);
  citadelOrb.position.y = 64;
  citadel.add(citadelOrb);
  cityGroup.add(citadel);

  // Illuminated skybridges connecting skyline silhouettes
  const bridgeMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.3,
  });
  const bridgeGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const bridgeSpecs: Array<[number, number, number, number, number]> = [
    [-22, 12, -38, 22, 0.22],
    [20, 16, -42, 24, -0.32],
    [0, 22, -48, 30, 0.08],
  ];
  for (const [x, y, z, len, rot] of bridgeSpecs) {
    const bGroup = new THREE.Group();
    bGroup.position.set(x, y, z);
    bGroup.rotation.y = rot;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(len, 1.4, 2.2), bridgeMat);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.22, 2.35), bridgeGlow);
    strip.position.y = -0.62;
    bGroup.add(beam, strip);
    cityGroup.add(bGroup);
  }

  // Subtle volumetric searchlight beams
  const beamGeo = new THREE.ConeGeometry(7, 86, 16, 1, true);
  beamGeo.translate(0, 43, 0);
  const beamMatA = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.055,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beamMatB = beamMatA.clone();
  beamMatB.color.setHex(0xf59e0b);
  const searchBeamA = new THREE.Mesh(beamGeo, beamMatA);
  searchBeamA.position.set(-24, -8, -44);
  const searchBeamB = new THREE.Mesh(beamGeo, beamMatB);
  searchBeamB.position.set(22, -8, -40);
  cityGroup.add(searchBeamA, searchBeamB);

  // Neon skyline billboards
  const signA = new THREE.Mesh(
    new THREE.PlaneGeometry(12.5, 3.8),
    new THREE.MeshBasicMaterial({ map: createNeonSignTexture('LAST DISTRICT', '#38BDF8') }),
  );
  signA.position.set(-18, 12.5, -32);
  signA.rotation.y = 0.34;
  cityGroup.add(signA);

  const signB = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 3.2),
    new THREE.MeshBasicMaterial({ map: createNeonSignTexture('FORCES ARENA', '#F59E0B') }),
  );
  signB.position.set(19, 9.5, -30);
  signB.rotation.y = -0.36;
  cityGroup.add(signB);

  scene.add(cityGroup);

  // Flying futuristic traffic streaks (dual-tone head/tail pods)
  const traffic: Array<{ group: THREE.Group; radius: number; speed: number; y: number; phase: number }> = [];
  const tMatCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const tMatAmber = new THREE.MeshBasicMaterial({ color: 0xff9f43 });
  const tBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.2 });
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.28, 0.62), tBodyMat);
    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.12, 0.28),
      i % 2 === 0 ? tMatCyan : tMatAmber,
    );
    tail.position.x = -1.6;
    cg.add(hull, tail);
    scene.add(cg);
    traffic.push({
      group: cg,
      radius: 19 + (i % 4) * 9,
      speed: (i % 2 === 0 ? 1 : -1) * (0.14 + (i % 3) * 0.055),
      y: 4.2 + (i % 5) * 3.1,
      phase: i * 0.72,
    });
  }

  // Atmospheric light motes
  const particleCount = 190;
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 36;
    pPos[i * 3 + 1] = Math.random() * 16;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 28 - 4;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({
      color: 0x93e1ff,
      size: 0.15,
      transparent: true,
      opacity: 0.7,
    }),
  );
  scene.add(particles);

  // Foreground Hero Showcase Group + Floating Weapon Showcase Group
  const showcaseRoot = new THREE.Group();
  showcaseRoot.position.set(1.05, 0.28, 0);
  scene.add(showcaseRoot);

  const weaponShowcase = new THREE.Group();
  weaponShowcase.position.set(1.05, 1.48, 0.2);
  weaponShowcase.visible = false;
  scene.add(weaponShowcase);

  let currentHeroRig: HeroRig | null = null;
  let currentWeaponSpinParts: THREE.Object3D[] = [];
  let activeScreen: MenuScreen = 'home';
  let currentHeroId: HeroId = 'vex';
  let currentSkinColor: string | undefined;
  let currentSkinSec: string | undefined;
  let currentWeaponColor: string | undefined;
  let currentPreviewAssetId: string | null = null;

  function syncDaisAccent(hexColor: string) {
    const ringMat = daisRing.material as THREE.MeshStandardMaterial;
    ringMat.color.set(hexColor);
    ringMat.emissive.set(hexColor);
    underGlow.color.set(hexColor);
  }

  function rebuildWeaponShowcase() {
    while (weaponShowcase.children.length > 0) {
      const child = weaponShowcase.children[0];
      weaponShowcase.remove(child);
      disposeObject3D(child);
    }
    currentWeaponSpinParts = [];

    const spec = currentPreviewAssetId
      ? WEAPON_ASSET_LIBRARY.find((s) => s.id === currentPreviewAssetId)
      : undefined;

    if (spec) {
      const override = spec.heroWeaponId ? currentWeaponColor : undefined;
      const obj = buildCatalogAssetMesh(spec, override);
      const scale =
        spec.folder === 'gadgets' ? 2.4 : spec.folder === 'pistols' ? 2.85 : 2.55;
      obj.scale.setScalar(scale);
      weaponShowcase.add(obj);
      if (Array.isArray(obj.userData.spinParts)) {
        currentWeaponSpinParts = obj.userData.spinParts as THREE.Object3D[];
      }
      if (activeScreen === 'weapons') {
        syncDaisAccent(override || spec.colorPalette[2] || '#38BDF8');
      }
      return;
    }

    const wep = buildWeaponMesh(
      currentHeroId === 'titan'
        ? 'heavy_pulse'
        : currentHeroId === 'shade'
          ? 'shadow_pulse'
          : currentHeroId === 'nova'
            ? 'plasma_tool'
            : currentHeroId === 'orbit'
              ? 'orb_launcher'
              : currentHeroId === 'blitz'
                ? 'rapid_blaster'
                : currentHeroId === 'frost'
                  ? 'frost_launcher'
                  : currentHeroId === 'spark'
                    ? 'electric_blaster'
                    : 'energy_blaster',
      currentWeaponColor,
    );
    wep.scale.setScalar(2.75);
    weaponShowcase.add(wep);
    if (Array.isArray(wep.userData.spinParts)) {
      currentWeaponSpinParts = wep.userData.spinParts as THREE.Object3D[];
    }
  }

  function rebuildShowcase() {
    if (currentHeroRig) {
      showcaseRoot.remove(currentHeroRig.root);
      disposeObject3D(currentHeroRig.root);
      currentHeroRig = null;
    }

    currentHeroRig = buildHeroModel(currentHeroId, {
      overrideColor: currentSkinColor,
      overrideSecondary: currentSkinSec,
      weaponColor: currentWeaponColor,
      includeShadow: true,
    });
    currentHeroRig.root.rotation.y = -0.35;
    showcaseRoot.add(currentHeroRig.root);

    const heroAccent =
      currentSkinColor || (currentHeroRig.core.material as THREE.MeshStandardMaterial).color.getStyle();
    syncDaisAccent(heroAccent);
    rebuildWeaponShowcase();
  }

  rebuildShowcase();

  // Camera targets per screen
  const camPosTarget = new THREE.Vector3(1.1, 2.05, 5.5);
  const lookTarget = new THREE.Vector3(0.55, 1.25, 0);
  const curLook = new THREE.Vector3(0.55, 1.25, 0);

  function updateCameraTargets(t: number) {
    const sway = Math.sin(t * 0.28) * 0.28;
    if (activeScreen === 'home') {
      camPosTarget.set(0.85 + sway, 2.02 + Math.sin(t * 0.35) * 0.08, 5.55);
      lookTarget.set(0.15, 1.28, 0);
      showcaseRoot.position.set(1.15, 0.28, 0);
      dais.position.set(1.15, 0, 0);
      underGlow.position.set(1.15, 0.85, 0.8);
      showcaseRoot.visible = true;
      weaponShowcase.visible = false;
    } else if (activeScreen === 'heroes') {
      camPosTarget.set(1.5 + sway * 0.4, 1.72, 4.1);
      lookTarget.set(1.5, 1.22, 0);
      showcaseRoot.position.set(2.2, 0.28, 0);
      dais.position.set(2.2, 0, 0);
      underGlow.position.set(2.2, 0.85, 0.7);
      showcaseRoot.visible = true;
      weaponShowcase.visible = false;
    } else if (activeScreen === 'weapons') {
      camPosTarget.set(1.65, 1.55, 3.6);
      lookTarget.set(2.18, 1.44, 0.1);
      weaponShowcase.position.set(2.28, 1.48, 0.1);
      dais.position.set(2.28, 0, 0.1);
      underGlow.position.set(2.28, 0.9, 0.7);
      showcaseRoot.visible = false;
      weaponShowcase.visible = true;
    } else {
      camPosTarget.set(-0.2 + sway * 0.5, 2.65, 7.6);
      lookTarget.set(0.8, 1.6, -2);
      showcaseRoot.position.set(1.6, 0.28, -1.2);
      dais.position.set(1.6, 0, -1.2);
      underGlow.position.set(1.6, 0.85, -0.4);
      showcaseRoot.visible = true;
      weaponShowcase.visible = false;
    }
  }

  let disposed = false;
  let frameId = 0;
  let timeoutId = 0;
  let lastTime = performance.now();
  const clockStart = performance.now();

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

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
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const t = (now - clockStart) / 1000;

    updateCameraTargets(t);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, camPosTarget.x, 3.2, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, camPosTarget.y, 3.2, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, camPosTarget.z, 3.2, dt);
    curLook.x = THREE.MathUtils.damp(curLook.x, lookTarget.x, 3.5, dt);
    curLook.y = THREE.MathUtils.damp(curLook.y, lookTarget.y, 3.5, dt);
    curLook.z = THREE.MathUtils.damp(curLook.z, lookTarget.z, 3.5, dt);
    camera.lookAt(curLook);

    // Idle Hero Animation + spinning weapon cores/coils
    if (currentHeroRig && showcaseRoot.visible) {
      currentHeroRig.body.position.y = Math.sin(t * 2.1) * 0.03;
      currentHeroRig.head.rotation.y = Math.sin(t * 0.9) * 0.14;
      currentHeroRig.leftArm.rotation.z = 0.08 + Math.sin(t * 1.8) * 0.025;
      currentHeroRig.rightArm.rotation.x = -0.78 + Math.sin(t * 2.1) * 0.03;
      for (const sp of currentHeroRig.spinParts) {
        sp.rotation.z += dt * 2.2;
      }
      if (activeScreen === 'heroes') {
        currentHeroRig.root.rotation.y = -0.35 + Math.sin(t * 0.7) * 0.55;
      } else {
        currentHeroRig.root.rotation.y = THREE.MathUtils.damp(
          currentHeroRig.root.rotation.y,
          -0.38 + Math.sin(t * 0.5) * 0.12,
          2.5,
          dt,
        );
      }
    }

    if (weaponShowcase.visible) {
      weaponShowcase.rotation.y = t * 0.55;
      weaponShowcase.position.y = 1.48 + Math.sin(t * 1.8) * 0.08;
      const isGadget =
        currentPreviewAssetId !== null &&
        WEAPON_ASSET_LIBRARY.some((s) => s.id === currentPreviewAssetId && s.folder === 'gadgets');
      for (const sp of currentWeaponSpinParts) {
        if (isGadget) {
          sp.rotation.y += dt * 1.9;
        } else {
          sp.rotation.z += dt * 2.6;
        }
      }
    }

    // Animated citadel holographic rings & orb
    holoRingA.rotation.z = t * 0.25;
    holoRingB.rotation.z = -t * 0.34;
    holoRingB.rotation.y = 0.6 + Math.sin(t * 0.4) * 0.2;
    citadelOrb.rotation.y = t * 0.5;
    citadelOrb.rotation.x = Math.sin(t * 0.35) * 0.25;

    // Gentle searchlight sweep
    searchBeamA.rotation.z = -0.18 + Math.sin(t * 0.42) * 0.22;
    searchBeamB.rotation.z = 0.2 + Math.cos(t * 0.36) * 0.24;

    // Subtle rooftop beacon blink
    for (let i = 0; i < beacons.length; i++) {
      const pulse = 0.55 + Math.sin(t * 3.0 + i * 1.4) * 0.45;
      beacons[i].scale.setScalar(0.8 + pulse * 0.45);
    }

    // Animated flying traffic
    for (const car of traffic) {
      const a = t * car.speed + car.phase;
      car.group.position.set(Math.cos(a) * car.radius, car.y, Math.sin(a) * car.radius - 12);
      car.group.rotation.y = -a + (car.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
    }

    // Smooth zero-allocation ambient light motes drift (no CPU buffer uploads!)
    particles.rotation.y = t * 0.04;
    particles.position.y = Math.sin(t * 0.4) * 0.65;

    daisRing.rotation.z = t * 0.18;

    renderer.render(scene, camera);
    scheduleNext();
  }

  renderer.render(scene, camera);
  scheduleNext();

  return {
    setHero(heroId, skinColor, skinSecondary, weaponColor) {
      if (
        heroId === currentHeroId &&
        skinColor === currentSkinColor &&
        skinSecondary === currentSkinSec &&
        weaponColor === currentWeaponColor
      ) {
        return;
      }
      currentHeroId = heroId;
      currentSkinColor = skinColor;
      currentSkinSec = skinSecondary;
      currentWeaponColor = weaponColor;
      rebuildShowcase();
    },
    setScreen(screen) {
      activeScreen = screen;
      if (screen === 'weapons') {
        rebuildWeaponShowcase();
      } else if (currentHeroRig) {
        syncDaisAccent(
          currentSkinColor || (currentHeroRig.core.material as THREE.MeshStandardMaterial).color.getStyle(),
        );
      }
    },
    setPreviewAsset(specId) {
      if (specId === currentPreviewAssetId) return;
      currentPreviewAssetId = specId;
      rebuildWeaponShowcase();
    },
    setQuality(quality) {
      applyRendererQuality(renderer, quality, isSoftwareGl);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timeoutId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
