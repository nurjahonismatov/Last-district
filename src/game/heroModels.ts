import * as THREE from 'three';
import { HERO_MAP, WEAPONS } from '../../shared/constants.ts';
import type { HeroId, TeamId } from '../../shared/types.ts';
import { createContactShadowTexture, getPbrLibrary } from './proceduralTextures.ts';
import type { WeaponAssetSpec } from './weaponCatalog.ts';

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getShadowTex(): THREE.CanvasTexture {
  if (!sharedShadowTex) sharedShadowTex = createContactShadowTexture();
  return sharedShadowTex;
}

const _sharedShadowGeo = new THREE.PlaneGeometry(1.45, 1.45);
const _sharedTeamRingGeo = new THREE.RingGeometry(0.48, 0.56, 24);
const _sharedTeamMatBlue = new THREE.MeshBasicMaterial({
  color: 0x2b8cff,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.9,
});
const _sharedTeamMatRed = new THREE.MeshBasicMaterial({
  color: 0xff4655,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.9,
});

/**
 * Safely disposes child geometries and non-shared materials when swapping hero/weapon rigs.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && mesh.geometry !== _sharedShadowGeo && mesh.geometry !== _sharedTeamRingGeo) {
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m || m === _sharedTeamMatBlue || m === _sharedTeamMatRed) continue;
      if (m.userData?.shared) continue;
      m.dispose();
    }
  });
}

export interface HeroRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  core: THREE.Mesh;
  weaponMuzzle: THREE.Object3D;
  spinParts: THREE.Object3D[];
}

function makeBevelShape(pts: Array<[number, number]>, depth: number, bevel = 0.015): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    steps: 1,
  });
  geo.center();
  return geo;
}

/**
 * Builds sculpted PBR materials drawn directly from the project's procedural library.
 */
function buildWeaponMats(accentHex: string) {
  const pbr = getPbrLibrary();
  return {
    carbon: new THREE.MeshStandardMaterial({
      color: 0x1b212c,
      map: pbr.carbonAlbedo,
      bumpMap: pbr.carbonBump,
      bumpScale: 0.018,
      roughness: 0.48,
      metalness: 0.38,
      envMapIntensity: 1.15,
    }),
    titanium: new THREE.MeshStandardMaterial({
      color: 0x768396,
      map: pbr.titaniumAlbedo,
      bumpMap: pbr.titaniumBump,
      bumpScale: 0.012,
      roughness: 0.24,
      metalness: 0.9,
      envMapIntensity: 1.35,
    }),
    ceramic: new THREE.MeshStandardMaterial({
      color: 0xebf1f8,
      map: pbr.ceramicAlbedo,
      roughness: 0.22,
      metalness: 0.16,
      envMapIntensity: 1.35,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xe2eaf4,
      roughness: 0.12,
      metalness: 0.96,
      envMapIntensity: 1.45,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xb87048,
      bumpMap: pbr.weatheredBump,
      bumpScale: 0.016,
      roughness: 0.32,
      metalness: 0.85,
      envMapIntensity: 1.35,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentHex),
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      metalness: 0.28,
      envMapIntensity: 1.5,
    }),
    holo: new THREE.MeshBasicMaterial({
      map: pbr.holoScopeTex,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    }),
    solar: new THREE.MeshStandardMaterial({
      map: pbr.solarPanelTex,
      roughness: 0.18,
      metalness: 0.68,
      envMapIntensity: 1.3,
    }),
    neon: new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentHex),
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 2.25,
      roughness: 0.12,
      metalness: 0.1,
    }),
  };
}

/**
 * High-detail sculpted 3D weapon builders directly matching the user's attached weapon references.
 * Every weapon faces +Z along the barrel axis and exposes `userData.spinParts` for live animation.
 */
export function buildWeaponMesh(weaponId: string, overrideColor?: string): THREE.Group {
  const def = WEAPONS[weaponId] || WEAPONS.energy_blaster;
  const accentHex = overrideColor || def.color;
  const mats = buildWeaponMats(accentHex);
  const group = new THREE.Group();
  const spinParts: THREE.Object3D[] = [];
  group.userData.spinParts = spinParts;

  if (weaponId === 'energy_blaster' || weaponId === 'electric_blaster') {
    // === ARC-7 ENERGY BLASTER (image_da02bc48.png) ===
    const neonMat = weaponId === 'electric_blaster' ? new THREE.MeshStandardMaterial({
      color: new THREE.Color(overrideColor || '#EC4899'),
      emissive: new THREE.Color(overrideColor || '#EC4899'),
      emissiveIntensity: 2.2,
    }) : mats.neon;

    // Beveled carbon outer chassis + hollowed thumbhole stock silhouette
    const hull = new THREE.Mesh(
      makeBevelShape(
        [
          [-0.44, -0.06], [-0.42, 0.12], [0.05, 0.14], [0.34, 0.11],
          [0.42, 0.04], [0.38, -0.08], [0.12, -0.08], [-0.02, -0.22],
          [-0.14, -0.22], [-0.18, -0.06],
        ],
        0.11,
        0.014,
      ),
      mats.carbon,
    );
    hull.rotation.y = -Math.PI / 2;
    hull.position.set(0, 0.01, -0.04);
    hull.castShadow = true;
    group.add(hull);

    // Side beveled titanium armor cheeks
    const cheekGeo = makeBevelShape(
      [[-0.22, -0.02], [0.22, -0.02], [0.28, 0.06], [-0.18, 0.07]],
      0.018,
      0.008,
    );
    const cheekL = new THREE.Mesh(cheekGeo, mats.titanium);
    cheekL.rotation.y = Math.PI / 2;
    cheekL.position.set(-0.072, 0.04, 0.05);
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.072;
    group.add(cheekL, cheekR);

    // Glowing exposed glass energy barrel chamber
    const coreTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.34, 14), neonMat);
    coreTube.rotation.x = Math.PI / 2;
    coreTube.position.set(0, 0.03, 0.25);
    group.add(coreTube);

    const glassChamber = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.32, 16), mats.glass);
    glassChamber.rotation.x = Math.PI / 2;
    glassChamber.position.set(0, 0.03, 0.25);
    group.add(glassChamber);

    // Heavy front emitter bezel & glowing inner aperture
    const muzzle = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.048, 0),
          new THREE.Vector2(0.088, 0.02),
          new THREE.Vector2(0.092, 0.08),
          new THREE.Vector2(0.072, 0.1),
          new THREE.Vector2(0.05, 0.07),
        ],
        20,
      ),
      mats.titanium,
    );
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.03, 0.4);
    group.add(muzzle);

    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 8, 24), neonMat);
    muzzleRing.position.set(0, 0.03, 0.495);
    group.add(muzzleRing);

    // Side circular turbine reactor core (animated)
    const reactor = new THREE.Group();
    reactor.position.set(0, 0.03, -0.05);
    const hubL = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 8, 20), neonMat);
    hubL.rotation.y = Math.PI / 2;
    hubL.position.x = -0.085;
    const hubR = hubL.clone();
    hubR.position.x = 0.085;
    const coreRing = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.18, 16), mats.titanium);
    coreRing.rotation.z = Math.PI / 2;
    reactor.add(hubL, hubR, coreRing);
    group.add(reactor);
    spinParts.push(reactor);

    // Glowing side energy veins
    const veinGeo = new THREE.BoxGeometry(0.014, 0.016, 0.56);
    const veinL = new THREE.Mesh(veinGeo, neonMat);
    veinL.position.set(-0.082, 0.08, 0.04);
    const veinR = veinL.clone();
    veinR.position.x = 0.082;
    group.add(veinL, veinR);

    // Under-barrel pulse launcher tube
    const underTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.34, 14), mats.carbon);
    underTube.rotation.x = Math.PI / 2;
    underTube.position.set(0, -0.088, 0.25);
    group.add(underTube);
    const underRing = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.008, 8, 16), mats.chrome);
    underRing.position.set(0, -0.088, 0.415);
    group.add(underRing);

    // Elevated holographic optic scope
    const scopeMount = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.16), mats.titanium);
    scopeMount.position.set(0, 0.16, -0.06);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.19, 14), mats.carbon);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.215, -0.06);
    const scopeLens = new THREE.Mesh(new THREE.CircleGeometry(0.031, 16), mats.holo);
    scopeLens.position.set(0, 0.215, -0.157);
    scopeLens.rotation.y = Math.PI;
    group.add(scopeMount, scopeTube, scopeLens);

    // Ergonomic thumbhole stock buttpad
    const stockStrut = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.06), mats.titanium);
    stockStrut.position.set(0, -0.04, -0.45);
    group.add(stockStrut);

    return group;
  }

  if (weaponId === 'heavy_pulse') {
    // === VEKTOR COIL RIFLE (image_c48213fa.png) ===
    const tealMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(overrideColor || '#0D9488'),
      roughness: 0.26,
      metalness: 0.35,
      envMapIntensity: 1.3,
    });
    const cyanNeon = new THREE.MeshStandardMaterial({
      color: 0x22f3ff,
      emissive: 0x22f3ff,
      emissiveIntensity: 2.3,
      roughness: 0.1,
    });

    // Main slate titanium spine + teal polymer upper body
    const rearBody = new THREE.Mesh(
      makeBevelShape(
        [[-0.48, -0.05], [-0.46, 0.1], [0.1, 0.12], [0.12, -0.06], [-0.08, -0.12]],
        0.105,
        0.012,
      ),
      mats.carbon,
    );
    rearBody.rotation.y = -Math.PI / 2;
    rearBody.position.set(0, 0.02, -0.14);
    group.add(rearBody);

    const tealShroud = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.085, 0.44), tealMat);
    tealShroud.position.set(0, 0.095, -0.08);
    group.add(tealShroud);

    // Skeleton rear stock
    const stockArm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.065, 0.34), tealMat);
    stockArm.position.set(0, 0.075, -0.42);
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.19, 0.065), mats.titanium);
    butt.position.set(0, 0.01, -0.58);
    group.add(stockArm, butt);

    // Open magnetic front barrel rails (upper + lower carbon cage)
    const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.42), mats.carbon);
    upperRail.position.set(0, 0.125, 0.34);
    const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.045, 0.4), mats.carbon);
    lowerRail.position.set(0, -0.06, 0.34);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.08), mats.titanium);
    nose.position.set(0, 0.03, 0.54);
    group.add(upperRail, lowerRail, nose);

    // Central plasma beam core + 7 glowing cyan accelerator rings
    const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 12), cyanNeon);
    beamCore.rotation.x = Math.PI / 2;
    beamCore.position.set(0, 0.032, 0.32);
    group.add(beamCore);

    const coilGroup = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.009, 8, 20), cyanNeon);
      ring.position.set(0, 0.032, 0.16 + i * 0.052);
      coilGroup.add(ring);
    }
    group.add(coilGroup);
    spinParts.push(coilGroup);

    // Angled teal power magazine + grip
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.16, 0.11), tealMat);
    mag.position.set(0, -0.11, 0.05);
    mag.rotation.x = -0.35;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.18, 0.08), mats.carbon);
    grip.position.set(0, -0.13, -0.2);
    grip.rotation.x = 0.25;
    group.add(mag, grip);

    // Picatinny top strip
    for (let i = 0; i < 8; i++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.016, 0.02), mats.titanium);
      tooth.position.set(0, 0.156, -0.02 + i * 0.045);
      group.add(tooth);
    }

    return group;
  }

  if (weaponId === 'frost_launcher') {
    // === CRYO FROST EMITTER (image_cfba3fc5.png) ===
    const iceTeal = new THREE.MeshStandardMaterial({
      color: 0x628f9a,
      roughness: 0.34,
      metalness: 0.58,
    });
    const cryoNeon = new THREE.MeshStandardMaterial({
      color: new THREE.Color(overrideColor || '#38BDF8'),
      emissive: new THREE.Color(overrideColor || '#00E5FF'),
      emissiveIntensity: 1.9,
      roughness: 0.12,
    });

    // Rounded rear chamber dome
    const rearCap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14), iceTeal);
    rearCap.scale.set(0.86, 0.92, 1.15);
    rearCap.position.set(0, 0.04, -0.16);
    group.add(rearCap);

    // Pressurized glowing cryo tank canister
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.22, 18), mats.glass);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.04, 0.14);
    group.add(tank);

    const crystalCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), cryoNeon);
    crystalCore.position.set(0, 0.04, 0.14);
    group.add(crystalCore);
    spinParts.push(crystalCore);

    // Serrated white ceramic upper & lower jaws
    const jawGeo = makeBevelShape(
      [[-0.14, 0.02], [0.16, 0.02], [0.12, 0.09], [0.02, 0.08], [-0.08, 0.11]],
      0.095,
      0.014,
    );
    const topJaw = new THREE.Mesh(jawGeo, mats.ceramic);
    topJaw.rotation.y = -Math.PI / 2;
    topJaw.position.set(0, 0.145, 0.18);
    const botJaw = topJaw.clone();
    botJaw.rotation.x = Math.PI;
    botJaw.position.set(0, -0.065, 0.18);
    group.add(topJaw, botJaw);

    // Chrome emitter nozzle
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.066, 0.12, 16), mats.chrome);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.04, 0.34);
    group.add(nozzle);

    // Curved ergonomic grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.22, 0.09), iceTeal);
    grip.position.set(0, -0.14, -0.14);
    grip.rotation.x = 0.28;
    const gripInlay = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.15, 0.04), mats.ceramic);
    gripInlay.position.set(0, -0.14, -0.16);
    gripInlay.rotation.x = 0.28;
    group.add(grip, gripInlay);

    return group;
  }

  if (weaponId === 'shadow_pulse') {
    // === UMBRA SHADOW PULSE SMG (image_83ad1f78.png) ===
    const blueGlow = new THREE.MeshStandardMaterial({
      color: new THREE.Color(overrideColor || '#2563EB'),
      emissive: new THREE.Color(overrideColor || '#3B82F6'),
      emissiveIntensity: 2.2,
    });

    const chassis = new THREE.Mesh(
      makeBevelShape(
        [[-0.28, -0.06], [-0.28, 0.09], [0.22, 0.11], [0.28, 0.04], [0.22, -0.06]],
        0.105,
        0.012,
      ),
      mats.carbon,
    );
    chassis.rotation.y = -Math.PI / 2;
    chassis.position.set(0, 0.02, 0.02);
    group.add(chassis);

    const stripGeo = new THREE.BoxGeometry(0.116, 0.018, 0.42);
    const strip = new THREE.Mesh(stripGeo, blueGlow);
    strip.position.set(0, 0.035, 0.02);
    group.add(strip);

    // Compact chrome barrel
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.16, 14), mats.titanium);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, 0.36);
    group.add(barrel);

    // Holographic blue box optic
    const scope = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.22), mats.carbon);
    scope.position.set(0, 0.18, -0.04);
    const holoScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.052), mats.holo);
    holoScreen.position.set(0.048, 0.18, -0.04);
    holoScreen.rotation.y = Math.PI / 2;
    const holoScreenL = holoScreen.clone();
    holoScreenL.position.x = -0.048;
    holoScreenL.rotation.y = -Math.PI / 2;
    group.add(scope, holoScreen, holoScreenL);

    // Foregrip + main grip
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.19, 0.08), mats.carbon);
    fore.position.set(0, -0.11, 0.14);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.19, 0.085), mats.carbon);
    grip.position.set(0, -0.12, -0.16);
    grip.rotation.x = 0.26;
    group.add(fore, grip);

    // Curved energy bead belt cable under grip
    const beadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.2, -0.16),
      new THREE.Vector3(0, -0.22, -0.28),
      new THREE.Vector3(0, -0.04, -0.32),
    ]);
    const belt = new THREE.Mesh(new THREE.TubeGeometry(beadCurve, 14, 0.014, 8, false), mats.chrome);
    group.add(belt);

    return group;
  }

  if (weaponId === 'plasma_tool') {
    // === HELIOS SOLAR CLAW (image_dd0c4da7.png) ===
    const orangeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(overrideColor || '#F97316'),
      roughness: 0.26,
      metalness: 0.28,
      envMapIntensity: 1.3,
    });
    const neonProng = new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.52), orangeMat);
    body.position.set(0, 0, 0.05);
    group.add(body);

    // Blue solar wing panel angled above receiver
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.014, 0.28), mats.solar);
    panel.position.set(0, 0.125, -0.02);
    panel.rotation.x = -0.22;
    group.add(panel);

    // Glowing plasma vial inside frame
    const vial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2 }),
    );
    vial.rotation.x = Math.PI / 2;
    vial.position.set(0, 0.02, 0.16);
    group.add(vial);

    // Twin iridescent clamp prongs
    const clawL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, 0.2), neonProng);
    clawL.position.set(-0.075, 0, 0.38);
    clawL.rotation.y = 0.22;
    const clawR = clawL.clone();
    clawR.position.x = 0.075;
    clawR.rotation.y = -0.22;
    group.add(clawL, clawR);

    // Coolant hose
    const hose = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.06, 0.08, -0.18),
          new THREE.Vector3(0.1, 0.15, 0.02),
          new THREE.Vector3(0.06, 0.04, 0.26),
        ]),
        12,
        0.012,
        8,
        false,
      ),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
    );
    group.add(hose);

    return group;
  }

  if (weaponId === 'orb_launcher') {
    // === SHARD CRYSTAL RAIL (image_dcfa59c8.png) ===
    const cyanCrystal = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    });

    const gripFrame = new THREE.Mesh(
      makeBevelShape(
        [[-0.36, -0.09], [-0.22, 0.08], [0.16, 0.14], [0.22, -0.08]],
        0.11,
        0.015,
      ),
      mats.copper,
    );
    gripFrame.rotation.y = -Math.PI / 2;
    group.add(gripFrame);

    // Open twin copper barrel prongs
    const topProng = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.38), mats.copper);
    topProng.position.set(0, 0.115, 0.3);
    topProng.rotation.x = -0.08;
    const botProng = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.38), mats.copper);
    botProng.position.set(0, -0.085, 0.3);
    botProng.rotation.x = 0.08;
    group.add(topProng, botProng);

    // Crystal spikes at tips
    const spikeTop = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), cyanCrystal);
    spikeTop.rotation.x = Math.PI / 2;
    spikeTop.position.set(0, 0.125, 0.52);
    const spikeBot = spikeTop.clone();
    spikeBot.position.y = -0.095;
    group.add(spikeTop, spikeBot);

    // 3 floating glowing energy orbs suspended inside rail cavity
    const orbGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), cyanCrystal);
      orb.position.set(0, 0.015, 0.18 + i * 0.11);
      orbGroup.add(orb);
    }
    group.add(orbGroup);
    spinParts.push(orbGroup);

    return group;
  }

  // === HYPER VECTOR PISTOL (default / rapid_blaster, image_1aed6f9d.png) ===
  const orangeShell = new THREE.MeshStandardMaterial({
    color: new THREE.Color(overrideColor || '#EA580C'),
    roughness: 0.2,
    metalness: 0.68,
    envMapIntensity: 1.4,
  });
  const cobaltMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.28,
    metalness: 0.6,
  });
  const coreTeal = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.9,
    roughness: 0.15,
  });

  const topJaw = new THREE.Mesh(
    makeBevelShape([[-0.18, 0.01], [0.22, 0.01], [0.06, 0.095], [-0.14, 0.08]], 0.11, 0.012),
    orangeShell,
  );
  topJaw.rotation.y = -Math.PI / 2;
  topJaw.position.set(0, 0.1, 0.14);
  const botJaw = topJaw.clone();
  botJaw.rotation.x = Math.PI;
  botJaw.position.set(0, -0.04, 0.14);
  group.add(topJaw, botJaw);

  // Translucent blue plasma cylinder drum
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.22, 16), coreTeal);
  drum.rotation.x = Math.PI / 2;
  drum.position.set(0, 0.03, 0.14);
  group.add(drum);
  spinParts.push(drum);

  // Cobalt trim cap
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.05, 0.16), cobaltMat);
  cap.position.set(0, 0.12, -0.08);
  group.add(cap);

  // Central spherical teal orb core hub
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 16), coreTeal);
  hub.position.set(0, 0.03, -0.05);
  group.add(hub);

  // Angular silver grip guard & handle
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.22, 0.092), mats.titanium);
  grip.position.set(0, -0.14, -0.16);
  grip.rotation.x = 0.28;
  group.add(grip);

  return group;
}

/**
 * Builds the non-explosive Resonant Orb Gadget (image_40124b01.png) for display/props.
 */
export function buildOrbGadget(): THREE.Group {
  const g = new THREE.Group();
  const purple = new THREE.MeshStandardMaterial({
    color: 0x7e22ce,
    metalness: 0.62,
    roughness: 0.22,
    envMapIntensity: 1.4,
  });
  const silver = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.18 });
  const cyan = new THREE.MeshStandardMaterial({
    color: 0x22f3ff,
    emissive: 0x22f3ff,
    emissiveIntensity: 2.1,
  });

  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 20), purple);
  const rib = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.022, 10, 28), silver);
  const rib2 = rib.clone();
  rib2.rotation.y = Math.PI / 2;
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 10, 24), cyan);
  g.add(shell, rib, rib2, glowRing);
  g.userData.spinParts = [glowRing];
  return g;
}

/**
 * Builds a unique sculpted 3D mesh for ANY of the 30 assets in WEAPON_ASSET_LIBRARY
 * (15 primary weapons, 10 energy pistols, 5 non-explosive gameplay gadgets).
 * Uses calibrated MeshStandardMaterial only for crisp, lag-free rendering and real GLB export.
 */
export function buildCatalogAssetMesh(spec: WeaponAssetSpec, overrideColor?: string): THREE.Group {
  if (spec.silhouette === 'flagship' && spec.heroWeaponId) {
    return buildWeaponMesh(spec.heroWeaponId, overrideColor);
  }

  if (spec.silhouette === 'orb_gadget') {
    return buildOrbGadget();
  }

  const pbr = getPbrLibrary();
  const [bodyHex = '#1F2937', secHex = '#475569', accentHex = '#22D3EE', hiHex = '#E2E8F0'] =
    spec.colorPalette;
  const effectiveAccent = spec.heroWeaponId && overrideColor ? overrideColor : accentHex;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bodyHex),
    map: pbr.carbonAlbedo,
    bumpMap: pbr.carbonBump,
    bumpScale: 0.014,
    roughness: 0.36,
    metalness: 0.44,
    envMapIntensity: 1.3,
  });
  const secMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(secHex),
    map: pbr.titaniumAlbedo,
    bumpMap: pbr.titaniumBump,
    bumpScale: 0.011,
    roughness: 0.25,
    metalness: 0.84,
    envMapIntensity: 1.38,
  });
  const hiMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hiHex),
    roughness: 0.16,
    metalness: 0.9,
    envMapIntensity: 1.42,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(effectiveAccent),
    emissive: new THREE.Color(effectiveAccent),
    emissiveIntensity: 2.25,
    roughness: 0.1,
    metalness: 0.08,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(effectiveAccent),
    transparent: true,
    opacity: 0.38,
    roughness: 0.08,
    metalness: 0.28,
    envMapIntensity: 1.45,
  });

  const group = new THREE.Group();
  const spinParts: THREE.Object3D[] = [];
  group.userData.spinParts = spinParts;

  switch (spec.silhouette) {
    case 'bullpup_rail': {
      // Compact ceramic bullpup with rear battery magwell & elevated carry rail
      const hull = new THREE.Mesh(
        makeBevelShape(
          [[-0.46, -0.07], [-0.46, 0.12], [0.16, 0.14], [0.36, 0.08], [0.36, -0.08], [-0.14, -0.08], [-0.22, -0.22], [-0.36, -0.22]],
          0.115,
          0.014,
        ),
        bodyMat,
      );
      hull.rotation.y = -Math.PI / 2;
      hull.position.set(0, 0.02, -0.04);
      group.add(hull);

      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.045, 0.44), secMat);
      bridge.position.set(0, 0.19, 0.02);
      const strutF = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.09, 0.055), secMat);
      strutF.position.set(0, 0.14, 0.2);
      const strutR = strutF.clone();
      strutR.position.z = -0.16;
      group.add(bridge, strutF, strutR);

      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.028, 0.36), glowMat);
      railL.position.set(-0.076, 0.04, 0.18);
      const railR = railL.clone();
      railR.position.x = 0.076;
      group.add(railL, railR);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.32, 16), hiMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.03, 0.38);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.01, 8, 20), glowMat);
      ring.position.set(0, 0.03, 0.53);
      group.add(barrel, ring);

      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.18, 0.085), secMat);
      grip.position.set(0, -0.12, 0.02);
      grip.rotation.x = 0.22;
      const rearCell = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.16, 12), glowMat);
      rearCell.position.set(0, -0.1, -0.28);
      group.add(grip, rearCell);
      spinParts.push(rearCell);
      break;
    }

    case 'twin_scatter': {
      // Wide dual-bore close-quarters scatter blaster with side pressure vials
      const receiver = new THREE.Mesh(
        makeBevelShape(
          [[-0.36, -0.07], [-0.34, 0.12], [0.22, 0.14], [0.3, 0.04], [0.26, -0.08]],
          0.18,
          0.016,
        ),
        bodyMat,
      );
      receiver.rotation.y = -Math.PI / 2;
      group.add(receiver);

      for (const sx of [-0.068, 0.068]) {
        const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.36, 16), secMat);
        bore.rotation.x = Math.PI / 2;
        bore.position.set(sx, 0.03, 0.36);
        const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.058, 0.075, 8), hiMat);
        brake.rotation.x = Math.PI / 2;
        brake.position.set(sx, 0.03, 0.54);
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.38, 12), glowMat);
        core.rotation.x = Math.PI / 2;
        core.position.set(sx, 0.03, 0.38);
        group.add(bore, brake, core);
      }

      const vialL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 12), glowMat);
      vialL.rotation.x = Math.PI / 2;
      vialL.position.set(-0.125, -0.01, 0.05);
      const vialR = vialL.clone();
      vialR.position.x = 0.125;
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.22), secMat);
      pump.position.set(0, -0.095, 0.22);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.2, 0.09), secMat);
      grip.position.set(0, -0.14, -0.2);
      grip.rotation.x = 0.28;
      group.add(vialL, vialR, pump, grip);
      break;
    }

    case 'long_lance': {
      // Sleek elongated split-rail marksman rifle with elevated glass optic tower
      const frame = new THREE.Mesh(
        makeBevelShape(
          [[-0.56, -0.05], [-0.54, 0.09], [0.22, 0.11], [0.24, -0.06]],
          0.09,
          0.012,
        ),
        bodyMat,
      );
      frame.rotation.y = -Math.PI / 2;
      frame.position.set(0, 0.02, -0.1);
      group.add(frame);

      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.028, 0.62), secMat);
      railTop.position.set(0, 0.085, 0.36);
      const railBot = railTop.clone();
      railBot.position.y = -0.025;
      const energyBeam = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.6), glowMat);
      energyBeam.position.set(0, 0.03, 0.36);
      group.add(railTop, railBot, energyBeam);

      for (let i = 0; i < 4; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.065, 0.02), hiMat);
        fin.position.set(0, 0.03, 0.2 + i * 0.14);
        group.add(fin);
      }

      const scopeStalk = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.16), secMat);
      scopeStalk.position.set(0, 0.15, -0.06);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.28, 16), secMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.22, -0.04);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.036, 16), glassMat);
      lens.position.set(0, 0.22, 0.102);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.19, 0.08), bodyMat);
      grip.position.set(0, -0.12, -0.2);
      grip.rotation.x = 0.25;
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), glowMat);
      tip.position.set(0, 0.03, 0.68);
      group.add(scopeStalk, scope, lens, grip, tip);
      spinParts.push(tip);
      break;
    }

    case 'arc_carbine': {
      // Ergonomic assault carbine with exposed spinning containment drum coil
      const body = new THREE.Mesh(
        makeBevelShape(
          [[-0.4, -0.06], [-0.38, 0.1], [0.22, 0.12], [0.28, 0.02], [0.2, -0.07]],
          0.11,
          0.014,
        ),
        bodyMat,
      );
      body.rotation.y = -Math.PI / 2;
      group.add(body);

      const coreWrap = new THREE.Group();
      coreWrap.position.set(0, 0.03, 0.26);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 12), glowMat);
      inner.rotation.x = Math.PI / 2;
      const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.22, 8, 1, true), secMat);
      cage.rotation.x = Math.PI / 2;
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.01, 8, 20), glowMat);
      ringA.position.z = -0.08;
      const ringB = ringA.clone();
      ringB.position.z = 0.08;
      coreWrap.add(inner, cage, ringA, ringB);
      group.add(coreWrap);
      spinParts.push(coreWrap);

      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, 0.16, 12), hiMat);
      shroud.rotation.x = Math.PI / 2;
      shroud.position.set(0, 0.03, 0.44);
      const fore = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.15, 0.07), secMat);
      fore.position.set(0, -0.1, 0.18);
      fore.rotation.x = -0.22;
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.18, 0.082), secMat);
      grip.position.set(0, -0.12, -0.18);
      grip.rotation.x = 0.28;
      const sight = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.058, 0.12), glassMat);
      sight.position.set(0, 0.16, -0.02);
      group.add(shroud, fore, grip, sight);
      break;
    }

    case 'heavy_drum': {
      // Heavy suppression cannon with rotating underslung battery drum & tri-barrel shroud
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.68), bodyMat);
      chassis.position.set(0, 0.04, -0.02);
      const carry = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.045, 0.34), secMat);
      carry.position.set(0, 0.2, 0.02);
      const postF = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.05), secMat);
      postF.position.set(0, 0.15, 0.16);
      const postR = postF.clone();
      postR.position.z = -0.12;
      group.add(chassis, carry, postF, postR);

      const drum = new THREE.Group();
      drum.position.set(0, -0.12, 0.08);
      const drumShell = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 16), secMat);
      drumShell.rotation.z = Math.PI / 2;
      const drumGlow = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.014, 8, 20), glowMat);
      drumGlow.rotation.y = Math.PI / 2;
      drum.add(drumShell, drumGlow);
      group.add(drum);
      spinParts.push(drum);

      const barrelGroup = new THREE.Group();
      barrelGroup.position.set(0, 0.04, 0.42);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.38, 10), hiMat);
        b.rotation.x = Math.PI / 2;
        b.position.set(Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0);
        barrelGroup.add(b);
      }
      const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.092, 0.18, 12), bodyMat);
      jacket.rotation.x = Math.PI / 2;
      jacket.position.z = -0.06;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.011, 8, 20), glowMat);
      ring.position.z = 0.19;
      barrelGroup.add(jacket, ring);
      group.add(barrelGroup);
      spinParts.push(barrelGroup);

      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.2, 0.095), secMat);
      grip.position.set(0, -0.12, -0.26);
      grip.rotation.x = 0.25;
      group.add(grip);
      break;
    }

    case 'prism_rifle': {
      // Sleek open-top skeleton beam rifle with 3 floating spinning crystal prisms
      const base = new THREE.Mesh(
        makeBevelShape(
          [[-0.48, -0.06], [-0.46, 0.06], [0.22, 0.08], [0.36, 0.02], [0.28, -0.06]],
          0.095,
          0.014,
        ),
        bodyMat,
      );
      base.rotation.y = -Math.PI / 2;
      base.position.set(0, -0.01, -0.04);
      group.add(base);

      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.06, 0.44), secMat);
      wingL.position.set(-0.08, 0.09, 0.18);
      wingL.rotation.z = 0.35;
      const wingR = wingL.clone();
      wingR.position.x = 0.08;
      wingR.rotation.z = -0.35;
      group.add(wingL, wingR);

      const prismGroup = new THREE.Group();
      prismGroup.position.set(0, 0.095, 0.14);
      for (let i = 0; i < 3; i++) {
        const p = new THREE.Mesh(new THREE.OctahedronGeometry(0.052 - i * 0.008, 0), glowMat);
        p.position.z = -0.14 + i * 0.16;
        prismGroup.add(p);
      }
      group.add(prismGroup);
      spinParts.push(prismGroup);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 6), hiMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(0, 0.02, 0.5);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.08), secMat);
      grip.position.set(0, -0.13, -0.18);
      grip.rotation.x = 0.26;
      group.add(tip, grip);
      break;
    }

    case 'pulse_pistol': {
      // Compact angular energy sidearm with illuminated side voltage fins
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.44), bodyMat);
      slide.position.set(0, 0.06, 0.08);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.022, 0.38), glowMat);
      strip.position.set(0, 0.07, 0.08);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.14, 12), hiMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.06, 0.34);
      const finL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.08, 0.2), secMat);
      finL.position.set(-0.072, 0.06, 0.16);
      finL.rotation.y = 0.12;
      const finR = finL.clone();
      finR.position.x = 0.072;
      finR.rotation.y = -0.12;
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.23, 0.095), bodyMat);
      grip.position.set(0, -0.1, -0.09);
      grip.rotation.x = 0.3;
      const cell = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.04, 0.11), glowMat);
      cell.position.set(0, -0.22, -0.13);
      cell.rotation.x = 0.3;
      group.add(slide, strip, barrel, finL, finR, grip, cell);
      break;
    }

    case 'arc_revolver': {
      // Heavy revolver with hexagonal spinning plasma cylinder drum
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.15, 0.36), bodyMat);
      frame.position.set(0, 0.06, 0.02);
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.095, 0.34), hiMat);
      barrel.position.set(0, 0.09, 0.32);
      const under = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.28, 10), secMat);
      under.rotation.x = Math.PI / 2;
      under.position.set(0, 0.025, 0.28);

      const cylinder = new THREE.Group();
      cylinder.position.set(0, 0.04, 0.05);
      const coreDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.14, 6), secMat);
      coreDrum.rotation.x = Math.PI / 2;
      const glowBand = new THREE.Mesh(new THREE.CylinderGeometry(0.079, 0.079, 0.045, 6), glowMat);
      glowBand.rotation.x = Math.PI / 2;
      cylinder.add(coreDrum, glowBand);
      spinParts.push(cylinder);

      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.22, 0.095), secMat);
      grip.position.set(0, -0.11, -0.14);
      grip.rotation.x = 0.35;
      group.add(frame, barrel, under, cylinder, grip);
      break;
    }

    case 'burst_smg': {
      // Featherweight machine pistol with forward mag grip and mini reflex frame
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.12, 0.42), bodyMat);
      body.position.set(0, 0.05, 0.06);
      const vents = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.028, 0.26), glowMat);
      vents.position.set(0, 0.065, 0.12);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.18, 12), hiMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.055, 0.34);
      const opticFrame = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, 6, 4), secMat);
      opticFrame.rotation.z = Math.PI / 4;
      opticFrame.position.set(0, 0.155, -0.02);
      const foreMag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.07), secMat);
      foreMag.position.set(0, -0.1, 0.18);
      foreMag.rotation.x = -0.16;
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.2, 0.088), bodyMat);
      grip.position.set(0, -0.1, -0.12);
      grip.rotation.x = 0.26;
      group.add(body, vents, barrel, opticFrame, foreMag, grip);
      break;
    }

    case 'cryo_dart': {
      // Sleek needle-tipped emitter with translucent liquid reservoir barrel
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, 0.32, 14), bodyMat);
      shroud.rotation.x = Math.PI / 2;
      shroud.position.set(0, 0.05, 0.02);
      const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.24, 14), glassMat);
      vial.rotation.x = Math.PI / 2;
      vial.position.set(0, 0.05, 0.2);
      const fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 12), glowMat);
      fluid.rotation.x = Math.PI / 2;
      fluid.position.set(0, 0.05, 0.2);
      const needle = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.22, 10), hiMat);
      needle.rotation.x = Math.PI / 2;
      needle.position.set(0, 0.05, 0.42);
      const finTop = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.06, 0.28), glowMat);
      finTop.position.set(0, 0.12, 0.08);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.21, 0.088), secMat);
      grip.position.set(0, -0.1, -0.11);
      grip.rotation.x = 0.28;
      group.add(shroud, vial, fluid, needle, finTop, grip);
      break;
    }

    case 'shield_beacon': {
      // Deployable hexagonal holo shield projector tripod + floating barrier ring
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.08, 6), bodyMat);
      base.position.y = -0.16;
      const corePillar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.28, 6), secMat);
      corePillar.position.y = 0.0;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat);
      crystal.position.y = 0.22;
      const shieldRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 8, 24), glowMat);
      shieldRing.rotation.x = Math.PI / 2;
      shieldRing.position.y = 0.16;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        glassMat,
      );
      dome.position.y = 0.08;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.2), hiMat);
        leg.position.set(Math.cos(a) * 0.22, -0.18, Math.sin(a) * 0.22);
        leg.rotation.y = -a + Math.PI / 2;
        group.add(leg);
      }
      group.add(base, corePillar, crystal, shieldRing, dome);
      spinParts.push(crystal, shieldRing);
      break;
    }

    case 'tether_disc': {
      // Low-profile gyroscopic slowing utility disc with 3 stabilizer blades
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.08, 18), bodyMat);
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.04, 12), secMat);
      topCap.position.y = 0.06;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 8, 28), glowMat);
      ring.rotation.x = Math.PI / 2;
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.014, 8, 20), glowMat);
      innerRing.rotation.x = Math.PI / 2;
      innerRing.position.y = 0.085;
      const blades = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.18), hiMat);
        b.position.set(Math.cos(a) * 0.27, 0.01, Math.sin(a) * 0.27);
        b.rotation.y = -a;
        blades.add(b);
      }
      group.add(disc, topCap, ring, innerRing, blades);
      spinParts.push(blades, innerRing);
      break;
    }

    case 'sonar_node': {
      // Recon radar puck with tilting rotating parabolic amber dish
      const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.1, 8), bodyMat);
      puck.position.y = -0.14;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.22, 10), secMat);
      mast.position.y = 0.0;
      const dishWrap = new THREE.Group();
      dishWrap.position.y = 0.14;
      const dish = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.12, 14, 1, true), secMat);
      dish.rotation.x = -Math.PI * 0.65;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.016, 8, 24), glowMat);
      rim.rotation.x = Math.PI * 0.35;
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), glowMat);
      beacon.position.set(0, 0.06, 0.08);
      dishWrap.add(dish, rim, beacon);
      group.add(puck, mast, dishWrap);
      spinParts.push(dishWrap);
      break;
    }

    case 'repair_drone': {
      // Hovering ceramic-white medical drone with twin spinning emerald thrusters
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 16), bodyMat);
      shell.scale.set(1.18, 0.84, 1.08);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), glowMat);
      lens.position.set(0, -0.02, 0.175);
      const crossBand = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.014, 8, 24), glowMat);
      crossBand.rotation.x = Math.PI / 2;
      group.add(shell, lens, crossBand);

      for (const sx of [-0.28, 0.28]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, 0.05), hiMat);
        arm.position.set(sx * 0.72, 0.04, 0);
        const pod = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.02, 8, 18), secMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(sx, 0.04, 0);
        const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.016, 6), glowMat);
        rotor.position.set(sx, 0.04, 0);
        group.add(arm, pod, rotor);
        spinParts.push(rotor);
      }
      break;
    }
  }

  return group;
}

/**
 * Builds a sleek futuristic sculpted carbon-titanium Tactical Plasma Blade (Slot 3 knife)
 * facing +Z along the blade axis for crisp first-person slash animations.
 */
export function buildKnifeMesh(accentHex = '#22D3EE'): THREE.Group {
  const pbr = getPbrLibrary();
  const group = new THREE.Group();
  const spinParts: THREE.Object3D[] = [];
  group.userData.spinParts = spinParts;

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161c26,
    map: pbr.carbonAlbedo,
    bumpMap: pbr.carbonBump,
    bumpScale: 0.014,
    roughness: 0.44,
    metalness: 0.42,
    envMapIntensity: 1.25,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x8a99ad,
    map: pbr.titaniumAlbedo,
    bumpMap: pbr.titaniumBump,
    bumpScale: 0.01,
    roughness: 0.22,
    metalness: 0.92,
    envMapIntensity: 1.4,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 2.5,
    roughness: 0.1,
    metalness: 0.1,
  });

  // Sculpted ergonomic grip handle
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.072, 0.24), carbonMat);
  handle.position.set(0, 0, -0.14);
  group.add(handle);

  // Subtle metallic grip ridges
  for (let i = 0; i < 4; i++) {
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.076, 0.016), titaniumMat);
    ridge.position.set(0, 0, -0.06 - i * 0.048);
    group.add(ridge);
  }

  // Spinning karambit-inspired energy pommel ring
  const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 8, 20), edgeMat);
  pommel.position.set(0, -0.01, -0.295);
  pommel.rotation.y = Math.PI / 2;
  group.add(pommel);
  spinParts.push(pommel);

  // Angled titanium cross-guard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.125, 0.036), titaniumMat);
  guard.position.set(0, 0.015, -0.012);
  guard.rotation.x = 0.2;
  group.add(guard);

  // Tanto-styled sculpted matte-carbon blade spine
  const spine = new THREE.Mesh(
    makeBevelShape(
      [
        [0, 0.045],
        [0.44, 0.042],
        [0.56, 0.0],
        [0.4, -0.032],
        [0, -0.025],
      ],
      0.022,
      0.005,
    ),
    titaniumMat,
  );
  spine.rotation.y = -Math.PI / 2;
  spine.position.set(0, 0.018, 0.26);
  group.add(spine);

  // Glowing neon plasma cutting edge
  const plasmaEdge = new THREE.Mesh(
    makeBevelShape(
      [
        [0.02, -0.018],
        [0.41, -0.028],
        [0.585, 0.0],
        [0.45, 0.015],
        [0.02, 0.0],
      ],
      0.01,
      0.003,
    ),
    edgeMat,
  );
  plasmaEdge.rotation.y = -Math.PI / 2;
  plasmaEdge.position.set(0, -0.008, 0.28);
  group.add(plasmaEdge);

  // Glowing energy core strip inset along upper blade fuller
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, 0.34), edgeMat);
  fuller.position.set(0, 0.032, 0.2);
  group.add(fuller);

  return group;
}

/**
 * Builds sculpted, high-detail stylized 3D Hero Models inspired directly by the user's
 * 15 attached reference artworks — using LatheGeometry torsos, beveled ExtrudeGeometry armor,
 * TubeGeometry hoses, glass visors, and luminous energy seams.
 */
export function buildHeroModel(
  heroId: HeroId,
  options?: {
    overrideColor?: string;
    overrideSecondary?: string;
    weaponColor?: string;
    teamRing?: TeamId;
    includeShadow?: boolean;
  },
): HeroRig {
  const hero = HERO_MAP[heroId] || HERO_MAP.vex;
  const pbr = getPbrLibrary();
  const isHeavy = hero.build === 'heavy';
  const isSleek = hero.build === 'sleek';
  const isAgile = hero.build === 'agile';

  // Exact hero reference color identity overrides
  let armorHex = options?.overrideColor || hero.color;
  let suitHex = options?.overrideSecondary || hero.secondaryColor;
  let visorHex = hero.accentColor;

  if (!options?.overrideColor) {
    if (heroId === 'vex') {
      armorHex = '#38465A';
      suitHex = '#111827';
      visorHex = '#00E5FF';
    } else if (heroId === 'titan') {
      armorHex = '#6E7864';
      suitHex = '#1E2428';
      visorHex = '#4ADE80';
    } else if (heroId === 'shade') {
      armorHex = '#C084FC';
      suitHex = '#1E142D';
      visorHex = '#E879F9';
    } else if (heroId === 'nova') {
      armorHex = '#F97316';
      suitHex = '#E2E8F0';
      visorHex = '#34D399';
    } else if (heroId === 'orbit') {
      armorHex = '#EDF2F7';
      suitHex = '#1E293B';
      visorHex = '#2DD4BF';
    } else if (heroId === 'blitz') {
      armorHex = '#3B82F6';
      suitHex = '#E5E7EB';
      visorHex = '#FACC15';
    } else if (heroId === 'frost') {
      armorHex = '#67E8F9';
      suitHex = '#1E293B';
      visorHex = '#A5F3FC';
    } else if (heroId === 'spark') {
      armorHex = '#EC4899';
      suitHex = '#1F1630';
      visorHex = '#F9A8D4';
    }
  }

  const armorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(armorHex),
    bumpMap: heroId === 'titan' ? pbr.weatheredBump : pbr.titaniumBump,
    bumpScale: heroId === 'titan' ? 0.025 : 0.008,
    roughness: heroId === 'titan' ? 0.5 : 0.24,
    metalness: heroId === 'orbit' || heroId === 'nova' ? 0.28 : 0.68,
    envMapIntensity: heroId === 'titan' ? 1.05 : 1.38,
  });

  const suitMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(suitHex),
    map: pbr.carbonAlbedo,
    bumpMap: pbr.carbonBump,
    bumpScale: 0.014,
    roughness: 0.68,
    metalness: 0.22,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: heroId === 'blitz' ? 0xfacc15 : heroId === 'orbit' ? 0x14b8a6 : 0xe2e8f0,
    roughness: 0.26,
    metalness: 0.78,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(visorHex),
    emissive: new THREE.Color(visorHex),
    emissiveIntensity: 2.0,
    roughness: 0.12,
    metalness: 0.1,
  });

  const scaleBody = isHeavy ? 1.12 : isSleek ? 0.96 : 1.0;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Soft contact shadow (shared geometry)
  if (options?.includeShadow !== false) {
    const shadow = new THREE.Mesh(
      _sharedShadowGeo,
      new THREE.MeshBasicMaterial({
        map: getShadowTex(),
        transparent: true,
        depthWrite: false,
        opacity: 0.58,
      }),
    );
    shadow.scale.setScalar(scaleBody);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);
  }

  if (options?.teamRing) {
    const ring = new THREE.Mesh(
      _sharedTeamRingGeo,
      options.teamRing === 'blue' ? _sharedTeamMatBlue : _sharedTeamMatRed,
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);
  }

  // === SCULPTED ATHLETIC LEGS (Lathe + Beveled Greaves) ===
  const hipY = 0.92;
  const makeLeg = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * (isHeavy ? 0.22 : 0.175), hipY, 0);

    const thigh = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.068 * scaleBody, -0.44),
          new THREE.Vector2(0.095 * scaleBody, -0.22),
          new THREE.Vector2(0.115 * scaleBody, 0),
        ],
        14,
      ),
      suitMat,
    );
    thigh.castShadow = true;
    g.add(thigh);

    // Sculpted thigh armor plate
    const thighPlate = new THREE.Mesh(
      makeBevelShape([[-0.06, -0.16], [0.06, -0.16], [0.075, 0.14], [-0.075, 0.14]], 0.055, 0.015),
      armorMat,
    );
    thighPlate.position.set(side * 0.04, -0.2, 0.06);
    g.add(thighPlate);

    // Glowing side energy seam on thigh
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.24, 0.035), glowMat);
    seam.position.set(side * 0.095 * scaleBody, -0.2, 0.045);
    g.add(seam);

    // Knee cap
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.088 * scaleBody, 12, 10), trimMat);
    knee.scale.set(0.95, 1.0, 0.78);
    knee.position.set(0, -0.44, 0.065);
    g.add(knee);

    // Tapered calf greave
    const shin = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.064 * scaleBody, -0.84),
          new THREE.Vector2(0.098 * scaleBody, -0.58),
          new THREE.Vector2(0.084 * scaleBody, -0.44),
        ],
        14,
      ),
      armorMat,
    );
    shin.castShadow = true;
    g.add(shin);

    // Futuristic sneaker / heavy armored boot
    const boot = new THREE.Mesh(
      makeBevelShape([[-0.07, -0.05], [0.16, -0.05], [0.19, 0.01], [0.08, 0.08], [-0.07, 0.07]], 0.125 * scaleBody, 0.015),
      heroId === 'blitz' ? trimMat : armorMat,
    );
    boot.rotation.y = Math.PI / 2;
    boot.position.set(0, -0.85, 0.055);
    g.add(boot);

    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // === SCULPTED WAIST & TORSO (Lathe hourglass/athletic V-taper) ===
  const pelvis = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.16 * scaleBody, 0),
        new THREE.Vector2(0.24 * scaleBody, 0.14),
        new THREE.Vector2(0.21 * scaleBody, 0.25),
      ],
      16,
    ),
    suitMat,
  );
  pelvis.scale.set(1.05, 1, 0.72);
  pelvis.position.y = hipY - 0.04;
  body.add(pelvis);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.22 * scaleBody, 0.032, 8, 22), trimMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.04, 0.72, 1);
  belt.position.y = hipY + 0.15;
  body.add(belt);

  const chestY = hipY + 0.24;
  const torsoBase = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.175 * scaleBody, 0),
        new THREE.Vector2(0.22 * scaleBody, 0.22),
        new THREE.Vector2(0.305 * scaleBody, 0.46),
        new THREE.Vector2(0.265 * scaleBody, 0.6),
      ],
      18,
    ),
    suitMat,
  );
  torsoBase.scale.set(1.08, 1, 0.72);
  torsoBase.position.y = chestY;
  torsoBase.castShadow = true;
  body.add(torsoBase);

  // Beveled chest breastplate
  const breastplate = new THREE.Mesh(
    makeBevelShape(
      [
        [-0.22 * scaleBody, 0.14],
        [0.22 * scaleBody, 0.14],
        [0.27 * scaleBody, -0.06],
        [0.14 * scaleBody, -0.18],
        [-0.14 * scaleBody, -0.18],
        [-0.27 * scaleBody, -0.06],
      ],
      0.16,
      0.025,
    ),
    armorMat,
  );
  breastplate.position.set(0, chestY + 0.41, 0.125);
  breastplate.castShadow = true;
  body.add(breastplate);

  // Glowing chest energy core
  const core = new THREE.Mesh(
    isSleek || heroId === 'frost'
      ? new THREE.OctahedronGeometry(0.088, 0)
      : new THREE.CylinderGeometry(0.085, 0.085, 0.06, 16),
    glowMat,
  );
  if (!(isSleek || heroId === 'frost')) core.rotation.x = Math.PI / 2;
  core.position.set(0, chestY + 0.41, 0.215);
  body.add(core);

  // TITAN massive raised protective collar cowl + shoulder shield fin (image_ffaefcfc.png)
  if (heroId === 'titan') {
    const cowl = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.072, 8, 16, Math.PI * 1.45), armorMat);
    cowl.rotation.x = Math.PI / 2 + 0.2;
    cowl.rotation.z = Math.PI * 0.78;
    cowl.position.set(0, chestY + 0.63, -0.03);
    const shieldPlate = new THREE.Mesh(
      makeBevelShape([[-0.22, -0.18], [0.22, -0.18], [0.16, 0.24], [-0.16, 0.24]], 0.045, 0.012),
      suitMat,
    );
    shieldPlate.position.set(0.36, chestY + 0.34, 0.26);
    shieldPlate.rotation.y = -0.35;
    const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.06), glowMat);
    shieldRim.position.set(0.36, chestY + 0.56, 0.26);
    shieldRim.rotation.y = -0.35;
    body.add(cowl, shieldPlate, shieldRim);
  }

  // FROST crystalline jagged neck collar (image_2a62b60e.png)
  if (heroId === 'frost') {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.16, 8, 1, true), glowMat);
    collar.position.set(0, chestY + 0.66, 0);
    body.add(collar);
  }

  // Dorsal backpack / Hero signature silhouette elements
  const spinParts: THREE.Object3D[] = [];
  if (heroId === 'shade' || heroId === 'spark') {
    // Glowing crystalline swept wing-thrusters with titanium spine vanes (image_316061d9.png)
    const wingGeo = makeBevelShape(
      [[0, 0], [0.62, 0.3], [0.92, -0.06], [0.34, -0.2]],
      0.036,
      0.01,
    );
    const spineGeo = new THREE.BoxGeometry(0.58, 0.045, 0.055);
    const wingL = new THREE.Mesh(wingGeo, glowMat);
    wingL.position.set(-0.56, chestY + 0.42, -0.2);
    wingL.rotation.set(0.18, 0.28, 0.22);
    const spineL = new THREE.Mesh(spineGeo, armorMat);
    spineL.position.set(-0.42, chestY + 0.46, -0.17);
    spineL.rotation.set(0.18, 0.28, 0.36);

    const wingR = wingL.clone();
    wingR.position.x = 0.56;
    wingR.rotation.y = -0.28;
    wingR.rotation.z = -0.22;
    wingR.scale.x = -1;
    const spineR = spineL.clone();
    spineR.position.x = 0.42;
    spineR.rotation.y = -0.28;
    spineR.rotation.z = -0.36;
    body.add(wingL, wingR, spineL, spineR);
  } else if (heroId === 'nova') {
    // Engineer radar pack + twin curved yellow hoses (image_dd0c4da7.png)
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.2), trimMat);
    pack.position.set(0, chestY + 0.36, -0.22);
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.08, 12), trimMat);
    dish.rotation.x = Math.PI * 0.7;
    dish.position.set(0.16, chestY + 0.72, -0.26);
    const hoseMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const hCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14, chestY + 0.5, -0.22),
      new THREE.Vector3(-0.24, chestY + 0.68, -0.02),
      new THREE.Vector3(-0.14, chestY + 0.48, 0.14),
    ]);
    const hCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.14, chestY + 0.5, -0.22),
      new THREE.Vector3(0.24, chestY + 0.68, -0.02),
      new THREE.Vector3(0.14, chestY + 0.48, 0.14),
    ]);
    body.add(
      pack,
      dish,
      new THREE.Mesh(new THREE.TubeGeometry(hCurveL, 14, 0.028, 8, false), hoseMat),
      new THREE.Mesh(new THREE.TubeGeometry(hCurveR, 14, 0.028, 8, false), hoseMat),
    );
  } else {
    // Sleek angled dorsal thruster pack
    const pack = new THREE.Mesh(
      makeBevelShape([[-0.16, -0.2], [0.16, -0.2], [0.2, 0.18], [-0.2, 0.18]], 0.14, 0.02),
      suitMat,
    );
    pack.position.set(0, chestY + 0.36, -0.2);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.04), glowMat);
    strip.position.set(0, chestY + 0.36, -0.28);
    body.add(pack, strip);

    if (heroId === 'vex') {
      // VEX dorsal shoulder fin pack (image_c84fb67a.png)
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.38, 0.14), armorMat);
      fin.position.set(0.16, chestY + 0.62, -0.2);
      fin.rotation.z = -0.18;
      body.add(fin);
    }
  }

  // === SCULPTED HEAD & SIGNATURE HELMET/VISOR ===
  const head = new THREE.Group();
  head.position.set(0, chestY + 0.78, 0.02);
  body.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.16, 12), suitMat);
  neck.position.y = -0.12;
  head.add(neck);

  if (heroId === 'nova') {
    // Large glossy spherical helmet with glowing green X_X visor face (image_dd0c4da7.png)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 18, 14),
      new THREE.MeshStandardMaterial({
        color: 0x0b1622,
        roughness: 0.08,
        metalness: 0.55,
        envMapIntensity: 1.55,
      }),
    );
    dome.castShadow = true;
    head.add(dome);
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.175, 24),
      new THREE.MeshBasicMaterial({ map: pbr.novaFaceTex }),
    );
    face.position.set(0, 0, 0.205);
    head.add(face);
  } else {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(isHeavy ? 0.215 : 0.195, 22, 18),
      armorMat,
    );
    helmet.scale.set(0.92, 1.06, 1.08);
    helmet.castShadow = true;
    head.add(helmet);

    // Sculpted glowing visor silhouette
    const visorGeo =
      heroId === 'vex'
        ? makeBevelShape([[-0.14, 0.05], [0.14, 0.05], [0.06, -0.09], [-0.06, -0.09]], 0.06, 0.01)
        : new THREE.SphereGeometry(0.17, 18, 12, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.32, Math.PI * 0.36);
    const visor = new THREE.Mesh(visorGeo, glowMat);
    if (heroId === 'vex') {
      visor.position.set(0, 0.01, 0.175);
    } else {
      visor.rotation.y = Math.PI / 2;
      visor.position.set(0, 0.02, 0.055);
    }
    head.add(visor);

    if (isAgile || heroId === 'vex' || heroId === 'orbit') {
      const crest = new THREE.Mesh(
        makeBevelShape([[-0.03, 0], [0.03, 0], [0.018, 0.12], [-0.018, 0.12]], 0.26, 0.008),
        trimMat,
      );
      crest.position.set(0, 0.18, -0.02);
      head.add(crest);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.19, 6), glowMat);
      ant.position.set(-0.18, 0.16, -0.04);
      ant.rotation.z = 0.12;
      head.add(ant);
    }
  }

  // === ARTICULATED ARMS & PAULDRONS ===
  const shoulderY = chestY + 0.5;
  const makeArm = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * (0.315 * scaleBody), shoulderY, 0);

    // Sculpted beveled pauldron
    const pauldron = new THREE.Mesh(
      makeBevelShape(
        [[-0.12 * scaleBody, -0.06], [0.12 * scaleBody, -0.06], [0.15 * scaleBody, 0.08], [-0.08 * scaleBody, 0.12]],
        0.2 * scaleBody,
        0.02,
      ),
      armorMat,
    );
    pauldron.position.set(side * 0.05, 0.06, 0);
    pauldron.rotation.z = side * -0.25;
    g.add(pauldron);

    // Glowing pauldron energy edge
    const pGlow = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.05, 0.16 * scaleBody), glowMat);
    pGlow.position.set(side * 0.145 * scaleBody, 0.06, 0);
    g.add(pGlow);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.066 * scaleBody, 0.22, 4, 8),
      suitMat,
    );
    upper.position.y = -0.18;
    g.add(upper);

    const forearm = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.058 * scaleBody, -0.6),
          new THREE.Vector2(0.08 * scaleBody, -0.36),
          new THREE.Vector2(0.068 * scaleBody, -0.3),
        ],
        10,
      ),
      armorMat,
    );
    forearm.position.set(0, -0.02, 0.02);
    g.add(forearm);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.064 * scaleBody, 12, 10), suitMat);
    glove.position.set(0, -0.66, 0.03);
    g.add(glove);

    return g;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Mount upgraded sculpted signature weapon in right hand
  const weaponDef = WEAPONS[hero.weaponId];
  const weaponGroup = buildWeaponMesh(weaponDef.id, options?.weaponColor || weaponDef.color);
  weaponGroup.scale.setScalar(0.84);
  weaponGroup.position.set(0.01, -0.62, 0.24);
  weaponGroup.rotation.x = Math.PI / 2;
  rightArm.add(weaponGroup);
  if (Array.isArray(weaponGroup.userData.spinParts)) {
    spinParts.push(...(weaponGroup.userData.spinParts as THREE.Object3D[]));
  }

  const weaponMuzzle = new THREE.Object3D();
  weaponMuzzle.position.set(0, 0.03, 0.56);
  weaponGroup.add(weaponMuzzle);

  rightArm.rotation.x = -0.78;
  rightArm.rotation.z = -0.05;
  leftArm.rotation.x = -0.16;
  leftArm.rotation.z = 0.09;

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    core,
    weaponMuzzle,
    spinParts,
  };
}

export type ZombieArchetype = 'walker' | 'runner' | 'brute' | 'boss';

export function buildZombieModel(type: ZombieArchetype): {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
} {
  const scale = type === 'boss' ? 1.95 : type === 'brute' ? 1.38 : type === 'runner' ? 0.94 : 1.02;
  const skinColor =
    type === 'boss'
      ? 0x7e22ce
      : type === 'brute'
        ? 0x15803d
        : type === 'runner'
          ? 0xd97706
          : 0x10b981;
  const glowColor =
    type === 'boss'
      ? 0xf43f5e
      : type === 'brute'
        ? 0x84cc16
        : type === 'runner'
          ? 0xfef08a
          : 0x6ee7b7;

  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.42,
    metalness: 0.28,
    envMapIntensity: 1.2,
  });
  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.72,
    metalness: 0.25,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });

  const shadow = new THREE.Mesh(
    _sharedShadowGeo,
    new THREE.MeshBasicMaterial({
      map: getShadowTex(),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadow.scale.setScalar(scale * 0.8);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.24 * scale, 0.36 * scale, 6, 12),
    bodyMat,
  );
  torso.position.y = 1.18 * scale;
  torso.castShadow = true;
  root.add(torso);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.13 * scale, 0), glowMat);
  core.position.set(0, 1.2 * scale, 0.22 * scale);
  root.add(core);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19 * scale, 14, 12), bodyMat);
  head.position.set(0, 1.72 * scale, 0.03 * scale);
  head.castShadow = true;
  root.add(head);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.22 * scale, 0.055 * scale, 0.08 * scale),
    glowMat,
  );
  visor.position.set(0, 1.74 * scale, 0.17 * scale);
  root.add(visor);

  if (type === 'boss') {
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.32 * scale, 0.045 * scale, 8, 20), glowMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 1.98 * scale;
    root.add(crown);
  }

  const makeLimb = (x: number, y: number, r: number, h: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x * scale, y * scale, 0);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r * scale, h * scale, 4, 8), mat);
    m.position.y = -(h * 0.56) * scale;
    g.add(m);
    root.add(g);
    return g;
  };

  const leftArm = makeLimb(-0.36, 1.44, 0.085, 0.44, bodyMat);
  const rightArm = makeLimb(0.36, 1.44, 0.085, 0.44, bodyMat);
  leftArm.rotation.x = -1.25;
  rightArm.rotation.x = -1.15;

  const leftLeg = makeLimb(-0.15, 0.82, 0.1, 0.56, suitMat);
  const rightLeg = makeLimb(0.15, 0.82, 0.1, 0.56, suitMat);

  return { root, leftArm, rightArm, leftLeg, rightLeg };
}
