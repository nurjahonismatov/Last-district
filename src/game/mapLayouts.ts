import type { MapId } from '../../shared/types.ts';

export interface LayoutRect {
  x: number; // center X in meters
  z: number; // center Z in meters
  w: number; // width X in meters
  d: number; // depth Z in meters
  kind: 'building' | 'rooftop' | 'warehouse' | 'container' | 'cover' | 'landmark' | 'sector' | 'bridge';
  label?: string;
  color?: string;
}

export interface TacticalMapLayout {
  id: MapId;
  name: string;
  widthMeters: number;
  depthMeters: number;
  halfW: number;
  halfD: number;
  bgColor: string;
  gridColor: string;
  blueSpawns: Array<[number, number]>;
  redSpawns: Array<[number, number]>;
  routes: Array<Array<[number, number]>>;
  rects: LayoutRect[];
  zones: Array<{ x: number; z: number; label: string; color: string }>;
}

/**
 * Exact, dimension-accurate tactical layouts shared by:
 * 1) The Maps screen Top-Down SVG Tactical Viewer (Phase 1 deliverable)
 * 2) The in-game HUD Minimap
 * 3) The 3D arena builders & spawn points
 */
export const MAP_LAYOUTS: Record<MapId, TacticalMapLayout> = {
  // =========================================================================
  // MAP 01: DUST DISTRICT — EXACT 60m (X) × 70m (Z)
  // Blue FORCES spawn West (-X), Red RAIDERS spawn East (+X)
  // =========================================================================
  dust_district: {
    id: 'dust_district',
    name: 'DUST DISTRICT',
    widthMeters: 60,
    depthMeters: 70,
    halfW: 30,
    halfD: 35,
    bgColor: '#2d2318',
    gridColor: 'rgba(245, 198, 120, 0.14)',
    blueSpawns: [
      [-24, -6],
      [-25, 0],
      [-24, 6],
    ],
    redSpawns: [
      [24, -6],
      [25, 0],
      [24, 6],
    ],
    routes: [
      // North main street
      [[-24, -6], [-18, -21], [0, -21], [18, -21], [24, -6]],
      // Center fountain route
      [[-24, 0], [-10, 0], [0, 0], [10, 0], [24, 0]],
      // South bazaar street
      [[-24, 6], [-18, 21], [0, 21], [18, 21], [24, 6]],
    ],
    rects: [
      // Corner accessible rooftop buildings
      { x: -19, z: -27, w: 12, d: 10, kind: 'rooftop', label: 'NW TERRACE', color: '#d6b88e' },
      { x: 19, z: -27, w: 12, d: 10, kind: 'rooftop', label: 'NE TERRACE', color: '#d6b88e' },
      { x: -19, z: 27, w: 12, d: 10, kind: 'rooftop', label: 'SW TERRACE', color: '#d6b88e' },
      { x: 19, z: 27, w: 12, d: 10, kind: 'rooftop', label: 'SE TERRACE', color: '#d6b88e' },

      // North & South sandstone buildings
      { x: 0, z: -28, w: 16, d: 8, kind: 'building', label: 'NORTH HOUSE', color: '#c9a679' },
      { x: 0, z: 28, w: 16, d: 8, kind: 'building', label: 'SOUTH HOUSE', color: '#c9a679' },

      // Courtyard inner arch houses framing mid alleys
      { x: -10, z: -11, w: 6, d: 7, kind: 'building', color: '#b99364' },
      { x: 10, z: -11, w: 6, d: 7, kind: 'building', color: '#b99364' },
      { x: -10, z: 11, w: 6, d: 7, kind: 'building', color: '#b99364' },
      { x: 10, z: 11, w: 6, d: 7, kind: 'building', color: '#b99364' },

      // Central courtyard fountain landmark
      { x: 0, z: 0, w: 7, d: 7, kind: 'landmark', label: 'FOUNTAIN', color: '#38bdf8' },

      // Spawn wall cover & market crates
      { x: -17, z: 0, w: 2.2, d: 6, kind: 'cover', color: '#9c7849' },
      { x: 17, z: 0, w: 2.2, d: 6, kind: 'cover', color: '#9c7849' },
      { x: 0, z: -15, w: 5.5, d: 2, kind: 'cover', color: '#8f4730' },
      { x: 0, z: 15, w: 5.5, d: 2, kind: 'cover', color: '#8f4730' },
    ],
    zones: [
      { x: -24, z: -14, label: 'BLUE FORCES', color: '#3b82f6' },
      { x: 24, z: -14, label: 'RED RAIDERS', color: '#f43f5e' },
      { x: 0, z: -21, label: 'NORTH STREET', color: '#f59e0b' },
      { x: 0, z: 0, label: 'COURTYARD', color: '#fde68a' },
      { x: 0, z: 21, label: 'SOUTH BAZAAR', color: '#f59e0b' },
    ],
  },

  // =========================================================================
  // MAP 02: WAREHOUSE DISTRICT — EXACT 100m (X) × 100m (Z)
  // Blue FORCES spawn West (-X), Red RAIDERS spawn East (+X)
  // =========================================================================
  warehouse_district: {
    id: 'warehouse_district',
    name: 'WAREHOUSE DISTRICT',
    widthMeters: 100,
    depthMeters: 100,
    halfW: 50,
    halfD: 50,
    bgColor: '#1b222c',
    gridColor: 'rgba(148, 163, 184, 0.14)',
    blueSpawns: [
      [-41, -8],
      [-42, 0],
      [-41, 8],
    ],
    redSpawns: [
      [41, -8],
      [42, 0],
      [41, 8],
    ],
    routes: [
      [[-41, -8], [-22, -32], [0, -32], [22, -32], [41, -8]],
      [[-42, 0], [-18, 0], [0, 0], [18, 0], [42, 0]],
      [[-41, 8], [-22, 32], [0, 32], [22, 32], [41, 8]],
    ],
    rects: [
      // Large Central B2 Warehouse (walkable interior + upper catwalk!)
      { x: 0, z: 0, w: 28, d: 24, kind: 'warehouse', label: 'B2 WAREHOUSE', color: '#3b82f6' },

      // Two flanking smaller warehouses
      { x: 0, z: -36, w: 32, d: 14, kind: 'warehouse', label: 'NORTH BAY', color: '#64748b' },
      { x: 0, z: 36, w: 32, d: 14, kind: 'warehouse', label: 'SOUTH BAY', color: '#64748b' },

      // Upper exterior catwalk bridges connecting B2 to flank bays
      { x: 0, z: -20.5, w: 4.5, d: 17, kind: 'bridge', color: '#f59e0b' },
      { x: 0, z: 20.5, w: 4.5, d: 17, kind: 'bridge', color: '#f59e0b' },

      // Shipping containers (blue, red, ochre)
      { x: -25, z: -18, w: 9, d: 3.4, kind: 'container', color: '#2563eb' },
      { x: -25, z: 18, w: 9, d: 3.4, kind: 'container', color: '#dc2626' },
      { x: 25, z: -18, w: 9, d: 3.4, kind: 'container', color: '#dc2626' },
      { x: 25, z: 18, w: 9, d: 3.4, kind: 'container', color: '#2563eb' },
      { x: -30, z: -4, w: 3.4, d: 9, kind: 'container', color: '#d97706' },
      { x: 30, z: 4, w: 3.4, d: 9, kind: 'container', color: '#d97706' },
      { x: -24, z: -36, w: 8, d: 3.4, kind: 'container', color: '#334155' },
      { x: 24, z: -36, w: 8, d: 3.4, kind: 'container', color: '#2563eb' },
      { x: -24, z: 36, w: 8, d: 3.4, kind: 'container', color: '#dc2626' },
      { x: 24, z: 36, w: 8, d: 3.4, kind: 'container', color: '#334155' },
    ],
    zones: [
      { x: -41, z: -18, label: 'WEST DOCK (BLUE)', color: '#3b82f6' },
      { x: 41, z: -18, label: 'EAST DOCK (RED)', color: '#f43f5e' },
      { x: 0, z: -36, label: 'NORTH BAY', color: '#cbd5e1' },
      { x: 0, z: 0, label: 'B2 WAREHOUSE', color: '#f59e0b' },
      { x: 0, z: 36, label: 'SOUTH BAY', color: '#cbd5e1' },
    ],
  },

  // =========================================================================
  // MAP 03: REACTOR DISTRICT — EXACT 250m (X) × 250m (Z)
  // 5 Distinct Subareas: Reactor Core, Control Sector, Research Wing,
  // Maintenance Sector, Transit Sector
  // =========================================================================
  reactor_district: {
    id: 'reactor_district',
    name: 'REACTOR DISTRICT',
    widthMeters: 250,
    depthMeters: 250,
    halfW: 125,
    halfD: 125,
    bgColor: '#0e1428',
    gridColor: 'rgba(56, 189, 248, 0.14)',
    blueSpawns: [
      [-102, -12],
      [-104, 0],
      [-102, 12],
    ],
    redSpawns: [
      [102, -12],
      [104, 0],
      [102, 12],
    ],
    routes: [
      // Outer North Control Loop
      [[-102, -12], [-74, -74], [0, -78], [74, -74], [102, -12]],
      // Main Transit Skybridge through Reactor Core
      [[-104, 0], [-42, 0], [0, 0], [42, 0], [104, 0]],
      // Outer South Research Loop
      [[-102, 12], [-74, 74], [0, 78], [74, 74], [102, 12]],
    ],
    rects: [
      // 1. REACTOR CORE (Center)
      { x: 0, z: 0, w: 62, d: 62, kind: 'landmark', label: 'REACTOR CORE', color: '#38bdf8' },

      // 2. CONTROL SECTOR (North Wing)
      { x: 0, z: -78, w: 88, d: 46, kind: 'sector', label: 'CONTROL SECTOR', color: '#a855f7' },

      // 3. RESEARCH WING (South Wing)
      { x: 0, z: 78, w: 88, d: 46, kind: 'sector', label: 'RESEARCH WING', color: '#10b981' },

      // 4. MAINTENANCE SECTOR (4 Corner Machinery Bays)
      { x: -76, z: -74, w: 48, d: 44, kind: 'building', label: 'MAINT NW', color: '#475569' },
      { x: 76, z: -74, w: 48, d: 44, kind: 'building', label: 'MAINT NE', color: '#475569' },
      { x: -76, z: 74, w: 48, d: 44, kind: 'building', label: 'MAINT SW', color: '#475569' },
      { x: 76, z: 74, w: 48, d: 44, kind: 'building', label: 'MAINT SE', color: '#475569' },

      // 5. TRANSIT SECTOR (West Blue & East Red Elevator Hubs + Bridges)
      { x: -96, z: 0, w: 34, d: 52, kind: 'warehouse', label: 'TRANSIT W', color: '#2563eb' },
      { x: 96, z: 0, w: 34, d: 52, kind: 'warehouse', label: 'TRANSIT E', color: '#dc2626' },

      // Elevated Steel Skybridges connecting Transit, Control & Research to Core
      { x: -55, z: 0, w: 50, d: 14, kind: 'bridge', color: '#06b6d4' },
      { x: 55, z: 0, w: 50, d: 14, kind: 'bridge', color: '#06b6d4' },
      { x: 0, z: -43, w: 16, d: 28, kind: 'bridge', color: '#a855f7' },
      { x: 0, z: 43, w: 16, d: 28, kind: 'bridge', color: '#10b981' },
    ],
    zones: [
      { x: 0, z: 0, label: 'REACTOR CORE', color: '#22d3ee' },
      { x: 0, z: -78, label: 'CONTROL SECTOR', color: '#c084fc' },
      { x: 0, z: 78, label: 'RESEARCH WING', color: '#34d399' },
      { x: -76, z: -74, label: 'MAINTENANCE', color: '#94a3b8' },
      { x: 76, z: 74, label: 'MAINTENANCE', color: '#94a3b8' },
      { x: -96, z: -34, label: 'TRANSIT (BLUE)', color: '#60a5fa' },
      { x: 96, z: -34, label: 'TRANSIT (RED)', color: '#fb7185' },
    ],
  },
};
