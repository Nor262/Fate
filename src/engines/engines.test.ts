import test from 'node:test';
import assert from 'node:assert/strict';
import { convertSolarToLunar } from './lunar-utc7.ts';
import { calculateZiWeiChart } from './ziwei.ts';
import { calculateBaZiChart } from './bazi.ts';
import { calculateWesternChart } from './western.ts';
import {
  computeZodiacCompatibility,
  getDailyGuidanceForSign,
  getZodiacSignFromBirthDate,
  ZODIAC_PROFILES,
} from './zodiac.ts';
import { FULL_TAROT_DECK } from './tarot-deck-data.ts';
import { drawTarotSpread, linkTarotToNatalChart } from './tarot.ts';
import { RECTIFICATION_QUESTIONS, scoreRectificationAnswers } from './rectification.ts';
import { DEFAULT_BIRTH_INPUT, type BirthInput } from './types.ts';

test('UTC+7 Lunar conversion handles Vietnamese Tet date accurately', () => {
  const tet2024 = convertSolarToLunar(2024, 2, 10, 10, 0, 7, true);
  assert.equal(tet2024.lunarYear, 2024);
  assert.equal(tet2024.lunarMonth, 1);
  assert.equal(tet2024.lunarDay, 1);
});

test('Late Zi hour (23:30) rolls lunar day forward when lateZiMode is next_day', () => {
  const sameDay = convertSolarToLunar(1996, 8, 18, 23, 30, 7, false);
  const nextDay = convertSolarToLunar(1996, 8, 18, 23, 30, 7, true);
  assert.notEqual(sameDay.lunarDay, nextDay.lunarDay);
});

test('Zi Wei engine places 12 distinct palaces with valid Life, Body, and Lai Nhan palaces', () => {
  const chart = calculateZiWeiChart(DEFAULT_BIRTH_INPUT, {
    school: 'nam_phai',
    leapMonthMode: 'split_15',
    lateZiMode: 'next_day',
    lunarTimezone: 7,
  });
  assert.equal(chart.palaces.length, 12);
  assert.equal(chart.palaces.filter((p) => p.isLifePalace).length, 1);
  assert.equal(chart.palaces.filter((p) => p.isBodyPalace).length, 1);
  assert.equal(chart.palaces.filter((p) => p.isLaiNhanPalace).length, 1);
  assert.equal(chart.birthYearMutagens.length, 4);
});

test('Zi Wei school config produces distinct Geng-stem Four Transformations between Nam Phai and Bac Phai', () => {
  const gengInput: BirthInput = { ...DEFAULT_BIRTH_INPUT, birthDate: '1990-05-15' };
  const nam = calculateZiWeiChart(gengInput, {
    school: 'nam_phai',
    leapMonthMode: 'split_15',
    lateZiMode: 'next_day',
    lunarTimezone: 7,
  });
  const bac = calculateZiWeiChart(gengInput, {
    school: 'bac_phai',
    leapMonthMode: 'split_15',
    lateZiMode: 'next_day',
    lunarTimezone: 7,
  });
  const namKhoa = nam.birthYearMutagens.find((m) => m.mutagen === 'Hóa Khoa')?.starName;
  const bacKhoa = bac.birthYearMutagens.find((m) => m.mutagen === 'Hóa Khoa')?.starName;
  assert.ok(namKhoa && bacKhoa);
  assert.notEqual(namKhoa, bacKhoa);
});

test('BaZi engine computes True Apparent Solar Time, Solar Term, Day Master, Useful God, and 8 Luck Pillars', () => {
  const chart = calculateBaZiChart(DEFAULT_BIRTH_INPUT);
  assert.ok(chart.pillars.year.stem && chart.pillars.month.stem && chart.pillars.day.stem);
  assert.ok(chart.pillars.hour !== null);
  assert.ok(chart.dayMaster.strengthScore >= 0 && chart.dayMaster.strengthScore <= 100);
  assert.equal(chart.elementsBreakdown.length, 5);
  assert.ok(chart.usefulGod.dungThan.length >= 1);
  assert.equal(chart.luckPillars.length, 8);
});

test('BaZi switches cleanly to Three Pillars mode (hour = null) when birth time is unknown', () => {
  const unknownTime: BirthInput = { ...DEFAULT_BIRTH_INPUT, birthTimeKnown: false, birthTime: null };
  const chart = calculateBaZiChart(unknownTime);
  assert.equal(chart.pillars.hour, null);
  assert.ok(chart.warnings.length >= 1);
});

test('Western Astrology engine calculates 13 celestial bodies with finite coordinates (including Chiron)', () => {
  const chart = calculateWesternChart(DEFAULT_BIRTH_INPUT, 'placidus');
  assert.equal(chart.planets.length, 13);
  for (const p of chart.planets) {
    assert.ok(Number.isFinite(p.longitude), `Expected finite longitude for ${p.id}`);
    assert.ok(p.longitude >= 0 && p.longitude < 360);
  }
  assert.equal(chart.housesPlacidus.length, 12);
  assert.equal(chart.housesWholeSign.length, 12);
  assert.ok(chart.ascendant !== null && chart.midheaven !== null);
});

test('Western Astrology auto-warns and falls back to Whole Sign at Arctic latitude (> 66.56 deg)', () => {
  const arctic: BirthInput = { ...DEFAULT_BIRTH_INPUT, latitude: 69.65, longitude: 18.96, timezoneOffset: 1 };
  const chart = calculateWesternChart(arctic, 'placidus');
  assert.equal(chart.effectiveHouseSystem, 'whole_sign');
  assert.ok(chart.warnings.length >= 1);
});

test('Zodiac engine provides 12 signs, accurate birth date mapping, daily guidance, and compatibility', () => {
  assert.equal(ZODIAC_PROFILES.length, 12);
  const leo = getZodiacSignFromBirthDate('1996-08-18');
  assert.equal(leo.id, 'leo');
  const guide = getDailyGuidanceForSign(leo);
  assert.ok(guide.dailyVi.length > 10 && guide.weeklyEn.length > 10);
  const compat = computeZodiacCompatibility('leo', 'sagittarius');
  assert.ok(compat.aspectVi.length > 0 && compat.summaryEn.length > 10);
});

test('Tarot engine contains all 78 unique RWS cards, draws 10 unique Celtic Cross cards, and links Golden Dawn to Natal Chart', () => {
  assert.equal(FULL_TAROT_DECK.length, 78);
  const uniqueIds = new Set(FULL_TAROT_DECK.map((c) => c.id));
  assert.equal(uniqueIds.size, 78);

  const celtic = drawTarotSpread('celtic_cross', true);
  assert.equal(celtic.length, 10);
  assert.equal(new Set(celtic.map((c) => c.card.id)).size, 10);

  const western = calculateWesternChart(DEFAULT_BIRTH_INPUT, 'placidus');
  const links = linkTarotToNatalChart(celtic, western);
  assert.equal(links.length, 10);
  assert.ok(links[0].bridgeNoteVi.length > 10);
});

test('Birth Hour Rectification engine has 16 questions and returns 12 ranked branches', () => {
  assert.equal(RECTIFICATION_QUESTIONS.length, 16);
  const answers: Record<string, string> = {};
  for (const q of RECTIFICATION_QUESTIONS) {
    answers[q.id] = q.options[0].id;
  }
  const ranked = scoreRectificationAnswers(answers);
  assert.equal(ranked.length, 12);
  assert.ok(ranked[0].score >= ranked[11].score);
});
