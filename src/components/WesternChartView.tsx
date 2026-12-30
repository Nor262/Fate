'use client';

import React, { useMemo, useState } from 'react';
import { Download, EyeOff, FileCode, Moon } from 'lucide-react';
import { useAppContext } from './AppContext.tsx';
import { calculateWesternChart, resolveAngularCollisions, ZODIAC_SIGNS } from '../engines/western.ts';
import { ASTRO_GLYPHS, getZodiacGlyphKey } from '../utils/astro-glyphs.ts';
import { buildKerykeionSheetSvg, type KerykeionTheme } from '../utils/kerykeion-sheet-svg.ts';
import { downloadSvgString, exportSvgStringAsPng } from '../utils/export-png.ts';
import { AstroGlyph } from './western/AstroGlyph.tsx';
import { AspectMatrixGrid } from './western/AspectMatrixGrid.tsx';
import { AiReadingPanel } from './AiReadingPanel.tsx';
import type { HouseSystem } from '../engines/types.ts';

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 180) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeSectorPath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startDeg: number,
  endDeg: number,
): string {
  const p1 = polar(cx, cy, rOuter, startDeg);
  const p2 = polar(cx, cy, rOuter, endDeg);
  const p3 = polar(cx, cy, rInner, endDeg);
  const p4 = polar(cx, cy, rInner, startDeg);
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${rOuter} ${rOuter} 0 0 0 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)} A ${rInner} ${rInner} 0 0 1 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)} Z`;
}

const ELEMENT_FILL: Record<'Fire' | 'Earth' | 'Air' | 'Water', string> = {
  Fire: 'rgba(224, 96, 72, 0.14)',
  Earth: 'rgba(84, 178, 122, 0.14)',
  Air: 'rgba(98, 162, 236, 0.14)',
  Water: 'rgba(154, 126, 236, 0.14)',
};

const ELEMENT_STROKE: Record<'Fire' | 'Earth' | 'Air' | 'Water', string> = {
  Fire: '#F0836E',
  Earth: '#72CD93',
  Air: '#82B9F6',
  Water: '#B59FF5',
};

function InlineSvgGlyph({
  glyphKey,
  cx,
  cy,
  size,
  color,
  strokeWidth = 1.9,
}: {
  glyphKey: string;
  cx: number;
  cy: number;
  size: number;
  color: string;
  strokeWidth?: number;
}) {
  const def = ASTRO_GLYPHS[glyphKey];
  if (!def) return null;
  const scale = size / 24;
  const tx = cx - size / 2;
  const ty = cy - size / 2;
  return (
    <g transform={`translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${scale.toFixed(4)})`}>
      {def.paths.map((d, idx) => (
        <path
          key={idx}
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {(def.dots ?? []).map((dot, idx) => (
        <circle key={`d-${idx}`} cx={dot.cx} cy={dot.cy} r={dot.r} fill={color} />
      ))}
    </g>
  );
}

export function WesternChartView() {
  const { lang, activeProfile } = useAppContext();

  const [houseSystem, setHouseSystem] = useState<HouseSystem>('placidus');
  const [exportTheme, setExportTheme] = useState<KerykeionTheme>('classic');
  const [anonymizeExport, setAnonymizeExport] = useState(false);
  const [showTransits, setShowTransits] = useState(false);
  const [highlightPair, setHighlightPair] = useState<[string, string] | null>(null);

  const chart = useMemo(
    () => calculateWesternChart(activeProfile, houseSystem),
    [activeProfile, houseSystem],
  );

  const cx = 250;
  const cy = 250;
  const rOuter = 228;
  const rZodiacInner = 192;
  const rHouseInner = 122;
  const rAspect = 114;
  const rPlanet = 166;
  const rDegree = 142;

  const ascOffset = chart.ascendant ?? 0;
  const toWheelAngle = (lon: number) => (((ascOffset - lon) % 360) + 360) % 360;

  const resolvedAngles = useMemo(() => {
    const raw = chart.planets.map((p) => ({
      id: p.id,
      angle: (((ascOffset - p.longitude) % 360) + 360) % 360,
    }));
    return resolveAngularCollisions(raw, 13.5);
  }, [chart.planets, ascOffset]);

  const planetByName = useMemo(
    () => new Map(chart.planets.map((p) => [p.nameEn, p])),
    [chart.planets],
  );

  const majorAspects = useMemo(
    () =>
      chart.aspects.filter((a) =>
        ['conjunction', 'opposition', 'trine', 'square', 'sextile'].includes(a.type),
      ),
    [chart.aspects],
  );

  const deterministicSignature = `${activeProfile.birthDate}-${activeProfile.birthTime ?? 'unknown'}-${activeProfile.latitude}-${activeProfile.longitude}-${chart.effectiveHouseSystem}`;

  const chartSummary = useMemo(() => {
    const bigThree = [
      `Sun: ${chart.planets[0]?.signEn} ${chart.planets[0]?.formattedDegree}`,
      `Moon: ${chart.planets[1]?.signEn} ${chart.planets[1]?.formattedDegree}`,
      chart.ascendantSignEn ? `ASC: ${chart.ascendantSignEn}` : 'ASC: hidden (unknown time)',
    ].join(' | ');
    const elemLine = chart.elementsDistribution.map((e) => `${e.key} ${e.percentage}%`).join(', ');
    const aspLine = majorAspects
      .slice(0, 8)
      .map((a) => `${a.planetA} ${a.nameEn} ${a.planetB} (orb ${a.orb}°)`)
      .join('; ');
    return `Big Three: ${bigThree}. House System: ${chart.effectiveHouseSystem}. Lunar Phase: ${chart.lunarPhase.nameEn} (${chart.lunarPhase.illuminationPct}%). Elements: ${elemLine}. Top Aspects: ${aspLine}.`;
  }, [chart, majorAspects]);

  const ragEntities = useMemo(() => {
    const set = new Set<string>();
    for (const p of chart.planets.slice(0, 7)) {
      set.add(p.nameEn);
      set.add(p.signEn);
    }
    if (chart.ascendantSignEn) set.add(chart.ascendantSignEn);
    return Array.from(set);
  }, [chart]);

  const handleExportPng = async (scale: 2 | 3) => {
    const sheet = buildKerykeionSheetSvg({
      chart,
      lang,
      theme: exportTheme,
      anonymized: anonymizeExport,
    });
    await exportSvgStringAsPng(
      sheet.svg,
      `minh-kinh-natal-${exportTheme}-${activeProfile.birthDate}`,
      sheet.width,
      sheet.height,
      scale,
      sheet.bgColor,
    );
  };

  const handleExportSvg = () => {
    const sheet = buildKerykeionSheetSvg({
      chart,
      lang,
      theme: exportTheme,
      anonymized: anonymizeExport,
    });
    downloadSvgString(sheet.svg, `minh-kinh-natal-${exportTheme}-${activeProfile.birthDate}.svg`);
  };

  return (
    <div className="space-y-8">
      <header className="space-y-4 pb-6 border-b border-hairline">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-accent font-medium">
              {lang === 'vi'
                ? 'Chiêm Tinh Học Tây Phương · Vòng Tròn Vector & Bản Xuất Kerykeion'
                : 'Western Natal Astrology · Pure Vector Wheel & Kerykeion Sheet'}
            </p>
            <h1 className="font-heading text-3xl sm:text-4xl font-semibold text-ink mt-1">
              {lang === 'vi' ? 'Bản Đồ Sao Cá Nhân (Natal Chart)' : 'Personal Natal Chart'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label={lang === 'vi' ? 'Hệ thống Nhà' : 'House System'}
              value={houseSystem}
              onChange={(e) => setHouseSystem(e.target.value as HouseSystem)}
              className="px-2.5 py-1.5 rounded-md bg-surface border border-hairline text-ink"
            >
              <option value="placidus">Placidus</option>
              <option value="whole_sign">Whole Sign</option>
            </select>

            <select
              aria-label={lang === 'vi' ? 'Chủ đề xuất Kerykeion' : 'Kerykeion Export Theme'}
              value={exportTheme}
              onChange={(e) => setExportTheme(e.target.value as KerykeionTheme)}
              className="px-2.5 py-1.5 rounded-md bg-surface border border-hairline text-ink"
            >
              <option value="classic">{lang === 'vi' ? 'Xuất: Cổ điển' : 'Export: Classic'}</option>
              <option value="dark">{lang === 'vi' ? 'Xuất: Đêm Thiên Văn' : 'Export: Dark'}</option>
              <option value="bw">{lang === 'vi' ? 'Xuất: Trắng Đen In Ấn' : 'Export: Print B&W'}</option>
            </select>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-hairline bg-surface cursor-pointer">
              <input
                type="checkbox"
                checked={anonymizeExport}
                onChange={(e) => setAnonymizeExport(e.target.checked)}
              />
              <EyeOff className="w-3.5 h-3.5 text-muted" />
              <span>{lang === 'vi' ? 'Ẩn danh' : 'Anonymize'}</span>
            </label>

            <button
              type="button"
              onClick={() => handleExportPng(2)}
              className="px-3 py-1.5 rounded-md bg-accent text-accent-ink hover:opacity-90 font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG 2x</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportPng(3)}
              className="px-3 py-1.5 rounded-md border border-hairline bg-surface hover:border-accent font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG 3x</span>
            </button>
            <button
              type="button"
              onClick={handleExportSvg}
              className="px-3 py-1.5 rounded-md border border-hairline bg-surface hover:border-accent inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>SVG</span>
            </button>
          </div>
        </div>
      </header>

      {chart.warnings.length > 0 && (
        <div className="rounded-md border border-accent/40 bg-surface p-3.5 text-xs text-ink space-y-1">
          {chart.warnings.map((w, idx) => (
            <p key={idx}>{lang === 'vi' ? w.vi : w.en}</p>
          ))}
        </div>
      )}

      {/* Main Wheel + Positions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Vector Wheel */}
        <section className="lg:col-span-7 rounded-xl border border-hairline bg-[#0E152B] p-4 sm:p-6 flex flex-col items-center space-y-4">
          <div className="w-full flex items-center justify-between text-xs text-[#A9B5CE]">
            <span className="font-data uppercase tracking-wider">
              {chart.effectiveHouseSystem === 'placidus' ? 'Placidus' : 'Whole Sign'} · Tropical
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showTransits}
                onChange={(e) => setShowTransits(e.target.checked)}
              />
              <span>{lang === 'vi' ? 'Hiện Vòng Transit Hôm Nay' : 'Overlay Live Transits'}</span>
            </label>
          </div>

          <svg
            viewBox="0 0 500 500"
            className="w-full max-w-[520px] h-auto select-none"
            role="img"
            aria-label={lang === 'vi' ? 'Vòng tròn Bản Đồ Sao Tây Phương' : 'Western Natal Chart Wheel'}
          >
            <circle cx={cx} cy={cy} r={rOuter + 2} fill="#0E152B" stroke="#2D3B5E" strokeWidth="1.2" />

            {/* 12 Element-tinted Zodiac Sectors + Pure Vector Glyphs */}
            {ZODIAC_SIGNS.map((sign) => {
              const startLon = sign.index * 30;
              const endLon = startLon + 30;
              const a1 = toWheelAngle(startLon);
              const a2 = toWheelAngle(endLon);
              const midA = toWheelAngle(startLon + 15);
              const gPt = polar(cx, cy, (rOuter + rZodiacInner) / 2, midA);

              return (
                <g key={sign.id}>
                  <path
                    d={describeSectorPath(cx, cy, rOuter, rZodiacInner, a1, a2)}
                    fill={ELEMENT_FILL[sign.element]}
                    stroke="#2B395B"
                    strokeWidth="0.9"
                  />
                  <InlineSvgGlyph
                    glyphKey={getZodiacGlyphKey(sign.index)}
                    cx={gPt.x}
                    cy={gPt.y}
                    size={16}
                    color={ELEMENT_STROKE[sign.element]}
                    strokeWidth={2}
                  />
                </g>
              );
            })}

            {/* 1° & 5° degree ticks */}
            {Array.from({ length: 72 }, (_, i) => {
              const deg = i * 5;
              const a = toWheelAngle(deg);
              const isSign = deg % 30 === 0;
              const p1 = polar(cx, cy, rZodiacInner, a);
              const p2 = polar(cx, cy, rZodiacInner - (isSign ? 8 : 4.5), a);
              return (
                <line
                  key={deg}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#68789B"
                  strokeWidth={isSign ? 1.1 : 0.6}
                  opacity={isSign ? 0.8 : 0.5}
                />
              );
            })}

            <circle cx={cx} cy={cy} r={rZodiacInner} fill="none" stroke="#36466D" strokeWidth="1.2" />
            <circle cx={cx} cy={cy} r={rHouseInner} fill="#0B1124" stroke="#36466D" strokeWidth="1" />
            <circle cx={cx} cy={cy} r={rAspect} fill="none" stroke="#283556" strokeWidth="0.7" strokeDasharray="3 3" />

            {/* 12 House Cusps */}
            {chart.houseCuspsDetailed.map((cusp, idx) => {
              const a = toWheelAngle(cusp.longitude);
              const isAngle = idx === 0 || idx === 3 || idx === 6 || idx === 9;
              const pOut = polar(cx, cy, rZodiacInner, a);
              const pIn = polar(cx, cy, rHouseInner, a);

              const nextLon = chart.houseCuspsDetailed[(idx + 1) % 12]?.longitude ?? (cusp.longitude + 30) % 360;
              const span = ((nextLon - cusp.longitude + 360) % 360) || 30;
              const midPt = polar(cx, cy, rHouseInner + 11, toWheelAngle(cusp.longitude + span / 2));

              const angleTag = idx === 0 ? 'ASC' : idx === 3 ? 'IC' : idx === 6 ? 'DSC' : idx === 9 ? 'MC' : '';
              const tagPt = angleTag ? polar(cx, cy, rOuter + 14, a) : null;

              return (
                <g key={cusp.house}>
                  <line
                    x1={pOut.x}
                    y1={pOut.y}
                    x2={pIn.x}
                    y2={pIn.y}
                    stroke={isAngle ? '#E4B85E' : '#2D3C60'}
                    strokeWidth={isAngle ? 1.8 : 0.85}
                  />
                  <text
                    x={midPt.x}
                    y={midPt.y + 3}
                    textAnchor="middle"
                    fontSize="8"
                    fontFamily="monospace"
                    fill="#7C8CB0"
                  >
                    {cusp.house}
                  </text>
                  {tagPt && (
                    <text
                      x={tagPt.x}
                      y={tagPt.y + 3}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="#E4B85E"
                    >
                      {angleTag}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Aspect Chords */}
            {majorAspects.slice(0, 28).map((asp, idx) => {
              const pa = planetByName.get(asp.planetA);
              const pb = planetByName.get(asp.planetB);
              if (!pa || !pb) return null;
              const ptA = polar(cx, cy, rAspect, toWheelAngle(pa.longitude));
              const ptB = polar(cx, cy, rAspect, toWheelAngle(pb.longitude));
              const isHighlighted =
                highlightPair &&
                ((highlightPair[0] === asp.planetA && highlightPair[1] === asp.planetB) ||
                  (highlightPair[1] === asp.planetA && highlightPair[0] === asp.planetB));
              const stroke =
                asp.nature === 'harmonious'
                  ? '#4DC484'
                  : asp.nature === 'challenging'
                    ? '#EE6B64'
                    : '#E4B85E';
              return (
                <line
                  key={idx}
                  x1={ptA.x}
                  y1={ptA.y}
                  x2={ptB.x}
                  y2={ptB.y}
                  stroke={stroke}
                  strokeWidth={isHighlighted ? 2.4 : 1}
                  opacity={highlightPair ? (isHighlighted ? 1 : 0.2) : 0.68}
                  strokeDasharray={asp.type === 'sextile' ? '3 2.5' : undefined}
                />
              );
            })}

            {/* Collision-Resolved Planets with Radial Leaders & Haloed Degrees */}
            {chart.planets.map((pl) => {
              const trueAngle = toWheelAngle(pl.longitude);
              const dispAngle = resolvedAngles[pl.id] ?? trueAngle;
              const tickStart = polar(cx, cy, rZodiacInner - 1, trueAngle);
              const tickEnd = polar(cx, cy, rPlanet + 10, dispAngle);
              const badgePt = polar(cx, cy, rPlanet, dispAngle);
              const degPt = polar(cx, cy, rDegree, dispAngle);
              const color = ELEMENT_STROKE[pl.element];

              return (
                <g key={pl.id}>
                  <line
                    x1={tickStart.x}
                    y1={tickStart.y}
                    x2={tickEnd.x}
                    y2={tickEnd.y}
                    stroke={color}
                    strokeWidth="0.8"
                    opacity="0.6"
                  />
                  <circle
                    cx={badgePt.x}
                    cy={badgePt.y}
                    r={10}
                    fill="#0E152B"
                    stroke={color}
                    strokeWidth="1.2"
                  />
                  <InlineSvgGlyph
                    glyphKey={pl.id}
                    cx={badgePt.x}
                    cy={badgePt.y}
                    size={12.5}
                    color={color}
                    strokeWidth={2}
                  />
                  <text
                    x={degPt.x}
                    y={degPt.y + 2.5}
                    textAnchor="middle"
                    fontFamily="monospace"
                    fontSize="7.5"
                    fontWeight="600"
                    fill="#E9E6DA"
                    stroke="#0E152B"
                    strokeWidth="2.6"
                    paintOrder="stroke"
                  >
                    {Math.floor(pl.degreeInSign)}°{pl.retrograde ? 'R' : ''}
                  </text>
                </g>
              );
            })}

            {/* Optional Outer Transit Ring */}
            {showTransits &&
              chart.transits.map((tr) => {
                const pt = polar(cx, cy, rOuter + 12, toWheelAngle(tr.longitude));
                return (
                  <g key={`tr-${tr.id}`}>
                    <circle cx={pt.x} cy={pt.y} r="7.5" fill="#172447" stroke="#74D1B8" strokeWidth="1" />
                    <InlineSvgGlyph
                      glyphKey={tr.id}
                      cx={pt.x}
                      cy={pt.y}
                      size={10}
                      color="#74D1B8"
                      strokeWidth={2}
                    />
                  </g>
                );
              })}
          </svg>
        </section>

        {/* Right Side: Elements %, Qualities %, Lunar Phase & Planetary Table */}
        <section className="lg:col-span-5 space-y-4">
          {/* Elements + Qualities + Lunar Phase */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-lg border border-hairline bg-surface p-4 space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-accent">
                {lang === 'vi' ? '4 Nguyên Tố' : 'Elements Balance'}
              </h2>
              {chart.elementsDistribution.map((el) => (
                <div key={el.key} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ink">{lang === 'vi' ? el.labelVi : el.labelEn}</span>
                    <span className="font-data tabular-nums text-muted">{el.percentage}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-bg overflow-hidden">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${Math.max(4, el.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-hairline bg-surface p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-accent">
                  {lang === 'vi' ? '3 Phẩm Chất' : 'Qualities Balance'}
                </h2>
                {chart.qualitiesDistribution.map((q) => (
                  <div key={q.key} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-ink">{lang === 'vi' ? q.labelVi : q.labelEn}</span>
                      <span className="font-data tabular-nums text-muted">{q.percentage}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-bg overflow-hidden">
                      <div
                        className="h-full rounded-full bg-accent-secondary"
                        style={{ width: `${Math.max(4, q.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2.5 border-t border-hairline flex items-center gap-2.5 text-xs">
                <Moon className="w-4 h-4 text-accent shrink-0" />
                <div>
                  <p className="font-medium text-ink">
                    {lang === 'vi' ? chart.lunarPhase.nameVi : chart.lunarPhase.nameEn}
                  </p>
                  <p className="text-[11px] text-muted font-data">
                    {lang === 'vi' ? 'Độ sáng Mặt Trăng:' : 'Illumination:'}{' '}
                    {chart.lunarPhase.illuminationPct}% ({chart.lunarPhase.angleDeg}°)
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Planets Coordinate Table */}
          <div className="rounded-lg border border-hairline bg-surface overflow-hidden">
            <div className="px-4 py-3 border-b border-hairline flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold text-ink">
                {lang === 'vi' ? 'Tọa Độ Hành Tinh & Điểm Nhạy' : 'Planetary Coordinates'}
              </h2>
              {chart.ascendantSignVi && (
                <span className="text-xs font-data text-accent">
                  ASC {lang === 'vi' ? chart.ascendantSignVi : chart.ascendantSignEn}
                </span>
              )}
            </div>
            <div className="divide-y divide-hairline text-xs max-h-[380px] overflow-y-auto">
              {chart.planets.map((pl) => {
                const house =
                  chart.effectiveHouseSystem === 'placidus' ? pl.housePlacidus : pl.houseWholeSign;
                return (
                  <div key={pl.id} className="px-4 py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <AstroGlyph glyphKey={pl.id} size={15} className="text-accent" />
                      <span className="font-medium text-ink truncate">
                        {lang === 'vi' ? pl.nameVi : pl.nameEn}
                      </span>
                      {pl.retrograde && (
                        <span className="text-[10px] font-data px-1 rounded bg-rose-500/15 text-rose-400">
                          Rx
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-data tabular-nums">
                      <AstroGlyph glyphKey={getZodiacGlyphKey(pl.signIndex)} size={14} className="text-muted" />
                      <span className="text-ink">
                        {pl.formattedDegree} {lang === 'vi' ? pl.signVi : pl.signEn}
                      </span>
                      <span className="text-muted w-7 text-right">{house ? `H${house}` : '—'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Interactive Aspect Matrix */}
      <AspectMatrixGrid
        planets={chart.planets}
        aspects={chart.aspects}
        lang={lang}
        onHighlightPair={(a, b) => setHighlightPair(a && b ? [a, b] : null)}
      />

      {/* AI Synthesis Panel */}
      <AiReadingPanel
        system="western"
        school={chart.effectiveHouseSystem}
        deterministicSignature={deterministicSignature}
        chartSummary={chartSummary}
        entities={ragEntities}
        suggestedQuestionsVi={[
          'Phân tích bộ ba Big Three (Mặt Trời – Mặt Trăng – Cung Mọc) và sự cân bằng 4 Nguyên tố.',
          'Các góc chiếu mạnh nhất trên bản đồ sao này nói gì về động lực nội tâm và sự nghiệp?',
          'Pha Mặt Trăng lúc sinh và các hành tinh nghịch hành (Rx) ảnh hưởng thế nào đến nhịp phát triển?',
        ]}
        suggestedQuestionsEn={[
          'Analyze my Big Three (Sun, Moon, Ascendant) alongside the four-element balance.',
          'What do the tightest major aspects reveal about career direction and inner tension?',
          'How do my natal lunar phase and retrograde planets shape my personal growth rhythm?',
        ]}
      />
    </div>
  );
}
