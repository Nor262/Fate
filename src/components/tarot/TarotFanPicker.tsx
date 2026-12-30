'use client';

import React, { useMemo } from 'react';
import { Shuffle, Sparkles } from 'lucide-react';
import { TarotCardBack } from './TarotCardImage.tsx';
import type { Language } from '../../engines/types.ts';

interface TarotFanPickerProps {
  lang: Language;
  requiredCount: number;
  pickedFanIndices: number[];
  onPickFanIndex: (fanIndex: number) => void;
  onReshuffleFan: () => void;
  onAutoComplete: () => void;
}

const FAN_SIZE = 22;

export function TarotFanPicker({
  lang,
  requiredCount,
  pickedFanIndices,
  onPickFanIndex,
  onReshuffleFan,
  onAutoComplete,
}: TarotFanPickerProps) {
  const pickedSet = useMemo(() => new Set(pickedFanIndices), [pickedFanIndices]);
  const remaining = Math.max(0, requiredCount - pickedFanIndices.length);

  return (
    <section className="rounded-xl border border-hairline bg-surface p-5 space-y-4 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-semibold text-ink">
            {lang === 'vi'
              ? `Xòe Quạt Tự Chọn (${pickedFanIndices.length}/${requiredCount} lá)`
              : `Interactive Fan Spread (${pickedFanIndices.length}/${requiredCount} cards)`}
          </h2>
          <p className="text-xs text-muted mt-0.5">
            {remaining > 0
              ? lang === 'vi'
                ? `Hít thở sâu và chọn thêm ${remaining} lá theo trực giác của bạn.`
                : `Pause, focus on your question, and intuitively pick ${remaining} more card(s).`
              : lang === 'vi'
                ? 'Đã chọn đủ số lá — hãy lật bài bên dưới để chiêm nghiệm.'
                : 'All positions filled — reveal your spread below.'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onReshuffleFan}
            className="px-3 py-1.5 rounded-md border border-hairline bg-bg hover:border-accent inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Xáo quạt mới' : 'Reshuffle Fan'}</span>
          </button>
          {remaining > 0 && (
            <button
              type="button"
              onClick={onAutoComplete}
              className="px-3 py-1.5 rounded-md bg-accent text-accent-ink hover:opacity-90 font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Rút nốt tự động' : 'Auto-Pick Rest'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 22-card parabolic fan arc */}
      <div className="relative h-48 sm:h-56 w-full flex items-end justify-center pt-6 pb-2 overflow-x-auto">
        <div className="relative w-[620px] sm:w-[760px] h-44 mx-auto shrink-0">
          {Array.from({ length: FAN_SIZE }, (_, idx) => {
            const norm = (idx / (FAN_SIZE - 1)) * 2 - 1; // -1..1
            const angle = norm * 34; // -34°..+34°
            const leftPct = 50 + norm * 42;
            const arcDrop = norm * norm * 36;
            const isPicked = pickedSet.has(idx);
            const disabled = isPicked || remaining === 0;

            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onClick={() => onPickFanIndex(idx)}
                aria-label={`${lang === 'vi' ? 'Chọn lá thứ' : 'Pick fan card'} ${idx + 1}`}
                style={{
                  left: `${leftPct}%`,
                  bottom: `${16 - arcDrop}px`,
                  transform: `translateX(-50%) rotate(${angle}deg)`,
                  zIndex: idx + 1,
                }}
                className={`absolute w-[64px] sm:w-[74px] aspect-[160/270] rounded-lg transition-all duration-200 origin-bottom focus:outline-none focus:ring-2 focus:ring-accent ${
                  isPicked
                    ? 'opacity-20 -translate-y-8 pointer-events-none'
                    : remaining > 0
                      ? 'cursor-pointer hover:-translate-y-5 hover:z-30 shadow-md'
                      : 'opacity-50 cursor-default'
                }`}
              >
                <TarotCardBack />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
