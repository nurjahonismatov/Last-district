import React, { useState } from 'react';
import { Box, Check, Download, Lock, Play, Sparkles } from 'lucide-react';
import { HEROES, HERO_MAP, MAPS, SHOP_ITEMS, WEAPONS } from '../../../shared/constants.ts';
import type { HeroId, MapId, PlayerProfile } from '../../../shared/types.ts';
import { buildCatalogAssetMesh, disposeObject3D } from '../../game/heroModels.ts';
import {
  USER_REF_ASSETS,
  WEAPON_ASSET_LIBRARY,
  exportWeaponAsGlb,
  type WeaponAssetSpec,
} from '../../game/weaponCatalog.ts';
import { TacticalMapSvg } from '../TacticalMapSvg.tsx';

interface HeroesScreenProps {
  profile: PlayerProfile;
  onSelectHero: (heroId: HeroId) => void;
  onEquipSkin: (heroId: string, itemId: string | null) => void;
}

export const HeroesScreen: React.FC<HeroesScreenProps> = ({
  profile,
  onSelectHero,
  onEquipSkin,
}) => {
  const hero = HERO_MAP[profile.selectedHeroId] || HERO_MAP.vex;
  const weapon = WEAPONS[hero.weaponId];
  const heroSkins = SHOP_ITEMS.filter(
    (s) => s.category === 'hero_skins' && s.targetHeroId === hero.id,
  );
  const activeSkinId = profile.equippedHeroSkins[hero.id] || null;
  const refImg = USER_REF_ASSETS[hero.id as keyof typeof USER_REF_ASSETS];
  const showTitanAlt = hero.id === 'titan';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-3xl font-display font-bold text-white tracking-wide">HEROES</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Select any of the eight District heroes to inspect their upgraded PBR 3D model, reference concept, and signature abilities.
        </p>
      </div>

      {/* Hero Roster Selector */}
      <div className="grid grid-cols-4 gap-2">
        {HEROES.map((h) => {
          const selected = h.id === hero.id;
          const portrait = USER_REF_ASSETS[h.id as keyof typeof USER_REF_ASSETS];
          return (
            <button
              key={h.id}
              onClick={() => onSelectHero(h.id)}
              className={`p-2 border text-left cursor-pointer transition-colors ${
                selected
                  ? 'bg-slate-800/90 border-white text-white'
                  : 'bg-[#0B1222]/85 border-white/10 text-slate-300 hover:border-white/30'
              }`}
            >
              <div className="flex items-center gap-2">
                {portrait ? (
                  <img
                    src={portrait}
                    alt={h.name}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 object-cover object-top shrink-0 border border-white/20"
                  />
                ) : (
                  <span
                    className="w-2.5 h-2.5 shrink-0"
                    style={{ backgroundColor: h.color }}
                  />
                )}
                <span className="font-display font-bold text-xs truncate">{h.name}</span>
              </div>
              <div className="text-[10px] text-slate-400 mt-1 truncate">{h.role}</div>
            </button>
          );
        })}
      </div>

      {/* Selected Hero Info Card */}
      <div className="bg-[#0B1222]/92 border border-white/15 p-5 space-y-4">
        <div className="flex items-start gap-4">
          {refImg && (
            <div className="shrink-0 space-y-1.5">
              <div
                className="w-24 h-28 overflow-hidden border bg-slate-950"
                style={{ borderColor: hero.color }}
              >
                <img
                  src={refImg}
                  alt={`${hero.name} reference`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              {showTitanAlt && (
                <div className="flex items-center gap-1.5">
                  <img
                    src={USER_REF_ASSETS.titanAlt}
                    alt="TITAN alternate reference"
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 object-cover object-top border border-white/20 bg-slate-950"
                  />
                  <span className="text-[9px] font-mono text-slate-400 leading-tight">
                    ALT<br />REF
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold tracking-wider" style={{ color: hero.color }}>
                  {hero.role.toUpperCase()}
                </div>
                <h3 className="text-3xl font-display font-bold text-white leading-tight">
                  {hero.name}
                </h3>
              </div>
              <div className="flex items-center gap-3 text-right font-mono shrink-0">
                <div>
                  <div className="text-[10px] text-slate-400">HEALTH</div>
                  <div className="text-xl font-bold text-white">{hero.health}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">SPEED</div>
                  <div className="text-xl font-bold text-white">{hero.speed.toFixed(1)}</div>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{hero.bio}</p>
          </div>
        </div>

        <div className="border-t border-white/10 pt-3">
          <div className="text-xs text-slate-400 font-semibold mb-2">
            Signature Weapon: <span className="text-white">{weapon.name}</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {hero.abilities.map((ab) => (
              <div key={ab.key} className="bg-slate-950/75 border border-white/10 p-3">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-display font-bold text-white">{ab.name}</span>
                  <span className="font-mono text-amber-400">
                    {ab.key} · {ab.cooldownSec}s
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">{ab.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Owned Skins */}
        {heroSkins.length > 0 && (
          <div className="border-t border-white/10 pt-3">
            <div className="text-xs text-slate-400 font-semibold mb-2">Hero Finish</div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => onEquipSkin(hero.id, null)}
                className={`px-3 py-1.5 text-xs border cursor-pointer ${
                  !activeSkinId
                    ? 'border-white bg-slate-800 text-white'
                    : 'border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                Default
              </button>
              {heroSkins.map((sk) => {
                const owned = profile.ownedItemIds.includes(sk.id);
                const equipped = activeSkinId === sk.id;
                return (
                  <button
                    key={sk.id}
                    disabled={!owned}
                    onClick={() => onEquipSkin(hero.id, sk.id)}
                    className={`px-3 py-1.5 text-xs border flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      equipped
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-white/10 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5"
                      style={{ backgroundColor: sk.color }}
                    />
                    {sk.name}
                    {!owned && <Lock className="w-3 h-3 text-slate-500" />}
                    {equipped && <Check className="w-3 h-3 text-amber-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface WeaponsScreenProps {
  profile: PlayerProfile;
  previewAssetId: string | null;
  onPreviewAsset: (specId: string | null) => void;
  onSelectHero: (heroId: HeroId) => void;
  onEquipWeaponSkin: (weaponId: string, itemId: string | null) => void;
}

type AssetFilter = 'all' | 'primary_weapons' | 'pistols' | 'gadgets';

const FLAGSHIP_IDS = new Set(['arc7_energy_blaster', 'vektor_coil_rifle', 'cryo_frost_emitter']);

export const WeaponsScreen: React.FC<WeaponsScreenProps> = ({
  profile,
  previewAssetId,
  onPreviewAsset,
  onSelectHero,
  onEquipWeaponSkin,
}) => {
  const [filter, setFilter] = useState<AssetFilter>('all');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const currentHero = HERO_MAP[profile.selectedHeroId] || HERO_MAP.vex;
  const heroDefaultSpec =
    WEAPON_ASSET_LIBRARY.find((s) => s.heroWeaponId === currentHero.weaponId) ||
    WEAPON_ASSET_LIBRARY[0];
  const activeSpec: WeaponAssetSpec =
    (previewAssetId && WEAPON_ASSET_LIBRARY.find((s) => s.id === previewAssetId)) ||
    heroDefaultSpec;

  const isGadget = activeSpec.folder === 'gadgets';
  const activeWeapon = activeSpec.heroWeaponId ? WEAPONS[activeSpec.heroWeaponId] : undefined;
  const weaponSkins = SHOP_ITEMS.filter((s) => s.category === 'weapon_skins');
  const equippedSkin = activeWeapon ? profile.equippedWeaponSkins[activeWeapon.id] || null : null;
  const activeSkinColor = equippedSkin
    ? weaponSkins.find((s) => s.id === equippedSkin)?.color
    : undefined;

  const primaryCount = WEAPON_ASSET_LIBRARY.filter((s) => s.folder === 'primary_weapons').length;
  const pistolCount = WEAPON_ASSET_LIBRARY.filter((s) => s.folder === 'pistols').length;
  const gadgetCount = WEAPON_ASSET_LIBRARY.filter((s) => s.folder === 'gadgets').length;

  const visibleAssets =
    filter === 'all'
      ? WEAPON_ASSET_LIBRARY
      : WEAPON_ASSET_LIBRARY.filter((s) => s.folder === filter);

  const handleSelectAsset = (spec: WeaponAssetSpec) => {
    setExportNotice(null);
    onPreviewAsset(spec.id);
    if (spec.heroWeaponId) {
      const wep = WEAPONS[spec.heroWeaponId];
      if (wep && wep.heroId !== profile.selectedHeroId) {
        onSelectHero(wep.heroId);
      }
    }
  };

  async function handleExportGlb(spec: WeaponAssetSpec) {
    let obj: ReturnType<typeof buildCatalogAssetMesh> | null = null;
    try {
      setExportingId(spec.id);
      setExportNotice(null);
      obj = buildCatalogAssetMesh(spec, spec.heroWeaponId ? activeSkinColor : undefined);
      await exportWeaponAsGlb(obj, spec.fileName);
      setExportNotice(`Exported ${spec.fileName} from live 3D mesh.`);
    } catch (err) {
      setExportNotice(
        err instanceof Error ? `Export failed: ${err.message}` : 'GLB export failed.',
      );
    } finally {
      if (obj) disposeObject3D(obj);
      setExportingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-3xl font-display font-bold text-white tracking-wide">
          WEAPON ASSET LIBRARY
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Complete original 3D library: <span className="text-white font-semibold">{primaryCount}</span> primary weapons,{' '}
          <span className="text-white font-semibold">{pistolCount}</span> energy pistols, and{' '}
          <span className="text-white font-semibold">{gadgetCount}</span> non-explosive gadgets — live 3D preview &amp; real{' '}
          <span className="font-mono text-sky-300">.GLB</span> export.
        </p>
      </div>

      {/* Category Filter Tabs */}
      <div className="grid grid-cols-4 gap-1.5">
        {(
          [
            { id: 'all', label: `ALL (${WEAPON_ASSET_LIBRARY.length})` },
            { id: 'primary_weapons', label: `PRIMARY (${primaryCount})` },
            { id: 'pistols', label: `PISTOLS (${pistolCount})` },
            { id: 'gadgets', label: `GADGETS (${gadgetCount})` },
          ] as Array<{ id: AssetFilter; label: string }>
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`py-1.5 px-2 text-[10px] font-display font-bold tracking-wider border cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#2B8CFF] border-[#2B8CFF] text-white'
                  : 'bg-[#0B1222]/85 border-white/12 text-slate-300 hover:border-white/35 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable 30-Asset Library Grid */}
      <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto ld-scroll pr-1">
        {visibleAssets.map((spec) => {
          const active = spec.id === activeSpec.id;
          const isFlagship = FLAGSHIP_IDS.has(spec.id);
          const isGadgetItem = spec.folder === 'gadgets';
          return (
            <button
              key={spec.id}
              onClick={() => handleSelectAsset(spec)}
              className={`p-2 border text-left cursor-pointer transition-colors ${
                active
                  ? isGadgetItem
                    ? 'bg-purple-950/75 border-purple-400 text-white'
                    : 'bg-slate-800/95 border-white text-white'
                  : isGadgetItem
                    ? 'bg-[#0B1222]/85 border-purple-500/25 text-slate-200 hover:border-purple-400/60'
                    : 'bg-[#0B1222]/85 border-white/10 text-slate-300 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  {spec.referenceImage ? (
                    <img
                      src={spec.referenceImage}
                      alt={spec.name}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 object-contain border border-white/20 bg-slate-950 shrink-0"
                    />
                  ) : (
                    <span
                      className="w-2.5 h-2.5 shrink-0 border border-white/25"
                      style={{ backgroundColor: spec.colorPalette[2] || spec.colorPalette[0] }}
                    />
                  )}
                  <span className="font-display font-bold text-xs truncate">{spec.name}</span>
                </div>
                {isFlagship ? (
                  <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
                ) : isGadgetItem ? (
                  <Box className="w-3 h-3 text-purple-300 shrink-0" />
                ) : null}
              </div>
              <div className="text-[10px] text-slate-400 mt-1 flex items-center justify-between gap-1 font-mono">
                <span className="truncate">{spec.folder}/</span>
                <span className={isGadgetItem ? 'text-purple-300 shrink-0' : 'text-sky-400 shrink-0'}>
                  {spec.heroWeaponId ? HERO_MAP[WEAPONS[spec.heroWeaponId].heroId]?.name : '3D'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Asset Detail & Real GLB Export */}
      <div className="bg-[#0B1222]/92 border border-white/15 p-4 space-y-4">
        <div className="flex items-start gap-3.5">
          {activeSpec.referenceImage && (
            <div className="w-24 h-20 shrink-0 border border-white/20 bg-slate-950 overflow-hidden">
              <img
                src={activeSpec.referenceImage}
                alt={activeSpec.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain p-1"
              />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-mono text-sky-400 uppercase tracking-wider truncate">
                  {activeSpec.fileName}
                </div>
                <h3 className="text-xl font-display font-bold text-white leading-tight mt-0.5 truncate">
                  {activeSpec.name}
                </h3>
              </div>
              <button
                onClick={() => void handleExportGlb(activeSpec)}
                disabled={exportingId === activeSpec.id}
                className="px-2.5 py-1.5 bg-[#2B8CFF] hover:bg-sky-500 disabled:opacity-60 text-white text-[11px] font-display font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                {exportingId === activeSpec.id ? 'EXPORTING…' : 'EXPORT .GLB'}
              </button>
            </div>
            <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
              {activeSpec.visualDescription}
            </p>
          </div>
        </div>

        {exportNotice && (
          <div className="text-[11px] font-mono text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 px-3 py-1.5">
            {exportNotice}
          </div>
        )}

        {/* Combat Stats (for playable hero signature weapons) */}
        {!isGadget && activeWeapon && (
          <div className="grid grid-cols-4 gap-2 text-center font-mono bg-slate-950/75 border border-white/10 p-2.5">
            <div>
              <div className="text-[9px] text-slate-400">DAMAGE</div>
              <div className="text-base font-bold text-white">{activeWeapon.damage}</div>
            </div>
            <div>
              <div className="text-[9px] text-slate-400">RATE/S</div>
              <div className="text-base font-bold text-white">{activeWeapon.fireRate}</div>
            </div>
            <div>
              <div className="text-[9px] text-slate-400">MAG</div>
              <div className="text-base font-bold text-white">{activeWeapon.magazineSize}</div>
            </div>
            <div>
              <div className="text-[9px] text-slate-400">RELOAD</div>
              <div className="text-base font-bold text-white">{activeWeapon.reloadSec}s</div>
            </div>
          </div>
        )}

        {/* Full PBR Specification Panel */}
        <div className="border-t border-white/10 pt-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-display font-bold text-white tracking-wider">
              PBR MATERIAL SPECIFICATIONS
            </span>
            <div className="flex items-center gap-1">
              {activeSpec.colorPalette.map((hex, i) => (
                <span
                  key={`${hex}-${i}`}
                  title={hex}
                  className="w-4 h-4 border border-white/25"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1.5 max-h-36 overflow-y-auto ld-scroll pr-1">
            {activeSpec.materials.map((m) => (
              <div
                key={m.materialName}
                className="bg-slate-950/80 border border-white/10 p-2 text-[10px] font-mono space-y-0.5"
              >
                <div className="flex items-center justify-between text-white">
                  <span className="flex items-center gap-1.5 font-sans font-semibold text-[11px]">
                    <span
                      className="w-2.5 h-2.5 border border-white/30"
                      style={{ backgroundColor: m.baseColor }}
                    />
                    {m.materialName}
                  </span>
                  <span className="text-slate-400">
                    M:{m.metallic.toFixed(2)} · R:{m.roughness.toFixed(2)}
                  </span>
                </div>
                <div className="text-slate-400 flex flex-wrap justify-between gap-x-2">
                  <span>Map: {m.normalMap}</span>
                  <span>Emit: {m.emission}</span>
                </div>
                <div className="text-slate-500">Res: {m.textureResolution}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 text-[10px] bg-slate-950/60 border border-white/10 p-2.5 font-mono">
            <div>
              <div className="text-slate-500">POLY BUDGET (LP / HQ)</div>
              <div className="text-slate-200 mt-0.5">
                {activeSpec.polyBudgetLow} / {activeSpec.polyBudgetHigh}
              </div>
            </div>
            <div>
              <div className="text-slate-500">STATUS</div>
              <div className="text-emerald-400 mt-0.5">
                {FLAGSHIP_IDS.has(activeSpec.id)
                  ? 'FLAGSHIP · LIVE GLB'
                  : 'BUILT 3D · LIVE GLB'}
              </div>
            </div>
          </div>

          <div className="space-y-1.5 text-[11px] text-slate-300 leading-snug">
            <div>
              <span className="text-slate-500 font-semibold">Modeling: </span>
              {activeSpec.modelingNotes}
            </div>
            <div>
              <span className="text-slate-500 font-semibold">Textures: </span>
              {activeSpec.textureNotes}
            </div>
            <div>
              <span className="text-slate-500 font-semibold">Animation: </span>
              {activeSpec.animationNotes}
            </div>
          </div>
        </div>

        {/* Weapon Finish Selector (for playable hero weapons) */}
        {!isGadget && activeWeapon && (
          <div className="border-t border-white/10 pt-3">
            <div className="text-xs text-slate-400 font-semibold mb-2">Weapon Finish</div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => onEquipWeaponSkin(activeWeapon.id, null)}
                className={`px-3 py-1.5 text-xs border cursor-pointer ${
                  !equippedSkin
                    ? 'border-white bg-slate-800 text-white'
                    : 'border-white/10 text-slate-400'
                }`}
              >
                Factory
              </button>
              {weaponSkins.map((sk) => {
                const owned = profile.ownedItemIds.includes(sk.id);
                const eq = equippedSkin === sk.id;
                return (
                  <button
                    key={sk.id}
                    disabled={!owned}
                    onClick={() => onEquipWeaponSkin(activeWeapon.id, sk.id)}
                    className={`px-3 py-1.5 text-xs border flex items-center gap-1.5 cursor-pointer disabled:opacity-45 ${
                      eq
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-white/10 text-slate-300'
                    }`}
                  >
                    <span className="w-2.5 h-2.5" style={{ backgroundColor: sk.color }} />
                    {sk.name}
                    {!owned && <Lock className="w-3 h-3 text-slate-500" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface MapsScreenProps {
  profile: PlayerProfile;
  onSelectMap: (mapId: MapId) => void;
  onQuickPlayMap: (mapId: MapId, isZombie: boolean) => void;
}

export const MapsScreen: React.FC<MapsScreenProps> = ({
  profile,
  onSelectMap,
  onQuickPlayMap,
}) => {
  const [inspectId, setInspectId] = useState<MapId>(
    MAPS.some((m) => m.id === profile.selectedMapId) ? profile.selectedMapId : 'dust_district',
  );
  const inspected = MAPS.find((m) => m.id === inspectId) || MAPS[0];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-3xl font-display font-bold text-white tracking-wide">
          THREE ORIGINAL DISTRICTS
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Exact-scale top-down tactical layouts (Phase 1) paired with fully playable 3D arenas, spawns, ramps, catwalks, and minimaps.
        </p>
      </div>

      {/* Reference Showcase Banner (User Attachment) */}
      <div className="border border-white/15 bg-slate-950 overflow-hidden">
        <img
          src="/assets/aistudio/image_53b1473b.png"
          alt="Dust District, Warehouse District, and Reactor District reference overview"
          referrerPolicy="no-referrer"
          className="w-full max-h-48 object-cover object-top"
        />
      </div>

      {/* 3 Map Blueprint Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {MAPS.map((m) => {
          const selected = profile.selectedMapId === m.id;
          const active = inspectId === m.id;
          return (
            <div
              key={m.id}
              onClick={() => setInspectId(m.id)}
              className={`bg-[#0B1222]/92 border overflow-hidden transition-colors cursor-pointer ${
                active
                  ? 'border-amber-400'
                  : selected
                    ? 'border-[#2B8CFF]'
                    : 'border-white/12 hover:border-white/30'
              }`}
            >
              <div className="h-44 p-2.5 bg-slate-950 flex items-center justify-center">
                <TacticalMapSvg mapId={m.id} />
              </div>
              <div className="p-3 space-y-2 border-t border-white/10">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-display font-bold text-white leading-none">
                      {m.name}
                    </h3>
                    <div className="text-[11px] font-mono text-amber-400 mt-1">
                      {m.widthMeters}m × {m.depthMeters}m
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">{m.difficulty}</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                  {m.description}
                </p>
                <div className="flex gap-1.5 pt-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectMap(m.id);
                    }}
                    className="flex-1 py-1.5 border border-white/15 text-[11px] text-slate-200 hover:bg-white/5 cursor-pointer"
                  >
                    {selected ? 'Selected' : 'Select'}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickPlayMap(m.id, false);
                    }}
                    className="flex-1 py-1.5 bg-[#2B8CFF] hover:bg-sky-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" /> Play
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Expanded Tactical Spec Panel for Inspected Map */}
      <div className="bg-[#0B1222]/92 border border-white/15 p-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        <div className="h-64 p-3 bg-slate-950 border border-white/10 flex items-center justify-center">
          <TacticalMapSvg mapId={inspected.id} />
        </div>
        <div className="space-y-3">
          <div>
            <div className="text-[10px] font-mono text-sky-400 uppercase tracking-wider">
              {inspected.atmosphere} · 3v3 & ZOMBIES
            </div>
            <h3 className="text-2xl font-display font-bold text-white">{inspected.name}</h3>
            <div className="text-xs font-mono text-amber-400 mt-0.5">
              Exact Dimensions: {inspected.widthMeters} meters × {inspected.depthMeters} meters (6 spawns)
            </div>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{inspected.description}</p>
          {inspected.sectors && (
            <div>
              <div className="text-[10px] font-mono text-slate-500 mb-1">SECTORS & ROUTES</div>
              <div className="flex flex-wrap gap-1.5">
                {inspected.sectors.map((s) => (
                  <span
                    key={s}
                    className="px-2 py-0.5 bg-slate-900 border border-white/10 text-[10px] text-slate-200"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
          {inspected.assetSummary && (
            <div>
              <div className="text-[10px] font-mono text-slate-500 mb-1">3D ENVIRONMENT ASSETS</div>
              <div className="flex flex-wrap gap-1.5">
                {inspected.assetSummary.map((a) => (
                  <span
                    key={a}
                    className="px-2 py-0.5 bg-sky-950/50 border border-sky-500/20 text-[10px] text-sky-300"
                  >
                    {a}
                  </span>
                ))}
              </div>
            </div>
          )}
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => onQuickPlayMap(inspected.id, false)}
              className="px-4 py-2 bg-[#2B8CFF] hover:bg-sky-500 text-white text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> DEPLOY 3V3
            </button>
            <button
              onClick={() => onQuickPlayMap(inspected.id, true)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-display font-bold cursor-pointer"
            >
              ZOMBIES MODE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
