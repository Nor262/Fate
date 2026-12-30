'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download, Eye, EyeOff, Layers } from 'lucide-react';
import { useAppContext } from './AppContext.tsx';
import { AiReadingPanel } from './AiReadingPanel.tsx';
import { calculateZiWeiChart } from '../engines/ziwei.ts';
import type {
  FiveElement,
  LateZiMode,
  LeapMonthMode,
  ZiWeiPalace,
  ZiWeiSchool,
  ZiWeiSchoolConfig,
} from '../engines/types.ts';
import { exportChartCardAsPng } from '../utils/export-png.ts';

const ELEMENT_COLOR_CLASS: Record<FiveElement, string> = {
  Mộc: 'text-el-wood',
  Hỏa: 'text-el-fire',
  Thổ: 'text-el-earth',
  Kim: 'text-el-metal',
  Thủy: 'text-el-water',
};

const SCHOOL_OPTIONS: Array<{
  id: ZiWeiSchool;
  vi: string;
  en: string;
  descVi: string;
  descEn: string;
}> = [
  {
    id: 'nam_phai',
    vi: 'Nam Phái (Chuẩn Việt Nam)',
    en: 'Southern School (VN Standard)',
    descVi: 'Trọng Tam Phương Tứ Chính, bộ sao Miếu–Vượng–Đắc–Hãm, Tuần/Triệt và Tứ Hóa truyền thống.',
    descEn: 'Emphasizes Three-Way Four-Main palace synergy, star brightness, and traditional Four Transformations.',
  },
  {
    id: 'thien_luong',
    vi: 'Phái Thiên Lương',
    en: 'Thiên Lương School',
    descVi: 'Chú trọng Âm Dương Ngũ Hành Cục sinh khắc, vòng Thái Tuế và trọng tâm Thiên Di – Mệnh.',
    descEn: 'Focuses on Yin-Yang Five Element harmony, Tai Sui cycle, and inner-outer equilibrium.',
  },
  {
    id: 'trung_chau',
    vi: 'Trung Châu Phái',
    en: 'Zhongzhou School',
    descVi: 'Nhấn mạnh 60 tinh hệ đối xứng, Song Lộc hội chiếu và Tứ Hóa Canh theo hệ Vương Đình Chi.',
    descEn: 'Highlights 60 paired star systems and Zhongzhou Geng-stem transformation sequence.',
  },
  {
    id: 'bac_phai',
    vi: 'Bắc Phái Phi Tinh (Tứ Hóa)',
    en: 'Northern Flying-Star School',
    descVi: 'Tập trung Cung Lai Nhân, 14 chính tinh + Phi Tứ Hóa từ Thiên Can từng cung, bỏ qua Miếu/Hãm.',
    descEn: 'Centers on Lai Ren palace and palace-stem Flying Four Transformations; omits star brightness.',
  },
];

export function ZiWeiView() {
  const { lang, activeProfile, easternVariant } = useAppContext();

  const [config, setConfig] = useState<ZiWeiSchoolConfig>({
    school: 'nam_phai',
    leapMonthMode: 'split_15',
    lateZiMode: 'next_day',
    lunarTimezone: 7,
  });
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [anonymized, setAnonymized] = useState(false);

  const chart = useMemo(
    () => calculateZiWeiChart(activeProfile, config),
    [activeProfile, config],
  );

  const lifePalace = useMemo(
    () => chart.palaces.find((p) => p.isLifePalace) ?? chart.palaces[0],
    [chart.palaces],
  );

  const activePalace: ZiWeiPalace = useMemo(() => {
    if (selectedBranch === null) return lifePalace;
    return chart.palaces.find((p) => p.branchIndex === selectedBranch) ?? lifePalace;
  }, [chart.palaces, lifePalace, selectedBranch]);

  const highlightedBranches = useMemo(() => {
    const set = new Set<number>(activePalace.sanFangSiZheng);
    if (config.school === 'bac_phai') {
      for (const fm of activePalace.flyingMutagens) {
        set.add(fm.targetBranchIndex);
      }
    }
    return set;
  }, [activePalace, config.school]);

  const deterministicSignature = useMemo(() => {
    return [
      'ziwei',
      activeProfile.birthDate,
      activeProfile.birthTimeKnown ? activeProfile.birthTime : 'unknown',
      activeProfile.gender,
      config.school,
      config.leapMonthMode,
      config.lateZiMode,
      `utc${config.lunarTimezone}`,
    ].join('|');
  }, [activeProfile, config]);

  const chartSummary = useMemo(() => {
    const lifeStars = lifePalace.stars
      .filter((s) => s.category === 'major')
      .map((s) => `${s.nameVi}${s.brightness && config.school !== 'bac_phai' ? `(${s.brightness})` : ''}${s.mutagen ? `[${s.mutagen}]` : ''}`)
      .join(', ');
    const bodyPalace = chart.palaces.find((p) => p.isBodyPalace);
    const laiNhan = chart.palaces.find((p) => p.isLaiNhanPalace);
    const palaceLines = chart.palaces
      .map((p) => {
        const majors = p.stars.filter((s) => s.category === 'major').map((s) => s.nameVi).join(', ') || 'Vô Chính Diệu';
        const muts = p.stars.filter((s) => s.mutagen).map((s) => `${s.nameVi} ${s.mutagen}`).join('; ');
        return `- ${p.palaceNameVi} (${p.stemName} ${p.branchName}, ĐV ${p.majorLimitStart}-${p.majorLimitEnd}): ${majors}${muts ? ` | ${muts}` : ''}${p.hasTuan ? ' | Tuần' : ''}${p.hasTriet ? ' | Triệt' : ''}`;
      })
      .join('\n');

    return [
      `Trường phái: ${config.school} (Múi giờ Âm lịch UTC+${config.lunarTimezone}, Tháng nhuận: ${config.leapMonthMode}, Giờ Tý muộn: ${config.lateZiMode})`,
      `Âm lịch: ${chart.lunarDate.day}/${chart.lunarDate.month}${chart.lunarDate.isLeapMonth ? ' (Nhuận)' : ''}/${chart.lunarDate.year} (${chart.lunarDate.yearStem} ${chart.lunarDate.yearBranch}, Giờ ${chart.lunarDate.hourBranch})`,
      `Bản mệnh: ${chart.napAmVi} · Cục: ${chart.cucNameVi} · ${chart.yinYangDirectionVi}`,
      `Mệnh Chủ: ${chart.menhChu} · Thân Chủ: ${chart.thanChu}`,
      `Cung Mệnh tại ${lifePalace.stemName} ${lifePalace.branchName}: ${lifeStars || 'Vô Chính Diệu'}`,
      `Cung Thân cư: ${bodyPalace?.palaceNameVi ?? '—'} · Cung Lai Nhân: ${laiNhan?.palaceNameVi ?? '—'}`,
      `Tứ Hóa Năm Sinh: ${chart.birthYearMutagens.map((m) => `${m.mutagen}: ${m.starName} (${m.palaceNameVi})`).join(' | ')}`,
      `12 Cung chi tiết:\n${palaceLines}`,
    ].join('\n');
  }, [chart, config, lifePalace]);

  const ragEntities = useMemo(() => {
    const names = new Set<string>();
    for (const star of lifePalace.stars) {
      if (star.category === 'major') names.add(star.nameVi);
    }
    for (const m of chart.birthYearMutagens) {
      names.add(m.starName);
      names.add(m.mutagen);
    }
    if (config.school === 'bac_phai') names.add('Bắc Phái');
    return Array.from(names);
  }, [chart.birthYearMutagens, config.school, lifePalace.stars]);

  const handleExportPng = () => {
    const isInk = easternVariant === 'eastern-ink';
    exportChartCardAsPng({
      filename: `minh-kinh-tu-vi-${anonymized ? 'an-danh' : activeProfile.birthDate}`,
      title: lang === 'vi' ? 'Lá Số Tử Vi Đẩu Số' : 'Zi Wei Dou Shu Natal Chart',
      subtitle: `${activeProfile.name} · ${activeProfile.birthDate} ${activeProfile.birthTime ?? ''} · ${activeProfile.birthPlace}`,
      anonymized,
      themeBg: isInk ? '#14110F' : '#F7F3E9',
      themeSurface: isInk ? '#1E1916' : '#EFE8D8',
      themeInk: isInk ? '#F2EBE1' : '#1E1915',
      themeMuted: isInk ? '#B6A999' : '#5A4E43',
      themeAccent: isInk ? '#E86A6B' : '#9E2A2B',
      rows: [
        {
          label: lang === 'vi' ? 'Âm Lịch (UTC+' + config.lunarTimezone + ')' : 'Lunar Date',
          value: `${chart.lunarDate.day}/${chart.lunarDate.month}/${chart.lunarDate.year} (${chart.lunarDate.yearStem} ${chart.lunarDate.yearBranch}, Giờ ${chart.lunarDate.hourBranch})`,
        },
        {
          label: lang === 'vi' ? 'Trường phái' : 'School',
          value: SCHOOL_OPTIONS.find((s) => s.id === config.school)?.[lang] ?? config.school,
        },
        {
          label: lang === 'vi' ? 'Bản Mệnh & Cục' : 'Element & Bureau',
          value: `${chart.napAmVi} · ${chart.cucNameVi} · ${chart.yinYangDirectionVi}`,
        },
        {
          label: lang === 'vi' ? 'Cung Mệnh' : 'Life Palace',
          value: `${lifePalace.stemName} ${lifePalace.branchName} · ${lifePalace.stars.filter((s) => s.category === 'major').map((s) => s.nameVi).join(', ') || 'Vô Chính Diệu'}`,
        },
        {
          label: lang === 'vi' ? 'Tứ Hóa Năm Sinh' : 'Birth Year Four Transformations',
          value: chart.birthYearMutagens.map((m) => `${m.mutagen}: ${m.starName}`).join(' · '),
        },
      ],
      footerNote:
        lang === 'vi'
          ? 'Minh Kính · Động cơ lịch Âm UTC+7 xác định · Luận giải tham khảo chiêm nghiệm'
          : 'Minh Kính · Deterministic UTC+7 Lunar Engine · Contemplative Reference',
    });
  };

  const palaceAt = (row: number, col: number) =>
    chart.palaces.find((p) => p.gridRow === row && p.gridCol === col);

  const renderPalaceCell = (palace: ZiWeiPalace | undefined) => {
    if (!palace) return null;
    const isSelected = palace.branchIndex === activePalace.branchIndex;
    const isRelated = highlightedBranches.has(palace.branchIndex);
    const majors = palace.stars.filter((s) => s.category === 'major');
    const others = palace.stars.filter((s) => s.category !== 'major');
    const showBrightness = config.school !== 'bac_phai';

    return (
      <button
        key={palace.branchIndex}
        type="button"
        onClick={() => setSelectedBranch(palace.branchIndex)}
        className={`text-left p-2.5 sm:p-3 border flex flex-col justify-between min-h-[154px] transition-colors cursor-pointer ${
          isSelected
            ? 'border-accent bg-surface-elevated ring-1 ring-accent'
            : isRelated
              ? 'border-accent-secondary/60 bg-surface'
              : 'border-hairline bg-bg hover:bg-surface/70'
        }`}
      >
        <div className="space-y-1.5 w-full">
          <div className="flex items-start justify-between gap-1 text-[11px]">
            <span className="font-heading font-semibold text-ink leading-tight">
              {lang === 'vi' ? palace.palaceNameVi : palace.palaceNameEn}
              {palace.isBodyPalace && (
                <span className="ml-1 text-accent font-sans font-semibold">
                  [{lang === 'vi' ? 'Thân' : 'Body'}]
                </span>
              )}
              {config.school === 'bac_phai' && palace.isLaiNhanPalace && (
                <span className="ml-1 text-accent-secondary font-sans font-semibold">
                  [Lai Nhân]
                </span>
              )}
            </span>
            <span className="font-data tabular-nums text-muted shrink-0">
              {palace.majorLimitStart}–{palace.majorLimitEnd}
            </span>
          </div>

          <div className="space-y-0.5 pt-0.5">
            {majors.length === 0 ? (
              <p className="text-xs italic text-muted">
                {lang === 'vi' ? 'Vô Chính Diệu' : 'No Major Stars'}
              </p>
            ) : (
              majors.map((star) => (
                <div key={star.nameVi} className="flex items-baseline justify-between gap-1 text-xs">
                  <span className={`font-semibold ${ELEMENT_COLOR_CLASS[star.element]}`}>
                    {lang === 'vi' ? star.nameVi : star.nameEn}
                    {showBrightness && star.brightness ? (
                      <span className="ml-1 text-[10px] font-normal text-muted">({star.brightness})</span>
                    ) : null}
                  </span>
                  {star.mutagen && (
                    <span className="text-[10px] font-semibold text-accent shrink-0">
                      {star.mutagen.replace('Hóa ', '')}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>

          {others.length > 0 && (
            <div className="flex flex-wrap gap-x-1.5 gap-y-0.5 pt-1 text-[10px] text-muted leading-snug">
              {others.slice(0, 6).map((star) => (
                <span key={star.nameVi} className={star.category === 'malefic' ? 'text-accent' : ''}>
                  {lang === 'vi' ? star.nameVi : star.nameEn}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 mt-2 border-t border-hairline text-[10px] text-muted font-data tabular-nums">
          <span>
            {palace.stemName} {palace.branchName}
          </span>
          <span className="flex items-center gap-1.5">
            {palace.hasTuan && <span className="text-ink font-medium">Tuần</span>}
            {palace.hasTriet && <span className="text-accent font-medium">Triệt</span>}
            {palace.branchIndex === chart.annualPalaceBranchIndex && (
              <span className="text-accent-secondary font-medium">
                {lang === 'vi' ? 'Lưu Niên' : 'Annual'}
              </span>
            )}
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-accent font-medium">
            {lang === 'vi' ? 'Tử Vi Đẩu Số · Lịch Âm UTC+7' : 'Zi Wei Dou Shu · UTC+7 Lunar Engine'}
          </p>
          <h1 className="font-heading text-3xl sm:text-4xl font-semibold text-ink mt-1">
            {lang === 'vi' ? 'Lá Số Tử Vi Chuẩn Hóa Trường Phái' : 'Multi-School Zi Wei Natal Chart'}
          </h1>
          <p className="text-sm text-muted mt-2 max-w-2xl">
            {lang === 'vi'
              ? 'An sao hoàn toàn xác định từ lịch Âm Việt Nam UTC+7, cho phép chuyển đổi minh bạch 4 trường phái và quy tắc giờ Tý – tháng nhuận.'
              : 'Deterministic star placement on Vietnamese UTC+7 lunar astronomy with transparent school, leap-month, and late-Zi selectors.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAnonymized((v) => !v)}
            className="px-3 py-2 text-xs font-medium rounded-md border border-hairline bg-surface hover:bg-surface-elevated inline-flex items-center gap-1.5 cursor-pointer"
          >
            {anonymized ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>
              {anonymized
                ? lang === 'vi'
                  ? 'Đang Ẩn danh'
                  : 'Anonymized'
                : lang === 'vi'
                  ? 'Ẩn danh'
                  : 'Anonymize'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="px-3.5 py-2 text-xs font-medium rounded-md bg-accent text-accent-ink hover:opacity-90 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Xuất ảnh PNG' : 'Export PNG'}</span>
          </button>
        </div>
      </header>

      <section
        aria-label={lang === 'vi' ? 'Cấu hình trường phái Tử Vi' : 'Zi Wei School Configuration'}
        className="rounded-lg border border-hairline bg-surface p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div>
          <label htmlFor="zw-school" className="block text-xs text-muted mb-1.5">
            {lang === 'vi' ? 'Trường phái (ZiWeiSchoolConfig)' : 'School Tradition'}
          </label>
          <select
            id="zw-school"
            value={config.school}
            onChange={(e) => setConfig((c) => ({ ...c, school: e.target.value as ZiWeiSchool }))}
            className="w-full px-3 py-2 text-sm rounded-md bg-bg border border-hairline text-ink focus:outline-none focus:border-accent"
          >
            {SCHOOL_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {lang === 'vi' ? opt.vi : opt.en}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="zw-leap" className="block text-xs text-muted mb-1.5">
            {lang === 'vi' ? 'Quy tắc Tháng Nhuận' : 'Leap Month Rule'}
          </label>
          <select
            id="zw-leap"
            value={config.leapMonthMode}
            onChange={(e) =>
              setConfig((c) => ({ ...c, leapMonthMode: e.target.value as LeapMonthMode }))
            }
            className="w-full px-3 py-2 text-sm rounded-md bg-bg border border-hairline text-ink focus:outline-none focus:border-accent"
          >
            <option value="split_15">
              {lang === 'vi' ? 'Chia đôi ngày 15 (Chuẩn VN)' : 'Split at Day 15 (VN Standard)'}
            </option>
            <option value="same_month">
              {lang === 'vi' ? 'Tính theo tháng chính' : 'Same as preceding month'}
            </option>
            <option value="next_month">
              {lang === 'vi' ? 'Tính sang tháng sau' : 'Advance to next month'}
            </option>
          </select>
        </div>

        <div>
          <label htmlFor="zw-latezi" className="block text-xs text-muted mb-1.5">
            {lang === 'vi' ? 'Giờ Tý muộn (23:00–23:59)' : 'Late Zi Hour (23:00–23:59)'}
          </label>
          <select
            id="zw-latezi"
            value={config.lateZiMode}
            onChange={(e) =>
              setConfig((c) => ({ ...c, lateZiMode: e.target.value as LateZiMode }))
            }
            className="w-full px-3 py-2 text-sm rounded-md bg-bg border border-hairline text-ink focus:outline-none focus:border-accent"
          >
            <option value="next_day">
              {lang === 'vi' ? 'Tính sang ngày hôm sau' : 'Roll to next lunar day'}
            </option>
            <option value="same_day">
              {lang === 'vi' ? 'Giữ ngày hiện tại' : 'Keep current day'}
            </option>
          </select>
        </div>

        <div>
          <label htmlFor="zw-tz" className="block text-xs text-muted mb-1.5">
            {lang === 'vi' ? 'Múi giờ Lịch Âm' : 'Lunar Calendar Meridian'}
          </label>
          <select
            id="zw-tz"
            value={config.lunarTimezone}
            onChange={(e) =>
              setConfig((c) => ({ ...c, lunarTimezone: Number(e.target.value) as 7 | 8 }))
            }
            className="w-full px-3 py-2 text-sm rounded-md bg-bg border border-hairline text-ink focus:outline-none focus:border-accent"
          >
            <option value={7}>
              {lang === 'vi' ? 'UTC+7 (Lịch Âm Việt Nam)' : 'UTC+7 (Vietnamese Lunar)'}
            </option>
            <option value={8}>
              {lang === 'vi' ? 'UTC+8 (Đài Loan / Trung Hoa)' : 'UTC+8 (East Asian / Taipei)'}
            </option>
          </select>
        </div>

        <p className="sm:col-span-2 lg:col-span-4 text-xs text-muted pt-1 border-t border-hairline">
          <strong className="text-ink font-medium">
            {SCHOOL_OPTIONS.find((s) => s.id === config.school)?.[lang]}:
          </strong>{' '}
          {lang === 'vi'
            ? SCHOOL_OPTIONS.find((s) => s.id === config.school)?.descVi
            : SCHOOL_OPTIONS.find((s) => s.id === config.school)?.descEn}
        </p>
      </section>

      {chart.warnings.length > 0 && (
        <div className="rounded-md border border-accent/50 bg-surface p-4 flex items-start gap-3 text-sm">
          <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <div className="space-y-1">
            {chart.warnings.map((w, i) => (
              <p key={i}>{lang === 'vi' ? w.vi : w.en}</p>
            ))}
          </div>
        </div>
      )}

      <section aria-label={lang === 'vi' ? 'Thiên Bàn 12 Cung Tử Vi' : '12-Palace Zi Wei Grid'}>
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[780px] grid grid-cols-4 border border-hairline bg-bg">
            {renderPalaceCell(palaceAt(0, 0))}
            {renderPalaceCell(palaceAt(0, 1))}
            {renderPalaceCell(palaceAt(0, 2))}
            {renderPalaceCell(palaceAt(0, 3))}

            {renderPalaceCell(palaceAt(1, 0))}
            <div className="col-span-2 row-span-2 border border-hairline bg-surface/85 p-5 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-hairline">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-accent font-medium">
                      {lang === 'vi' ? 'Thiên Bàn Minh Kính' : 'Minh Kính Celestial Center'}
                    </p>
                    <h2 className="font-heading text-xl font-semibold text-ink mt-0.5">
                      {anonymized
                        ? lang === 'vi'
                          ? 'Đương số (Ẩn danh)'
                          : 'Native (Anonymized)'
                        : activeProfile.name}
                    </h2>
                  </div>
                  <span className="text-xs font-data tabular-nums text-muted text-right">
                    {anonymized ? '••••-••-••' : activeProfile.birthDate}
                    <br />
                    {anonymized
                      ? '••:••'
                      : activeProfile.birthTimeKnown
                        ? activeProfile.birthTime
                        : lang === 'vi'
                          ? 'Mặc định 12:00'
                          : 'Default 12:00'}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div>
                    <dt className="text-muted">{lang === 'vi' ? 'Ngày Âm lịch' : 'Lunar Date'}</dt>
                    <dd className="font-data tabular-nums font-medium text-ink mt-0.5">
                      {chart.lunarDate.day}/{chart.lunarDate.month}
                      {chart.lunarDate.isLeapMonth ? ' (Nhuận)' : ''}/{chart.lunarDate.year}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{lang === 'vi' ? 'Can Chi Năm · Giờ' : 'Year & Hour'}</dt>
                    <dd className="font-medium text-ink mt-0.5">
                      {chart.lunarDate.yearStem} {chart.lunarDate.yearBranch} · Giờ {chart.lunarDate.hourBranch}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{lang === 'vi' ? 'Bản Mệnh Nạp Âm' : 'Na Yin Element'}</dt>
                    <dd className="font-medium text-ink mt-0.5">
                      {lang === 'vi' ? chart.napAmVi : chart.napAmEn}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{lang === 'vi' ? 'Ngũ Hành Cục' : 'Five-Element Bureau'}</dt>
                    <dd className="font-medium text-accent mt-0.5">
                      {lang === 'vi' ? chart.cucNameVi : chart.cucNameEn}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{lang === 'vi' ? 'Âm Dương Thuận Nghịch' : 'Polarity & Flow'}</dt>
                    <dd className="font-medium text-ink mt-0.5">
                      {lang === 'vi' ? chart.yinYangDirectionVi : chart.yinYangDirectionEn}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{lang === 'vi' ? 'Mệnh Chủ · Thân Chủ' : 'Life · Body Rulers'}</dt>
                    <dd className="font-medium text-ink mt-0.5">
                      {chart.menhChu} · {chart.thanChu}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="pt-3 mt-3 border-t border-hairline space-y-2">
                <p className="text-[11px] font-medium text-muted">
                  {lang === 'vi' ? 'Tứ Hóa Năm Sinh (Bản Mệnh):' : 'Natal Four Transformations:'}
                </p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  {chart.birthYearMutagens.map((m) => (
                    <div key={m.mutagen} className="flex items-center justify-between gap-1">
                      <span className="text-accent font-medium">{m.mutagen}</span>
                      <span className="text-ink truncate">
                        {m.starName} ({m.palaceNameVi})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {renderPalaceCell(palaceAt(1, 3))}

            {renderPalaceCell(palaceAt(2, 0))}
            {renderPalaceCell(palaceAt(2, 3))}

            {renderPalaceCell(palaceAt(3, 0))}
            {renderPalaceCell(palaceAt(3, 1))}
            {renderPalaceCell(palaceAt(3, 2))}
            {renderPalaceCell(palaceAt(3, 3))}
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-hairline bg-surface p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-accent" aria-hidden="true" />
            <h2 className="font-heading text-lg font-semibold text-ink">
              {lang === 'vi'
                ? `Chi tiết cung đang chọn: ${activePalace.palaceNameVi} (${activePalace.stemName} ${activePalace.branchName})`
                : `Selected Palace: ${activePalace.palaceNameEn} (${activePalace.stemName} ${activePalace.branchName})`}
            </h2>
          </div>
          <span className="text-xs text-muted font-data tabular-nums">
            {lang === 'vi' ? 'Đại Vận:' : 'Major Cycle:'} {activePalace.majorLimitStart}–{activePalace.majorLimitEnd}{' '}
            {lang === 'vi' ? 'tuổi' : 'yrs'}
          </span>
        </div>

        <p className="text-xs text-muted">
          {lang === 'vi'
            ? 'Nhấp vào bất kỳ cung nào trên Thiên Bàn để làm nổi bật Tam Phương Tứ Chính (Bản cung · Đối cung · Tam hợp).'
            : 'Click any palace on the 12-palace grid to highlight its Three-Way Four-Main axis and flying transformations.'}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="rounded-md bg-bg border border-hairline p-4 space-y-2">
            <p className="text-xs font-medium text-muted">
              {lang === 'vi' ? 'Tam Phương Tứ Chính hội chiếu' : 'Three-Way Four-Main Axis'}
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink">
              {activePalace.sanFangSiZheng.map((bIdx) => {
                const p = chart.palaces.find((x) => x.branchIndex === bIdx);
                if (!p) return null;
                return (
                  <button
                    key={bIdx}
                    type="button"
                    onClick={() => setSelectedBranch(bIdx)}
                    className="underline underline-offset-2 hover:text-accent cursor-pointer"
                  >
                    {lang === 'vi' ? p.palaceNameVi : p.palaceNameEn} ({p.branchName})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-md bg-bg border border-hairline p-4 space-y-2">
            <p className="text-xs font-medium text-muted">
              {lang === 'vi'
                ? `Phi Tứ Hóa từ Thiên Can cung ${activePalace.stemName} (Bắc Phái)`
                : `Flying Four Transformations from Palace Stem ${activePalace.stemName}`}
            </p>
            <ul className="space-y-1 text-xs text-ink">
              {activePalace.flyingMutagens.map((fm) => (
                <li key={fm.mutagen} className="flex items-center justify-between gap-2">
                  <span>
                    <strong className="text-accent font-medium">{fm.mutagen}</strong> → {fm.starName}
                  </span>
                  <span className="text-muted">
                    {fm.isSelfMutagen
                      ? lang === 'vi'
                        ? 'Tự Hóa tại cung'
                        : 'Self-Transformation'
                      : `${lang === 'vi' ? 'Nhập cung' : 'Enters'} ${fm.targetPalaceName}`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <AiReadingPanel
        system="tu_vi"
        school={config.school}
        deterministicSignature={deterministicSignature}
        chartSummary={chartSummary}
        entities={ragEntities}
        suggestedQuestionsVi={[
          'Luận giải tổng quan Mệnh – Thân và Tam Phương Tứ Chính',
          'Định hướng nghề nghiệp và thế mạnh Quan Lộc – Tài Bạch',
          'Tứ Hóa năm sinh và trọng tâm Đại Vận hiện tại',
        ]}
        suggestedQuestionsEn={[
          'Synthesize my Life & Body palaces with the Three-Way axis',
          'Career direction and Wealth-Career synergy in this chart',
          'Birth-year Four Transformations and key current cycle themes',
        ]}
      />
    </div>
  );
}
