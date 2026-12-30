'use client';

import React from 'react';
import type { Language, ZiWeiMutagen, ZiWeiPalace } from '../../engines/types.ts';

interface ZiWeiPalaceCardProps {
  palace: ZiWeiPalace;
  lang: Language;
  isSelected: boolean;
  isInSanFang: boolean;
  isActiveMajorLimit: boolean;
  isActiveAnnual: boolean;
  showMajorMutagens: boolean;
  showAnnualMutagens: boolean;
  onSelect: (branchIndex: number) => void;
  onSelectMajorLimit: (branchIndex: number) => void;
}

const MUTAGEN_BADGE: Record<ZiWeiMutagen, { short: string; cls: string }> = {
  'Hóa Lộc': { short: 'L', cls: 'bg-emerald-700 text-white' },
  'Hóa Quyền': { short: 'Q', cls: 'bg-amber-700 text-white' },
  'Hóa Khoa': { short: 'K', cls: 'bg-sky-700 text-white' },
  'Hóa Kỵ': { short: 'Kỵ', cls: 'bg-rose-800 text-white' },
};

export function ZiWeiPalaceCard({
  palace,
  lang,
  isSelected,
  isInSanFang,
  isActiveMajorLimit,
  isActiveAnnual,
  showMajorMutagens,
  showAnnualMutagens,
  onSelect,
  onSelectMajorLimit,
}: ZiWeiPalaceCardProps) {
  const majors = palace.stars.filter((s) => s.category === 'major');
  const auspicious = palace.stars.filter((s) => s.category === 'auspicious');
  const malefics = palace.stars.filter((s) => s.category === 'malefic');
  const aux = palace.stars.filter((s) => s.category === 'auxiliary');

  return (
    <article
      onClick={() => onSelect(palace.branchIndex)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(palace.branchIndex);
        }
      }}
      tabIndex={0}
      aria-label={`${palace.palaceNameVi} (${palace.stemName} ${palace.branchName})`}
      className={`relative flex flex-col justify-between p-2.5 min-h-[168px] border transition-colors cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-accent ${
        isSelected
          ? 'bg-surface-elevated border-accent ring-1 ring-accent z-20'
          : isInSanFang
            ? 'bg-surface border-accent-secondary/70'
            : 'bg-bg border-hairline hover:bg-surface/70'
      }`}
    >
      {/* Top row: Palace name + Stem-Branch */}
      <div className="flex items-start justify-between gap-1 pb-1.5 border-b border-hairline/70">
        <div className="min-w-0">
          <p className="font-heading text-[13px] font-bold tracking-tight text-ink leading-tight truncate">
            {lang === 'vi' ? palace.palaceNameVi : palace.palaceNameEn}
          </p>
          <div className="flex flex-wrap gap-1 mt-0.5">
            {palace.isLifePalace && (
              <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-accent text-accent-ink">
                {lang === 'vi' ? 'MỆNH' : 'LIFE'}
              </span>
            )}
            {palace.isBodyPalace && (
              <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-accent-secondary text-accent-ink">
                {lang === 'vi' ? 'THÂN' : 'BODY'}
              </span>
            )}
            {palace.isLaiNhanPalace && (
              <span className="text-[9px] font-semibold px-1 py-0.2 rounded border border-accent text-accent">
                {lang === 'vi' ? 'Lai Nhân' : 'Lai Nhan'}
              </span>
            )}
            {isActiveAnnual && (
              <span className="text-[9px] font-semibold px-1 py-0.2 rounded border border-sky-600/60 text-sky-700 dark:text-sky-300">
                LN
              </span>
            )}
          </div>
        </div>
        <span className="font-data text-[10.5px] text-muted whitespace-nowrap shrink-0">
          {palace.stemName} {palace.branchName}
        </span>
      </div>

      {/* Middle: Major stars + left/right secondary stars */}
      <div className="flex-1 py-1.5 space-y-1">
        {majors.length > 0 ? (
          <div className="space-y-0.5">
            {majors.map((star) => (
              <div key={star.nameVi} className="flex items-center justify-between gap-1 leading-tight">
                <span className="font-heading text-[12.5px] font-bold text-accent truncate">
                  {star.nameVi}
                  {star.brightness && (
                    <span className="ml-0.5 font-sans text-[9.5px] font-normal text-muted">
                      ({star.brightness[0]})
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-0.5 shrink-0">
                  {star.mutagen && (
                    <span
                      title={`Năm sinh: ${star.mutagen}`}
                      className={`text-[8.5px] font-bold px-1 rounded ${MUTAGEN_BADGE[star.mutagen].cls}`}
                    >
                      {MUTAGEN_BADGE[star.mutagen].short}
                    </span>
                  )}
                  {showMajorMutagens && star.majorMutagen && (
                    <span
                      title={`Đại Hạn: ${star.majorMutagen}`}
                      className="text-[8px] font-semibold px-0.5 rounded border border-amber-600/70 text-amber-700 dark:text-amber-300"
                    >
                      Đ{MUTAGEN_BADGE[star.majorMutagen].short}
                    </span>
                  )}
                  {showAnnualMutagens && star.annualMutagen && (
                    <span
                      title={`Lưu Niên: ${star.annualMutagen}`}
                      className="text-[8px] font-semibold px-0.5 rounded border border-sky-600/70 text-sky-700 dark:text-sky-300"
                    >
                      N{MUTAGEN_BADGE[star.annualMutagen].short}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[10.5px] italic text-muted">
            {lang === 'vi' ? 'Vô Chính Diệu' : 'No Major Star'}
          </p>
        )}

        <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px] leading-tight">
          <div className="space-y-0.5">
            {[...auspicious, ...aux].slice(0, 4).map((s) => (
              <div
                key={s.nameVi}
                className={`flex items-center gap-0.5 truncate ${
                  s.category === 'auspicious' ? 'text-emerald-800 dark:text-emerald-300' : 'text-muted'
                }`}
              >
                <span className="truncate">{s.nameVi}</span>
                {s.mutagen && (
                  <span className={`text-[8px] px-0.5 rounded ${MUTAGEN_BADGE[s.mutagen].cls}`}>
                    {MUTAGEN_BADGE[s.mutagen].short}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="space-y-0.5 text-right">
            {malefics.slice(0, 4).map((s) => (
              <div key={s.nameVi} className="truncate text-rose-700 dark:text-rose-300">
                {s.nameVi}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer: Major Limit button + Tuan/Triet/Self-mutagen */}
      <div className="flex items-center justify-between gap-1 pt-1 border-t border-hairline/70 text-[10px]">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectMajorLimit(palace.branchIndex);
          }}
          title={lang === 'vi' ? 'Kích hoạt Tứ Hóa Đại Hạn tại cung này' : 'Activate Major Limit Si Hua'}
          className={`font-data tabular-nums px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
            isActiveMajorLimit
              ? 'bg-accent text-accent-ink font-semibold'
              : 'text-muted hover:text-ink hover:bg-surface'
          }`}
        >
          {palace.majorLimitStart}–{palace.majorLimitEnd}
        </button>

        <div className="flex items-center gap-1">
          {palace.selfMutagenType && (
            <span
              title={lang === 'vi' ? `Tự Hóa: ${palace.selfMutagenType}` : `Self-Mutagen: ${palace.selfMutagenType}`}
              className="text-[8.5px] font-bold px-1 rounded border border-accent/60 text-accent"
            >
              ↑{MUTAGEN_BADGE[palace.selfMutagenType].short}
            </span>
          )}
          {palace.hasTuan && (
            <span className="text-[8.5px] font-bold px-1 rounded bg-ink text-bg">Tuần</span>
          )}
          {palace.hasTriet && (
            <span className="text-[8.5px] font-bold px-1 rounded bg-ink text-bg">Triệt</span>
          )}
        </div>
      </div>
    </article>
  );
}
