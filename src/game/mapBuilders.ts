import * as THREE from 'three';
import type { MapId } from '../../shared/types.ts';
import { buildOrbGadget } from './heroModels.ts';
import { MAP_LAYOUTS } from './mapLayouts.ts';
import {
  createConcreteYardTexture,
  createCorrugatedSteelTexture,
  createGradientSkyDome,
  createGridFloorTexture,
  createGroundBumpTexture,
  createHazardWallTexture,
  createNeonSignTexture,
  createSandTexture,
  createSandstoneTexture,
  getPbrLibrary,
} from './proceduralTextures.ts';

export type MapSurfaceType = 'metal' | 'sand' | 'concrete' | 'energy';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  walkableTop?: boolean;
  surface?: MapSurfaceType;
}

export interface BuiltMap {
  group: THREE.Group;
  colliders: ColliderBox[];
  blueSpawns: THREE.Vector3[];
  redSpawns: THREE.Vector3[];
  zombieSpawns: THREE.Vector3[];
  coverPoints: THREE.Vector3[];
  arenaHalf: number;
  arenaHalfW: number;
  arenaHalfD: number;
  groundSurface: MapSurfaceType;
  skyColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  animatedProps: Array<(time: number, dt: number, camPos?: THREE.Vector3) => void>;
}

function addBox(
  group: THREE.Group,
  colliders: ColliderBox[],
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  walkableTop = true,
  castShadow = true,
  receiveShadow = true,
  surface?: MapSurfaceType,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y + h * 0.5, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);

  colliders.push({
    minX: x - w * 0.5,
    maxX: x + w * 0.5,
    minY: y,
    maxY: y + h,
    minZ: z - d * 0.5,
    maxZ: z + d * 0.5,
    walkableTop,
    surface,
  });
  return mesh;
}

/**
 * Axis-aligned stepped walkable ramp along either 'x' or 'z' axis for reliable player/bot climbing.
 */
function addRampAxis(
  group: THREE.Group,
  colliders: ColliderBox[],
  x: number,
  yBase: number,
  z: number,
  w: number,
  h: number,
  d: number,
  axis: 'x' | 'z',
  dir: 1 | -1,
  mat: THREE.Material,
  steps = 8,
): void {
  const stepH = h / steps;
  if (axis === 'x') {
    const stepW = w / steps;
    for (let i = 0; i < steps; i++) {
      const ch = (i + 1) * stepH;
      const offset = -w * 0.5 + stepW * (i + 0.5);
      const cx = x + (dir === 1 ? offset : -offset);
      addBox(group, colliders, cx, yBase, z, stepW + 0.06, ch, d, mat, true, false, true);
    }
  } else {
    const stepD = d / steps;
    for (let i = 0; i < steps; i++) {
      const ch = (i + 1) * stepH;
      const offset = -d * 0.5 + stepD * (i + 0.5);
      const cz = z + (dir === 1 ? offset : -offset);
      addBox(group, colliders, x, yBase, cz, w, ch, stepD + 0.06, mat, true, false, true);
    }
  }
}

// ============================================================================
// MAP 01: DUST DISTRICT — EXACT 60m × 70m
// Warm Middle Eastern desert arena with sandstone architecture, stone arches,
// wooden doors, market canopies, palm trees, rooftop access & central fountain
// ============================================================================
function buildDustDistrict(
  group: THREE.Group,
  colliders: ColliderBox[],
  coverPoints: THREE.Vector3[],
  animatedProps: Array<(time: number, dt: number, camPos?: THREE.Vector3) => void>,
  maxAniso: number,
  isSoftwareGl: boolean,
): BuiltMap {
  const layout = MAP_LAYOUTS.dust_district;
  const halfW = layout.halfW; // 30m (60m total)
  const halfD = layout.halfD; // 35m (70m total)
  const pbr = getPbrLibrary();

  // Warm golden desert daylight sky dome
  group.add(createGradientSkyDome('#2f78c8', '#7fb9ec', '#f6dfc2', 220));

  const hemi = new THREE.HemisphereLight(0xcbe6ff, 0xb88c58, 1.05);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0d0, 2.45);
  sun.position.set(38, 52, -24);
  if (!isSoftwareGl) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 46;
    sun.shadow.camera.bottom = -46;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.035;
    sun.shadow.radius = 2.5;
  }
  group.add(sun);

  const rim = new THREE.DirectionalLight(0x7ab8ff, 0.42);
  rim.position.set(-34, 20, 32);
  group.add(rim);

  const sandTex = createSandTexture(maxAniso);
  const sandBump = createGroundBumpTexture(16, 16);
  const sandstoneTex = createSandstoneTexture(maxAniso, '#ebd8bc', '#c7a474');
  const plasterTex = createSandstoneTexture(maxAniso, '#f4ecdd', '#d4b891');

  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    bumpMap: sandBump,
    bumpScale: 0.045,
    roughness: 0.92,
    metalness: 0.02,
  });
  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: sandstoneTex,
    bumpMap: pbr.weatheredBump,
    bumpScale: 0.025,
    roughness: 0.84,
    metalness: 0.05,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: plasterTex,
    roughness: 0.72,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xc29b68,
    roughness: 0.76,
    metalness: 0.05,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5d3a22,
    roughness: 0.85,
    metalness: 0.06,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.35,
    metalness: 0.82,
  });
  const awningTerracotta = new THREE.MeshStandardMaterial({ color: 0xb94f3a, roughness: 0.88, side: THREE.DoubleSide });
  const awningTeal = new THREE.MeshStandardMaterial({ color: 0x1d7a8a, roughness: 0.88, side: THREE.DoubleSide });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.35,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 0.86,
  });
  const blueGlow = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const redGlow = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

  // Outer desert dunes plane extending seamlessly beyond fortress walls
  const outerSand = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), sandMat);
  outerSand.rotation.x = -Math.PI / 2;
  outerSand.position.y = -0.05;
  outerSand.receiveShadow = true;
  group.add(outerSand);

  // Flagstone central courtyard inlay
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 32),
    new THREE.MeshStandardMaterial({
      color: 0xd9c29f,
      bumpMap: pbr.titaniumBump,
      bumpScale: 0.008,
      roughness: 0.82,
    }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.02;
  plaza.receiveShadow = true;
  group.add(plaza);

  // Playable Perimeter Fortress Walls (exact 60m x 70m interior!)
  const wallH = 6.2;
  const wallT = 1.6;
  addBox(group, colliders, 0, 0, -halfD, halfW * 2 + wallT, wallH, wallT, sandstoneMat, false);
  addBox(group, colliders, 0, 0, halfD, halfW * 2 + wallT, wallH, wallT, sandstoneMat, false);
  addBox(group, colliders, -halfW, 0, 0, wallT, wallH, halfD * 2, sandstoneMat, false);
  addBox(group, colliders, halfW, 0, 0, wallT, wallH, halfD * 2, sandstoneMat, false);

  // Decorative battlements & ornate corner minaret towers with brass finials
  const finialMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.85, roughness: 0.25 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tx = sx * (halfW + 0.4);
      const tz = sz * (halfD + 0.4);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(4.8, 12.5, 4.8), plasterMat);
      tower.position.set(tx, 6.25, tz);
      tower.castShadow = !isSoftwareGl;
      group.add(tower);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        trimMat,
      );
      dome.position.set(tx, 12.5, tz);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.8, 6), finialMat);
      finial.position.set(tx, 15.2, tz);
      const band = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.45, 5.1), awningTerracotta);
      band.position.set(tx, 10.6, tz);
      group.add(dome, finial, band);
    }
  }

  // Crisp courtyard flagstone border curbs
  const curbN = new THREE.Mesh(new THREE.BoxGeometry(28.6, 0.14, 0.5), trimMat);
  curbN.position.set(0, 0.07, -16);
  const curbS = curbN.clone();
  curbS.position.z = 16;
  const curbW = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 32.6), trimMat);
  curbW.position.set(-14, 0.07, 0);
  const curbE = curbW.clone();
  curbE.position.x = 14;
  group.add(curbN, curbS, curbW, curbE);

  // Helper to dress sandstone buildings with parapet trims, wooden doors & warm windows
  function addSandstoneBuilding(
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    walkableRoof = false,
    doorFace: 'x' | '-x' | 'z' | '-z' = 'z',
  ) {
    addBox(group, colliders, x, 0, z, w, h, d, plasterMat, walkableRoof, !isSoftwareGl, true);

    // Cornice ledge
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.35, d + 0.4), trimMat);
    cornice.position.set(x, h + 0.08, z);
    group.add(cornice);

    // Low rooftop parapet walls (decorative visual lip)
    const pThick = 0.28;
    const pH = walkableRoof ? 0.55 : 0.85;
    const pN = new THREE.Mesh(new THREE.BoxGeometry(w, pH, pThick), sandstoneMat);
    pN.position.set(x, h + pH * 0.5, z - d * 0.5 + pThick * 0.5);
    const pS = pN.clone();
    pS.position.z = z + d * 0.5 - pThick * 0.5;
    group.add(pN, pS);

    // Recessed wooden arched doorway
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.5, 0.25), woodMat);
    const archTop = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.26, 12, 1, false, 0, Math.PI), woodMat);
    archTop.rotation.x = Math.PI / 2;
    if (doorFace === 'z' || doorFace === '-z') {
      const fz = z + (doorFace === 'z' ? d * 0.5 + 0.08 : -d * 0.5 - 0.08);
      door.position.set(x, 1.25, fz);
      archTop.position.set(x, 2.5, fz);
    } else {
      const fx = x + (doorFace === 'x' ? w * 0.5 + 0.08 : -w * 0.5 - 0.08);
      door.rotation.y = Math.PI / 2;
      archTop.rotation.y = Math.PI / 2;
      door.position.set(fx, 1.25, z);
      archTop.position.set(fx, 2.5, z);
    }
    group.add(door, archTop);

    // Upper floor warm window frames
    const winGeo = new THREE.BoxGeometry(1.1, 1.3, 0.16);
    const winMat = new THREE.MeshStandardMaterial({ color: 0x3b495e, roughness: 0.22, metalness: 0.65 });
    const beamInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 0.85), woodMat, 3);
    const bd = new THREE.Object3D();
    const faceZ = z + (z < 0 ? d * 0.5 + 0.18 : -d * 0.5 - 0.18);
    for (let i = 0; i < 3; i++) {
      bd.position.set(x + (i - 1) * Math.min(2.8, w * 0.28), h - 0.45, faceZ);
      bd.updateMatrix();
      beamInst.setMatrixAt(i, bd.matrix);
    }
    group.add(beamInst);
    for (let i = -1; i <= 1; i += 2) {
      const win = new THREE.Mesh(winGeo, winMat);
      win.position.set(x + i * Math.min(2.6, w * 0.25), h - 1.35, z + (z < 0 ? d * 0.5 + 0.08 : -d * 0.5 - 0.08));
      group.add(win);
    }
  }

  // 4 Corner Accessible Rooftop Terrace Buildings (with walkable ramps!)
  addSandstoneBuilding(-19, -27, 12, 3.2, 10, true, 'z');
  addRampAxis(group, colliders, -10.5, 0, -27, 5.2, 3.2, 3.4, 'x', -1, trimMat, 7);

  addSandstoneBuilding(19, -27, 12, 3.2, 10, true, 'z');
  addRampAxis(group, colliders, 10.5, 0, -27, 5.2, 3.2, 3.4, 'x', 1, trimMat, 7);

  addSandstoneBuilding(-19, 27, 12, 3.2, 10, true, '-z');
  addRampAxis(group, colliders, -10.5, 0, 27, 5.2, 3.2, 3.4, 'x', -1, trimMat, 7);

  addSandstoneBuilding(19, 27, 12, 3.2, 10, true, '-z');
  addRampAxis(group, colliders, 10.5, 0, 27, 5.2, 3.2, 3.4, 'x', 1, trimMat, 7);

  // North & South tall sandstone townhouses (matches MAP_LAYOUTS exact 16m width)
  addSandstoneBuilding(0, -28, 16, 7.2, 8, false, 'z');
  addSandstoneBuilding(0, 28, 16, 7.2, 8, false, '-z');

  // Inner courtyard arched buildings framing the mid alleys
  addSandstoneBuilding(-10, -11, 6, 4.6, 7, false, 'x');
  addSandstoneBuilding(10, -11, 6, 4.6, 7, false, '-x');
  addSandstoneBuilding(-10, 11, 6, 4.6, 7, false, 'x');
  addSandstoneBuilding(10, 11, 6, 4.6, 7, false, '-x');

  // Stone Archways spanning the North & South bazaar streets
  const archPositions: Array<[number, number, number]> = [
    [-16, -21, 0],
    [16, -21, 0],
    [-16, 21, 0],
    [16, 21, 0],
  ];
  for (const [ax, az] of archPositions) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 10.5), sandstoneMat);
    beam.position.set(ax, 5.4, az);
    group.add(beam);
  }

  // Central Octagonal Sandstone Fountain Landmark
  const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.85, 8), trimMat);
  fountainBase.position.y = 0.42;
  fountainBase.receiveShadow = true;
  group.add(fountainBase);
  colliders.push({ minX: -3.2, maxX: 3.2, minY: 0, maxY: 0.9, minZ: -3.2, maxZ: 3.2, walkableTop: true });

  const waterPool = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.14, 16), waterMat);
  waterPool.position.y = 0.86;
  group.add(waterPool);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 2.8, 12), plasterMat);
  spire.position.y = 1.65;
  group.add(spire);
  const midBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 0.95, 0.36, 12), trimMat);
  midBowl.position.y = 2.05;
  const bowlWater = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.1, 12), waterMat);
  bowlWater.position.y = 2.25;
  group.add(midBowl, bowlWater);
  const spoutOrb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), waterMat);
  spoutOrb.position.y = 3.2;
  group.add(spoutOrb);
  animatedProps.push((t) => {
    spoutOrb.position.y = 3.2 + Math.sin(t * 2.8) * 0.14;
  });

  // Colorful market stalls & wooden supply crates
  const addStall = (x: number, z: number, mat: THREE.Material) => {
    addBox(group, colliders, x, 0, z, 4.2, 1.15, 1.8, woodMat, true, !isSoftwareGl, true);
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.8, 6);
    for (const px of [-1.9, 1.9]) {
      const p = new THREE.Mesh(poleGeo, woodMat);
      p.position.set(x + px, 1.4, z);
      group.add(p);
    }
    const awning = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.4), mat);
    awning.rotation.x = Math.PI / 2 - 0.18;
    awning.position.set(x, 2.85, z);
    group.add(awning);
  };
  addStall(0, -15, awningTerracotta);
  addStall(0, 15, awningTeal);

  // Team spawn cover & glowing floor markers
  addBox(group, colliders, -17, 0, 0, 2.2, 2.1, 6, sandstoneMat, true);
  addBox(group, colliders, 17, 0, 0, 2.2, 2.1, 6, sandstoneMat, true);
  const bluePad = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 16), blueGlow);
  bluePad.position.set(-25, 0.04, 0);
  const redPad = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 16), redGlow);
  redPad.position.set(25, 0.04, 0);
  group.add(bluePad, redPad);

  // Decorative wooden cargo boxes for mid-fight cover
  const cratePositions: Array<[number, number, number]> = [
    [-16, -6, 1.5],
    [-16, 6, 1.5],
    [16, -6, 1.5],
    [16, 6, 1.5],
    [-5.5, -21, 1.35],
    [5.5, -21, 1.35],
    [-5.5, 21, 1.35],
    [5.5, 21, 1.35],
  ];
  for (const [cx, cz, s] of cratePositions) {
    addBox(group, colliders, cx, 0, cz, s, s, s, woodMat, true, false, true);
    coverPoints.push(new THREE.Vector3(cx, 0, cz + (cz > 0 ? -2.4 : 2.4)));
  }

  // Instanced Lush Date Palm Trees framing perimeter oasis & inner courtyard corners
  const palmSpots: Array<[number, number, number]> = [
    [-36, -24, 1.0], [-37, 0, 1.12], [-36, 24, 0.96], [36, -24, 1.05], [37, 0, 1.08], [36, 24, 0.94],
    [-22, -41, 1.1], [0, -42, 1.15], [22, -41, 1.0], [-22, 41, 0.98], [0, 42, 1.12], [22, 41, 1.04],
    [-27, -14, 0.88], [27, 14, 0.92],
    // Inner courtyard accent palms (out of main lanes)
    [-12.5, -2.5, 0.72], [12.5, 2.5, 0.72], [-12.5, 19.5, 0.76], [12.5, -19.5, 0.76],
  ];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5332, roughness: 0.92 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2f8539, roughness: 0.68, side: THREE.DoubleSide });
  const frondDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e6029, roughness: 0.74, side: THREE.DoubleSide });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.82 });
  const bloomMat = new THREE.MeshStandardMaterial({ color: 0xd9467e, roughness: 0.72 });
  const planterMat = new THREE.MeshStandardMaterial({ color: 0xb88f64, roughness: 0.84 });

  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.44, 7.6, 8), trunkMat, palmSpots.length);
  const frondGeo = new THREE.ConeGeometry(0.88, 4.4, 5);
  const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmSpots.length * 7);
  const crownGeo = new THREE.DodecahedronGeometry(0.65, 0);
  const crownInst = new THREE.InstancedMesh(crownGeo, frondDarkMat, palmSpots.length);
  const dummy = new THREE.Object3D();
  palmSpots.forEach(([px, pz, sc], idx) => {
    const h = 7.6 * sc;
    dummy.position.set(px, h * 0.5, pz);
    dummy.rotation.set(0, idx * 0.7, Math.sin(idx) * 0.08);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px, h * 0.94, pz);
    dummy.rotation.set(0, idx, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    crownInst.setMatrixAt(idx, dummy.matrix);

    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2 + idx * 0.35;
      dummy.position.set(px + Math.cos(ang) * 0.25 * sc, h * 0.96, pz + Math.sin(ang) * 0.25 * sc);
      dummy.rotation.set(0, ang, 1.18 + (f % 2) * 0.16);
      dummy.scale.set(sc, sc * (0.9 + (f % 2) * 0.22), sc);
      dummy.updateMatrix();
      frondInst.setMatrixAt(idx * 7 + f, dummy.matrix);
    }
  });
  group.add(trunkInst, crownInst, frondInst);

  // Inner courtyard sandstone planters with lush bushes & bougainvillea blooms
  const planterSpots: Array<[number, number]> = [
    [-12.5, -2.5], [12.5, 2.5], [-12.5, 19.5], [12.5, -19.5],
    [-6.2, -6.2], [6.2, -6.2], [-6.2, 6.2], [6.2, 6.2],
  ];
  const bushGeo = new THREE.DodecahedronGeometry(0.68, 1);
  const bloomGeo = new THREE.DodecahedronGeometry(0.24, 0);
  planterSpots.forEach(([px, pz], idx) => {
    const isOuter = idx < 4;
    const potW = isOuter ? 2.2 : 1.35;
    addBox(group, colliders, px, 0, pz, potW, 0.55, potW, planterMat, true, false, true, 'sand');
    const shrub = new THREE.Mesh(bushGeo, idx % 2 === 0 ? bushMat : frondMat);
    shrub.position.set(px, 0.85, pz);
    shrub.scale.set(isOuter ? 1.25 : 0.9, isOuter ? 0.95 : 0.72, isOuter ? 1.25 : 0.9);
    group.add(shrub);
    for (let b = 0; b < 3; b++) {
      const fl = new THREE.Mesh(bloomGeo, bloomMat);
      fl.position.set(px + Math.cos(b * 2.1 + idx) * 0.42, 1.05 + (b % 2) * 0.14, pz + Math.sin(b * 2.1 + idx) * 0.42);
      group.add(fl);
    }
  });

  // Hanging bazaar fabric banners stretching across central courtyard streets
  const bannerColors = [awningTerracotta, awningTeal, new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.86, side: THREE.DoubleSide })];
  for (let i = 0; i < 4; i++) {
    const bx = -10.5 + i * 7;
    const bMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.9), bannerColors[i % 3]);
    bMesh.position.set(bx, 5.2, -13.5);
    bMesh.rotation.x = 0.18;
    const bMesh2 = bMesh.clone();
    bMesh2.position.z = 13.5;
    bMesh2.rotation.x = -0.18;
    group.add(bMesh, bMesh2);
  }
  animatedProps.push((t) => {
    frondInst.rotation.z = Math.sin(t * 0.9) * 0.012;
  });

  // Bot cover & tactical waypoints
  coverPoints.push(
    new THREE.Vector3(-19, 3.2, -27),
    new THREE.Vector3(19, 3.2, -27),
    new THREE.Vector3(-19, 3.2, 27),
    new THREE.Vector3(19, 3.2, 27),
    new THREE.Vector3(0, 0, -21),
    new THREE.Vector3(0, 0, 21),
    new THREE.Vector3(-7, 0, 0),
    new THREE.Vector3(7, 0, 0),
  );

  return {
    group,
    colliders,
    blueSpawns: layout.blueSpawns.map(([x, z]) => new THREE.Vector3(x, 0.1, z)),
    redSpawns: layout.redSpawns.map(([x, z]) => new THREE.Vector3(x, 0.1, z)),
    zombieSpawns: [
      new THREE.Vector3(0, 0.1, -21),
      new THREE.Vector3(0, 0.1, 21),
      new THREE.Vector3(-24, 0.1, -18),
      new THREE.Vector3(24, 0.1, -18),
      new THREE.Vector3(-24, 0.1, 18),
      new THREE.Vector3(24, 0.1, 18),
    ],
    coverPoints,
    arenaHalf: halfD,
    arenaHalfW: halfW,
    arenaHalfD: halfD,
    groundSurface: 'sand',
    skyColor: new THREE.Color(0x9ac6ed),
    fogColor: new THREE.Color(0xedd5b6),
    fogDensity: 0.0072,
    animatedProps,
  };
}

// ============================================================================
// MAP 02: WAREHOUSE DISTRICT — EXACT 100m × 100m
// Large central B2 warehouse (walk inside!), flanking storage bays, corrugated
// steel, shipping containers, metal stairs, upper catwalks & tower cranes
// ============================================================================
function buildWarehouseDistrict(
  group: THREE.Group,
  colliders: ColliderBox[],
  coverPoints: THREE.Vector3[],
  animatedProps: Array<(time: number, dt: number, camPos?: THREE.Vector3) => void>,
  maxAniso: number,
  isSoftwareGl: boolean,
): BuiltMap {
  const layout = MAP_LAYOUTS.warehouse_district;
  const halfW = layout.halfW; // 50m (100m total)
  const halfD = layout.halfD; // 50m (100m total)
  const pbr = getPbrLibrary();

  group.add(createGradientSkyDome('#2a66ad', '#7aa9d6', '#e4ecf5', 260));

  const hemi = new THREE.HemisphereLight(0xc2d8ee, 0x3b424c, 1.0);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4de, 2.38);
  sun.position.set(48, 62, 34);
  if (!isSoftwareGl) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -64;
    sun.shadow.camera.right = 64;
    sun.shadow.camera.top = 64;
    sun.shadow.camera.bottom = -64;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.035;
    sun.shadow.radius = 2.4;
  }
  group.add(sun);

  const fill = new THREE.DirectionalLight(0x88b4e8, 0.45);
  fill.position.set(-45, 28, -32);
  group.add(fill);

  const concreteTex = createConcreteYardTexture(14, 14, maxAniso);
  const concreteBump = createGroundBumpTexture(14, 14);
  const steelTex = createCorrugatedSteelTexture('#55657a', '#354152', 4, maxAniso);
  const contBlueTex = createCorrugatedSteelTexture('#1d4ed8', '#1e3a8a', 2, maxAniso);
  const contRedTex = createCorrugatedSteelTexture('#b91c1c', '#7f1d1d', 2, maxAniso);
  const contAmberTex = createCorrugatedSteelTexture('#d97706', '#92400e', 2, maxAniso);
  const hazardTex = createHazardWallTexture('#374151', '#f59e0b', 8, maxAniso);

  const yardMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    bumpMap: concreteBump,
    bumpScale: 0.035,
    roughness: 0.84,
    metalness: 0.1,
  });
  const steelWallMat = new THREE.MeshStandardMaterial({
    map: steelTex,
    bumpMap: pbr.titaniumBump,
    bumpScale: 0.015,
    roughness: 0.45,
    metalness: 0.62,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x3b4859,
    bumpMap: pbr.titaniumBump,
    bumpScale: 0.01,
    roughness: 0.5,
    metalness: 0.55,
  });
  const catwalkMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    bumpMap: pbr.carbonBump,
    bumpScale: 0.012,
    roughness: 0.42,
    metalness: 0.72,
  });
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.65, metalness: 0.35 });
  const cBlue = new THREE.MeshStandardMaterial({ map: contBlueTex, roughness: 0.52, metalness: 0.48 });
  const cRed = new THREE.MeshStandardMaterial({ map: contRedTex, roughness: 0.52, metalness: 0.48 });
  const cAmber = new THREE.MeshStandardMaterial({ map: contAmberTex, roughness: 0.52, metalness: 0.48 });
  const woodCrateMat = new THREE.MeshStandardMaterial({ color: 0xa16b3b, roughness: 0.85 });
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.38, metalness: 0.62 });

  // Ground yard
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), yardMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Exact 100m x 100m perimeter industrial fence walls
  addBox(group, colliders, 0, 0, -halfD, 102, 5.5, 1.8, hazardMat, false);
  addBox(group, colliders, 0, 0, halfD, 102, 5.5, 1.8, hazardMat, false);
  addBox(group, colliders, -halfW, 0, 0, 1.8, 5.5, 100, hazardMat, false);
  addBox(group, colliders, halfW, 0, 0, 1.8, 5.5, 100, hazardMat, false);

  // Central B2 Warehouse (28m × 24m, wide OPEN industrial doors on all 4 sides!)
  const bW = 28;
  const bD = 24;
  const bH = 9.5;
  // Corner wall piers leaving wide 10m doors on West/East & 8m doors on North/South
  addBox(group, colliders, -bW * 0.5, 0, -8.5, 1.2, bH, 7, steelWallMat, false);
  addBox(group, colliders, -bW * 0.5, 0, 8.5, 1.2, bH, 7, steelWallMat, false);
  addBox(group, colliders, bW * 0.5, 0, -8.5, 1.2, bH, 7, steelWallMat, false);
  addBox(group, colliders, bW * 0.5, 0, 8.5, 1.2, bH, 7, steelWallMat, false);

  addBox(group, colliders, -9, 0, -bD * 0.5, 10, bH, 1.2, steelWallMat, false);
  addBox(group, colliders, 9, 0, -bD * 0.5, 10, bH, 1.2, steelWallMat, false);
  addBox(group, colliders, -9, 0, bD * 0.5, 10, bH, 1.2, steelWallMat, false);
  addBox(group, colliders, 9, 0, bD * 0.5, 10, bH, 1.2, steelWallMat, false);

  // Upper lintels & pitched industrial roof
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(bW + 1.8, 0.9, bD + 1.8), roofMat);
  roofSlab.position.set(0, bH + 0.45, 0);
  roofSlab.castShadow = !isSoftwareGl;
  group.add(roofSlab);

  // Warm industrial ceiling light strip + instanced roof trusses inside B2
  const b2Light = new THREE.PointLight(0xffdfb0, 28, 36, 1.35);
  b2Light.position.set(0, bH - 1.2, 0);
  group.add(b2Light);
  const b2Strip = new THREE.Mesh(new THREE.BoxGeometry(18, 0.25, 1.4), new THREE.MeshBasicMaterial({ color: 0xffeed0 }));
  b2Strip.position.set(0, bH - 0.3, 0);
  group.add(b2Strip);

  const trussInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.6, bD - 0.8), catwalkMat, 5);
  const td = new THREE.Object3D();
  for (let i = 0; i < 5; i++) {
    td.position.set(-10 + i * 5, bH - 0.35, 0);
    td.updateMatrix();
    trussInst.setMatrixAt(i, td.matrix);
  }
  group.add(trussInst);

  // Rooftop industrial skylight panels
  const skyMat = new THREE.MeshBasicMaterial({ color: 0xc2e2ff, transparent: true, opacity: 0.48 });
  const skyL = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.2), skyMat);
  skyL.rotation.x = -Math.PI / 2;
  skyL.position.set(0, bH + 0.94, -5.2);
  const skyR = skyL.clone();
  skyR.position.z = 5.2;
  group.add(skyL, skyR);

  // Painted yellow loading-zone yard stripes (InstancedMesh)
  const stripeInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.45, 0.04, 14),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    6,
  );
  const stripeXs = [-34, -22, -14, 14, 22, 34];
  stripeXs.forEach((sx, idx) => {
    td.position.set(sx, 0.03, idx % 2 === 0 ? -18 : 18);
    td.updateMatrix();
    stripeInst.setMatrixAt(idx, td.matrix);
  });
  group.add(stripeInst);

  // Industrial corner floodlight towers
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.35 });
  const lampGlow = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  for (const [fx, fz] of [[-44, -44], [44, -44], [-44, 44], [44, 44]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 13.5, 6), poleMat);
    pole.position.set(fx, 6.75, fz);
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 1.0), lampGlow);
    head.position.set(fx, 13.8, fz);
    head.lookAt(0, 0, 0);
    group.add(pole, head);
  }

  // Iconic orange B2 warehouse signage on both West & East sides
  const b2Sign = new THREE.MeshBasicMaterial({ map: createNeonSignTexture('B2', '#F59E0B', '#1e293b') });
  const signW = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.2), b2Sign);
  signW.position.set(-bW * 0.5 - 0.65, 6.8, -8.5);
  signW.rotation.y = -Math.PI / 2;
  const signE = signW.clone();
  signE.position.set(bW * 0.5 + 0.65, 6.8, 8.5);
  signE.rotation.y = Math.PI / 2;
  group.add(signW, signE);

  // Interior cargo crate cover inside B2
  addBox(group, colliders, -4.5, 0, -3.5, 2.8, 2.0, 2.8, woodCrateMat, true);
  addBox(group, colliders, 4.5, 0, 3.5, 2.8, 2.0, 2.8, woodCrateMat, true);

  // Flanking North & South Storage Bays (walkable roofs + wide open front entrances)
  for (const dirZ of [-1, 1]) {
    const cz = dirZ * 36;
    addBox(group, colliders, -10.5, 0, cz, 11, 5.2, 14, steelWallMat, true);
    addBox(group, colliders, 10.5, 0, cz, 11, 5.2, 14, steelWallMat, true);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(32.5, 0.65, 14.5), roofMat);
    roofCap.position.set(0, 5.45, cz);
    group.add(roofCap);
    // Open center loading platform
    addBox(group, colliders, 0, 0, cz, 10, 0.65, 12, catwalkMat, true);
  }

  // Elevated Steel Catwalk Bridges connecting B2 roof edge to North & South Storage Bays
  addBox(group, colliders, 0, 4.8, -20.5, 4.5, 0.35, 17, catwalkMat, true);
  addBox(group, colliders, 0, 4.8, 20.5, 4.5, 0.35, 17, catwalkMat, true);
  // Metal stair ramps on West & East sides of B2 leading onto the catwalk level
  addRampAxis(group, colliders, -17.5, 0, -14, 10, 4.8, 3.6, 'x', 1, catwalkMat, 10);
  addRampAxis(group, colliders, 17.5, 0, 14, 10, 4.8, 3.6, 'x', -1, catwalkMat, 10);
  addBox(group, colliders, -8.5, 4.8, -14, 10, 0.35, 3.6, catwalkMat, true);
  addBox(group, colliders, 8.5, 4.8, 14, 10, 0.35, 3.6, catwalkMat, true);

  // Shipping containers matching exact tactical layout coordinates
  const containers: Array<[number, number, number, number, THREE.Material]> = [
    [-25, -18, 9, 3.4, cBlue],
    [-25, 18, 9, 3.4, cRed],
    [25, -18, 9, 3.4, cRed],
    [25, 18, 9, 3.4, cBlue],
    [-30, -4, 3.4, 9, cAmber],
    [30, 4, 3.4, 9, cAmber],
    [-24, -36, 8, 3.4, cBlue],
    [24, -36, 8, 3.4, cRed],
    [-24, 36, 8, 3.4, cRed],
    [24, 36, 8, 3.4, cBlue],
  ];
  for (const [cx, cz, cw, cd, mat] of containers) {
    addBox(group, colliders, cx, 0, cz, cw, 3.1, cd, mat, true, false, true, 'metal');
    coverPoints.push(new THREE.Vector3(cx, 0, cz + (cz > 0 ? -4.5 : 4.5)));
  }

  // Industrial greenery: Perimeter cypress/pine trees, hedge planters & courtyard weeds
  const wTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x26593a, roughness: 0.78 });
  const pineLightMat = new THREE.MeshStandardMaterial({ color: 0x35754b, roughness: 0.75 });
  const treeSpots: Array<[number, number, number]> = [
    [-46, -42, 1.1], [-46, -24, 0.95], [-46, 24, 1.05], [-46, 42, 1.15],
    [46, -42, 1.0], [46, -24, 1.12], [46, 24, 0.94], [46, 42, 1.08],
    [-36, -46, 1.02], [-18, -46, 0.9], [18, -46, 0.96], [36, -46, 1.08],
    [-36, 46, 1.05], [-18, 46, 0.92], [18, 46, 0.98], [36, 46, 1.0],
    // Outer skyline forest framing
    [-58, -14, 1.35], [-60, 12, 1.25], [58, -12, 1.3], [60, 18, 1.4],
  ];
  const wTrunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.36, 2.8, 6), wTrunkMat, treeSpots.length);
  const wConeA = new THREE.InstancedMesh(new THREE.ConeGeometry(1.9, 4.4, 7), pineMat, treeSpots.length);
  const wConeB = new THREE.InstancedMesh(new THREE.ConeGeometry(1.45, 3.6, 7), pineLightMat, treeSpots.length);
  const wd = new THREE.Object3D();
  treeSpots.forEach(([tx, tz, sc], i) => {
    wd.position.set(tx, 1.4 * sc, tz);
    wd.scale.setScalar(sc);
    wd.rotation.set(0, i * 0.8, 0);
    wd.updateMatrix();
    wTrunkInst.setMatrixAt(i, wd.matrix);

    wd.position.set(tx, 4.2 * sc, tz);
    wd.updateMatrix();
    wConeA.setMatrixAt(i, wd.matrix);

    wd.position.set(tx, 6.4 * sc, tz);
    wd.updateMatrix();
    wConeB.setMatrixAt(i, wd.matrix);
  });
  group.add(wTrunkInst, wConeA, wConeB);

  // Mossy concrete planter beds & safety bollards flanking B2 entrances
  const planterConcMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.88 });
  const hedgeGeo = new THREE.BoxGeometry(3.2, 0.85, 1.2);
  for (const [hx, hz] of [[-19, -24], [19, -24], [-19, 24], [19, 24]]) {
    addBox(group, colliders, hx, 0, hz, 3.6, 0.45, 1.5, planterConcMat, true, false, true, 'concrete');
    const hedge = new THREE.Mesh(hedgeGeo, pineLightMat);
    hedge.position.set(hx, 0.78, hz);
    group.add(hedge);
  }
  // Yellow safety bollards guarding loading doors
  const bollardGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.15, 8);
  const bollardInst = new THREE.InstancedMesh(bollardGeo, craneMat, 8);
  const bollardCoords: Array<[number, number]> = [
    [-15.2, -4.6], [-15.2, 4.6], [15.2, -4.6], [15.2, 4.6],
    [-4.6, -13.2], [4.6, -13.2], [-4.6, 13.2], [4.6, 13.2],
  ];
  bollardCoords.forEach(([bx, bz], i) => {
    wd.position.set(bx, 0.58, bz);
    wd.scale.setScalar(1);
    wd.rotation.set(0, 0, 0);
    wd.updateMatrix();
    bollardInst.setMatrixAt(i, wd.matrix);
  });
  group.add(bollardInst);

  // Spawn lane markings
  const blueStrip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 22), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  blueStrip.position.set(-42, 0.05, 0);
  const redStrip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 22), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
  redStrip.position.set(42, 0.05, 0);
  group.add(blueStrip, redStrip);

  // Towering yellow industrial gantry cranes beyond perimeter
  const cranePositions: Array<[number, number, number]> = [
    [-58, -32, 0.4],
    [58, 26, -2.5],
    [-34, -60, 1.1],
  ];
  const booms: THREE.Object3D[] = [];
  for (const [cx, cz, rot] of cranePositions) {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    const mast = new THREE.Mesh(new THREE.BoxGeometry(2.6, 36, 2.6), craneMat);
    mast.position.y = 18;
    const boom = new THREE.Mesh(new THREE.BoxGeometry(28, 1.6, 1.8), craneMat);
    boom.position.set(8, 36.2, 0);
    const pivot = new THREE.Group();
    pivot.rotation.y = rot;
    pivot.add(boom);
    cg.add(mast, pivot);
    group.add(cg);
    booms.push(pivot);
  }
  animatedProps.push((t) => {
    booms.forEach((b, i) => {
      b.rotation.y = Math.sin(t * 0.14 + i) * 0.35 + i * 1.2;
    });
  });

  // Cover & tactical waypoints
  coverPoints.push(
    new THREE.Vector3(-12, 0, 0),
    new THREE.Vector3(12, 0, 0),
    new THREE.Vector3(0, 0, -28),
    new THREE.Vector3(0, 0, 28),
    new THREE.Vector3(-25, 0, 0),
    new THREE.Vector3(25, 0, 0),
  );

  return {
    group,
    colliders,
    blueSpawns: layout.blueSpawns.map(([x, z]) => new THREE.Vector3(x, 0.1, z)),
    redSpawns: layout.redSpawns.map(([x, z]) => new THREE.Vector3(x, 0.1, z)),
    zombieSpawns: [
      new THREE.Vector3(0, 0.1, -30),
      new THREE.Vector3(0, 0.1, 30),
      new THREE.Vector3(-40, 0.1, -38),
      new THREE.Vector3(40, 0.1, -38),
      new THREE.Vector3(-40, 0.1, 38),
      new THREE.Vector3(40, 0.1, 38),
    ],
    coverPoints,
    arenaHalf: halfW,
    arenaHalfW: halfW,
    arenaHalfD: halfD,
    groundSurface: 'concrete',
    skyColor: new THREE.Color(0x9cb9d6),
    fogColor: new THREE.Color(0xb8cade),
    fogDensity: 0.005,
    animatedProps,
  };
}

// ============================================================================
// MAP 03: REACTOR DISTRICT — EXACT 250m × 250m
// Massive futuristic underground energy research complex with 5 distinct sectors:
// 1. REACTOR CORE  2. CONTROL SECTOR  3. RESEARCH WING
// 4. MAINTENANCE SECTOR  5. TRANSIT SECTOR
// Uses InstancedMesh & distance-based detail culling for smooth FPS!
// ============================================================================
function buildReactorDistrict(
  group: THREE.Group,
  colliders: ColliderBox[],
  coverPoints: THREE.Vector3[],
  animatedProps: Array<(time: number, dt: number, camPos?: THREE.Vector3) => void>,
  maxAniso: number,
  isSoftwareGl: boolean,
): BuiltMap {
  const layout = MAP_LAYOUTS.reactor_district;
  const halfW = layout.halfW; // 125m (250m total)
  const halfD = layout.halfD; // 125m (250m total)
  const pbr = getPbrLibrary();

  group.add(createGradientSkyDome('#080b1c', '#18193d', '#1e4268', 320));

  const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x22163b, 0.96);
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xd8ecff, 2.05);
  keyLight.position.set(80, 95, 65);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -95;
    keyLight.shadow.camera.right = 95;
    keyLight.shadow.camera.top = 95;
    keyLight.shadow.camera.bottom = -95;
    keyLight.shadow.bias = -0.0008;
    keyLight.shadow.normalBias = 0.04;
    keyLight.shadow.radius = 2.2;
  }
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x6366f1, 0.55);
  rimLight.position.set(-75, 42, -70);
  group.add(rimLight);

  const floorTex = createGridFloorTexture('#151d32', 'rgba(56,189,248,0.24)', '#22D3EE', 28, maxAniso);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    bumpMap: pbr.titaniumBump,
    bumpScale: 0.018,
    roughness: 0.36,
    metalness: 0.56,
    envMapIntensity: 1.25,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x1b2436,
    map: pbr.carbonAlbedo,
    bumpMap: pbr.carbonBump,
    bumpScale: 0.015,
    roughness: 0.45,
    metalness: 0.56,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x39475c,
    map: pbr.titaniumAlbedo,
    bumpMap: pbr.titaniumBump,
    bumpScale: 0.012,
    roughness: 0.34,
    metalness: 0.78,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.24,
    roughness: 0.08,
    metalness: 0.28,
    side: THREE.DoubleSide,
  });
  const cyanEmissive = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const greenEmissive = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const purpleEmissive = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
  const blueEmissive = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const redEmissive = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

  // Ground floor (exact 250m x 250m underground deck)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Outer subterranean containment walls (250m x 250m exact boundary)
  const wallH = 18;
  addBox(group, colliders, 0, 0, -halfD, 252, wallH, 3, carbonMat, false, false, true);
  addBox(group, colliders, 0, 0, halfD, 252, wallH, 3, carbonMat, false, false, true);
  addBox(group, colliders, -halfW, 0, 0, 3, wallH, 250, carbonMat, false, false, true);
  addBox(group, colliders, halfW, 0, 0, 3, wallH, 250, carbonMat, false, false, true);

  // -------------------------------------------------------------------------
  // 1. REACTOR CORE (Center Giant Plasma Energy Column + Observation Ring)
  // -------------------------------------------------------------------------
  const coreRingMat = new THREE.MeshStandardMaterial({
    color: 0x25334a,
    roughness: 0.3,
    metalness: 0.85,
  });
  const coreDais = new THREE.Mesh(new THREE.CylinderGeometry(24, 27, 2.2, 16), coreRingMat);
  coreDais.position.y = 1.1;
  group.add(coreDais);
  // Central reactor plasma column (solid collision core)
  colliders.push({ minX: -5, maxX: 5, minY: 0, maxY: 40, minZ: -5, maxZ: 5, walkableTop: false });

  const plasmaCore = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 3.8, 42, 20),
    new THREE.MeshBasicMaterial({ color: 0xa855f7 }),
  );
  plasmaCore.position.y = 21;
  group.add(plasmaCore);

  const coreShield = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 5.6, 40, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
  );
  coreShield.position.y = 20;
  group.add(coreShield);

  const turbineA = new THREE.Mesh(new THREE.TorusGeometry(14, 0.85, 10, 40), cyanEmissive);
  turbineA.rotation.x = Math.PI / 2;
  turbineA.position.y = 14;
  const turbineB = new THREE.Mesh(new THREE.TorusGeometry(18, 0.65, 10, 40), purpleEmissive);
  turbineB.rotation.x = Math.PI / 2;
  turbineB.position.y = 22;
  group.add(turbineA, turbineB);

  const coreOrb = buildOrbGadget();
  coreOrb.scale.setScalar(14);
  coreOrb.position.y = 16;
  group.add(coreOrb);

  const coreLight = new THREE.PointLight(0x22d3ee, 40, 95, 1.3);
  coreLight.position.set(0, 14, 0);
  group.add(coreLight);

  // Ramps up to Reactor Core raised platform
  addRampAxis(group, colliders, -28, 0, 0, 10, 2.2, 8, 'x', 1, steelMat, 6);
  addRampAxis(group, colliders, 28, 0, 0, 10, 2.2, 8, 'x', -1, steelMat, 6);
  addRampAxis(group, colliders, 0, 0, -28, 8, 2.2, 10, 'z', 1, steelMat, 6);
  addRampAxis(group, colliders, 0, 0, 28, 8, 2.2, 10, 'z', -1, steelMat, 6);

  // -------------------------------------------------------------------------
  // 2. CONTROL SECTOR (North Wing: Purple/Cyan Command Center)
  // -------------------------------------------------------------------------
  addBox(group, colliders, 0, 0, -78, 84, 3.2, 38, steelMat, true, false, true);
  addRampAxis(group, colliders, 0, 0, -52, 14, 3.2, 14, 'z', -1, steelMat, 8);
  const ctrlSign = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 5.5),
    new THREE.MeshBasicMaterial({ map: createNeonSignTexture('CONTROL SECTOR', '#A855F7', '#13162b') }),
  );
  ctrlSign.position.set(0, 10.5, -94);
  group.add(ctrlSign);
  // Panoramic glass front + console cover banks + holographic status screens
  const ctrlGlass = new THREE.Mesh(new THREE.PlaneGeometry(76, 5.2), glassMat);
  ctrlGlass.position.set(0, 5.8, -59.5);
  group.add(ctrlGlass);
  const holoMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const holoScreenL = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.6), holoMat);
  holoScreenL.position.set(-18, 6.9, -74);
  const holoScreenR = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.6), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  holoScreenR.position.set(18, 6.9, -74);
  group.add(holoScreenL, holoScreenR);
  addBox(group, colliders, -18, 3.2, -74, 14, 1.5, 4, carbonMat, true, false, true);
  addBox(group, colliders, 18, 3.2, -74, 14, 1.5, 4, carbonMat, true, false, true);

  // Vibrant floor energy conduit strips radiating from Reactor Core into every sector
  const conduitN = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 34), purpleEmissive);
  conduitN.position.set(0, 0.06, -42);
  const conduitS = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 34), greenEmissive);
  conduitS.position.set(0, 0.06, 42);
  const conduitW = new THREE.Mesh(new THREE.BoxGeometry(58, 0.1, 2.2), blueEmissive);
  conduitW.position.set(-58, 1.24, 0);
  const conduitE = new THREE.Mesh(new THREE.BoxGeometry(58, 0.1, 2.2), redEmissive);
  conduitE.position.set(58, 1.24, 0);
  group.add(conduitN, conduitS, conduitW, conduitE);

  // -------------------------------------------------------------------------
  // 3. RESEARCH WING (South Wing: Emerald-Green Bio-Energy Labs)
  // -------------------------------------------------------------------------
  addBox(group, colliders, 0, 0, 78, 84, 2.4, 38, steelMat, true, false, true);
  addRampAxis(group, colliders, 0, 0, 52, 14, 2.4, 14, 'z', 1, steelMat, 6);
  const labSign = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 5.5),
    new THREE.MeshBasicMaterial({ map: createNeonSignTexture('RESEARCH WING', '#10B981', '#0c2320') }),
  );
  labSign.position.set(0, 10.5, 94);
  labSign.rotation.y = Math.PI;
  group.add(labSign);
  // Glowing emerald containment cylinders + collar rings (InstancedMesh!)
  const podCount = 6;
  const podInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(2.2, 2.2, 7.5, 14), greenEmissive, podCount);
  const podRingInst = new THREE.InstancedMesh(new THREE.TorusGeometry(2.7, 0.28, 6, 18), steelMat, podCount * 2);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < podCount; i++) {
    const px = -28 + i * 11.2;
    dummy.position.set(px, 6.2, 82);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    podInst.setMatrixAt(i, dummy.matrix);

    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.position.set(px, 4.2, 82);
    dummy.updateMatrix();
    podRingInst.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(px, 8.2, 82);
    dummy.updateMatrix();
    podRingInst.setMatrixAt(i * 2 + 1, dummy.matrix);

    colliders.push({ minX: px - 2.4, maxX: px + 2.4, minY: 2.4, maxY: 10, minZ: 79.6, maxZ: 84.4, walkableTop: false });
  }
  group.add(podInst, podRingInst);

  // -------------------------------------------------------------------------
  // 4. MAINTENANCE SECTOR (4 Corner Heavy Industrial Bays)
  // -------------------------------------------------------------------------
  const maintCorners: Array<[number, number]> = [
    [-76, -74], [76, -74], [-76, 74], [76, 74],
  ];
  for (const [mx, mz] of maintCorners) {
    addBox(group, colliders, mx, 0, mz, 36, 4.0, 28, carbonMat, true, false, true);
    const glowBar = new THREE.Mesh(
      new THREE.BoxGeometry(36.5, 0.4, 0.6),
      mz < 0 ? purpleEmissive : greenEmissive,
    );
    glowBar.position.set(mx, 4.15, mz + (mz < 0 ? 14 : -14));
    group.add(glowBar);
    coverPoints.push(new THREE.Vector3(mx, 0, mz + (mz < 0 ? 22 : -22)));
  }

  // -------------------------------------------------------------------------
  // 5. TRANSIT SECTOR (West Blue & East Red Elevator Hubs + Wide Steel Bridges)
  // -------------------------------------------------------------------------
  addBox(group, colliders, -96, 0, 0, 30, 1.2, 46, steelMat, true, false, true);
  addBox(group, colliders, 96, 0, 0, 30, 1.2, 46, steelMat, true, false, true);
  const bPortal = new THREE.Mesh(new THREE.BoxGeometry(1.5, 9, 14), blueEmissive);
  bPortal.position.set(-116, 4.5, 0);
  const rPortal = new THREE.Mesh(new THREE.BoxGeometry(1.5, 9, 14), redEmissive);
  rPortal.position.set(116, 4.5, 0);
  group.add(bPortal, rPortal);

  // Elevated Wide Skybridges connecting Transit Hubs to Reactor Core
  addBox(group, colliders, -58, 0.5, 0, 48, 0.7, 14, steelMat, true, false, true);
  addBox(group, colliders, 58, 0.5, 0, 48, 0.7, 14, steelMat, true, false, true);
  addBox(group, colliders, -58, 0.9, -7.2, 48, 0.35, 0.35, cyanEmissive, false, false, false);
  addBox(group, colliders, -58, 0.9, 7.2, 48, 0.35, 0.35, cyanEmissive, false, false, false);
  addBox(group, colliders, 58, 0.9, -7.2, 48, 0.35, 0.35, cyanEmissive, false, false, false);
  addBox(group, colliders, 58, 0.9, 7.2, 48, 0.35, 0.35, cyanEmissive, false, false, false);

  // Distance-culled high-frequency detail props (GTX 1650 optimization!)
  const detailGroup = new THREE.Group();
  const colPositions: Array<[number, number]> = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    colPositions.push([Math.cos(a) * 34, Math.sin(a) * 34]);
  }
  const colInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 22, 2.6), steelMat, colPositions.length);
  colPositions.forEach(([px, pz], idx) => {
    dummy.position.set(px, 11, pz);
    dummy.rotation.set(0, -Math.atan2(pz, px), 0);
    dummy.updateMatrix();
    colInst.setMatrixAt(idx, dummy.matrix);
  });
  detailGroup.add(colInst);

  // Overhead radial truss beams framing the underground cavern
  const beamInst = new THREE.InstancedMesh(new THREE.BoxGeometry(240, 1.4, 2.4), carbonMat, 5);
  for (let i = 0; i < 5; i++) {
    dummy.position.set(0, 32, -80 + i * 40);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    beamInst.setMatrixAt(i, dummy.matrix);
  }
  detailGroup.add(beamInst);
  group.add(detailGroup);

  // Tactical mid-ground energy cover barriers
  const coverSpots: Array<[number, number]> = [
    [-46, -12], [-46, 12], [46, -12], [46, 12],
    [-20, -40], [20, -40], [-20, 40], [20, 40],
  ];
  for (const [cx, cz] of coverSpots) {
    addBox(group, colliders, cx, 0, cz, 5.5, 2.4, 2.2, carbonMat, true, false, true, 'metal');
    coverPoints.push(new THREE.Vector3(cx, 0, cz + (cz > 0 ? -3.5 : 3.5)));
  }

  // Futuristic Hydroponic Bio-Domes with illuminated indoor trees & ferns
  const bioSpots: Array<[number, number]> = [
    [-36, -34], [36, -34], [-36, 34], [36, 34],
    [-64, -22], [64, -22], [-64, 22], [64, 22],
    [-18, -56], [18, -56], [-18, 56], [18, 56],
  ];
  const bioTrunkMat = new THREE.MeshStandardMaterial({ color: 0x3b4d47, roughness: 0.72 });
  const bioLeafMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.38,
    roughness: 0.55,
  });
  const bioGlassMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.16,
    roughness: 0.1,
    metalness: 0.25,
    depthWrite: false,
  });
  const bRingGeo = new THREE.CylinderGeometry(2.8, 3.1, 0.85, 10);
  const bTrunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 3.4, 6);
  const bCanopyGeo = new THREE.DodecahedronGeometry(1.75, 1);
  const bDomeGeo = new THREE.SphereGeometry(2.9, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
  for (const [bx, bz] of bioSpots) {
    const base = new THREE.Mesh(bRingGeo, steelMat);
    base.position.set(bx, 0.42, bz);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.2, 10), greenEmissive);
    soil.position.set(bx, 0.82, bz);
    const trunk = new THREE.Mesh(bTrunkGeo, bioTrunkMat);
    trunk.position.set(bx, 2.4, bz);
    const canopy = new THREE.Mesh(bCanopyGeo, bioLeafMat);
    canopy.position.set(bx, 4.1, bz);
    canopy.scale.set(1.05, 0.85, 1.05);
    const dome = new THREE.Mesh(bDomeGeo, bioGlassMat);
    dome.position.set(bx, 0.85, bz);
    group.add(base, soil, trunk, canopy, dome);
    colliders.push({
      minX: bx - 2.6,
      maxX: bx + 2.6,
      minY: 0,
      maxY: 1.0,
      minZ: bz - 2.6,
      maxZ: bz + 2.6,
      walkableTop: true,
      surface: 'metal',
    });
  }

  animatedProps.push((t, _dt, camPos) => {
    turbineA.rotation.z = t * 0.45;
    turbineB.rotation.z = -t * 0.32;
    coreOrb.rotation.y = t * 0.6;
    coreOrb.position.y = 16 + Math.sin(t * 1.6) * 0.8;
    // Distance-based rendering optimization for outer detail meshes
    if (camPos) {
      detailGroup.visible = camPos.length() < 165;
    }
  });

  coverPoints.push(
    new THREE.Vector3(0, 3.2, -74),
    new THREE.Vector3(0, 2.4, 74),
    new THREE.Vector3(-42, 0, 0),
    new THREE.Vector3(42, 0, 0),
  );

  return {
    group,
    colliders,
    blueSpawns: layout.blueSpawns.map(([x, z]) => new THREE.Vector3(x, 1.4, z)),
    redSpawns: layout.redSpawns.map(([x, z]) => new THREE.Vector3(x, 1.4, z)),
    zombieSpawns: [
      new THREE.Vector3(0, 0.1, -60),
      new THREE.Vector3(0, 0.1, 60),
      new THREE.Vector3(-68, 0.1, -48),
      new THREE.Vector3(68, 0.1, -48),
      new THREE.Vector3(-68, 0.1, 48),
      new THREE.Vector3(68, 0.1, 48),
    ],
    coverPoints,
    arenaHalf: halfW,
    arenaHalfW: halfW,
    arenaHalfD: halfD,
    groundSurface: 'metal',
    skyColor: new THREE.Color(0x0c1328),
    fogColor: new THREE.Color(0x101c38),
    fogDensity: 0.0046,
    animatedProps,
  };
}

export function buildArenaMap(
  mapId: MapId,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): BuiltMap {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const coverPoints: THREE.Vector3[] = [];
  const animatedProps: Array<(time: number, dt: number, camPos?: THREE.Vector3) => void> = [];

  if (mapId === 'warehouse_district') {
    return buildWarehouseDistrict(group, colliders, coverPoints, animatedProps, maxAnisotropy, isSoftwareGl);
  }
  if (mapId === 'reactor_district') {
    return buildReactorDistrict(group, colliders, coverPoints, animatedProps, maxAnisotropy, isSoftwareGl);
  }
  return buildDustDistrict(group, colliders, coverPoints, animatedProps, maxAnisotropy, isSoftwareGl);
}

/**
 * Multi-pass iterative circle-vs-AABB collision in XZ with smooth stair/ramp step-up
 * AND ceiling/head collision so actors never clip into corners or get pushed sideways
 * when jumping underneath bridges or warehouse roofs.
 */
export function resolveMapPhysics(
  pos: THREE.Vector3,
  radius: number,
  actorHeight: number,
  colliders: ColliderBox[],
  arenaHalfW: number,
  arenaHalfD: number = arenaHalfW,
): { groundY: number; hitWall: boolean; hitCeiling: boolean } {
  let groundY = 0;
  let hitWall = false;
  let hitCeiling = false;

  const limitX = arenaHalfW - 1.2 - radius;
  const limitZ = arenaHalfD - 1.2 - radius;

  // Run 3 resolution iterations so corners never snag or push actors inside adjacent boxes
  for (let pass = 0; pass < 3; pass++) {
    if (pos.x < -limitX) {
      pos.x = -limitX;
      hitWall = true;
    } else if (pos.x > limitX) {
      pos.x = limitX;
      hitWall = true;
    }
    if (pos.z < -limitZ) {
      pos.z = -limitZ;
      hitWall = true;
    } else if (pos.z > limitZ) {
      pos.z = limitZ;
      hitWall = true;
    }

    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      const inX = pos.x + radius > b.minX && pos.x - radius < b.maxX;
      const inZ = pos.z + radius > b.minZ && pos.z - radius < b.maxZ;
      if (!inX || !inZ) continue;

      // Smooth walkable top & ramp step-up
      if (b.walkableTop && pos.y >= b.maxY - 0.78 && pos.y <= b.maxY + 0.35) {
        if (b.maxY > groundY) groundY = b.maxY;
        continue;
      }

      // Ceiling/head bump check (e.g., jumping under a catwalk or bridge)
      if (b.minY > pos.y + actorHeight * 0.45 && pos.y + actorHeight > b.minY && pos.y < b.minY) {
        pos.y = b.minY - actorHeight;
        hitCeiling = true;
        continue;
      }

      // Solid horizontal wall push-out along shallowest penetration axis
      if (pos.y < b.maxY - 0.12 && pos.y + actorHeight > b.minY + 0.05) {
        const pushLeft = pos.x + radius - b.minX;
        const pushRight = b.maxX - (pos.x - radius);
        const pushFront = pos.z + radius - b.minZ;
        const pushBack = b.maxZ - (pos.z - radius);
        const minPush = Math.min(pushLeft, pushRight, pushFront, pushBack);
        if (minPush === pushLeft) pos.x -= pushLeft;
        else if (minPush === pushRight) pos.x += pushRight;
        else if (minPush === pushFront) pos.z -= pushFront;
        else pos.z += pushBack;
        hitWall = true;
      }
    }
  }

  // Final pass to confirm accurate ground height beneath resolved XZ
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (!b.walkableTop) continue;
    const inX = pos.x + radius * 0.75 > b.minX && pos.x - radius * 0.75 < b.maxX;
    const inZ = pos.z + radius * 0.75 > b.minZ && pos.z - radius * 0.75 < b.maxZ;
    if (inX && inZ && pos.y >= b.maxY - 0.78 && b.maxY > groundY) {
      groundY = b.maxY;
    }
  }

  return { groundY, hitWall, hitCeiling };
}
