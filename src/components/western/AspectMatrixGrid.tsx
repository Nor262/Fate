'use client';

import React, { useMemo, useState } from 'react';
import { AstroGlyph } from './AstroGlyph.tsx';
import type { Language, WesternAspect, WesternPlanet } from '../../engines/types.ts';

interface AspectMatrixGridProps {
  planets: WesternPlanet[];
  aspects: WesternAspect[];
  lang: Language;
  onHighlightPair?: (planetA: string | null, planetB: string | null) => void;
}

export function AspectMatrixGrid({
  planets,
  aspects,
  lang,
  onHighlightPair,
}: AspectMatrixGridProps) {
  const bodies = useMemo(() => planets.slice(0, 10), [planets]);
  const [selected, setSelected] = useState<WesternAspect | null>(null);

  const aspectLookup = useMemo(() => {
    const map = new Map<string, WesternAspect>();
    for (const asp of aspects) {
      map.set(`${asp.planetA}::${asp.planetB}`, asp);
      map.set(`${asp.planetB}::${asp.planetA}`, asp);
    }
    return map;
  }, [aspects]);

  const natureColor = (nature: WesternAspect['nature']) => {
    if (nature === 'harmonious') return 'text-emerald-400';
    if (nature === 'challenging') return 'text-rose-400';
    return 'text-amber-300';
  };

  return (
    <section className="rounded-lg border border-hairline bg-surface p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-lg font-semibold text-ink">
            {lang === 'vi' ? 'Ma Trận Góc Chiếu (Aspect Grid)' : 'Interactive Aspect Matrix'}
          </h2>
          <p className="text-xs text-muted">
            {lang === 'vi'
              ? 'Nhấp vào ô góc chiếu để xem độ lệch (orb) và tô sáng dây nối trên vòng tròn.'
              : 'Click any cell to inspect exact orb and highlight the chord on the natal wheel.'}
          </p>
        </div>
        {selected && (
          <div className="text-xs px-3 py-1.5 rounded-md border border-accent/50 bg-bg text-ink flex items-center gap-2">
            <AstroGlyph glyphKey={selected.type} size={15} className={natureColor(selected.nature)} />
            <span>
              <strong>{lang === 'vi' ? selected.planetAVi : selected.planetA}</strong>{' '}
              {lang === 'vi' ? selected.nameVi : selected.nameEn}{' '}
              <strong>{lang === 'vi' ? selected.planetBVi : selected.planetB}</strong> · orb{' '}
              <span className="font-data">{selected.orb.toFixed(2)}°</span>
            </span>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="border-collapse text-xs">
          <tbody>
            {bodies.map((rowBody, rIdx) => (
              <tr key={rowBody.id}>
                {bodies.map((colBody, cIdx) => {
                  if (cIdx > rIdx) {
                    return <td key={colBody.id} className="w-9 h-9" />;
                  }
                  if (cIdx === rIdx) {
                    return (
                      <td
                        key={colBody.id}
                        className="w-9 h-9 border border-hairline bg-bg/90 text-center align-middle"
                        title={lang === 'vi' ? rowBody.nameVi : rowBody.nameEn}
                      >
                        <AstroGlyph glyphKey={rowBody.id} size={16} className="text-accent" />
                      </td>
                    );
                  }
                  const asp = aspectLookup.get(`${rowBody.nameEn}::${colBody.nameEn}`);
                  const isSelected =
                    selected &&
                    ((selected.planetA === rowBody.nameEn && selected.planetB === colBody.nameEn) ||
                      (selected.planetB === rowBody.nameEn && selected.planetA === colBody.nameEn));
                  return (
                    <td
                      key={colBody.id}
                      className={`w-9 h-9 border border-hairline text-center align-middle transition-colors ${
                        asp ? 'bg-surface hover:bg-bg cursor-pointer' : 'bg-bg/30'
                      } ${isSelected ? 'ring-1 ring-accent bg-bg' : ''}`}
                      onMouseEnter={() => {
                        if (asp && onHighlightPair) onHighlightPair(asp.planetA, asp.planetB);
                      }}
                      onMouseLeave={() => {
                        if (onHighlightPair) onHighlightPair(null, null);
                      }}
                      onClick={() => {
                        if (asp) {
                          setSelected(asp);
                          onHighlightPair?.(asp.planetA, asp.planetB);
                        }
                      }}
                      title={
                        asp
                          ? `${lang === 'vi' ? asp.planetAVi : asp.planetA} ${lang === 'vi' ? asp.nameVi : asp.nameEn} ${lang === 'vi' ? asp.planetBVi : asp.planetB} (orb ${asp.orb.toFixed(1)}°)`
                          : ''
                      }
                    >
                      {asp ? (
                        <div className="flex flex-col items-center justify-center leading-none">
                          <AstroGlyph glyphKey={asp.type} size={14} className={natureColor(asp.nature)} />
                          <span className="font-data text-[8px] text-muted mt-0.5">
                            {asp.orb.toFixed(0)}°
                          </span>
                        </div>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
