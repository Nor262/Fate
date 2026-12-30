'use client';

import React, { useMemo, useState } from 'react';
import { BookmarkPlus, Check, Eye, RotateCw, Shuffle, Sparkles } from 'lucide-react';
import { useAppContext } from './AppContext.tsx';
import { AiReadingPanel } from './AiReadingPanel.tsx';
import {
  drawTarotSpread,
  drawTarotSpreadDeterministic,
  linkTarotToNatalChart,
  TAROT_SPREADS,
} from '../engines/tarot.ts';
import { calculateWesternChart } from '../engines/western.ts';
import type { DrawnTarotCard, TarotCardData, TarotSpreadType } from '../engines/types.ts';
import { authFetch } from '../lib/firebase.ts';

function TarotArtSvg({ card }: { card: TarotCardData }) {
  const suitColor =
    card.suit === 'major'
      ? '#D4AF6A'
      : card.suit === 'wands'
        ? '#FB923C'
        : card.suit === 'cups'
          ? '#93C5FD'
          : card.suit === 'swords'
            ? '#E2E8F0'
            : '#86EFAC';

  return (
    <svg viewBox="0 0 160 220" className="w-full h-full" aria-hidden="true">
      <rect x="4" y="4" width="152" height="212" rx="8" fill="#170E20" stroke={suitColor} strokeOpacity="0.65" strokeWidth="1.2" />
      <rect x="12" y="12" width="136" height="196" rx="4" fill="none" stroke={suitColor} strokeOpacity="0.3" strokeWidth="0.8" />
      <circle cx="80" cy="96" r="42" fill="none" stroke={suitColor} strokeOpacity="0.45" strokeWidth="1" />
      <circle cx="80" cy="96" r="28" fill={suitColor} fillOpacity="0.08" stroke={suitColor} strokeOpacity="0.7" strokeWidth="1" />

      {card.suit === 'major' && (
        <g stroke={suitColor} strokeWidth="1.2" fill="none">
          <polygon points="80,58 92,84 118,96 92,108 80,134 68,108 42,96 68,84" />
          <circle cx="80" cy="96" r="6" fill={suitColor} />
        </g>
      )}
      {card.suit === 'wands' && (
        <g stroke={suitColor} strokeWidth="1.5" fill="none">
          <line x1="80" y1="62" x2="80" y2="132" />
          <path d="M80 62 C70 50, 90 50, 80 62" fill={suitColor} />
          <line x1="72" y1="84" x2="88" y2="80" />
          <line x1="72" y1="106" x2="88" y2="102" />
        </g>
      )}
      {card.suit === 'cups' && (
        <g stroke={suitColor} strokeWidth="1.4" fill="none">
          <path d="M62 76 H98 C96 102, 86 108, 80 108 C74 108, 64 102, 62 76 Z" />
          <line x1="80" y1="108" x2="80" y2="126" />
          <line x1="68" y1="126" x2="92" y2="126" />
        </g>
      )}
      {card.suit === 'swords' && (
        <g stroke={suitColor} strokeWidth="1.4" fill="none">
          <line x1="80" y1="58" x2="80" y2="132" />
          <line x1="64" y1="114" x2="96" y2="114" />
          <polygon points="80,54 84,64 76,64" fill={suitColor} />
        </g>
      )}
      {card.suit === 'pentacles' && (
        <g stroke={suitColor} strokeWidth="1.2" fill="none">
          <polygon points="80,68 87,89 109,89 91,102 98,122 80,110 62,122 69,102 51,89 73,89" />
        </g>
      )}

      <text x="80" y="34" textAnchor="middle" fill={suitColor} fontSize="10" letterSpacing="1.5">
        {card.arcana === 'Major' ? `ARCANA ${card.number}` : card.suit.toUpperCase()}
      </text>
      <text x="80" y="168" textAnchor="middle" fill="#F5EFE6" fontSize="11" fontWeight="600">
        {card.nameEn.slice(0, 20)}
      </text>
      <text x="80" y="186" textAnchor="middle" fill="#B8A6C9" fontSize="9">
        {card.astrologyCorrespEn.slice(0, 24)}
      </text>
    </svg>
  );
}

function TarotBackSvg() {
  return (
    <svg viewBox="0 0 160 220" className="w-full h-full" aria-hidden="true">
      <rect x="4" y="4" width="152" height="212" rx="8" fill="#1E1328" stroke="#D4AF6A" strokeOpacity="0.7" strokeWidth="1.3" />
      <rect x="13" y="13" width="134" height="194" rx="4" fill="none" stroke="#D4AF6A" strokeOpacity="0.35" strokeWidth="0.9" />
      <circle cx="80" cy="110" r="36" fill="none" stroke="#D4AF6A" strokeOpacity="0.55" strokeWidth="1" />
      <circle cx="80" cy="110" r="18" fill="none" stroke="#C084FC" strokeOpacity="0.6" strokeWidth="1" />
      <path d="M80 42 L88 110 L80 178 L72 110 Z" fill="none" stroke="#D4AF6A" strokeOpacity="0.45" strokeWidth="0.9" />
      <path d="M36 110 L80 102 L124 110 L80 118 Z" fill="none" stroke="#D4AF6A" strokeOpacity="0.45" strokeWidth="0.9" />
      <text x="80" y="34" textAnchor="middle" fill="#D4AF6A" fontSize="8" letterSpacing="2">
        MINH KÍNH
      </text>
      <text x="80" y="194" textAnchor="middle" fill="#B8A6C9" fontSize="8" letterSpacing="1.6">
        RWS · 78
      </text>
    </svg>
  );
}

export function TarotView() {
  const { lang, activeProfile, firebaseUser } = useAppContext();

  const [spreadType, setSpreadType] = useState<TarotSpreadType>('three_card');
  const [allowReversed, setAllowReversed] = useState(true);
  const [intention, setIntention] = useState('');
  const [drawn, setDrawn] = useState<DrawnTarotCard[]>(() =>
    drawTarotSpreadDeterministic('three_card'),
  );
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [latestReadingText, setLatestReadingText] = useState<string>('');

  const flippedCards = useMemo(() => drawn.filter((d) => d.isFlipped), [drawn]);

  const natalChart = useMemo(
    () => (flippedCards.length > 0 ? calculateWesternChart(activeProfile, 'placidus') : null),
    [activeProfile, flippedCards.length],
  );

  const handleDrawNew = (nextSpread: TarotSpreadType = spreadType) => {
    setSpreadType(nextSpread);
    const nextCards = drawTarotSpread(nextSpread, allowReversed);
    setDrawn(nextCards);
    setSelectedIndex(0);
    setSavedNotice(null);
    setLatestReadingText('');
  };

  const toggleFlip = (idx: number) => {
    setDrawn((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, isFlipped: !item.isFlipped } : item)),
    );
    setSelectedIndex(idx);
  };

  const flipAll = () => {
    setDrawn((prev) => prev.map((item) => ({ ...item, isFlipped: true })));
  };

  const goldenDawnLinks = useMemo(
    () => (natalChart ? linkTarotToNatalChart(flippedCards, natalChart) : []),
    [flippedCards, natalChart],
  );

  const selectedCard = drawn[selectedIndex] ?? drawn[0];

  const deterministicSignature = useMemo(() => {
    const ids = drawn.map((d) => `${d.card.id}:${d.isReversed ? 'R' : 'U'}`).join(',');
    return `tarot|${spreadType}|${ids}|${activeProfile.birthDate}`;
  }, [activeProfile.birthDate, drawn, spreadType]);

  const chartSummary = useMemo(() => {
    const spreadCfg = TAROT_SPREADS[spreadType];
    const cardsText = drawn
      .map(
        (d, idx) =>
          `${idx + 1}. [${d.positionNameVi}] ${d.card.nameVi} (${d.card.nameEn}) — ${
            d.isReversed ? 'Lá Ngược (Reversed)' : 'Lá Xuôi (Upright)'
          } · Golden Dawn: ${d.card.astrologyCorrespVi} · Nghĩa gốc: ${
            d.isReversed ? d.card.meaningReversedVi : d.card.meaningUprightVi
          }`,
      )
      .join('\n');
    const bridges = goldenDawnLinks.map((l) => `- ${l.bridgeNoteVi}`).join('\n');
    return [
      `Kiểu trải bài: ${spreadCfg.nameVi}`,
      intention ? `Câu hỏi người dùng: ${intention}` : 'Trải bài chiêm nghiệm tổng quan.',
      `Các lá đã rút (Fisher-Yates 78 lá RWS):\n${cardsText}`,
      `Liên kết Chiêm tinh Golden Dawn với Bản đồ sao cá nhân:\n${bridges}`,
    ].join('\n');
  }, [drawn, goldenDawnLinks, intention, spreadType]);

  const handleSaveJournal = async () => {
    const title = `${TAROT_SPREADS[spreadType][lang === 'vi' ? 'nameVi' : 'nameEn']} · ${drawn
      .slice(0, 3)
      .map((d) => (lang === 'vi' ? d.card.nameVi : d.card.nameEn))
      .join(', ')}`;

    const payload = {
      system: 'tarot' as const,
      spreadType,
      title,
      question: intention || null,
      cardsJson: drawn.map((d) => ({
        position: d.positionNameVi,
        cardId: d.card.id,
        nameVi: d.card.nameVi,
        nameEn: d.card.nameEn,
        isReversed: d.isReversed,
      })),
      aiSummary: latestReadingText || null,
      reflection: '',
      tags: ['tarot', spreadType],
    };

    if (firebaseUser) {
      const res = await authFetch('/api/journals', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setSavedNotice(
          lang === 'vi' ? 'Đã lưu trải bài vào Nhật ký PostgreSQL.' : 'Saved spread to PostgreSQL Journal.',
        );
        return;
      }
    }

    try {
      const key = 'minhkinh_guest_journals_v1';
      const existing = JSON.parse(window.localStorage.getItem(key) || '[]') as unknown[];
      existing.unshift({ id: Date.now(), createdAt: new Date().toISOString(), ...payload });
      window.localStorage.setItem(key, JSON.stringify(existing.slice(0, 30)));
      setSavedNotice(
        lang === 'vi'
          ? 'Đã lưu vào Nhật ký cục bộ (đăng nhập Google để đồng bộ PostgreSQL).'
          : 'Saved to local Journal (sign in with Google to sync to PostgreSQL).',
      );
    } catch {
      setSavedNotice(lang === 'vi' ? 'Không thể lưu lúc này.' : 'Unable to save right now.');
    }
  };

  return (
    <div className="space-y-8">
      <header className="pb-6 border-b border-hairline">
        <p className="text-xs uppercase tracking-[0.14em] text-accent font-medium">
          {lang === 'vi' ? 'Tarot 78 Lá Rider–Waite–Smith · Golden Dawn' : '78-Card Rider–Waite–Smith · Golden Dawn'}
        </p>
        <h1 className="font-heading text-3xl sm:text-4xl font-semibold text-ink mt-1">
          {lang === 'vi' ? 'Trải Bài Tarot 3D & Soi Chiếu Bản Đồ Sao' : '3D Tarot Spreads & Natal Chart Bridge'}
        </h1>
        <p className="text-sm text-muted mt-2 max-w-2xl">
          {lang === 'vi'
            ? 'Xáo bài chuẩn Fisher-Yates đầy đủ 78 lá Xuôi/Ngược, hỗ trợ Celtic Cross 10 lá và đối chiếu trực tiếp tương ứng Golden Dawn với Bản đồ sao của bạn.'
            : 'Full 78-card Fisher-Yates shuffle with upright/reversed polarity, 10-card Celtic Cross, and Golden Dawn resonance to your natal planets.'}
        </p>
      </header>

      <section className="rounded-lg border border-hairline bg-surface p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(TAROT_SPREADS) as TarotSpreadType[]).map((key) => {
            const cfg = TAROT_SPREADS[key];
            const active = key === spreadType;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleDrawNew(key)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'border-accent bg-accent text-accent-ink'
                    : 'border-hairline bg-bg text-ink hover:border-accent/60'
                }`}
              >
                {lang === 'vi' ? cfg.nameVi : cfg.nameEn}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <input
            type="text"
            value={intention}
            onChange={(e) => setIntention(e.target.value)}
            placeholder={
              lang === 'vi'
                ? 'Nhập tâm niệm hoặc câu hỏi trước khi xáo bài...'
                : 'Set your contemplative question before shuffling...'
            }
            className="flex-1 px-3.5 py-2 text-sm rounded-md bg-bg border border-hairline text-ink placeholder:text-muted focus:outline-none focus:border-accent"
          />

          <label className="inline-flex items-center gap-2 text-xs text-muted cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={allowReversed}
              onChange={(e) => setAllowReversed(e.target.checked)}
            />
            <span>{lang === 'vi' ? 'Cho phép lá Ngược' : 'Allow Reversed'}</span>
          </label>

          <button
            type="button"
            onClick={() => handleDrawNew(spreadType)}
            className="px-4 py-2 text-xs font-medium rounded-md bg-accent text-accent-ink hover:opacity-90 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Xáo & Rút mới' : 'Shuffle & Draw'}</span>
          </button>

          <button
            type="button"
            onClick={flipAll}
            className="px-3.5 py-2 text-xs font-medium rounded-md border border-hairline bg-bg hover:bg-surface-elevated inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Lật tất cả' : 'Reveal All'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveJournal}
            className="px-3.5 py-2 text-xs font-medium rounded-md border border-hairline bg-bg hover:bg-surface-elevated inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            {savedNotice ? <Check className="w-3.5 h-3.5 text-accent" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
            <span>{lang === 'vi' ? 'Lưu Nhật ký' : 'Save'}</span>
          </button>
        </div>

        {savedNotice && <p className="text-xs text-accent">{savedNotice}</p>}
      </section>

      <section aria-label={lang === 'vi' ? 'Bàn trải bài Tarot 3D' : '3D Tarot Card Table'}>
        <div
          className={`grid gap-4 ${
            spreadType === 'one_card'
              ? 'grid-cols-1 max-w-[220px] mx-auto'
              : spreadType === 'three_card'
                ? 'grid-cols-1 sm:grid-cols-3 max-w-3xl mx-auto'
                : spreadType === 'celtic_cross'
                  ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
          }`}
        >
          {drawn.map((item, idx) => (
            <div key={`${item.card.id}-${idx}`} className="flex flex-col items-center space-y-2">
              <button
                type="button"
                onClick={() => toggleFlip(idx)}
                aria-label={`${lang === 'vi' ? 'Lật lá' : 'Flip card'} ${idx + 1}: ${
                  lang === 'vi' ? item.positionNameVi : item.positionNameEn
                }`}
                className={`tarot-card-scene w-full aspect-[160/220] max-w-[190px] cursor-pointer rounded-lg focus:outline-none ${
                  selectedIndex === idx ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg' : ''
                }`}
              >
                <div className={`tarot-card-inner ${item.isFlipped ? 'is-flipped' : ''}`}>
                  <div className="tarot-card-face rounded-lg overflow-hidden">
                    <TarotBackSvg />
                  </div>
                  <div
                    className={`tarot-card-face tarot-card-front rounded-lg overflow-hidden ${
                      item.isReversed ? 'rotate-180' : ''
                    }`}
                  >
                    <TarotArtSvg card={item.card} />
                  </div>
                </div>
              </button>

              <div className="text-center space-y-0.5">
                <p className="text-xs font-medium text-ink">
                  {lang === 'vi' ? item.positionNameVi : item.positionNameEn}
                </p>
                <p className="text-[11px] text-muted">
                  {item.isFlipped
                    ? `${lang === 'vi' ? item.card.nameVi : item.card.nameEn} · ${
                        item.isReversed
                          ? lang === 'vi'
                            ? 'Ngược'
                            : 'Reversed'
                          : lang === 'vi'
                            ? 'Xuôi'
                            : 'Upright'
                      }`
                    : lang === 'vi'
                      ? 'Nhấp để lật lá'
                      : 'Click to reveal'}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {selectedCard && selectedCard.isFlipped && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-lg border border-hairline bg-surface p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-hairline">
              <div>
                <p className="text-xs text-accent font-medium">
                  {lang === 'vi' ? selectedCard.positionNameVi : selectedCard.positionNameEn} ·{' '}
                  {selectedCard.isReversed
                    ? lang === 'vi'
                      ? 'Lá Ngược (Reversed)'
                      : 'Reversed'
                    : lang === 'vi'
                      ? 'Lá Xuôi (Upright)'
                      : 'Upright'}
                </p>
                <h2 className="font-heading text-2xl font-semibold text-ink mt-0.5">
                  {lang === 'vi' ? selectedCard.card.nameVi : selectedCard.card.nameEn}
                </h2>
              </div>
              <div className="text-right text-xs text-muted">
                <p>{lang === 'vi' ? selectedCard.card.elementVi : selectedCard.card.elementEn}</p>
                <p className="text-accent-secondary">
                  {lang === 'vi' ? selectedCard.card.astrologyCorrespVi : selectedCard.card.astrologyCorrespEn}
                </p>
              </div>
            </div>

            <p className="text-sm text-ink leading-relaxed">
              {selectedCard.isReversed
                ? lang === 'vi'
                  ? selectedCard.card.meaningReversedVi
                  : selectedCard.card.meaningReversedEn
                : lang === 'vi'
                  ? selectedCard.card.meaningUprightVi
                  : selectedCard.card.meaningUprightEn}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
              <div className="rounded-md bg-bg border border-hairline p-3 space-y-1">
                <p className="font-medium text-accent">{lang === 'vi' ? 'Tình cảm' : 'Relationships'}</p>
                <p className="text-muted leading-relaxed">
                  {lang === 'vi' ? selectedCard.card.loveVi : selectedCard.card.loveEn}
                </p>
              </div>
              <div className="rounded-md bg-bg border border-hairline p-3 space-y-1">
                <p className="font-medium text-accent">{lang === 'vi' ? 'Sự nghiệp' : 'Career'}</p>
                <p className="text-muted leading-relaxed">
                  {lang === 'vi' ? selectedCard.card.careerVi : selectedCard.card.careerEn}
                </p>
              </div>
              <div className="rounded-md bg-bg border border-hairline p-3 space-y-1">
                <p className="font-medium text-accent">{lang === 'vi' ? 'Nội tâm' : 'Inner Craft'}</p>
                <p className="text-muted leading-relaxed">
                  {lang === 'vi' ? selectedCard.card.spiritVi : selectedCard.card.spiritEn}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-lg border border-hairline bg-surface p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <h2 className="font-heading text-lg font-semibold text-ink">
                {lang === 'vi' ? 'Liên Kết Golden Dawn × Bản Đồ Sao' : 'Golden Dawn × Natal Chart Bridge'}
              </h2>
            </div>
            <p className="text-xs text-muted">
              {lang === 'vi'
                ? 'Đối chiếu hành tinh/cung Hoàng đạo của lá bài rút được với vị trí hành tinh gốc trên Bản đồ sao của bạn.'
                : 'Maps each drawn card’s Golden Dawn correspondence directly onto planets and houses in your natal chart.'}
            </p>
            <ul className="space-y-2.5 text-xs pt-1">
              {goldenDawnLinks.map((link) => (
                <li key={link.cardId} className="rounded-md bg-bg border border-hairline p-3 space-y-1">
                  <p className="font-medium text-accent">
                    {lang === 'vi' ? link.cardNameVi : link.cardNameEn} ·{' '}
                    {lang === 'vi' ? link.correspVi : link.correspEn}
                  </p>
                  <p className="text-ink leading-relaxed">
                    {lang === 'vi' ? link.bridgeNoteVi : link.bridgeNoteEn}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {!selectedCard?.isFlipped && (
        <div className="rounded-lg border border-hairline bg-surface p-5 flex items-center justify-between gap-4 text-sm text-muted">
          <div className="flex items-center gap-2.5">
            <RotateCw className="w-4 h-4 text-accent shrink-0" />
            <span>
              {lang === 'vi'
                ? 'Nhấp vào từng lá bài trên bàn để lật 3D và mở phân tích Golden Dawn, hoặc bấm "Lật tất cả".'
                : 'Click any card above to flip it in 3D and inspect its Golden Dawn natal resonance, or click Reveal All.'}
            </span>
          </div>
        </div>
      )}

      <AiReadingPanel
        system="tarot"
        school="rws_golden_dawn"
        deterministicSignature={deterministicSignature}
        chartSummary={chartSummary}
        entities={drawn.map((d) => d.card.nameEn)}
        suggestedQuestionsVi={[
          'Tổng hợp mạch câu chuyện của toàn bộ trải bài này',
          'Điểm giao thoa giữa trải bài Tarot và Bản đồ sao cá nhân của tôi',
          'Hành động thực tế nhẹ nhàng nhất tôi nên ưu tiên tuần này',
        ]}
        suggestedQuestionsEn={[
          'Synthesize the narrative arc across all cards in this spread',
          'How do these cards echo my natal chart via Golden Dawn links?',
          'What grounded, practical next step does this spread highlight?',
        ]}
        onCompletedReading={(text) => setLatestReadingText(text)}
      />
    </div>
  );
}
