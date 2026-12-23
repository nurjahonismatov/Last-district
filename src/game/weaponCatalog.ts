import type * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

export interface PbrMaterialSpec {
  materialName: string;
  baseColor: string;
  metallic: number;
  roughness: number;
  normalMap: string;
  emission: string;
  textureResolution: string;
}

export type WeaponSilhouette =
  | 'flagship'
  | 'bullpup_rail'
  | 'twin_scatter'
  | 'long_lance'
  | 'arc_carbine'
  | 'heavy_drum'
  | 'prism_rifle'
  | 'pulse_pistol'
  | 'arc_revolver'
  | 'burst_smg'
  | 'cryo_dart'
  | 'orb_gadget'
  | 'shield_beacon'
  | 'tether_disc'
  | 'sonar_node'
  | 'repair_drone';

export interface WeaponAssetSpec {
  id: string;
  folder: 'primary_weapons' | 'pistols' | 'gadgets';
  fileName: string;
  name: string;
  status: 'built_3d';
  silhouette: WeaponSilhouette;
  referenceImage?: string;
  visualDescription: string;
  colorPalette: string[];
  materials: PbrMaterialSpec[];
  modelingNotes: string;
  textureNotes: string;
  animationNotes: string;
  polyBudgetLow: string;
  polyBudgetHigh: string;
  heroWeaponId?: string;
}

/**
 * Exact local paths to the user-supplied visual reference materials saved in /public/assets/aistudio/
 */
export const USER_REF_ASSETS = {
  // Heroes
  vex: '/assets/aistudio/image_c84fb67a.png',
  titan: '/assets/aistudio/image_ffaefcfc.png',
  titanAlt: '/assets/aistudio/image_180b50f4.png',
  shade: '/assets/aistudio/image_316061d9.png',
  nova: '/assets/aistudio/image_dd0c4da7.png',
  blitz: '/assets/aistudio/image_6b948af1.png',
  orbit: '/assets/aistudio/image_8144451c.png',
  frost: '/assets/aistudio/image_2a62b60e.png',
  spark: '/assets/aistudio/image_316061d9.png',

  // Weapons & Gadgets
  arc7Blaster: '/assets/aistudio/image_da02bc48.png',
  coilRifle: '/assets/aistudio/image_c48213fa.png',
  shadowPulse: '/assets/aistudio/image_83ad1f78.png',
  crystalBlaster: '/assets/aistudio/image_dcfa59c8.png',
  hyperPistol: '/assets/aistudio/image_1aed6f9d.png',
  cryoFrost: '/assets/aistudio/image_cfba3fc5.png',
  orbGadget: '/assets/aistudio/image_40124b01.png',
} as const;

export const WEAPON_ASSET_LIBRARY: WeaponAssetSpec[] = [
  // =========================================================================
  // 15 FUTURISTIC PRIMARY ENERGY WEAPONS (primary_weapons/)
  // =========================================================================
  {
    id: 'arc7_energy_blaster',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/arc7_energy_blaster.glb',
    name: 'ARC-7 Energy Blaster',
    status: 'built_3d',
    silhouette: 'flagship',
    heroWeaponId: 'energy_blaster',
    referenceImage: USER_REF_ASSETS.arc7Blaster,
    visualDescription:
      'Matte carbon bullpup-inspired energy rifle featuring a hollowed thumbhole stock, glowing cyan circular turbine core, exposed glass containment barrel, under-barrel pulse tube, and elevated holographic sight.',
    colorPalette: ['#151922', '#263042', '#00D8FF', '#7CE8FF'],
    materials: [
      { materialName: 'Matte Carbon', baseColor: '#151922', metallic: 0.28, roughness: 0.56, normalMap: 'weapon_textures/carbon_weave_normal.png', emission: 'None', textureResolution: '2048x2048 (FP) / 1024x1024 (TP)' },
      { materialName: 'Brushed Titanium', baseColor: '#5B6778', metallic: 0.9, roughness: 0.26, normalMap: 'weapon_textures/brushed_titanium_normal.png', emission: 'None', textureResolution: '2048x2048' },
      { materialName: 'Neon Emission', baseColor: '#00D8FF', metallic: 0.0, roughness: 0.15, normalMap: 'None', emission: '#00D8FF @ 2.2', textureResolution: '512x512' },
    ],
    modelingNotes: 'Beveled ExtrudeGeometry chassis, LatheGeometry barrel shroud, transparent glass cylinder around glowing arc coil, circular reactor ring.',
    textureNotes: 'Packed ORM + Carbon weave bump + Holographic reticle canvas texture.',
    animationNotes: 'Rotating side turbine core, muzzle energy flash ring, kick recoil, downward recharge tilt.',
    polyBudgetLow: '2,200 tris (TP)',
    polyBudgetHigh: '6,800 tris (FP)',
  },
  {
    id: 'vektor_coil_rifle',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/vektor_coil_rifle.glb',
    name: 'Vektor Coil Rifle',
    status: 'built_3d',
    silhouette: 'flagship',
    heroWeaponId: 'heavy_pulse',
    referenceImage: USER_REF_ASSETS.coilRifle,
    visualDescription:
      'Industrial titanium and vivid turquoise-teal electromagnetic rifle housing 7 glowing cyan accelerator rings floating along an open magnetic rail trough and sculpted skeleton stock.',
    colorPalette: ['#1E242E', '#0891B2', '#14B8A6', '#22F3FF'],
    materials: [
      { materialName: 'Glossy Polymer', baseColor: '#0D9488', metallic: 0.15, roughness: 0.34, normalMap: 'weapon_textures/ceramic_panel_normal.png', emission: 'None', textureResolution: '2048x2048' },
      { materialName: 'Brushed Titanium', baseColor: '#374151', metallic: 0.88, roughness: 0.24, normalMap: 'weapon_textures/brushed_titanium_normal.png', emission: 'None', textureResolution: '2048x2048' },
      { materialName: 'Neon Emission', baseColor: '#22F3FF', metallic: 0.0, roughness: 0.1, normalMap: 'None', emission: '#22F3FF @ 2.5', textureResolution: '512x512' },
    ],
    modelingNotes: '7 concentric torus accelerator rings along open receiver cavity with central plasma beam tube.',
    textureNotes: 'Teal painted polymer over anodized slate receiver with micro-wear edges.',
    animationNotes: 'Sequential ring intensity pulse during fire + rotary coil spin.',
    polyBudgetLow: '2,600 tris (TP)',
    polyBudgetHigh: '7,400 tris (FP)',
  },
  {
    id: 'helios_solar_claw',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/helios_solar_claw.glb',
    name: 'Helios Solar Claw',
    status: 'built_3d',
    silhouette: 'flagship',
    heroWeaponId: 'plasma_tool',
    referenceImage: USER_REF_ASSETS.nova,
    visualDescription:
      'Vibrant industrial orange-and-white plasma engineering tool with an angled blue photovoltaic solar wing, glowing plasma vial, flexible yellow hoses, and twin iridescent emitter prongs.',
    colorPalette: ['#F97316', '#E5E7EB', '#0284C7', '#A855F7'],
    materials: [
      { materialName: 'Glossy Polymer', baseColor: '#F97316', metallic: 0.12, roughness: 0.32, normalMap: 'None', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Copper Alloy', baseColor: '#F59E0B', metallic: 0.85, roughness: 0.25, normalMap: 'None', emission: 'None', textureResolution: '512x512' },
      { materialName: 'Crystal', baseColor: '#6366F1', metallic: 0.35, roughness: 0.12, normalMap: 'None', emission: '#38BDF8 @ 1.4', textureResolution: '512x512' },
    ],
    modelingNotes: 'Twin beveled clamp claws, mounted solar panel grid plate, TubeGeometry yellow coolant tubes.',
    textureNotes: 'Solar cell grid albedo + hazard icon decal.',
    animationNotes: 'Claw tips vibrate on firing + glowing core surge.',
    polyBudgetLow: '2,000 tris (TP)',
    polyBudgetHigh: '5,600 tris (FP)',
  },
  {
    id: 'shard_crystal_rail',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/shard_crystal_rail.glb',
    name: 'Shard Crystal Rail',
    status: 'built_3d',
    silhouette: 'flagship',
    heroWeaponId: 'orb_launcher',
    referenceImage: USER_REF_ASSETS.crystalBlaster,
    visualDescription:
      'Copper-alloy and forged titanium rail blaster holding three suspended glowing cyan energy orbs between open crystalline emitter prongs.',
    colorPalette: ['#9A5B3A', '#64748B', '#06B6D4', '#A855F7'],
    materials: [
      { materialName: 'Copper Alloy', baseColor: '#B46945', metallic: 0.82, roughness: 0.38, normalMap: 'weapon_textures/weathered_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Crystal', baseColor: '#38BDF8', metallic: 0.2, roughness: 0.08, normalMap: 'None', emission: '#00E5FF @ 2.2', textureResolution: '512x512' },
    ],
    modelingNotes: 'Split front prongs with inlaid purple/cyan octahedral crystals framing 3 floating glowing orbs.',
    textureNotes: 'Aged copper-bronze housing + sharp crystal edge speculars.',
    animationNotes: 'Hovering orbs orbit and contract toward muzzle on shot.',
    polyBudgetLow: '2,100 tris (TP)',
    polyBudgetHigh: '5,400 tris (FP)',
  },
  {
    id: 'solaris_bullpup_vx',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/solaris_bullpup_vx.glb',
    name: 'Solaris Bullpup VX',
    status: 'built_3d',
    silhouette: 'bullpup_rail',
    visualDescription: 'Ceramic-white compact bullpup energy rifle with chamfered amber rail ribs, rear-mounted battery cell, and dual cooling side louvers.',
    colorPalette: ['#E5EDF5', '#1F2937', '#F59E0B', '#FDE68A'],
    materials: [
      { materialName: 'Ceramic Armor', baseColor: '#E5EDF5', metallic: 0.14, roughness: 0.22, normalMap: 'weapon_textures/ceramic_panel_normal.png', emission: 'None', textureResolution: '2048x2048' },
      { materialName: 'Neon Emission', baseColor: '#F59E0B', metallic: 0.0, roughness: 0.12, normalMap: 'None', emission: '#F59E0B @ 2.0', textureResolution: '512x512' },
    ],
    modelingNotes: 'Low-profile forward handguard with rear energy magwell and integrated top carry bridge.',
    textureNotes: 'Hex ceramic panel albedo + amber anodized accent mask.',
    animationNotes: 'Reciprocating bolt shroud and amber core flare.',
    polyBudgetLow: '2,000 tris (TP)',
    polyBudgetHigh: '6,100 tris (FP)',
  },
  {
    id: 'cobalt_twin_scatter',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/cobalt_twin_scatter.glb',
    name: 'Cobalt Twin Scatter',
    status: 'built_3d',
    silhouette: 'twin_scatter',
    visualDescription: 'Wide dual-barrel close-quarters energy scatter blaster clad in deep cobalt polymer with chrome muzzle brakes and twin pressure vials.',
    colorPalette: ['#1E3A8A', '#0F172A', '#38BDF8', '#E2E8F0'],
    materials: [
      { materialName: 'Glossy Polymer', baseColor: '#1E3A8A', metallic: 0.35, roughness: 0.26, normalMap: 'weapon_textures/carbon_weave_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Chrome', baseColor: '#E2E8F0', metallic: 0.96, roughness: 0.12, normalMap: 'None', emission: 'None', textureResolution: '1024x1024' },
    ],
    modelingNotes: 'Side-by-side oversized emitter tubes with glowing side charge gauges.',
    textureNotes: 'Satin cobalt finish + heat-blued barrel muzzle rings.',
    animationNotes: 'Dual recoil kick + pump sleeve cycling.',
    polyBudgetLow: '2,300 tris (TP)',
    polyBudgetHigh: '6,500 tris (FP)',
  },
  {
    id: 'aether_long_lance',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/aether_long_lance.glb',
    name: 'Aether Long Lance',
    status: 'built_3d',
    silhouette: 'long_lance',
    visualDescription: 'Ultra-sleek precision marksman lance featuring an extended split-rail barrel, elevated glass optic tower, and violet accelerator strip.',
    colorPalette: ['#1E1B4B', '#475569', '#A855F7', '#E9D5FF'],
    materials: [
      { materialName: 'Brushed Titanium', baseColor: '#475569', metallic: 0.9, roughness: 0.22, normalMap: 'weapon_textures/brushed_titanium_normal.png', emission: 'None', textureResolution: '2048x2048' },
      { materialName: 'Holographic Glass', baseColor: '#A855F7', metallic: 0.1, roughness: 0.08, normalMap: 'None', emission: '#A855F7 @ 2.2', textureResolution: '512x512' },
    ],
    modelingNotes: 'Long tapered twin-fin rail barrel with suspended scope bridge and rear cheek rest.',
    textureNotes: 'Brushed gunmetal + crisp violet etched range markings.',
    animationNotes: 'Charge-rail sweep along spine prior to firing.',
    polyBudgetLow: '2,100 tris (TP)',
    polyBudgetHigh: '6,400 tris (FP)',
  },
  {
    id: 'emerald_arc_carbine',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/emerald_arc_carbine.glb',
    name: 'Emerald Arc Carbine',
    status: 'built_3d',
    silhouette: 'arc_carbine',
    visualDescription: 'Balanced assault carbine built from carbon fiber and bio-lab emerald glass coils engineered for Reactor District containment squads.',
    colorPalette: ['#111827', '#065F46', '#10B981', '#A7F3D0'],
    materials: [
      { materialName: 'Carbon Fiber', baseColor: '#111827', metallic: 0.4, roughness: 0.44, normalMap: 'weapon_textures/carbon_weave_normal.png', emission: 'None', textureResolution: '2048x2048' },
      { materialName: 'Neon Emission', baseColor: '#10B981', metallic: 0.0, roughness: 0.12, normalMap: 'None', emission: '#10B981 @ 2.1', textureResolution: '512x512' },
    ],
    modelingNotes: 'Compact ergonomic receiver with exposed emerald coil drum and angled foregrip.',
    textureNotes: 'Carbon weave + emerald containment decal stripes.',
    animationNotes: 'Spinning cooling core drum + smooth muzzle pulse.',
    polyBudgetLow: '2,000 tris (TP)',
    polyBudgetHigh: '5,900 tris (FP)',
  },
  {
    id: 'titan_heavy_drum',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/titan_heavy_drum.glb',
    name: 'Vanguard Heavy Drum',
    status: 'built_3d',
    silhouette: 'heavy_drum',
    visualDescription: 'High-capacity suppression cannon anchored by an armored rotating battery drum, thick olive-steel barrel shroud, and lime targeting ribs.',
    colorPalette: ['#3F4D3F', '#18181B', '#84CC16', '#94A3B8'],
    materials: [
      { materialName: 'Matte Carbon', baseColor: '#3F4D3F', metallic: 0.48, roughness: 0.5, normalMap: 'weapon_textures/weathered_normal.png', emission: 'None', textureResolution: '2048x2048' },
      { materialName: 'Neon Emission', baseColor: '#84CC16', metallic: 0.0, roughness: 0.14, normalMap: 'None', emission: '#84CC16 @ 1.9', textureResolution: '512x512' },
    ],
    modelingNotes: 'Underslung cylindrical capacitor drum with tri-rail ventilated barrel jacket.',
    textureNotes: 'Weathered tactical armor coating with subtle edge chipping.',
    animationNotes: 'Drum rotation synced with cyclic fire rate.',
    polyBudgetLow: '2,800 tris (TP)',
    polyBudgetHigh: '7,800 tris (FP)',
  },
  {
    id: 'prism_refraction_rifle',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/prism_refraction_rifle.glb',
    name: 'Prism Refraction Rifle',
    status: 'built_3d',
    silhouette: 'prism_rifle',
    visualDescription: 'Iridescent rose-magenta and pearl-white beam rifle framing three floating octahedral crystal prisms along its dorsal channel.',
    colorPalette: ['#F8FAFC', '#312E81', '#EC4899', '#F472B6'],
    materials: [
      { materialName: 'Ceramic Armor', baseColor: '#F8FAFC', metallic: 0.2, roughness: 0.2, normalMap: 'weapon_textures/ceramic_panel_normal.png', emission: 'None', textureResolution: '2048x2048' },
      { materialName: 'Crystal', baseColor: '#EC4899', metallic: 0.25, roughness: 0.08, normalMap: 'None', emission: '#EC4899 @ 2.3', textureResolution: '512x512' },
    ],
    modelingNotes: 'Open-top skeleton frame displaying floating spinning octahedral focusing crystals.',
    textureNotes: 'Pearlescent white glaze + rose metallic accents.',
    animationNotes: 'Counter-rotating prisms converge slightly during firing.',
    polyBudgetLow: '2,200 tris (TP)',
    polyBudgetHigh: '6,300 tris (FP)',
  },
  {
    id: 'dune_carbine_sand',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/dune_carbine_sand.glb',
    name: 'Dune Mirage Carbine',
    status: 'built_3d',
    silhouette: 'bullpup_rail',
    visualDescription: 'Desert-ops matte sandstone and bronze-alloy bullpup carbine engineered for Dust District skirmishes with warm amber optic rails.',
    colorPalette: ['#C8A878', '#3F2D21', '#F97316', '#FDE047'],
    materials: [
      { materialName: 'Matte Carbon', baseColor: '#C8A878', metallic: 0.16, roughness: 0.58, normalMap: 'weapon_textures/weathered_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Copper Alloy', baseColor: '#B46945', metallic: 0.8, roughness: 0.32, normalMap: 'weapon_textures/brushed_titanium_normal.png', emission: 'None', textureResolution: '1024x1024' },
    ],
    modelingNotes: 'Sand-sealed chassis with wrapped dark leather-textured stock grip and amber holo tube.',
    textureNotes: 'Matte desert tan coating with light edge abrasion.',
    animationNotes: 'Heat-vent shimmer along upper shroud.',
    polyBudgetLow: '1,950 tris (TP)',
    polyBudgetHigh: '5,700 tris (FP)',
  },
  {
    id: 'nimbus_cryo_rifle',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/nimbus_cryo_rifle.glb',
    name: 'Nimbus Cryo Rifle',
    status: 'built_3d',
    silhouette: 'long_lance',
    visualDescription: 'Sleek glacier-blue long-range cryo rifle featuring frosted glass coolant jackets and silver precision stabilizer fins.',
    colorPalette: ['#BAE6FD', '#1E293B', '#38BDF8', '#FFFFFF'],
    materials: [
      { materialName: 'Frosted Glass', baseColor: '#BAE6FD', metallic: 0.2, roughness: 0.14, normalMap: 'None', emission: '#38BDF8 @ 1.5', textureResolution: '1024x1024' },
      { materialName: 'Chrome', baseColor: '#E2E8F0', metallic: 0.94, roughness: 0.14, normalMap: 'weapon_textures/brushed_titanium_normal.png', emission: 'None', textureResolution: '1024x1024' },
    ],
    modelingNotes: 'Triple-fin barrel tip with elongated pressurized frost reservoir under receiver.',
    textureNotes: 'Arctic matte ceramic + ice-blue anodized cooling fins.',
    animationNotes: 'Frost mist shimmer and bolt glide.',
    polyBudgetLow: '2,250 tris (TP)',
    polyBudgetHigh: '6,600 tris (FP)',
  },
  {
    id: 'obsidian_pulse_breacher',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/obsidian_pulse_breacher.glb',
    name: 'Obsidian Breacher',
    status: 'built_3d',
    silhouette: 'twin_scatter',
    visualDescription: 'Heavy stealth dual-pulse breacher finished in glossy obsidian carbon with crimson laser alignment fins.',
    colorPalette: ['#09090B', '#27272A', '#F43F5E', '#FB7185'],
    materials: [
      { materialName: 'Carbon Fiber', baseColor: '#09090B', metallic: 0.45, roughness: 0.3, normalMap: 'weapon_textures/carbon_weave_normal.png', emission: 'None', textureResolution: '2048x2048' },
      { materialName: 'Neon Emission', baseColor: '#F43F5E', metallic: 0.0, roughness: 0.1, normalMap: 'None', emission: '#F43F5E @ 2.2', textureResolution: '512x512' },
    ],
    modelingNotes: 'Boxy twin-bore front cage with recessed crimson energy channels.',
    textureNotes: 'High-gloss woven carbon + red hazard edge ticks.',
    animationNotes: 'Twin barrel snap-back with red flare.',
    polyBudgetLow: '2,400 tris (TP)',
    polyBudgetHigh: '6,900 tris (FP)',
  },
  {
    id: 'copper_foundry_lmg',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/copper_foundry_lmg.glb',
    name: 'Foundry Copper Repeater',
    status: 'built_3d',
    silhouette: 'heavy_drum',
    visualDescription: 'Warehouse-class industrial energy repeater blending forged copper alloy drums with brushed steel cooling rails.',
    colorPalette: ['#B45309', '#334155', '#FBBF24', '#CBD5E1'],
    materials: [
      { materialName: 'Copper Alloy', baseColor: '#B45309', metallic: 0.84, roughness: 0.34, normalMap: 'weapon_textures/weathered_normal.png', emission: 'None', textureResolution: '2048x2048' },
      { materialName: 'Brushed Titanium', baseColor: '#334155', metallic: 0.88, roughness: 0.28, normalMap: 'weapon_textures/brushed_titanium_normal.png', emission: 'None', textureResolution: '1024x1024' },
    ],
    modelingNotes: 'Oversized top-carry bar, reinforced front bipod collar, rotating amber capacitor drum.',
    textureNotes: 'Industrial stenciled copper plates + oily steel joints.',
    animationNotes: 'Drum spin & glowing radiator pulses.',
    polyBudgetLow: '2,700 tris (TP)',
    polyBudgetHigh: '7,600 tris (FP)',
  },
  {
    id: 'aurora_prism_lancer',
    folder: 'primary_weapons',
    fileName: 'primary_weapons/aurora_prism_lancer.glb',
    name: 'Aurora Prism Lancer',
    status: 'built_3d',
    silhouette: 'prism_rifle',
    visualDescription: 'Sleek futuristic parade-grade rifle pairing satin teal ceramic armor with spinning cyan-violet light prisms.',
    colorPalette: ['#0F766E', '#E2E8F0', '#22D3EE', '#8B5CF6'],
    materials: [
      { materialName: 'Glossy Polymer', baseColor: '#0F766E', metallic: 0.28, roughness: 0.22, normalMap: 'weapon_textures/ceramic_panel_normal.png', emission: 'None', textureResolution: '2048x2048' },
      { materialName: 'Crystal', baseColor: '#22D3EE', metallic: 0.22, roughness: 0.08, normalMap: 'None', emission: '#22D3EE @ 2.3', textureResolution: '512x512' },
    ],
    modelingNotes: 'Swept open crystal rail channel with white titanium stabilizer wings.',
    textureNotes: 'Clean teal-white ceramic transition with micro seams.',
    animationNotes: 'Smooth floating prism spin accelerating on fire.',
    polyBudgetLow: '2,150 tris (TP)',
    polyBudgetHigh: '6,200 tris (FP)',
  },

  // =========================================================================
  // 10 FUTURISTIC ENERGY PISTOLS (pistols/)
  // =========================================================================
  {
    id: 'cryo_frost_emitter',
    folder: 'pistols',
    fileName: 'pistols/cryo_frost_emitter.glb',
    name: 'Cryo Frost Emitter',
    status: 'built_3d',
    silhouette: 'flagship',
    heroWeaponId: 'frost_launcher',
    referenceImage: USER_REF_ASSETS.cryoFrost,
    visualDescription:
      'Compact ceramic-white and brushed ice-teal cryo launcher showcasing a glowing transparent pressurized frost canister chamber and serrated cooling fins.',
    colorPalette: ['#E2E8F0', '#5E8A96', '#38BDF8', '#7CEBFF'],
    materials: [
      { materialName: 'Ceramic Armor', baseColor: '#E5EDF5', metallic: 0.18, roughness: 0.28, normalMap: 'weapon_textures/ceramic_panel_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Frosted Glass', baseColor: '#67E8F9', metallic: 0.05, roughness: 0.14, normalMap: 'None', emission: '#22D3EE @ 1.4', textureResolution: '512x512' },
    ],
    modelingNotes: 'Curved white ceramic jaws surrounding recessed glass cryo core canister.',
    textureNotes: 'Frosted ceramic albedo + cryo glass alpha.',
    animationNotes: 'Rotating suspended ice crystal inside tank.',
    polyBudgetLow: '1,900 tris (TP)',
    polyBudgetHigh: '5,200 tris (FP)',
  },
  {
    id: 'umbra_shadow_pulse',
    folder: 'pistols',
    fileName: 'pistols/umbra_shadow_pulse.glb',
    name: 'Umbra Shadow Pulse',
    status: 'built_3d',
    silhouette: 'flagship',
    heroWeaponId: 'shadow_pulse',
    referenceImage: USER_REF_ASSETS.shadowPulse,
    visualDescription:
      'Compact matte carbon-titanium tactical SMG sidearm with royal-blue neon guide channels, floating holographic scope display, and curved energy conduit.',
    colorPalette: ['#111827', '#334155', '#2563EB', '#60A5FA'],
    materials: [
      { materialName: 'Carbon Fiber', baseColor: '#111827', metallic: 0.45, roughness: 0.36, normalMap: 'weapon_textures/carbon_weave_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Holographic Glass', baseColor: '#3B82F6', metallic: 0.0, roughness: 0.08, normalMap: 'None', emission: '#3B82F6 @ 2.0', textureResolution: '512x512' },
    ],
    modelingNotes: 'Compact beveled chassis, glowing rectangular holo optic, TubeGeometry bead cable.',
    textureNotes: 'Dark carbon weave with royal-blue emissive channel strips.',
    animationNotes: 'High-cadence horizontal kickback + holo flicker.',
    polyBudgetLow: '2,100 tris (TP)',
    polyBudgetHigh: '5,800 tris (FP)',
  },
  {
    id: 'hyper_vector_pistol',
    folder: 'pistols',
    fileName: 'pistols/hyper_vector_pistol.glb',
    name: 'Hyper Vector Pistol',
    status: 'built_3d',
    silhouette: 'flagship',
    heroWeaponId: 'rapid_blaster',
    referenceImage: USER_REF_ASSETS.hyperPistol,
    visualDescription:
      'Curved racing-orange and cobalt-blue glossy polymer sidearm featuring a glowing blue cylindrical energy drum, central teal orb reactor, and brushed silver guard.',
    colorPalette: ['#EA580C', '#1D4ED8', '#06B6D4', '#94A3B8'],
    materials: [
      { materialName: 'Glossy Polymer', baseColor: '#EA580C', metallic: 0.65, roughness: 0.22, normalMap: 'None', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Brushed Titanium', baseColor: '#94A3B8', metallic: 0.92, roughness: 0.24, normalMap: 'weapon_textures/brushed_titanium_normal.png', emission: 'None', textureResolution: '1024x1024' },
    ],
    modelingNotes: 'Dual-jaw beveled nose cone, translucent blue drum cell, spherical teal hub.',
    textureNotes: 'Glossy metallic lacquer orange + cobalt stripes.',
    animationNotes: 'Rotating energy drum + snappy wrist flip reload.',
    polyBudgetLow: '1,800 tris (TP)',
    polyBudgetHigh: '4,900 tris (FP)',
  },
  {
    id: 'pulse_x_electric_sidearm',
    folder: 'pistols',
    fileName: 'pistols/pulse_x_electric_sidearm.glb',
    name: 'Pulse-X Arc Pistol',
    status: 'built_3d',
    silhouette: 'pulse_pistol',
    heroWeaponId: 'electric_blaster',
    visualDescription: 'High-voltage magenta and brushed-slate compact energy pistol with dual side arc fins and glowing voltage barrel.',
    colorPalette: ['#1F2937', '#831843', '#EC4899', '#F9A8D4'],
    materials: [
      { materialName: 'Brushed Titanium', baseColor: '#1F2937', metallic: 0.86, roughness: 0.24, normalMap: 'weapon_textures/brushed_titanium_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Neon Emission', baseColor: '#EC4899', metallic: 0.0, roughness: 0.1, normalMap: 'None', emission: '#EC4899 @ 2.3', textureResolution: '512x512' },
    ],
    modelingNotes: 'Stepped angular slide with illuminated side fins and compact battery heel.',
    textureNotes: 'Anodized slate + bright pink voltage strips.',
    animationNotes: 'Slide snap + pulsing arc fins.',
    polyBudgetLow: '1,400 tris (TP)',
    polyBudgetHigh: '4,100 tris (FP)',
  },
  {
    id: 'kestrel_arc_revolver',
    folder: 'pistols',
    fileName: 'pistols/kestrel_arc_revolver.glb',
    name: 'Kestrel Arc Revolver',
    status: 'built_3d',
    silhouette: 'arc_revolver',
    visualDescription: 'Heavy futuristic energy revolver featuring a glowing spinning plasma cylinder drum, copper frame ribs, and extended chrome barrel.',
    colorPalette: ['#B45309', '#CBD5E1', '#F59E0B', '#FEF08A'],
    materials: [
      { materialName: 'Copper Alloy', baseColor: '#B45309', metallic: 0.86, roughness: 0.28, normalMap: 'weapon_textures/weathered_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Chrome', baseColor: '#CBD5E1', metallic: 0.96, roughness: 0.12, normalMap: 'None', emission: 'None', textureResolution: '1024x1024' },
    ],
    modelingNotes: 'Hexagonal rotating energy cylinder nested in open titanium topstrap.',
    textureNotes: 'Polished chrome + warm bronze grip plates.',
    animationNotes: 'Cylinder indexes 60 degrees per shot.',
    polyBudgetLow: '1,550 tris (TP)',
    polyBudgetHigh: '4,400 tris (FP)',
  },
  {
    id: 'zephyr_burst_smg',
    folder: 'pistols',
    fileName: 'pistols/zephyr_burst_smg.glb',
    name: 'Zephyr Burst Pistol',
    status: 'built_3d',
    silhouette: 'burst_smg',
    visualDescription: 'Featherweight teal-and-white machine pistol engineered for high-velocity sprint combat with top micro-optic rail.',
    colorPalette: ['#0D9488', '#F8FAFC', '#22D3EE', '#0F172A'],
    materials: [
      { materialName: 'Ceramic Armor', baseColor: '#F8FAFC', metallic: 0.16, roughness: 0.24, normalMap: 'weapon_textures/ceramic_panel_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Neon Emission', baseColor: '#22D3EE', metallic: 0.0, roughness: 0.12, normalMap: 'None', emission: '#22D3EE @ 2.0', textureResolution: '512x512' },
    ],
    modelingNotes: 'Forward angled mag grip + vented upper shroud + mini reflex frame.',
    textureNotes: 'Sporty white-teal color blocking.',
    animationNotes: 'Rapid vertical vibration recoil.',
    polyBudgetLow: '1,650 tris (TP)',
    polyBudgetHigh: '4,600 tris (FP)',
  },
  {
    id: 'glacial_dart_pistol',
    folder: 'pistols',
    fileName: 'pistols/glacial_dart_pistol.glb',
    name: 'Glacial Dart Pistol',
    status: 'built_3d',
    silhouette: 'cryo_dart',
    visualDescription: 'Precision medic dart sidearm featuring a translucent cyan vial barrel and sleek curved ceramic handguard.',
    colorPalette: ['#E0F2FE', '#0369A1', '#38BDF8', '#94A3B8'],
    materials: [
      { materialName: 'Frosted Glass', baseColor: '#38BDF8', metallic: 0.1, roughness: 0.1, normalMap: 'None', emission: '#38BDF8 @ 1.8', textureResolution: '512x512' },
      { materialName: 'Ceramic Armor', baseColor: '#E0F2FE', metallic: 0.15, roughness: 0.22, normalMap: 'weapon_textures/ceramic_panel_normal.png', emission: 'None', textureResolution: '1024x1024' },
    ],
    modelingNotes: 'Needle-tipped barrel shroud with visible glowing liquid dart reservoir.',
    textureNotes: 'Clean clinical white-blue medical aesthetic.',
    animationNotes: 'Reservoir glow dims briefly while recharging.',
    polyBudgetLow: '1,350 tris (TP)',
    polyBudgetHigh: '3,900 tris (FP)',
  },
  {
    id: 'crimson_viper_compact',
    folder: 'pistols',
    fileName: 'pistols/crimson_viper_compact.glb',
    name: 'Crimson Viper Compact',
    status: 'built_3d',
    silhouette: 'pulse_pistol',
    visualDescription: 'Aggressive matte-black and scarlet stealth pistol featuring serrated heat-sink fins and recessed red muzzle ring.',
    colorPalette: ['#0F172A', '#991B1B', '#EF4444', '#FCA5A5'],
    materials: [
      { materialName: 'Matte Carbon', baseColor: '#0F172A', metallic: 0.35, roughness: 0.45, normalMap: 'weapon_textures/carbon_weave_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Neon Emission', baseColor: '#EF4444', metallic: 0.0, roughness: 0.12, normalMap: 'None', emission: '#EF4444 @ 2.2', textureResolution: '512x512' },
    ],
    modelingNotes: 'Low-bore compact slide with integrated under-barrel emitter rail.',
    textureNotes: 'Stealth carbon with glossy crimson stripe accents.',
    animationNotes: 'Tight short recoil kick.',
    polyBudgetLow: '1,300 tris (TP)',
    polyBudgetHigh: '3,800 tris (FP)',
  },
  {
    id: 'amber_volt_revolver',
    folder: 'pistols',
    fileName: 'pistols/amber_volt_revolver.glb',
    name: 'Amber Volt Revolver',
    status: 'built_3d',
    silhouette: 'arc_revolver',
    visualDescription: 'Heavy tactical revolver pairing weathered desert slate metal with a bright amber rotating charge core.',
    colorPalette: ['#334155', '#D97706', '#FACC15', '#1E293B'],
    materials: [
      { materialName: 'Brushed Titanium', baseColor: '#334155', metallic: 0.88, roughness: 0.3, normalMap: 'weapon_textures/weathered_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Neon Emission', baseColor: '#FACC15', metallic: 0.0, roughness: 0.1, normalMap: 'None', emission: '#FACC15 @ 2.2', textureResolution: '512x512' },
    ],
    modelingNotes: 'Chunky ventilated barrel block + exposed hexagonal yellow plasma drum.',
    textureNotes: 'Brushed slate steel with desert dust edge tint.',
    animationNotes: 'Heavy upward kick and crisp drum rotation.',
    polyBudgetLow: '1,550 tris (TP)',
    polyBudgetHigh: '4,300 tris (FP)',
  },
  {
    id: 'ion_needle_pistol',
    folder: 'pistols',
    fileName: 'pistols/ion_needle_pistol.glb',
    name: 'Ion Needle Sidearm',
    status: 'built_3d',
    silhouette: 'cryo_dart',
    visualDescription: 'Minimalist violet-and-silver energy needle pistol designed for silent scouting and pinpoint mid-range taps.',
    colorPalette: ['#4C1D95', '#E2E8F0', '#A855F7', '#C084FC'],
    materials: [
      { materialName: 'Chrome', baseColor: '#E2E8F0', metallic: 0.94, roughness: 0.14, normalMap: 'None', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Crystal', baseColor: '#A855F7', metallic: 0.25, roughness: 0.1, normalMap: 'None', emission: '#A855F7 @ 2.0', textureResolution: '512x512' },
    ],
    modelingNotes: 'Long razor-thin barrel emitter with sculpted violet energy fin along top spine.',
    textureNotes: 'Mirror-brushed chrome + translucent violet core tube.',
    animationNotes: 'Subtle horizontal pulse flare on firing.',
    polyBudgetLow: '1,300 tris (TP)',
    polyBudgetHigh: '3,750 tris (FP)',
  },

  // =========================================================================
  // 5 FICTIONAL NON-EXPLOSIVE GAMEPLAY GADGETS (gadgets/)
  // =========================================================================
  {
    id: 'resonant_orb_gadget',
    folder: 'gadgets',
    fileName: 'gadgets/resonant_orb_gadget.glb',
    name: 'Resonant Orb Core',
    status: 'built_3d',
    silhouette: 'orb_gadget',
    referenceImage: USER_REF_ASSETS.orbGadget,
    visualDescription:
      'Non-explosive spherical gravity/pulse gadget crafted in satin purple alloy with brushed silver interlocking ribs and concentric glowing cyan containment rings.',
    colorPalette: ['#7E22CE', '#A855F7', '#CBD5E1', '#22F3FF'],
    materials: [
      { materialName: 'Ceramic Armor', baseColor: '#7E22CE', metallic: 0.55, roughness: 0.26, normalMap: 'None', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Chrome', baseColor: '#E2E8F0', metallic: 0.96, roughness: 0.14, normalMap: 'None', emission: 'None', textureResolution: '512x512' },
      { materialName: 'Neon Emission', baseColor: '#22F3FF', metallic: 0.0, roughness: 0.1, normalMap: 'None', emission: '#22F3FF @ 2.2', textureResolution: '512x512' },
    ],
    modelingNotes: 'Nested hemisphere shells with counter-rotating cyan torus energy rings.',
    textureNotes: 'Anodized satin violet metallic + crisp silver trim.',
    animationNotes: 'Continuous gyroscopic spin on inner energy rings.',
    polyBudgetLow: '1,200 tris',
    polyBudgetHigh: '3,200 tris',
  },
  {
    id: 'aegis_holo_beacon',
    folder: 'gadgets',
    fileName: 'gadgets/aegis_holo_beacon.glb',
    name: 'Aegis Holo Beacon',
    status: 'built_3d',
    silhouette: 'shield_beacon',
    visualDescription: 'Deployable non-explosive hexagonal shield projector casting a protective cyan holographic barrier dome for squad cover.',
    colorPalette: ['#1E293B', '#3B82F6', '#38BDF8', '#E2E8F0'],
    materials: [
      { materialName: 'Brushed Titanium', baseColor: '#1E293B', metallic: 0.88, roughness: 0.26, normalMap: 'weapon_textures/brushed_titanium_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Holographic Glass', baseColor: '#38BDF8', metallic: 0.1, roughness: 0.08, normalMap: 'None', emission: '#38BDF8 @ 2.0', textureResolution: '512x512' },
    ],
    modelingNotes: 'Tripod base with central vertical emitter crystal and rotating blue shield ring.',
    textureNotes: 'Metallic blue-slate chassis + hexagonal energy pattern.',
    animationNotes: 'Slow vertical hover and expanding shield ring pulse.',
    polyBudgetLow: '1,100 tris',
    polyBudgetHigh: '2,900 tris',
  },
  {
    id: 'chrono_tether_disc',
    folder: 'gadgets',
    fileName: 'gadgets/chrono_tether_disc.glb',
    name: 'Chrono Tether Disc',
    status: 'built_3d',
    silhouette: 'tether_disc',
    visualDescription: 'Flat gyroscopic utility disc emitting a harmless slowing field that briefly decelerates rival movement across tight corridors.',
    colorPalette: ['#0F172A', '#0D9488', '#22D3EE', '#94A3B8'],
    materials: [
      { materialName: 'Carbon Fiber', baseColor: '#0F172A', metallic: 0.45, roughness: 0.36, normalMap: 'weapon_textures/carbon_weave_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Neon Emission', baseColor: '#22D3EE', metallic: 0.0, roughness: 0.1, normalMap: 'None', emission: '#22D3EE @ 2.1', textureResolution: '512x512' },
    ],
    modelingNotes: 'Low-profile beveled cylinder disc with 3 radial stabilizer blades and center cyan ring.',
    textureNotes: 'Carbon top cap with glowing teal radial grooves.',
    animationNotes: 'Steady turbine rotation + pulsing concentric floor ring.',
    polyBudgetLow: '950 tris',
    polyBudgetHigh: '2,400 tris',
  },
  {
    id: 'pulse_sonar_node',
    folder: 'gadgets',
    fileName: 'gadgets/pulse_sonar_node.glb',
    name: 'Pulse Sonar Node',
    status: 'built_3d',
    silhouette: 'sonar_node',
    visualDescription: 'Reconnaissance radar puck with an unfolding amber holographic dish that reveals nearby movement pings on the squad minimap.',
    colorPalette: ['#334155', '#F59E0B', '#FEF08A', '#0F172A'],
    materials: [
      { materialName: 'Brushed Titanium', baseColor: '#334155', metallic: 0.85, roughness: 0.3, normalMap: 'weapon_textures/brushed_titanium_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Neon Emission', baseColor: '#F59E0B', metallic: 0.0, roughness: 0.12, normalMap: 'None', emission: '#F59E0B @ 2.0', textureResolution: '512x512' },
    ],
    modelingNotes: 'Compact octa-base with tilting parabolic sonar dish and central amber beacon.',
    textureNotes: 'Tactical grey metal with amber calibration stripes.',
    animationNotes: 'Continuous 360-degree radar dish sweep.',
    polyBudgetLow: '1,050 tris',
    polyBudgetHigh: '2,650 tris',
  },
  {
    id: 'nano_repair_drone',
    folder: 'gadgets',
    fileName: 'gadgets/nano_repair_drone.glb',
    name: 'Nano Repair Drone',
    status: 'built_3d',
    silhouette: 'repair_drone',
    visualDescription: 'Friendly hovering medical utility drone clad in ceramic white and emerald glass, restoring ally shield integrity over time.',
    colorPalette: ['#F8FAFC', '#10B981', '#6EE7B7', '#1E293B'],
    materials: [
      { materialName: 'Ceramic Armor', baseColor: '#F8FAFC', metallic: 0.18, roughness: 0.22, normalMap: 'weapon_textures/ceramic_panel_normal.png', emission: 'None', textureResolution: '1024x1024' },
      { materialName: 'Neon Emission', baseColor: '#10B981', metallic: 0.0, roughness: 0.12, normalMap: 'None', emission: '#10B981 @ 2.1', textureResolution: '512x512' },
    ],
    modelingNotes: 'Rounded pod chassis with 2 tilted emerald thruster nacelles and glowing under-lens.',
    textureNotes: 'Clean white medical ceramic + bright emerald status ring.',
    animationNotes: 'Gentle bobbing hover + spinning side ring thrusters.',
    polyBudgetLow: '1,250 tris',
    polyBudgetHigh: '3,300 tris',
  },
];

/**
 * Exports a live Three.js weapon or gadget Group as a real binary `.glb` file downloaded by the browser.
 */
export function exportWeaponAsGlb(object: THREE.Object3D, fileName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      object,
      (result) => {
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName.split('/').pop() || 'weapon.glb';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          resolve();
        } else {
          const json = JSON.stringify(result, null, 2);
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = (fileName.split('/').pop() || 'weapon').replace(/\.glb$/, '.gltf');
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          resolve();
        }
      },
      (err) => reject(err),
      { binary: true },
    );
  });
}
