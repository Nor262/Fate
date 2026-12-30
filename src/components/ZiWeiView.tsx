'use client';

import React, { useMemo, useState } from 'react';
import { Download, EyeOff, FileCode, Layers, Moon, Sun } from 'lucide-react';
import { useAppContext } from './AppContext.tsx';
import { calculateZiWeiChart } from '../engines/ziwei.ts';
import { buildZiWeiSheetSvg } from '../utils/ziwei-sheet-svg.ts';
import { downloadSvgString, exportSvgStringAsPng } from '../utils/export-png.ts';
import { ZiWeiPalaceCard } from './ziwei/ZiWeiPalaceCard.tsx';
import { ZiWeiSvgOverlay } from './ziwei/ZiWeiSvgOverlay.tsx';
import { ZiWeiInsightPanel } from './ziwei/ZiWeiInsightPanel.tsx';
import type { LeapMonthMode, LateZiMode, ZiWeiSchool } from '../engines/types.ts';

const SCHOOL_OPTIONS: Array<{ id: ZiWeiSchool; vi: string; en: string }> = [
  { id: 'nam_phai', vi: 'Nam Phái (Tam Hợp)', en: 'Southern (San He)' },
  { id: 'thien_luong', vi: 'Thiên Lương (Việt Nam)', en: 'Thien Luong (VN)' },
  { id: 'trung_chau', vi: 'Trung Châu Phái', en: 'Zhongzhou School' },
  { id: 'bac_phai', vi: 'Bắc Phái (Phi Tinh)', en: 'Northern (Flying Star)' },
];

export function ZiWeiView() {
  const { lang, activeProfile, easternVariant, toggleEasternVariant } = useAppContext();

  const [school, setSchool] = useState<ZiWeiSchool>('nam_phai');
  const [leapMonthMode, setLeapMonthMode] = useState<LeapMonthMode>('split_15');
  const [lateZiMode, setLateZiMode] = useState<LateZiMode>('next_day');
  const [lunarTimezone, setLunarTimezone] = useState<7 | 8>(7);

  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [majorLimitOverride, setMajorLimitOverride] = useState<number | undefined>(undefined);
  const [annualYear, setAnnualYear] = useState<number>(() => new Date().getFullYear());
  const [showFlyingLines, setShowFlyingLines] = useState(true);
  const [showMajorMutagens, setShowMajorMutagens] = useState(true);
  const [showAnnualMutagens, setShowAnnualMutagens] = useState(false);
  const [anonymizeExport, setAnonymizeExport] = useState(false);

  const chart = useMemo(
    () =>
      calculateZiWeiChart(
        activeProfile,
        { school, leapMonthMode, lateZiMode, lunarTimezone },
        { activeMajorLimitBranch: majorLimitOverride, activeAnnualYear: annualYear },
      ),
    [activeProfile, school, leapMonthMode, lateZiMode, lunarTimezone, majorLimitOverride, annualYear],
  );

  const lifePalace = chart.palaces.find((p) => p.isLifePalace) ?? chart.palaces[0];
  const resolvedSelectedBranch = selectedBranch ?? lifePalace.branchIndex;
  const selectedPalace =
    chart.palaces.find((p) => p.branchIndex === resolvedSelectedBranch) ?? lifePalace;

  const sanFangSet = useMemo(
    () => new Set(selectedPalace.sanFangSiZheng),
    [selectedPalace],
  );

  const schoolLabel =
    SCHOOL_OPTIONS.find((s) => s.id === school)?.[lang === 'vi' ? 'vi' : 'en'] ?? school;

  const gridCells = useMemo(() => {
    const byPos = new Map<string, (typeof chart.palaces)[number]>();
    for (const p of chart.palaces) {
      byPos.set(`${p.gridRow}-${p.gridCol}`, p);
    }
    return byPos;
  }, [chart.palaces]);

  const deterministicSignature = `${activeProfile.birthDate}-${activeProfile.birthTime ?? 'unknown'}-${activeProfile.gender}-${school}-${leapMonthMode}-${lateZiMode}-${lunarTimezone}-${chart.activeMajorLimitBranch}-${annualYear}`;

  const chartSummary = useMemo(() => {
    const lifeStars = lifePalace.stars.map((s) => s.nameVi).join(', ');
    const patternList = chart.patterns.map((p) => p.nameVi).join(', ') || 'Cân bằng';
    const mutagens = chart.birthYearMutagens
      .map((m) => `${m.mutagen}: ${m.starName} (${m.palaceNameVi})`)
      .join('; ');
    return [
      `Trường phái: ${schoolLabel}. Âm lịch: ${chart.lunarDate.day}/${chart.lunarDate.month}/${chart.lunarDate.year} (${chart.lunarDate.yearStem} ${chart.lunarDate.yearBranch}, giờ ${chart.lunarDate.hourBranch}).`,
      `${chart.yinYangDirectionVi}, ${chart.cucNameVi}, Nạp âm ${chart.napAmVi}. Mệnh chủ ${chart.menhChu}, Thân chủ ${chart.thanChu}.`,
      `Cung Mệnh tại ${lifePalace.stemName} ${lifePalace.branchName}: ${lifeStars}.`,
      `Cung đang chọn: ${selectedPalace.palaceNameVi} (${selectedPalace.stemName} ${selectedPalace.branchName}) - Sao: ${selectedPalace.stars.map((s) => s.nameVi).join(', ')}.`,
      `Tứ Hóa Năm Sinh: ${mutagens}.`,
      `Cách cục nổi bật: ${patternList}.`,
    ].join('\n');
  }, [chart, lifePalace, selectedPalace, schoolLabel]);

  const ragEntities = useMemo(() => {
    const stars = new Set<string>();
    for (const s of lifePalace.stars.slice(0, 6)) stars.add(s.nameVi);
    for (const s of selectedPalace.stars.slice(0, 6)) stars.add(s.nameVi);
    for (const p of chart.patterns.slice(0, 4)) stars.add(p.nameVi);
    stars.add(chart.cucNameVi);
    return Array.from(stars);
  }, [lifePalace, selectedPalace, chart]);

  const handleExportPng = async () => {
    const sheet = buildZiWeiSheetSvg({
      chart,
      lang,
      dark: easternVariant === 'eastern-ink',
      anonymized: anonymizeExport,
      selectedBranch: resolvedSelectedBranch,
      schoolLabel,
    });
    await exportSvgStringAsPng(
      sheet.svg,
      `minh-kinh-tu-vi-${activeProfile.birthDate}`,
      sheet.width,
      sheet.height,
      2,
      sheet.bgColor,
    );
  };

  const handleExportSvg = () => {
    const sheet = buildZiWeiSheetSvg({
      chart,
      lang,
      dark: easternVariant === 'eastern-ink',
      anonymized: anonymizeExport,
      selectedBranch: resolvedSelectedBranch,
      schoolLabel,
    });
    downloadSvgString(sheet.svg, `minh-kinh-tu-vi-${activeProfile.birthDate}.svg`);
  };

  const renderCell = (row: number, col: number) => {
    const palace = gridCells.get(`${row}-${col}`);
    if (!palace) return null;
    return (
      <ZiWeiPalaceCard
        key={palace.branchIndex}
        palace={palace}
        lang={lang}
        isSelected={palace.branchIndex === resolvedSelectedBranch}
        isInSanFang={sanFangSet.has(palace.branchIndex)}
        isActiveMajorLimit={palace.branchIndex === chart.activeMajorLimitBranch}
        isActiveAnnual={palace.branchIndex === chart.annualPalaceBranchIndex}
        showMajorMutagens={showMajorMutagens}
        showAnnualMutagens={showAnnualMutagens}
        onSelect={(b) => setSelectedBranch(b)}
        onSelectMajorLimit={(b) => setMajorLimitOverride(b)}
      />
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Toolbar */}
      <header className="space-y-4 pb-5 border-b border-hairline">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-accent font-medium">
              {lang === 'vi'
                ? 'Tử Vi Đẩu Số · Ngũ Hổ Độn & Phi Hóa Tứ Hóa 4 Tầng'
                : 'Zi Wei Dou Shu · 4-Layer Si Hua & Classical Patterns'}
            </p>
            <h1 className="font-heading text-3xl sm:text-4xl font-semibold text-ink mt-1">
              {lang === 'vi' ? 'Thiên Bàn 12 Cung Minh Kính' : '12-Palace Zi Wei Celestial Board'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={toggleEasternVariant}
              className="px-3 py-1.5 rounded-md border border-hairline bg-surface hover:border-accent inline-flex items-center gap-1.5 cursor-pointer"
            >
              {easternVariant === 'eastern-paper' ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-accent" />
                  <span>{lang === 'vi' ? 'Mực Đêm' : 'Night Ink'}</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-accent" />
                  <span>{lang === 'vi' ? 'Giấy Dó' : 'Dó Paper'}</span>
                </>
              )}
            </button>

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
              onClick={handleExportPng}
              className="px-3 py-1.5 rounded-md bg-accent text-accent-ink hover:opacity-90 font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG 2x</span>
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

        {/* School & Rule Config Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="col-span-2">
            <label htmlFor="zw-school" className="block text-[11px] text-muted mb-1">
              {lang === 'vi' ? 'Trường phái Tứ Hóa' : 'Si Hua School'}
            </label>
            <select
              id="zw-school"
              value={school}
              onChange={(e) => setSchool(e.target.value as ZiWeiSchool)}
              className="w-full px-2.5 py-1.5 rounded-md bg-surface border border-hairline text-ink"
            >
              {SCHOOL_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {lang === 'vi' ? opt.vi : opt.en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="zw-annual" className="block text-[11px] text-muted mb-1">
              {lang === 'vi' ? 'Lưu Niên (Năm xem)' : 'Annual Year'}
            </label>
            <input
              id="zw-annual"
              type="number"
              min={1920}
              max={2100}
              value={annualYear}
              onChange={(e) => setAnnualYear(Number(e.target.value) || new Date().getFullYear())}
              className="w-full px-2.5 py-1.5 rounded-md bg-surface border border-hairline text-ink font-data tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="zw-leap" className="block text-[11px] text-muted mb-1">
              {lang === 'vi' ? 'Tháng Nhuận' : 'Leap Month'}
            </label>
            <select
              id="zw-leap"
              value={leapMonthMode}
              onChange={(e) => setLeapMonthMode(e.target.value as LeapMonthMode)}
              className="w-full px-2 py-1.5 rounded-md bg-surface border border-hairline text-ink"
            >
              <option value="split_15">{lang === 'vi' ? 'Chia ngày 15' : 'Split 15th'}</option>
              <option value="same_month">{lang === 'vi' ? 'Tính tháng trước' : 'Previous'}</option>
              <option value="next_month">{lang === 'vi' ? 'Tính tháng sau' : 'Next'}</option>
            </select>
          </div>

          <div>
            <label htmlFor="zw-latezi" className="block text-[11px] text-muted mb-1">
              {lang === 'vi' ? 'Tý Muộn (23h–24h)' : 'Late Zi'}
            </label>
            <select
              id="zw-latezi"
              value={lateZiMode}
              onChange={(e) => setLateZiMode(e.target.value as LateZiMode)}
              className="w-full px-2 py-1.5 rounded-md bg-surface border border-hairline text-ink"
            >
              <option value="next_day">{lang === 'vi' ? 'Sang ngày mới' : 'Next Day'}</option>
              <option value="same_day">{lang === 'vi' ? 'Giữ ngày cũ' : 'Same Day'}</option>
            </select>
          </div>

          <div>
            <label htmlFor="zw-tz" className="block text-[11px] text-muted mb-1">
              {lang === 'vi' ? 'Múi giờ Âm lịch' : 'Lunar TZ'}
            </label>
            <select
              id="zw-tz"
              value={lunarTimezone}
              onChange={(e) => setLunarTimezone(Number(e.target.value) as 7 | 8)}
              className="w-full px-2 py-1.5 rounded-md bg-surface border border-hairline text-ink font-data"
            >
              <option value={7}>UTC+7 (VN)</option>
              <option value={8}>UTC+8 (TW/HK)</option>
            </select>
          </div>
        </div>

        {/* Layer toggles */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1 font-medium text-ink">
            <Layers className="w-3.5 h-3.5 text-accent" />
            {lang === 'vi' ? 'Lớp hiển thị:' : 'Overlays:'}
          </span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showFlyingLines}
              onChange={(e) => setShowFlyingLines(e.target.checked)}
            />
            <span>{lang === 'vi' ? 'Tia Phi Hóa Tứ Hóa' : 'Flying Si Hua Vectors'}</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showMajorMutagens}
              onChange={(e) => setShowMajorMutagens(e.target.checked)}
            />
            <span>{lang === 'vi' ? 'Tứ Hóa Đại Hạn (Đ)' : 'Major Limit (Đ)'}</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showAnnualMutagens}
              onChange={(e) => setShowAnnualMutagens(e.target.checked)}
            />
            <span>{lang === 'vi' ? `Tứ Hóa Lưu Niên ${annualYear} (N)` : `Annual ${annualYear} (N)`}</span>
          </label>
        </div>
      </header>

      {chart.warnings.length > 0 && (
        <div className="rounded-md border border-accent/40 bg-surface p-3.5 text-xs text-ink space-y-1">
          {chart.warnings.map((w, idx) => (
            <p key={idx}>{lang === 'vi' ? w.vi : w.en}</p>
          ))}
        </div>
      )}

      {/* Main 70/30 Workspace — locked min-w-[680px] 4x4 grid inside overflow-x-auto */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_336px] gap-5 items-start">
        <div className="min-w-0 overflow-x-auto pb-2">
          <div className="relative min-w-[680px] rounded-lg border border-hairline overflow-hidden bg-surface">
            <ZiWeiSvgOverlay
              palaces={chart.palaces}
              selectedBranch={resolvedSelectedBranch}
              showFlyingLines={showFlyingLines}
            />

            <div className="grid grid-cols-4">
              {/* Row 0: Tỵ (0,0), Ngọ (0,1), Mùi (0,2), Thân (0,3) */}
              {renderCell(0, 0)}
              {renderCell(0, 1)}
              {renderCell(0, 2)}
              {renderCell(0, 3)}

              {/* Row 1 Left: Thìn (1,0) */}
              {renderCell(1, 0)}

              {/* Center Court (2x2 spanning col 1..2, row 1..2) */}
              <div className="col-span-2 row-span-2 border border-hairline bg-surface/95 p-4 flex flex-col justify-between text-center relative z-0">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-accent font-semibold">
                    Minh Kính · {schoolLabel}
                  </p>
                  <h2 className="font-heading text-xl font-bold text-ink mt-1">
                    {activeProfile.name}
                  </h2>
                  <p className="text-xs text-muted font-data tabular-nums mt-0.5">
                    {activeProfile.birthDate} ·{' '}
                    {activeProfile.birthTimeKnown && activeProfile.birthTime
                      ? activeProfile.birthTime
                      : lang === 'vi'
                        ? 'Giờ Ngọ (tạm)'
                        : 'Noon (est.)'}
                  </p>
                </div>

                <div className="my-3 py-3 border-y border-hairline/80 space-y-1.5 text-xs">
                  <p className="text-ink font-medium">
                    {lang === 'vi' ? 'Âm lịch:' : 'Lunar:'}{' '}
                    <span className="font-data">
                      {chart.lunarDate.day}/{chart.lunarDate.month}/{chart.lunarDate.year}
                    </span>{' '}
                    ({chart.lunarDate.yearStem} {chart.lunarDate.yearBranch} · {lang === 'vi' ? 'Giờ' : 'Hr'}{' '}
                    {chart.lunarDate.hourBranch})
                  </p>
                  <p className="text-muted">
                    {lang === 'vi' ? chart.yinYangDirectionVi : chart.yinYangDirectionEn} ·{' '}
                    <strong className="text-accent">
                      {lang === 'vi' ? chart.cucNameVi : chart.cucNameEn}
                    </strong>
                  </p>
                  <p className="text-muted">
                    {lang === 'vi' ? 'Nạp Âm:' : 'Na Yin:'}{' '}
                    <span className="text-ink font-medium">
                      {lang === 'vi' ? chart.napAmVi : chart.napAmEn}
                    </span>
                  </p>
                  <p className="text-muted">
                    {lang === 'vi' ? 'Mệnh chủ' : 'Life Lord'}:{' '}
                    <span className="text-ink">{chart.menhChu}</span> ·{' '}
                    {lang === 'vi' ? 'Thân chủ' : 'Body Lord'}:{' '}
                    <span className="text-ink">{chart.thanChu}</span>
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-accent">
                    {lang === 'vi' ? 'Tứ Hóa Năm Sinh' : 'Natal Si Hua'}
                  </p>
                  <div className="grid grid-cols-2 gap-1 text-[11px]">
                    {chart.birthYearMutagens.map((m) => (
                      <button
                        key={m.mutagen}
                        type="button"
                        onClick={() => setSelectedBranch(m.branchIndex)}
                        className="px-2 py-1 rounded bg-bg border border-hairline hover:border-accent text-left truncate cursor-pointer"
                      >
                        <span className="font-semibold text-accent">{m.mutagen.replace('Hóa ', '')}:</span>{' '}
                        <span className="text-ink">{m.starName}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 1 Right: Dậu (1,3) */}
              {renderCell(1, 3)}

              {/* Row 2 Left: Mão (2,0) & Row 2 Right: Tuất (2,3) */}
              {renderCell(2, 0)}
              {renderCell(2, 3)}

              {/* Row 3: Dần (3,0), Sửu (3,1), Tý (3,2), Hợi (3,3) */}
              {renderCell(3, 0)}
              {renderCell(3, 1)}
              {renderCell(3, 2)}
              {renderCell(3, 3)}
            </div>
          </div>
        </div>

        <ZiWeiInsightPanel
          chart={chart}
          selectedPalace={selectedPalace}
          lang={lang}
          deterministicSignature={deterministicSignature}
          chartSummary={chartSummary}
          entities={ragEntities}
          onSelectBranch={(b) => setSelectedBranch(b)}
        />
      </div>
    </div>
  );
}
