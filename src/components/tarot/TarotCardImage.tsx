'use client';

import React, { useState } from 'react';
import type { TarotCardData } from '../../engines/types.ts';

interface TarotCardImageProps {
  card: TarotCardData;
  reversed?: boolean;
  className?: string;
}

export function TarotCardImage({ card, reversed = false, className = '' }: TarotCardImageProps) {
  const [failedSlug, setFailedSlug] = useState<string | null>(null);
  const hasFailed = failedSlug === card.slug;

  if (hasFailed) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-between p-3 bg-[#1A1124] border border-[#D4AF6A]/60 text-center ${
          reversed ? 'rotate-180' : ''
        } ${className}`}
      >
        <span className="text-[9px] uppercase tracking-[0.18em] text-[#D4AF6A]">
          {card.arcana === 'Major' ? `ARCANA ${card.number}` : card.suit.toUpperCase()}
        </span>
        <div className="space-y-1">
          <p className="font-heading text-xs font-semibold text-[#F5EFE6]">{card.nameEn}</p>
          <p className="text-[10px] text-[#B8A6C9]">{card.nameVi}</p>
        </div>
        <span className="text-[9px] text-[#B8A6C9]">{card.astrologyCorrespEn}</span>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full bg-[#150E1E] overflow-hidden border border-[#D4AF6A]/65 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/tarot-asset/${card.slug}`}
        alt={card.nameEn}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailedSlug(card.slug)}
        className={`w-full h-full object-cover transition-transform duration-300 ${
          reversed ? 'rotate-180' : ''
        }`}
      />
    </div>
  );
}

export function TarotCardBack({ className = '' }: { className?: string }) {
  return (
    <div
      className={`w-full h-full bg-[#1D1229] border border-[#D4AF6A]/75 rounded-lg overflow-hidden ${className}`}
    >
      <svg viewBox="0 0 160 270" className="w-full h-full" aria-hidden="true">
        <rect x="6" y="6" width="148" height="258" rx="6" fill="#1D1229" stroke="#D4AF6A" strokeOpacity="0.7" strokeWidth="1.2" />
        <rect x="14" y="14" width="132" height="242" rx="3" fill="none" stroke="#D4AF6A" strokeOpacity="0.35" strokeWidth="0.9" />
        <circle cx="80" cy="135" r="42" fill="none" stroke="#D4AF6A" strokeOpacity="0.55" strokeWidth="1.1" />
        <circle cx="80" cy="135" r="22" fill="none" stroke="#C084FC" strokeOpacity="0.55" strokeWidth="1" />
        <path d="M80 48 L90 135 L80 222 L70 135 Z" fill="none" stroke="#D4AF6A" strokeOpacity="0.5" strokeWidth="1" />
        <path d="M32 135 L80 125 L128 135 L80 145 Z" fill="none" stroke="#D4AF6A" strokeOpacity="0.5" strokeWidth="1" />
        <circle cx="80" cy="135" r="4" fill="#D4AF6A" />
        <text x="80" y="34" textAnchor="middle" fill="#D4AF6A" fontSize="8.5" letterSpacing="2.2">
          MINH KÍNH
        </text>
        <text x="80" y="242" textAnchor="middle" fill="#B8A6C9" fontSize="8" letterSpacing="1.8">
          RWS · 1920
        </text>
      </svg>
    </div>
  );
}
