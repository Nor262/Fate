'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download, Eye, EyeOff, Sparkles } from 'lucide-react';
import { useAppContext } from './AppContext.tsx';
import { AiReadingPanel } from './AiReadingPanel.tsx';
import { calculateWesternChart, ZODIAC_SIGNS } from '../engines/western.ts';
import type { HouseSystem } from '../engines/types.ts';
import { exportChartCardAsPng } from '../utils/export-png.ts';

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Math.round((cx + r * Math.cos(rad)) * 100) / 100,
    y: Math.round((cy - r * Math.sin(rad)) * 100) / 100,
  };
}

export function WesternChartView() {
  const { lang, activeProfile } = useAppContext();
  const [houseSystem, setHouseSystem] = useState<HouseSystem>('placidus');
  const [selectedPlanetId, setSelectedPlanetId] = useState<string | null>(null);
  const [anonymized, setAnonymized] = useState(false);

  const chart = useMemo(
    () => calculateWesternChart(activeProfile, houseSystem),
    [activeProfile, houseSystem],
  );

  const activeCusps =
    chart.effectiveHouseSystem === 'whole_sign' ? chart.housesWholeSign : chart.housesPlacidus;

  const anchorLon = chart.ascendant ?? 0;
  const lonToSvgAngle = (lon: number) => 180 + (lon - anchorLon);

  const selectedPlanet = useMemo(
    () => chart.planets.find((p) => p.id === selectedPlanetId) ?? chart.planets[0],
    [chart.planets, selectedPlanetId],
  );

  const deterministicSignature = useMemo(() => {
    return [
      'western',
      activeProfile.birthDate,
      activeProfile.birthTimeKnown ? activeProfile.birthTime : 'unknown',
      activeProfile.latitude.toFixed(3),
      activeProfile.longitude.toFixed(3),
      activeProfile.timezoneOffset,
      chart.effectiveHouseSystem,
    ].join('|');
  }, [activeProfile, chart.effectiveHouseSystem]);

  const chartSummary = useMemo(() => {
    const pLines = chart.planets
      .map((p) => {
        const h = chart.effectiveHouseSystem === 'whole_sign' ? p.houseWholeSign : p.housePlacidus;
        return `- ${p.nameVi} (${p.nameEn}): ${p.signVi} ${p.formattedDegree}${p.retrograde ? ' [Nghịch hành R]' : ''}${h ? ` · Nhà ${h}` : ''}`;
      })
      .join('\n');
    const aLines = chart.aspects
      .slice(0, 12)
      .map((a) => `- ${a.planetAVi} ${a.nameVi} (${a.angle}°, orb ${a.orb}°) ${a.planetBVi}`)
      .join('\n');

    return [
      `Hệ thống Nhà: ${chart.effectiveHouseSystem === 'placidus' ? 'Placidus' : 'Whole Sign'}`,
      chart.ascendant !== null
        ? `Cung Mọc (ASC): ${chart.ascendantSignVi} (${(chart.ascendant % 30).toFixed(1)}°) · Thiên Đỉnh (MC): ${chart.midheavenSignVi}`
        : 'Không rõ giờ sinh: Ẩn Cung Mọc & 12 Nhà.',
      `Hành tinh:\n${pLines}`,
      `Góc chiếu nổi bật:\n${aLines || 'Không có góc chiếu chính trong biên độ orb chuẩn.'}`,
      `Transit hiện tại: ${chart.transits.map((t) => `${t.nameVi} tại ${t.signVi} ${t.formattedDegree}`).join(' | ')}`,
    ].join('\n');
  }, [chart]);

  const ragEntities = useMemo(() => {
    const entities = new Set<string>();
    for (const p of chart.planets.slice(0, 7)) {
      entities.add(p.nameEn);
      entities.add(p.nameVi);
      entities.add(p.signEn);
    }
    return Array.from(entities);
  }, [chart.planets]);

  const bodyLongitudeMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of chart.planets) map.set(p.nameEn, p.longitude);
    if (chart.ascendant !== null) map.set('Ascendant', chart.ascendant);
    if (chart.midheaven !== null) map.set('Midheaven', chart.midheaven);
    return map;
  }, [chart.ascendant, chart.midheaven, chart.planets]);

  const handleExportPng = () => {
    exportChartCardAsPng({
      filename: `minh-kinh-ban-do-sao-${anonymized ? 'an-danh' : activeProfile.birthDate}`,
      title: lang === 'vi' ? 'Bản Đồ Sao Tây Phương' : 'Western Natal Chart',
      subtitle: `${activeProfile.name} · ${activeProfile.birthDate} ${activeProfile.birthTime ?? ''} · ${activeProfile.birthPlace}`,
      anonymized,
      themeBg: '#0B1021',
      themeSurface: '#141B34',
      themeInk: '#EEF2FF',
      themeMuted: '#9AA6C8',
      themeAccent: '#E5B95C',
      rows: [
        {
          label: lang === 'vi' ? 'Hệ Nhà' : 'House System',
          value: chart.effectiveHouseSystem === 'placidus' ? 'Placidus' : 'Whole Sign',
        },
        {
          label: lang === 'vi' ? 'Mặt Trời · Mặt Trăng · Cung Mọc' : 'Big Three',
          value: `${chart.planets[0]?.signVi} · ${chart.planets[1]?.signVi} · ${chart.ascendantSignVi ?? 'N/A'}`,
        },
        {
          label: lang === 'vi' ? 'Thiên Đỉnh (MC)' : 'Midheaven (MC)',
          value: chart.midheavenSignVi ?? (lang === 'vi' ? 'Cần giờ sinh' : 'Birth time needed'),
        },
        {
          label: lang === 'vi' ? 'Góc chiếu tiêu biểu' : 'Key Aspects',
          value: chart.aspects
            .slice(0, 3)
            .map((a) => `${a.planetAVi} ${a.symbol} ${a.planetBVi}`)
            .join(' · '),
        },
      ],
      footerNote:
        lang === 'vi'
          ? 'Minh Kính · Động cơ thiên văn astronomy-engine · Luận giải tham khảo'
          : 'Minh Kính · astronomy-engine Ephemeris · Contemplative Reference',
    });
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-accent font-medium">
            {lang === 'vi' ? 'Chiêm Tinh Tây Phương · Biểu Đồ Thiên Văn' : 'Western Astrology · Ephemeris Chart'}
          </p>
          <h1 className="font-heading text-3xl sm:text-4xl font-semibold text-ink mt-1">
            {lang === 'vi' ? 'Bản Đồ Sao Cá Nhân & Transit Hiện Hành' : 'Interactive Natal Wheel & Live Transits'}
          </h1>
          <p className="text-sm text-muted mt-2 max-w-2xl">
            {lang === 'vi'
              ? 'Tính tọa độ hoàng đạo 10 hành tinh, La Hầu – Kế Đô, Chiron, 12 Nhà và góc chiếu chính xác bằng astronomy-engine.'
              : 'Computes ecliptic coordinates for 10 planets, Lunar Nodes, Chiron, 12 Houses, and major aspects via astronomy-engine.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label={lang === 'vi' ? 'Chọn hệ thống Nhà' : 'Select house system'}
            className="inline-flex rounded-md border border-hairline bg-surface p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setHouseSystem('placidus')}
              className={`px-3 py-1.5 rounded font-medium cursor-pointer transition-colors ${
                houseSystem === 'placidus' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
              }`}
            >
              Placidus
            </button>
            <button
              type="button"
              onClick={() => setHouseSystem('whole_sign')}
              className={`px-3 py-1.5 rounded font-medium cursor-pointer transition-colors ${
                houseSystem === 'whole_sign' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
              }`}
            >
              Whole Sign
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAnonymized((v) => !v)}
            className="px-3 py-2 text-xs font-medium rounded-md border border-hairline bg-surface hover:bg-surface-elevated inline-flex items-center gap-1.5 cursor-pointer"
          >
            {anonymized ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{anonymized ? (lang === 'vi' ? 'Ẩn danh' : 'Hidden') : (lang === 'vi' ? 'Ẩn danh' : 'Anonymize')}</span>
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            className="px-3.5 py-2 text-xs font-medium rounded-md bg-accent text-accent-ink hover:opacity-90 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Xuất PNG' : 'Export PNG'}</span>
          </button>
        </div>
      </header>

      {chart.warnings.length > 0 && (
        <div className="rounded-md border border-accent/60 bg-surface p-4 flex items-start gap-3 text-sm">
          <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <div className="space-y-1">
            {chart.warnings.map((w, i) => (
              <p key={i}>{lang === 'vi' ? w.vi : w.en}</p>
            ))}
          </div>
        </div>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 rounded-lg border border-hairline bg-surface p-4 sm:p-5 flex flex-col items-center">
          <svg
            viewBox="0 0 460 460"
            className="w-full max-w-[440px] h-auto"
            role="img"
            aria-label={lang === 'vi' ? 'Biểu đồ tròn Bản đồ sao Tây phương' : 'Interactive Western Natal Chart Wheel'}
          >
            <circle cx="230" cy="230" r="214" fill="#0B1021" stroke="#E5B95C" strokeOpacity="0.45" strokeWidth="1.2" />
            <circle cx="230" cy="230" r="176" fill="none" stroke="#E5B95C" strokeOpacity="0.35" strokeWidth="1" />
            <circle cx="230" cy="230" r="126" fill="#141B34" stroke="#7DA8FF" strokeOpacity="0.3" strokeWidth="1" />

            {ZODIAC_SIGNS.map((sign, idx) => {
              const startAngle = lonToSvgAngle(idx * 30);
              const midAngle = lonToSvgAngle(idx * 30 + 15);
              const outer = polarToCartesian(230, 230, 214, startAngle);
              const inner = polarToCartesian(230, 230, 176, startAngle);
              const labelPos = polarToCartesian(230, 230, 195, midAngle);
              return (
                <g key={sign.en}>
                  <line
                    x1={inner.x}
                    y1={inner.y}
                    x2={outer.x}
                    y2={outer.y}
                    stroke="#E5B95C"
                    strokeOpacity="0.28"
                    strokeWidth="0.9"
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#E5B95C"
                    fontSize="11"
                    fontWeight="600"
                    letterSpacing="0.06em"
                  >
                    {sign.en.slice(0, 3).toUpperCase()}
                  </text>
                </g>
              );
            })}

            {activeCusps.length === 12 &&
              activeCusps.map((cuspLon, idx) => {
                const angle = lonToSvgAngle(cuspLon);
                const nextLon = activeCusps[(idx + 1) % 12];
                const span = (nextLon - cuspLon + 360) % 360;
                const midAngle = lonToSvgAngle((cuspLon + span / 2) % 360);
                const outer = polarToCartesian(230, 230, 176, angle);
                const inner = polarToCartesian(230, 230, 126, angle);
                const numPos = polarToCartesian(230, 230, 138, midAngle);
                const isAngular = idx === 0 || idx === 3 || idx === 6 || idx === 9;
                return (
                  <g key={`house-${idx}`}>
                    <line
                      x1={inner.x}
                      y1={inner.y}
                      x2={outer.x}
                      y2={outer.y}
                      stroke={isAngular ? '#E5B95C' : '#7DA8FF'}
                      strokeOpacity={isAngular ? '0.85' : '0.32'}
                      strokeWidth={isAngular ? '1.6' : '0.9'}
                    />
                    <text
                      x={numPos.x}
                      y={numPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#9AA6C8"
                      fontSize="10"
                    >
                      {idx + 1}
                    </text>
                  </g>
                );
              })}

            {chart.aspects.slice(0, 22).map((asp, idx) => {
              const lonA = bodyLongitudeMap.get(asp.planetA);
              const lonB = bodyLongitudeMap.get(asp.planetB);
              if (lonA === undefined || lonB === undefined) return null;
              const posA = polarToCartesian(230, 230, 122, lonToSvgAngle(lonA));
              const posB = polarToCartesian(230, 230, 122, lonToSvgAngle(lonB));
              const isFocused =
                selectedPlanet &&
                (asp.planetA === selectedPlanet.nameEn || asp.planetB === selectedPlanet.nameEn);
              const stroke =
                asp.nature === 'harmonious'
                  ? '#7DA8FF'
                  : asp.nature === 'challenging'
                    ? '#F87171'
                    : '#E5B95C';
              return (
                <line
                  key={`asp-${idx}`}
                  x1={posA.x}
                  y1={posA.y}
                  x2={posB.x}
                  y2={posB.y}
                  stroke={stroke}
                  strokeOpacity={isFocused ? 0.92 : 0.36}
                  strokeWidth={isFocused ? 1.7 : 0.95}
                  strokeDasharray={asp.type === 'sextile' ? '3 3' : undefined}
                />
              );
            })}

            {chart.planets.map((p, idx) => {
              const angle = lonToSvgAngle(p.longitude);
              const radius = idx % 2 === 0 ? 156 : 164;
              const pos = polarToCartesian(230, 230, radius, angle);
              const isSelected = selectedPlanet?.id === p.id;
              return (
                <g
                  key={p.id}
                  onClick={() => setSelectedPlanetId(p.id)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={isSelected ? 12 : 10}
                    fill={isSelected ? '#E5B95C' : '#1D2748'}
                    stroke="#E5B95C"
                    strokeWidth={isSelected ? 1.5 : 0.8}
                  />
                  <text
                    x={pos.x}
                    y={pos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={isSelected ? '#0B1021' : '#EEF2FF'}
                    fontSize="12"
                    fontWeight="600"
                  >
                    {p.symbol}
                  </text>
                </g>
              );
            })}

            {chart.ascendant !== null && (
              <text x="20" y="234" fill="#E5B95C" fontSize="11" fontWeight="600">
                ASC
              </text>
            )}
          </svg>

          {selectedPlanet && (
            <div className="w-full mt-4 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-ink">
                {selectedPlanet.symbol} {lang === 'vi' ? selectedPlanet.nameVi : selectedPlanet.nameEn}
              </span>
              <span className="font-data tabular-nums text-accent">
                {selectedPlanet.signSymbol} {lang === 'vi' ? selectedPlanet.signVi : selectedPlanet.signEn}{' '}
                {selectedPlanet.formattedDegree}
                {selectedPlanet.retrograde ? ' · R' : ''}
              </span>
              <span className="text-muted">
                {(() => {
                  const h =
                    chart.effectiveHouseSystem === 'whole_sign'
                      ? selectedPlanet.houseWholeSign
                      : selectedPlanet.housePlacidus;
                  return h ? `${lang === 'vi' ? 'Nhà' : 'House'} ${h}` : lang === 'vi' ? 'Chưa rõ Nhà' : 'House N/A';
                })()}
              </span>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border border-hairline bg-surface p-3.5">
              <p className="text-[11px] text-muted">{lang === 'vi' ? 'Mặt Trời' : 'Sun'}</p>
              <p className="font-heading text-base font-semibold text-ink mt-0.5">
                {lang === 'vi' ? chart.planets[0]?.signVi : chart.planets[0]?.signEn}
              </p>
              <p className="text-[11px] font-data tabular-nums text-accent">
                {chart.planets[0]?.formattedDegree}
              </p>
            </div>
            <div className="rounded-lg border border-hairline bg-surface p-3.5">
              <p className="text-[11px] text-muted">{lang === 'vi' ? 'Mặt Trăng' : 'Moon'}</p>
              <p className="font-heading text-base font-semibold text-ink mt-0.5">
                {lang === 'vi' ? chart.planets[1]?.signVi : chart.planets[1]?.signEn}
              </p>
              <p className="text-[11px] font-data tabular-nums text-accent">
                {chart.planets[1]?.formattedDegree}
              </p>
            </div>
            <div className="rounded-lg border border-hairline bg-surface p-3.5">
              <p className="text-[11px] text-muted">{lang === 'vi' ? 'Cung Mọc (ASC)' : 'Ascendant'}</p>
              <p className="font-heading text-base font-semibold text-ink mt-0.5">
                {chart.ascendantSignVi
                  ? lang === 'vi'
                    ? chart.ascendantSignVi
                    : chart.ascendantSignEn
                  : '—'}
              </p>
              <p className="text-[11px] font-data tabular-nums text-accent">
                {chart.ascendant !== null ? `${(chart.ascendant % 30).toFixed(1)}°` : lang === 'vi' ? 'Cần giờ sinh' : 'Time needed'}
              </p>
            </div>
            <div className="rounded-lg border border-hairline bg-surface p-3.5">
              <p className="text-[11px] text-muted">{lang === 'vi' ? 'Thiên Đỉnh (MC)' : 'Midheaven'}</p>
              <p className="font-heading text-base font-semibold text-ink mt-0.5">
                {chart.midheavenSignVi
                  ? lang === 'vi'
                    ? chart.midheavenSignVi
                    : chart.midheavenSignEn
                  : '—'}
              </p>
              <p className="text-[11px] font-data tabular-nums text-accent">
                {chart.midheaven !== null ? `${(chart.midheaven % 30).toFixed(1)}°` : '—'}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-hairline bg-surface overflow-hidden">
            <div className="px-4 py-3 border-b border-hairline flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold text-ink">
                {lang === 'vi' ? 'Tọa độ Hành tinh & Vị trí Nhà' : 'Planetary Coordinates & Houses'}
              </h2>
              <span className="text-xs text-muted">
                {chart.effectiveHouseSystem === 'placidus' ? 'Placidus' : 'Whole Sign'}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-hairline text-muted">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">{lang === 'vi' ? 'Hành tinh' : 'Body'}</th>
                    <th className="py-2.5 px-3 font-medium">{lang === 'vi' ? 'Hoàng đạo' : 'Sign'}</th>
                    <th className="py-2.5 px-3 font-medium">{lang === 'vi' ? 'Kinh độ' : 'Degree'}</th>
                    <th className="py-2.5 px-3 font-medium text-right">{lang === 'vi' ? 'Nhà' : 'House'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {chart.planets.map((p) => {
                    const house =
                      chart.effectiveHouseSystem === 'whole_sign' ? p.houseWholeSign : p.housePlacidus;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedPlanetId(p.id)}
                        className={`cursor-pointer transition-colors ${
                          selectedPlanet?.id === p.id ? 'bg-surface-elevated' : 'hover:bg-bg/50'
                        }`}
                      >
                        <td className="py-2 px-4 font-medium text-ink whitespace-nowrap">
                          {p.symbol} {lang === 'vi' ? p.nameVi : p.nameEn}
                          {p.retrograde && <span className="ml-1 text-accent">R</span>}
                        </td>
                        <td className="py-2 px-3 text-ink whitespace-nowrap">
                          {p.signSymbol} {lang === 'vi' ? p.signVi : p.signEn}
                        </td>
                        <td className="py-2 px-3 font-data tabular-nums text-muted whitespace-nowrap">
                          {p.formattedDegree}
                        </td>
                        <td className="py-2 px-3 font-data tabular-nums text-right text-accent">
                          {house ?? '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-hairline bg-surface p-5 space-y-3">
          <h2 className="font-heading text-lg font-semibold text-ink">
            {lang === 'vi' ? `Góc Chiếu Chính (${chart.aspects.length})` : `Major Aspects (${chart.aspects.length})`}
          </h2>
          <div className="divide-y divide-hairline text-xs max-h-72 overflow-y-auto">
            {chart.aspects.map((asp, idx) => (
              <div key={idx} className="py-2 flex items-center justify-between gap-2">
                <span className="text-ink">
                  <strong>{asp.planetAVi}</strong>{' '}
                  <span
                    className={
                      asp.nature === 'harmonious'
                        ? 'text-accent-secondary'
                        : asp.nature === 'challenging'
                          ? 'text-el-fire'
                          : 'text-accent'
                    }
                  >
                    {asp.symbol} {lang === 'vi' ? asp.nameVi : asp.nameEn}
                  </span>{' '}
                  <strong>{asp.planetBVi}</strong>
                </span>
                <span className="font-data tabular-nums text-muted shrink-0">
                  orb {asp.orb.toFixed(1)}°
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-hairline bg-surface p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-accent" />
            <h2 className="font-heading text-lg font-semibold text-ink">
              {lang === 'vi' ? 'Vận Hành Hành Tinh Hiện Tại (Live Transits)' : 'Current Sky (Live Transits)'}
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {chart.transits.map((t) => (
              <div key={t.id} className="rounded-md bg-bg border border-hairline p-3 flex items-center justify-between">
                <span className="font-medium text-ink">
                  {t.symbol} {lang === 'vi' ? t.nameVi : t.nameEn}
                </span>
                <span className="font-data tabular-nums text-muted">
                  {lang === 'vi' ? t.signVi : t.signEn} {t.formattedDegree}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <AiReadingPanel
        system="western"
        school={chart.effectiveHouseSystem}
        deterministicSignature={deterministicSignature}
        chartSummary={chartSummary}
        entities={ragEntities}
        suggestedQuestionsVi={[
          'Phân tích Bộ Ba Mặt Trời – Mặt Trăng – Cung Mọc và động lực nội tâm',
          'Các góc chiếu chính nổi bật tạo nên thế mạnh và bài học nào?',
          'Transit hiện tại đang kích hoạt chủ đề nào trên bản đồ sao của tôi?',
        ]}
        suggestedQuestionsEn={[
          'Interpret my Sun, Moon, and Ascendant core dynamic',
          'What strengths and tensions stand out in my major aspects?',
          'Which life themes are activated by current sky transits?',
        ]}
      />
    </div>
  );
}
