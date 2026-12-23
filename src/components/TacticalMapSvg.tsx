import React from 'react';
import type { MapId } from '../../shared/types.ts';
import { MAP_LAYOUTS } from '../game/mapLayouts.ts';

interface TacticalMapSvgProps {
  mapId: MapId;
  compact?: boolean;
  className?: string;
}

/**
 * Exact dimension-accurate Top-Down Tactical SVG Blueprint driven directly from MAP_LAYOUTS.
 * Used both as Phase 1 tactical previews on the Maps screen and as live HUD minimap geometry.
 */
export const TacticalMapSvg: React.FC<TacticalMapSvgProps> = React.memo(({
  mapId,
  compact = false,
  className = '',
}) => {
  const layout = MAP_LAYOUTS[mapId];
  const vw = layout.widthMeters;
  const vh = layout.depthMeters;
  const halfW = layout.halfW;
  const halfD = layout.halfD;

  const toX = (wx: number) => wx + halfW;
  const toY = (wz: number) => wz + halfD;
  const strokeUnit = Math.max(0.4, vw / 180);

  return (
    <svg
      viewBox={`0 0 ${vw} ${vh}`}
      className={`block w-full h-full ${className}`}
      style={{ backgroundColor: layout.bgColor }}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`${layout.name} top-down tactical layout (${layout.widthMeters}m x ${layout.depthMeters}m)`}
    >
      {/* Subtle tactical grid */}
      {!compact &&
        Array.from({ length: Math.floor(vw / 10) + 1 }, (_, i) => (
          <line
            key={`gx-${i}`}
            x1={i * 10}
            y1={0}
            x2={i * 10}
            y2={vh}
            stroke={layout.gridColor}
            strokeWidth={strokeUnit * 0.45}
          />
        ))}
      {!compact &&
        Array.from({ length: Math.floor(vh / 10) + 1 }, (_, i) => (
          <line
            key={`gz-${i}`}
            x1={0}
            y1={i * 10}
            x2={vw}
            y2={i * 10}
            stroke={layout.gridColor}
            strokeWidth={strokeUnit * 0.45}
          />
        ))}

      {/* Main tactical routes */}
      {layout.routes.map((pts, idx) => (
        <polyline
          key={`route-${idx}`}
          points={pts.map(([x, z]) => `${toX(x)},${toY(z)}`).join(' ')}
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth={strokeUnit * 1.4}
          strokeDasharray={`${strokeUnit * 2.5} ${strokeUnit * 2}`}
          strokeLinejoin="round"
        />
      ))}

      {/* Structures, buildings, warehouses, rooftops, bridges, containers */}
      {layout.rects.map((r, i) => {
        const rx = toX(r.x - r.w / 2);
        const ry = toY(r.z - r.d / 2);
        const isLandmark = r.kind === 'landmark';
        const isBridge = r.kind === 'bridge';
        const isWarehouse = r.kind === 'warehouse';
        const fill = r.color || '#64748b';
        const opacity = isBridge ? 0.55 : isLandmark ? 0.42 : isWarehouse ? 0.48 : 0.72;

        return (
          <g key={`rect-${i}`}>
            <rect
              x={rx}
              y={ry}
              width={r.w}
              height={r.d}
              rx={isLandmark ? r.w * 0.28 : strokeUnit * 0.6}
              fill={fill}
              fillOpacity={opacity}
              stroke={isLandmark || isWarehouse || r.kind === 'sector' ? fill : 'rgba(255,255,255,0.35)'}
              strokeWidth={strokeUnit * 0.7}
            />
            {!compact && r.label && (
              <text
                x={toX(r.x)}
                y={toY(r.z) + vw * 0.012}
                fill="#f8fafc"
                fontSize={Math.max(2.1, vw * 0.028)}
                fontWeight="700"
                textAnchor="middle"
                style={{ fontFamily: 'Chakra Petch, sans-serif' }}
              >
                {r.label}
              </text>
            )}
          </g>
        );
      })}

      {/* 6 Spawn points (3 Blue FORCES / 3 Red RAIDERS) */}
      {layout.blueSpawns.map(([sx, sz], i) => (
        <circle
          key={`bs-${i}`}
          cx={toX(sx)}
          cy={toY(sz)}
          r={Math.max(1.2, vw * 0.018)}
          fill="#3b82f6"
          stroke="#dbeafe"
          strokeWidth={strokeUnit * 0.5}
        />
      ))}
      {layout.redSpawns.map(([sx, sz], i) => (
        <circle
          key={`rs-${i}`}
          cx={toX(sx)}
          cy={toY(sz)}
          r={Math.max(1.2, vw * 0.018)}
          fill="#f43f5e"
          stroke="#ffe4e6"
          strokeWidth={strokeUnit * 0.5}
        />
      ))}

      {/* Zone callouts */}
      {!compact &&
        layout.zones.map((z, i) => (
          <text
            key={`z-${i}`}
            x={toX(z.x)}
            y={toY(z.z)}
            fill={z.color}
            fontSize={Math.max(2.0, vw * 0.026)}
            fontWeight="700"
            textAnchor="middle"
            style={{ fontFamily: 'JetBrains Mono, monospace' }}
          >
            {z.label}
          </text>
        ))}

      {/* Perimeter border */}
      <rect
        x={strokeUnit * 0.5}
        y={strokeUnit * 0.5}
        width={vw - strokeUnit}
        height={vh - strokeUnit}
        fill="none"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth={strokeUnit}
      />
    </svg>
  );
});
TacticalMapSvg.displayName = 'TacticalMapSvg';
