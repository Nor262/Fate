'use client';

import React, { useState } from 'react';
import { Award, Compass, Sparkles } from 'lucide-react';
import { AiReadingPanel } from '../AiReadingPanel.tsx';
import type { Language, ZiWeiChart, ZiWeiPalace } from '../../engines/types.ts';

interface ZiWeiInsightPanelProps {
  chart: ZiWeiChart;
  selectedPalace: ZiWeiPalace;
  lang: Language;
  deterministicSignature: string;
  chartSummary: string;
  entities: string[];
  onSelectBranch: (branchIndex: number) => void;
}

export function ZiWeiInsightPanel({
  chart,
  selectedPalace,
  lang,
  deterministicSignature,
  chartSummary,
  entities,
  onSelectBranch,
}: ZiWeiInsightPanelProps) {
  const [tab, setTab] = useState<'palace' | 'patterns' | 'ai'>('palace');

  const sanFangPalaces = selectedPalace.sanFangSiZheng
    .map((b) => chart.palaces.find((p) => p.branchIndex === b))
    .filter((p): p is ZiWeiPalace => Boolean(p));

  return (
    <aside className="rounded-lg border border-hairline bg-surface flex flex-col overflow-hidden">
      <div className="grid grid-cols-3 border-b border-hairline bg-bg/60 text-xs">
        <button
          type="button"
          onClick={() => setTab('palace')}
          className={`py-2.5 px-2 font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
            tab === 'palace'
              ? 'border-accent text-ink bg-surface'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Cung & Hóa' : 'Palace'}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('patterns')}
          className={`py-2.5 px-2 font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
            tab === 'patterns'
              ? 'border-accent text-ink bg-surface'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>
            {lang === 'vi' ? `Cách Cục (${chart.patterns.length})` : `Patterns (${chart.patterns.length})`}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('ai')}
          className={`py-2.5 px-2 font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
            tab === 'ai'
              ? 'border-accent text-ink bg-surface'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Luận AI' : 'AI'}</span>
        </button>
      </div>

      <div className="p-4 space-y-4">
        {tab === 'palace' && (
          <>
            <div className="pb-3 border-b border-hairline">
              <p className="text-[11px] uppercase tracking-wider text-accent font-medium">
                {selectedPalace.stemName} {selectedPalace.branchName} · {lang === 'vi' ? 'Đại Hạn' : 'Major'}{' '}
                {selectedPalace.majorLimitStart}–{selectedPalace.majorLimitEnd}
              </p>
              <h3 className="font-heading text-xl font-semibold text-ink mt-0.5">
                {lang === 'vi' ? `Cung ${selectedPalace.palaceNameVi}` : `${selectedPalace.palaceNameEn} Palace`}
              </h3>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {sanFangPalaces.map((sp, i) => (
                  <button
                    key={sp.branchIndex}
                    type="button"
                    onClick={() => onSelectBranch(sp.branchIndex)}
                    className={`text-[11px] px-2 py-0.5 rounded border cursor-pointer ${
                      sp.branchIndex === selectedPalace.branchIndex
                        ? 'border-accent bg-accent text-accent-ink font-medium'
                        : 'border-hairline bg-bg text-muted hover:text-ink'
                    }`}
                  >
                    {i === 0 ? (lang === 'vi' ? 'Bản cung' : 'Self') : i === 1 ? (lang === 'vi' ? 'Đối cung' : 'Opp') : (lang === 'vi' ? 'Tam hợp' : 'Trine')}: {lang === 'vi' ? sp.palaceNameVi : sp.palaceNameEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-ink">
                {lang === 'vi'
                  ? `Phi Hóa Tứ Hóa từ Can ${selectedPalace.stemName}`
                  : `Flying Four Mutagens from ${selectedPalace.stemName}`}
              </h4>
              <div className="space-y-1.5">
                {selectedPalace.flyingMutagens.map((fm) => (
                  <button
                    key={fm.mutagen}
                    type="button"
                    onClick={() => onSelectBranch(fm.targetBranchIndex)}
                    className="w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-hairline bg-bg hover:border-accent text-xs cursor-pointer"
                  >
                    <span className="font-medium text-ink">
                      {fm.mutagen} · <span className="text-accent">{fm.starName}</span>
                    </span>
                    <span className="text-muted text-[11px]">
                      {fm.isSelfMutagen
                        ? lang === 'vi'
                          ? 'Tự Hóa tại cung'
                          : 'Self-Mutagen'
                        : `→ ${fm.targetPalaceName}`}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-hairline">
              <h4 className="text-xs font-semibold text-ink">
                {lang === 'vi' ? '3 Tầng Tứ Hóa đang hiển thị' : 'Active 3-Layer Si Hua'}
              </h4>
              <div className="space-y-2 text-[11px]">
                <div className="p-2 rounded bg-bg border border-hairline">
                  <p className="font-semibold text-ink mb-1">
                    {lang === 'vi' ? '1. Năm Sinh (Bản Mệnh)' : '1. Birth Year (Natal)'}
                  </p>
                  <p className="text-muted leading-relaxed">
                    {chart.birthYearMutagens.map((m) => `${m.mutagen.replace('Hóa ', '')}: ${m.starName} (${m.palaceNameVi})`).join(' · ')}
                  </p>
                </div>
                <div className="p-2 rounded bg-bg border border-hairline">
                  <p className="font-semibold text-amber-700 dark:text-amber-300 mb-1">
                    {lang === 'vi' ? '2. Đại Hạn hiện chọn' : '2. Active Major Limit'}
                  </p>
                  <p className="text-muted leading-relaxed">
                    {chart.majorLimitMutagens.map((m) => `${m.mutagen.replace('Hóa ', '')}: ${m.starName} (${m.palaceNameVi})`).join(' · ')}
                  </p>
                </div>
                <div className="p-2 rounded bg-bg border border-hairline">
                  <p className="font-semibold text-sky-700 dark:text-sky-300 mb-1">
                    {lang === 'vi' ? `3. Lưu Niên ${chart.activeAnnualYear}` : `3. Annual ${chart.activeAnnualYear}`}
                  </p>
                  <p className="text-muted leading-relaxed">
                    {chart.annualMutagens.map((m) => `${m.mutagen.replace('Hóa ', '')}: ${m.starName} (${m.palaceNameVi})`).join(' · ')}
                  </p>
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'patterns' && (
          <div className="space-y-3">
            {chart.patterns.length === 0 ? (
              <p className="text-xs text-muted leading-relaxed">
                {lang === 'vi'
                  ? 'Lá số phân bố sao cân bằng không rơi vào các cực cách đặc biệt — nên đọc tổng hòa Tam Phương Tứ Chính và Tứ Hóa theo từng đại vận.'
                  : 'This chart distributes stars evenly without extreme classical formations—focus on the Life triad and decadal Si Hua shifts.'}
              </p>
            ) : (
              chart.patterns.map((pt) => (
                <div
                  key={pt.id}
                  onClick={() => {
                    if (pt.involvedBranches[0] !== undefined) {
                      onSelectBranch(pt.involvedBranches[0]);
                    }
                  }}
                  className="p-3 rounded-md border border-hairline bg-bg hover:border-accent transition-colors cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-heading text-sm font-semibold text-ink">
                      {lang === 'vi' ? pt.nameVi : pt.nameEn}
                    </h4>
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                        pt.category === 'auspicious'
                          ? 'bg-emerald-700/15 text-emerald-800 dark:text-emerald-300'
                          : pt.category === 'transformative'
                            ? 'bg-amber-700/15 text-amber-800 dark:text-amber-300'
                            : 'bg-rose-700/15 text-rose-800 dark:text-rose-300'
                      }`}
                    >
                      {lang === 'vi' ? pt.badgeVi : pt.badgeEn}
                    </span>
                  </div>
                  <p className="text-xs text-muted leading-relaxed">
                    {lang === 'vi' ? pt.summaryVi : pt.summaryEn}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'ai' && (
          <AiReadingPanel
            system="tu_vi"
            school={chart.config.school}
            deterministicSignature={deterministicSignature}
            chartSummary={chartSummary}
            entities={entities}
            suggestedQuestionsVi={[
              `Phân tích cung ${selectedPalace.palaceNameVi} và Phi Hóa Tứ Hóa từ Can ${selectedPalace.stemName}.`,
              'Tổng luận các Cách Cục nổi bật và trục Mệnh – Thân của lá số này.',
              `Xem vận hạn Lưu Niên ${chart.activeAnnualYear} và trọng tâm Đại Hạn hiện tại.`,
            ]}
            suggestedQuestionsEn={[
              `Analyze the ${selectedPalace.palaceNameEn} Palace and its Flying Four Mutagens.`,
              'Synthesize the key classical patterns and Life–Body axis of this chart.',
              `Review the ${chart.activeAnnualYear} annual cycle and current Major Limit.`,
            ]}
          />
        )}
      </div>
    </aside>
  );
}
