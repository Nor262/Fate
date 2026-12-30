'use client';

import React from 'react';
import type { ZiWeiPalace } from '../../engines/types.ts';

interface ZiWeiSvgOverlayProps {
  palaces: ZiWeiPalace[];
  selectedBranch: number;
  showFlyingLines: boolean;
}

const MUTAGEN_STROKE: Record<string, string> = {
  'Hóa Lộc': '#2E8B57',
  'Hóa Quyền': '#C44D29',
  'Hóa Khoa': '#2B6CB0',
  'Hóa Kỵ': '#B91C1C',
};

function anchorForPalace(p: ZiWeiPalace): { x: number; y: number } {
  // Normalized 1000 x 1000 coordinate system over the locked 4x4 grid.
  // Anchors sit slightly toward the inner border of each cell so arrows enter the center court cleanly.
  const cx = (p.gridCol + 0.5) * 250;
  const cy = (p.gridRow + 0.5) * 250;
  const dx = cx === 500 ? 0 : cx < 500 ? 70 : -70;
  const dy = cy === 500 ? 0 : cy < 500 ? 70 : -70;
  return { x: cx + dx, y: cy + dy };
}

export function ZiWeiSvgOverlay({
  palaces,
  selectedBranch,
  showFlyingLines,
}: ZiWeiSvgOverlayProps) {
  const origin = palaces.find((p) => p.branchIndex === selectedBranch);
  if (!origin) return null;

  const byBranch = new Map<number, ZiWeiPalace>();
  for (const p of palaces) byBranch.set(p.branchIndex, p);

  const p0 = anchorForPalace(origin);
  const opposite = byBranch.get(origin.sanFangSiZheng[1]);
  const trineA = byBranch.get(origin.sanFangSiZheng[2]);
  const trineB = byBranch.get(origin.sanFangSiZheng[3]);

  const oppPt = opposite ? anchorForPalace(opposite) : null;
  const triAPt = trineA ? anchorForPalace(trineA) : null;
  const triBPt = trineB ? anchorForPalace(trineB) : null;

  return (
    <svg
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-10"
    >
      <defs>
        {Object.entries(MUTAGEN_STROKE).map(([key, color]) => (
          <marker
            key={key}
            id={`ziwei-arrow-${key.replace(/\s+/g, '-')}`}
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 7 3.5, 0 7" fill={color} />
          </marker>
        ))}
      </defs>

      {/* Tam Phương triangle */}
      {triAPt && triBPt && (
        <polygon
          points={`${p0.x},${p0.y} ${triAPt.x},${triAPt.y} ${triBPt.x},${triBPt.y}`}
          fill="var(--accent-primary)"
          fillOpacity="0.045"
          stroke="var(--accent-secondary)"
          strokeWidth="2.2"
          strokeDasharray="8 6"
          opacity="0.65"
        />
      )}

      {/* Tứ Chính opposition line */}
      {oppPt && (
        <line
          x1={p0.x}
          y1={p0.y}
          x2={oppPt.x}
          y2={oppPt.y}
          stroke="var(--accent-primary)"
          strokeWidth="2.4"
          strokeDasharray="10 6"
          opacity="0.72"
        />
      )}

      {/* Flying Star (Phi Hóa Tứ Hóa) curved trajectories */}
      {showFlyingLines &&
        origin.flyingMutagens.map((fm, idx) => {
          const target = byBranch.get(fm.targetBranchIndex);
          if (!target) return null;
          const color = MUTAGEN_STROKE[fm.mutagen] ?? '#B91C1C';
          if (fm.isSelfMutagen) {
            return (
              <circle
                key={`${fm.mutagen}-${idx}`}
                cx={p0.x}
                cy={p0.y}
                r={14 + idx * 5}
                fill="none"
                stroke={color}
                strokeWidth="2.5"
                strokeDasharray="4 3"
                opacity="0.88"
              />
            );
          }

          const pt = anchorForPalace(target);
          const midX = (p0.x + pt.x) / 2 + (idx - 1.5) * 24;
          const midY = (p0.y + pt.y) / 2 + (idx - 1.5) * 18;
          return (
            <path
              key={`${fm.mutagen}-${idx}`}
              d={`M ${p0.x} ${p0.y} Q ${midX} ${midY} ${pt.x} ${pt.y}`}
              fill="none"
              stroke={color}
              strokeWidth="2.6"
              opacity="0.88"
              markerEnd={`url(#ziwei-arrow-${fm.mutagen.replace(/\s+/g, '-')})`}
            />
          );
        })}

      <circle cx={p0.x} cy={p0.y} r="7" fill="var(--accent-primary)" opacity="0.85" />
    </svg>
  );
}
