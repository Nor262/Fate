'use client';

import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Eye,
  Hand,
  Maximize2,
  RotateCw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { useAppContext } from './AppContext.tsx';
import { AiReadingPanel } from './AiReadingPanel.tsx';
import {
  drawTarotSpread,
  drawTarotSpreadDeterministic,
  linkTarotToNatalChart,
  TAROT_SPREADS,
} from '../engines/tarot.ts';
import { FULL_TAROT_DECK } from '../engines/tarot-deck-data.ts';
import { calculateWesternChart } from '../engines/western.ts';
import type { DrawnTarotCard, TarotSpreadType } from '../engines/types.ts';
import { authFetch } from '../lib/auth-client.ts';
import { TarotCardBack, TarotCardImage } from './tarot/TarotCardImage.tsx';
import { TarotFanPicker } from './tarot/TarotFanPicker.tsx';
import { TarotLightboxModal } from './tarot/TarotLightboxModal.tsx';

function shuffleDeckIndices(count: number): number[] {
  const arr = Array.from({ length: count }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function TarotView() {
  const { lang, activeProfile, currentUser } = useAppContext();

  const [spreadType, setSpreadType] = useState<TarotSpreadType>('three_card');
  const [drawMode, setDrawMode] = useState<'random' | 'fan'>('random');
  const [allowReversed, setAllowReversed] = useState(true);
  const [intention, setIntention] = useState('');
  const [drawn, setDrawn] = useState<DrawnTarotCard[]>(() =>
    drawTarotSpreadDeterministic('three_card'),
  );
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [lightboxCard, setLightboxCard] = useState<DrawnTarotCard | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [latestReadingText, setLatestReadingText] = useState<string>('');

  // Fan spread state: 22 random deck indices
  const [fanDeckPool, setFanDeckPool] = useState<number[]>(() =>
    Array.from({ length: 22 }, (_, i) => i),
  );
  const [pickedFanIndices, setPickedFanIndices] = useState<number[]>([]);

  const spreadConfig = TAROT_SPREADS[spreadType];
  const requiredCount = spreadConfig.positions.length;
  const flippedCards = useMemo(() => drawn.filter((d) => d.isFlipped), [drawn]);

  const natalChart = useMemo(
    () => (flippedCards.length > 0 ? calculateWesternChart(activeProfile, 'placidus') : null),
    [activeProfile, flippedCards.length],
  );

  const resetFanPool = () => {
    setFanDeckPool(shuffleDeckIndices(FULL_TAROT_DECK.length).slice(0, 22));
    setPickedFanIndices([]);
    setDrawn([]);
    setSelectedIndex(0);
    setSavedNotice(null);
    setLatestReadingText('');
  };

  const handleDrawNew = (nextSpread: TarotSpreadType = spreadType) => {
    setSpreadType(nextSpread);
    setSavedNotice(null);
    setLatestReadingText('');
    setSelectedIndex(0);
    if (drawMode === 'fan') {
      setFanDeckPool(shuffleDeckIndices(FULL_TAROT_DECK.length).slice(0, 22));
      setPickedFanIndices([]);
      setDrawn([]);
    } else {
      setDrawn(drawTarotSpread(nextSpread, allowReversed));
    }
  };

  const handleSwitchDrawMode = (mode: 'random' | 'fan') => {
    setDrawMode(mode);
    setSavedNotice(null);
    if (mode === 'fan') {
      resetFanPool();
    } else {
      setDrawn(drawTarotSpread(spreadType, allowReversed));
      setSelectedIndex(0);
    }
  };

  const handlePickFanCard = (fanIndex: number) => {
    if (pickedFanIndices.includes(fanIndex) || drawn.length >= requiredCount) return;
    const posIndex = drawn.length;
    const pos = spreadConfig.positions[posIndex];
    const deckIdx = fanDeckPool[fanIndex] ?? posIndex;
    const card = FULL_TAROT_DECK[deckIdx];
    const isReversed = allowReversed && Math.random() < 0.35;

    const newCard: DrawnTarotCard = {
      positionIndex: posIndex,
      positionNameVi: pos.nameVi,
      positionNameEn: pos.nameEn,
      positionDescVi: pos.descVi,
      positionDescEn: pos.descEn,
      card,
      isReversed,
      isFlipped: false,
    };

    setPickedFanIndices((prev) => [...prev, fanIndex]);
    setDrawn((prev) => [...prev, newCard]);
    setSelectedIndex(posIndex);
  };

  const handleAutoCompleteFan = () => {
    const remaining = requiredCount - drawn.length;
    if (remaining <= 0) return;
    const availableFan = Array.from({ length: fanDeckPool.length }, (_, i) => i).filter(
      (i) => !pickedFanIndices.includes(i),
    );
    const chosen = availableFan.slice(0, remaining);
    const additions: DrawnTarotCard[] = chosen.map((fanIdx, offset) => {
      const posIndex = drawn.length + offset;
      const pos = spreadConfig.positions[posIndex];
      const card = FULL_TAROT_DECK[fanDeckPool[fanIdx] ?? posIndex];
      return {
        positionIndex: posIndex,
        positionNameVi: pos.nameVi,
        positionNameEn: pos.nameEn,
        positionDescVi: pos.descVi,
        positionDescEn: pos.descEn,
        card,
        isReversed: allowReversed && Math.random() < 0.35,
        isFlipped: false,
      };
    });
    setPickedFanIndices((prev) => [...prev, ...chosen]);
    setDrawn((prev) => [...prev, ...additions]);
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

  const selectedCard = drawn[selectedIndex] ?? drawn[0] ?? null;

  const deterministicSignature = useMemo(() => {
    const ids = drawn.map((d) => `${d.card.id}:${d.isReversed ? 'R' : 'U'}`).join(',');
    return `tarot|${spreadType}|${ids}|${activeProfile.birthDate}`;
  }, [activeProfile.birthDate, drawn, spreadType]);

  const chartSummary = useMemo(() => {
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
      `Kiểu trải bài: ${spreadConfig.nameVi}`,
      intention ? `Câu hỏi người dùng: ${intention}` : 'Trải bài chiêm nghiệm tổng quan.',
      `Các lá đã rút (78 lá Rider-Waite-Smith 1920):\n${cardsText}`,
      `Liên kết Chiêm tinh Golden Dawn với Bản đồ sao cá nhân:\n${bridges}`,
    ].join('\n');
  }, [drawn, goldenDawnLinks, intention, spreadConfig.nameVi]);

  const handleSaveJournal = async () => {
    if (drawn.length === 0) return;
    const title = `${spreadConfig[lang === 'vi' ? 'nameVi' : 'nameEn']} · ${drawn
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

    if (currentUser) {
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
          ? 'Đã lưu vào Nhật ký cục bộ (đăng nhập tài khoản để đồng bộ PostgreSQL).'
          : 'Saved to local Journal (sign in to sync to PostgreSQL).',
      );
    } catch {
      setSavedNotice(lang === 'vi' ? 'Không thể lưu lúc này.' : 'Unable to save right now.');
    }
  };

  const renderCardTile = (item: DrawnTarotCard, idx: number, compact = false, crossed = false) => (
    <div
      key={`${item.card.id}-${idx}`}
      className={`flex flex-col items-center space-y-1.5 ${crossed ? 'relative' : ''}`}
    >
      <div className={`relative w-full ${compact ? 'max-w-[132px]' : 'max-w-[180px]'}`}>
        <button
          type="button"
          onClick={() => toggleFlip(idx)}
          aria-label={`${lang === 'vi' ? 'Lật lá' : 'Flip card'} ${idx + 1}: ${
            lang === 'vi' ? item.positionNameVi : item.positionNameEn
          }`}
          className={`tarot-card-scene w-full aspect-[160/270] cursor-pointer rounded-lg focus:outline-none ${
            selectedIndex === idx ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg' : ''
          }`}
        >
          <div className={`tarot-card-inner ${item.isFlipped ? 'is-flipped' : ''}`}>
            <div className="tarot-card-face rounded-lg overflow-hidden">
              <TarotCardBack />
            </div>
            <div className="tarot-card-face tarot-card-front rounded-lg overflow-hidden">
              <TarotCardImage card={item.card} reversed={item.isReversed} />
            </div>
          </div>
        </button>

        {item.isFlipped && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxCard(item);
            }}
            aria-label={lang === 'vi' ? `Phóng to ${item.card.nameVi}` : `Zoom ${item.card.nameEn}`}
            className="absolute top-1.5 right-1.5 z-20 p-1.5 rounded-md bg-black/70 text-white hover:bg-accent transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="text-center space-y-0.5 max-w-[160px]">
        <p className="text-[11px] font-medium text-ink leading-tight">
          {idx + 1}. {lang === 'vi' ? item.positionNameVi : item.positionNameEn}
        </p>
        <p className="text-[10.5px] text-muted leading-tight">
          {item.isFlipped
            ? `${lang === 'vi' ? item.card.nameVi : item.card.nameEn} · ${
                item.isReversed
                  ? lang === 'vi'
                    ? 'Ngược'
                    : 'Rev'
                  : lang === 'vi'
                    ? 'Xuôi'
                    : 'Up'
              }`
            : lang === 'vi'
              ? 'Nhấp để lật lá'
              : 'Click to flip'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <header className="pb-6 border-b border-hairline">
        <p className="text-xs uppercase tracking-[0.14em] text-accent font-medium">
          {lang === 'vi'
            ? 'Tarot 78 Lá Rider–Waite–Smith (Bản Scan 1920) · Golden Dawn'
            : '78-Card Authentic 1920 Rider–Waite–Smith · Golden Dawn'}
        </p>
        <h1 className="font-heading text-3xl sm:text-4xl font-semibold text-ink mt-1">
          {lang === 'vi' ? 'Trải Bài Tarot 3D & Xòe Quạt Trực Giác' : '3D Tarot Spreads & Intuitive Fan Picker'}
        </h1>
        <p className="text-sm text-muted mt-2 max-w-2xl">
          {lang === 'vi'
            ? 'Hiển thị trọn bộ 78 bức họa nguyên bản Pamela Colman Smith (1920), hỗ trợ xòe quạt chọn tay, sơ đồ Celtic Cross 10 lá chuẩn và liên kết Golden Dawn.'
            : 'Authentic 1920 Pamela Colman Smith artwork across all 78 cards, manual 22-card fan spread, true crossed Celtic Cross layout, and Golden Dawn natal links.'}
        </p>
      </header>

      <section className="rounded-lg border border-hairline bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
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

          <div className="inline-flex rounded-md border border-hairline bg-bg p-0.5 text-xs">
            <button
              type="button"
              onClick={() => handleSwitchDrawMode('random')}
              className={`px-3 py-1.5 rounded font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                drawMode === 'random' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Rút ngẫu nhiên' : 'Random'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchDrawMode('fan')}
              className={`px-3 py-1.5 rounded font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                drawMode === 'fan' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Xòe quạt tự chọn' : 'Fan Spread'}</span>
            </button>
          </div>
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
            disabled={drawn.length === 0}
            className="px-3.5 py-2 text-xs font-medium rounded-md border border-hairline bg-bg hover:bg-surface-elevated disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Lật tất cả' : 'Reveal All'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveJournal}
            disabled={drawn.length === 0}
            className="px-3.5 py-2 text-xs font-medium rounded-md border border-hairline bg-bg hover:bg-surface-elevated disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            {savedNotice ? <Check className="w-3.5 h-3.5 text-accent" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
            <span>{lang === 'vi' ? 'Lưu Nhật ký' : 'Save'}</span>
          </button>
        </div>

        {savedNotice && <p className="text-xs text-accent">{savedNotice}</p>}
      </section>

      {drawMode === 'fan' && (
        <TarotFanPicker
          lang={lang}
          requiredCount={requiredCount}
          pickedFanIndices={pickedFanIndices}
          onPickFanIndex={handlePickFanCard}
          onReshuffleFan={resetFanPool}
          onAutoComplete={handleAutoCompleteFan}
        />
      )}

      {/* Spread Table */}
      {drawn.length > 0 && (
        <section aria-label={lang === 'vi' ? 'Bàn trải bài Tarot 3D' : '3D Tarot Card Table'}>
          {spreadType === 'celtic_cross' && drawn.length === 10 ? (
            <div className="rounded-xl border border-hairline bg-surface/60 p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left: Authentic 6-card Cross (Card #2 rotated 90° across Card #1) */}
              <div className="lg:col-span-8 grid grid-cols-3 gap-4 items-center justify-items-center">
                <div />
                {/* Card 5: Crown / Conscious Goal */}
                <div>{renderCardTile(drawn[4], 4, true)}</div>
                <div />

                {/* Card 4: Recent Past */}
                <div>{renderCardTile(drawn[3], 3, true)}</div>

                {/* Center: Card 1 + Card 2 crossed 90deg */}
                <div className="relative flex flex-col items-center py-6 px-4">
                  <div className="relative w-[124px]">
                    {renderCardTile(drawn[0], 0, true, true)}
                    {/* Crossing Card #2 rotated 90° over Card #1 */}
                    <div className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[112px] rotate-90 z-10 shadow-2xl">
                      <button
                        type="button"
                        onClick={() => toggleFlip(1)}
                        aria-label={`${lang === 'vi' ? 'Lật lá cắt ngang' : 'Flip crossing card'} 2: ${
                          lang === 'vi' ? drawn[1].positionNameVi : drawn[1].positionNameEn
                        }`}
                        className={`tarot-card-scene w-full aspect-[160/270] cursor-pointer rounded-lg focus:outline-none ${
                          selectedIndex === 1 ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg' : ''
                        }`}
                      >
                        <div className={`tarot-card-inner ${drawn[1].isFlipped ? 'is-flipped' : ''}`}>
                          <div className="tarot-card-face rounded-lg overflow-hidden">
                            <TarotCardBack />
                          </div>
                          <div className="tarot-card-face tarot-card-front rounded-lg overflow-hidden">
                            <TarotCardImage card={drawn[1].card} reversed={drawn[1].isReversed} />
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIndex(1);
                        if (drawn[1].isFlipped) setLightboxCard(drawn[1]);
                      }}
                      className="text-[10.5px] text-accent underline underline-offset-2 cursor-pointer"
                    >
                      2. {lang === 'vi' ? drawn[1].positionNameVi : drawn[1].positionNameEn}
                      {drawn[1].isFlipped ? ` · ${lang === 'vi' ? drawn[1].card.nameVi : drawn[1].card.nameEn}` : ''}
                    </button>
                  </div>
                </div>

                {/* Card 6: Near Future */}
                <div>{renderCardTile(drawn[5], 5, true)}</div>

                <div />
                {/* Card 3: Subconscious Root */}
                <div>{renderCardTile(drawn[2], 2, true)}</div>
                <div />
              </div>

              {/* Right: Vertical 4-card Staff (10 top -> 7 bottom) */}
              <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-4 justify-items-center border-t lg:border-t-0 lg:border-l border-hairline pt-6 lg:pt-0 lg:pl-6">
                {[9, 8, 7, 6].map((idx) => renderCardTile(drawn[idx], idx, true))}
              </div>
            </div>
          ) : (
            <div
              className={`grid gap-5 ${
                spreadType === 'one_card'
                  ? 'grid-cols-1 max-w-[210px] mx-auto'
                  : spreadType === 'three_card'
                    ? 'grid-cols-1 sm:grid-cols-3 max-w-3xl mx-auto'
                    : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
              }`}
            >
              {drawn.map((item, idx) => renderCardTile(item, idx))}
            </div>
          )}
        </section>
      )}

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
              <div className="flex items-center gap-3">
                <div className="text-right text-xs text-muted">
                  <p>{lang === 'vi' ? selectedCard.card.elementVi : selectedCard.card.elementEn}</p>
                  <p className="text-accent-secondary">
                    {lang === 'vi' ? selectedCard.card.astrologyCorrespVi : selectedCard.card.astrologyCorrespEn}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxCard(selectedCard)}
                  className="px-2.5 py-1.5 text-xs rounded-md border border-hairline bg-bg hover:border-accent inline-flex items-center gap-1 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Phóng to' : 'Inspect'}</span>
                </button>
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

      {drawn.length > 0 && !selectedCard?.isFlipped && (
        <div className="rounded-lg border border-hairline bg-surface p-5 flex items-center justify-between gap-4 text-sm text-muted">
          <div className="flex items-center gap-2.5">
            <RotateCw className="w-4 h-4 text-accent shrink-0" />
            <span>
              {lang === 'vi'
                ? 'Nhấp vào từng lá bài trên bàn để lật 3D xem tranh RWS 1920 và mở phân tích Golden Dawn, hoặc bấm "Lật tất cả".'
                : 'Click any card above to reveal its 1920 RWS scan and Golden Dawn natal resonance, or click Reveal All.'}
            </span>
          </div>
        </div>
      )}

      {drawn.length > 0 && (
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
      )}

      <TarotLightboxModal
        drawnCard={lightboxCard}
        lang={lang}
        onClose={() => setLightboxCard(null)}
      />
    </div>
  );
}
