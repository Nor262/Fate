'use client';

import React, { useState } from 'react';
import { NavLink, useNav } from './NavContext.tsx';
import {
  BookOpen,
  Compass,
  Database,
  Globe,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Save,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAppContext } from './AppContext.tsx';
import { AuthModal } from './AuthModal.tsx';
import { CITY_PRESETS, type BirthInput } from '../engines/types.ts';

export function SiteShell({
  children,
  showEasternToggle = false,
}: {
  children: React.ReactNode;
  showEasternToggle?: boolean;
}) {
  const { pathname } = useNav();
  const {
    lang,
    setLang,
    readingMode,
    setReadingMode,
    easternVariant,
    toggleEasternVariant,
    activeProfile,
    setActiveProfile,
    savedProfiles,
    saveCurrentProfileToDb,
    deleteSavedProfile,
    drawerOpen,
    setDrawerOpen,
    currentUser,
    userRole,
    openAuthModal,
    handleSignOut,
    authError,
  } = useAppContext();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [draft, setDraft] = useState<BirthInput>(activeProfile);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const openDrawer = () => {
    setDraft(activeProfile);
    setSaveMessage(null);
    setDrawerOpen(true);
  };

  const navItems = [
    { href: '/tu-vi', vi: 'Tử Vi', en: 'Zi Wei' },
    { href: '/bat-tu', vi: 'Bát Tự', en: 'BaZi' },
    { href: '/ban-do-sao', vi: 'Bản Đồ Sao', en: 'Natal Chart' },
    { href: '/hoang-dao', vi: 'Hoàng Đạo', en: 'Zodiac' },
    { href: '/tarot', vi: 'Tarot', en: 'Tarot' },
  ];

  const handleCitySelect = (cityId: string) => {
    const city = CITY_PRESETS.find((c) => c.id === cityId);
    if (!city) return;
    setDraft((prev) => ({
      ...prev,
      birthPlace: lang === 'vi' ? city.nameVi : city.nameEn,
      latitude: city.latitude,
      longitude: city.longitude,
      timezoneOffset: city.timezoneOffset,
    }));
  };

  const handleApplyProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim() || !draft.birthDate) return;
    setActiveProfile({
      ...draft,
      name: draft.name.trim(),
      birthTime: draft.birthTimeKnown ? (draft.birthTime || '09:30') : null,
    });
    setSaveMessage(
      lang === 'vi'
        ? 'Đã cập nhật hồ sơ đồng bộ cho cả 5 bộ môn.'
        : 'Unified birth profile updated across all 5 disciplines.',
    );
  };

  const handleSaveToCloud = async () => {
    const normalized: BirthInput = {
      ...draft,
      name: draft.name.trim() || 'Minh Anh',
      birthTime: draft.birthTimeKnown ? (draft.birthTime || '09:30') : null,
    };
    setActiveProfile(normalized);
    const ok = await saveCurrentProfileToDb(normalized);
    setSaveMessage(
      ok
        ? lang === 'vi'
          ? 'Đã lưu hồ sơ vào PostgreSQL.'
          : 'Saved profile to PostgreSQL.'
        : lang === 'vi'
          ? 'Cần đăng nhập tài khoản để lưu nhiều hồ sơ vào PostgreSQL.'
          : 'Sign in to save multiple profiles to PostgreSQL.',
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-hairline bg-bg">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <NavLink
            href="/"
            className="font-heading text-xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            Minh Kính
          </NavLink>

          <nav
            aria-label={lang === 'vi' ? 'Điều hướng chính' : 'Primary navigation'}
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <NavLink
                  key={item.href}
                  href={item.href}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    isActive
                      ? 'border-accent text-ink'
                      : 'border-transparent text-muted hover:text-ink hover:border-hairline'
                  }`}
                >
                  {lang === 'vi' ? item.vi : item.en}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={openDrawer}
              className="px-4 py-2 text-sm font-medium rounded-md bg-accent text-accent-ink hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
            >
              <User className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'vi' ? 'Hồ sơ' : 'Profile'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={lang === 'vi' ? 'Mở menu điều hướng' : 'Toggle navigation menu'}
              className="md:hidden p-2 rounded-md border border-hairline text-ink hover:bg-surface cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-hairline bg-surface px-4 py-3 flex flex-wrap gap-3"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`px-3 py-2 text-sm font-medium rounded-md ${
                  pathname === item.href
                    ? 'bg-accent text-accent-ink'
                    : 'text-ink hover:bg-bg'
                }`}
              >
                {lang === 'vi' ? item.vi : item.en}
              </NavLink>
            ))}
            <NavLink
              href="/so-sanh"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 text-sm text-muted hover:text-ink"
            >
              {lang === 'vi' ? 'Song hệ & Dò giờ sinh' : 'Cross-System & Rectify'}
            </NavLink>
            <NavLink
              href="/nhat-ky"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 text-sm text-muted hover:text-ink"
            >
              {lang === 'vi' ? 'Nhật ký' : 'Journal'}
            </NavLink>
          </nav>
        )}
      </header>

      <div className="border-b border-hairline bg-surface/60">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-ink">{activeProfile.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-data tabular-nums">
              {activeProfile.birthDate}
              {activeProfile.birthTimeKnown && activeProfile.birthTime
                ? ` · ${activeProfile.birthTime}`
                : lang === 'vi'
                  ? ' · Chưa rõ giờ sinh'
                  : ' · Birth time unknown'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeProfile.birthPlace}</span>
            <button
              type="button"
              onClick={openDrawer}
              className="ml-1 underline underline-offset-2 text-accent hover:opacity-80 cursor-pointer"
            >
              {lang === 'vi' ? 'Đổi thông số' : 'Edit'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {showEasternToggle && (
              <button
                type="button"
                onClick={toggleEasternVariant}
                className="inline-flex items-center gap-1.5 text-ink hover:text-accent transition-colors cursor-pointer whitespace-nowrap"
              >
                {easternVariant === 'eastern-paper' ? (
                  <>
                    <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'Mực Đêm' : 'Night Ink'}</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'Giấy Dó' : 'Dó Paper'}</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
              className="inline-flex items-center gap-1.5 text-ink hover:text-accent transition-colors cursor-pointer whitespace-nowrap"
              aria-label="Switch language"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'vi' ? 'EN' : 'VI'}</span>
            </button>

            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <NavLink
              href="/so-sanh"
              className="hidden sm:inline hover:text-ink transition-colors whitespace-nowrap"
            >
              {lang === 'vi' ? 'Song hệ & Dò giờ' : 'Cross-System'}
            </NavLink>
            <NavLink
              href="/nhat-ky"
              className="hidden sm:inline hover:text-ink transition-colors whitespace-nowrap"
            >
              {lang === 'vi' ? 'Nhật ký' : 'Journal'}
            </NavLink>
          </div>
        </div>
      </div>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 sm:py-10">
        {children}
      </main>

      <footer className="border-t border-hairline bg-surface/50 mt-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted">
          <div>
            <p className="font-heading text-sm font-semibold text-ink">Minh Kính</p>
            <p className="mt-1">
              {lang === 'vi'
                ? 'Nền tảng chiêm nghiệm Đông – Tây tự vận hành (Self-hosted · Phi thương mại · 100% tính năng mở).'
                : 'Self-hosted Eastern & Western contemplative platform · Non-commercial · Full access.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <NavLink href="/so-sanh" className="hover:text-ink transition-colors">
              {lang === 'vi' ? 'Soi chiếu Song hệ' : 'Cross-System'}
            </NavLink>
            <NavLink href="/so-sanh#rectification" className="hover:text-ink transition-colors">
              {lang === 'vi' ? 'Dò giờ sinh' : 'Birth Hour Rectification'}
            </NavLink>
            <NavLink href="/nhat-ky" className="hover:text-ink transition-colors">
              {lang === 'vi' ? 'Nhật ký Tarot & Vận hạn' : 'Journal'}
            </NavLink>
            <NavLink href="/admin" className="hover:text-ink transition-colors">
              {lang === 'vi' ? 'Kho tri thức RAG' : 'RAG Knowledge'}
            </NavLink>
          </div>
        </div>
      </footer>

      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/55"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'vi' ? 'Hồ sơ cá nhân và tùy chọn' : 'Personal Profile and Settings'}
        >
          <div className="w-full max-w-md bg-bg text-ink h-full overflow-y-auto border-l border-hairline p-6 flex flex-col gap-6">
            <div className="flex items-center justify-between pb-4 border-b border-hairline">
              <h2 className="font-heading text-xl font-semibold">
                {lang === 'vi' ? 'Hồ sơ & Tùy chọn' : 'Profile & Preferences'}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label={lang === 'vi' ? 'Đóng bảng hồ sơ' : 'Close profile panel'}
                className="p-2 rounded-md hover:bg-surface cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <section className="space-y-3 pb-5 border-b border-hairline">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-ink">
                    {currentUser
                      ? currentUser.displayName || currentUser.email
                      : lang === 'vi'
                        ? 'Chế độ Khách (Guest)'
                        : 'Guest Mode'}
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    {currentUser
                      ? `${userRole === 'admin' ? 'Admin' : 'User'} · ${currentUser.email}`
                      : lang === 'vi'
                        ? 'Xem đủ 5 bộ môn không cần đăng nhập; đăng nhập tài khoản nội bộ để đồng bộ PostgreSQL.'
                        : 'Full access to all 5 systems; sign in locally to sync profiles and journals to PostgreSQL.'}
                  </p>
                </div>
                {currentUser ? (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-hairline hover:bg-surface inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? 'Đăng xuất' : 'Sign out'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      openAuthModal();
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-md bg-accent text-accent-ink hover:opacity-90 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? 'Đăng nhập / Đăng ký' : 'Sign In / Register'}</span>
                  </button>
                )}
              </div>
              {authError && <p className="text-xs text-accent">{authError}</p>}
            </section>

            <section className="grid grid-cols-2 gap-3 pb-5 border-b border-hairline">
              <div>
                <p className="text-xs text-muted mb-1.5">
                  {lang === 'vi' ? 'Ngôn ngữ giao diện' : 'Interface Language'}
                </p>
                <div className="flex rounded-md border border-hairline overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setLang('vi')}
                    className={`flex-1 py-1.5 font-medium cursor-pointer ${
                      lang === 'vi' ? 'bg-accent text-accent-ink' : 'bg-surface text-ink'
                    }`}
                  >
                    Tiếng Việt
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`flex-1 py-1.5 font-medium cursor-pointer ${
                      lang === 'en' ? 'bg-accent text-accent-ink' : 'bg-surface text-ink'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted mb-1.5">
                  {lang === 'vi' ? 'Giọng văn luận giải' : 'Reading Tone'}
                </p>
                <div className="flex rounded-md border border-hairline overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setReadingMode('psychology')}
                    className={`flex-1 py-1.5 font-medium cursor-pointer ${
                      readingMode === 'psychology' ? 'bg-accent text-accent-ink' : 'bg-surface text-ink'
                    }`}
                  >
                    {lang === 'vi' ? 'Tâm lý' : 'Everyday'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReadingMode('academic')}
                    className={`flex-1 py-1.5 font-medium cursor-pointer ${
                      readingMode === 'academic' ? 'bg-accent text-accent-ink' : 'bg-surface text-ink'
                    }`}
                  >
                    {lang === 'vi' ? 'Cổ thư' : 'Academic'}
                  </button>
                </div>
              </div>
            </section>

            <form onSubmit={handleApplyProfile} className="space-y-4">
              <h3 className="font-heading text-base font-semibold">
                {lang === 'vi' ? 'Thông số sinh đồng bộ 5 hệ thống' : 'Unified Birth Parameters'}
              </h3>

              <div>
                <label htmlFor="profile-name" className="block text-xs text-muted mb-1">
                  {lang === 'vi' ? 'Tên hiển thị / Biệt danh' : 'Display Name'}
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-md bg-surface border border-hairline text-ink focus:outline-none focus:border-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="profile-date" className="block text-xs text-muted mb-1">
                    {lang === 'vi' ? 'Ngày sinh (Dương lịch)' : 'Birth Date (Solar)'}
                  </label>
                  <input
                    id="profile-date"
                    type="date"
                    required
                    value={draft.birthDate}
                    onChange={(e) => setDraft((p) => ({ ...p, birthDate: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-data tabular-nums rounded-md bg-surface border border-hairline text-ink focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label htmlFor="profile-gender" className="block text-xs text-muted mb-1">
                    {lang === 'vi' ? 'Giới tính (Âm Dương)' : 'Gender (Yin/Yang)'}
                  </label>
                  <select
                    id="profile-gender"
                    value={draft.gender}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, gender: e.target.value as 'male' | 'female' }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-md bg-surface border border-hairline text-ink focus:outline-none focus:border-accent"
                  >
                    <option value="female">{lang === 'vi' ? 'Nữ' : 'Female'}</option>
                    <option value="male">{lang === 'vi' ? 'Nam' : 'Male'}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="profile-time" className="text-xs text-muted">
                    {lang === 'vi' ? 'Giờ sinh (24h)' : 'Birth Time (24h)'}
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!draft.birthTimeKnown}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          birthTimeKnown: !e.target.checked,
                          birthTime: e.target.checked ? null : p.birthTime || '09:30',
                        }))
                      }
                    />
                    <span>{lang === 'vi' ? 'Không rõ giờ sinh' : 'Birth time unknown'}</span>
                  </label>
                </div>
                {draft.birthTimeKnown && (
                  <input
                    id="profile-time"
                    type="time"
                    value={draft.birthTime ?? '09:30'}
                    onChange={(e) => setDraft((p) => ({ ...p, birthTime: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-data tabular-nums rounded-md bg-surface border border-hairline text-ink focus:outline-none focus:border-accent"
                  />
                )}
              </div>

              <div>
                <label htmlFor="profile-city" className="block text-xs text-muted mb-1">
                  {lang === 'vi' ? 'Nơi sinh (tính Giờ Mặt Trời Thực & Nhà)' : 'Birth Place (Solar Time & Houses)'}
                </label>
                <select
                  id="profile-city"
                  value={
                    CITY_PRESETS.find(
                      (c) => Math.abs(c.latitude - draft.latitude) < 0.05 && Math.abs(c.longitude - draft.longitude) < 0.05,
                    )?.id ?? ''
                  }
                  onChange={(e) => handleCitySelect(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-md bg-surface border border-hairline text-ink focus:outline-none focus:border-accent"
                >
                  <option value="" disabled>
                    {lang === 'vi' ? 'Chọn nhanh thành phố...' : 'Select a city preset...'}
                  </option>
                  {CITY_PRESETS.map((city) => (
                    <option key={city.id} value={city.id}>
                      {lang === 'vi' ? city.nameVi : city.nameEn} (UTC{city.timezoneOffset >= 0 ? '+' : ''}
                      {city.timezoneOffset})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  <div>
                    <label htmlFor="profile-lat" className="block text-[11px] text-muted">
                      Lat (°)
                    </label>
                    <input
                      id="profile-lat"
                      type="number"
                      step="0.0001"
                      value={draft.latitude}
                      onChange={(e) => setDraft((p) => ({ ...p, latitude: Number(e.target.value) }))}
                      className="w-full px-2 py-1.5 text-xs font-data tabular-nums rounded bg-surface border border-hairline"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-lon" className="block text-[11px] text-muted">
                      Lon (°)
                    </label>
                    <input
                      id="profile-lon"
                      type="number"
                      step="0.0001"
                      value={draft.longitude}
                      onChange={(e) => setDraft((p) => ({ ...p, longitude: Number(e.target.value) }))}
                      className="w-full px-2 py-1.5 text-xs font-data tabular-nums rounded bg-surface border border-hairline"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-tz" className="block text-[11px] text-muted">
                      UTC
                    </label>
                    <input
                      id="profile-tz"
                      type="number"
                      step="0.5"
                      value={draft.timezoneOffset}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, timezoneOffset: Number(e.target.value) }))
                      }
                      className="w-full px-2 py-1.5 text-xs font-data tabular-nums rounded bg-surface border border-hairline"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 text-sm font-medium rounded-md bg-accent text-accent-ink hover:opacity-90 cursor-pointer"
                >
                  {lang === 'vi' ? 'Áp dụng ngay' : 'Apply Profile'}
                </button>
                {currentUser && (
                  <button
                    type="button"
                    onClick={handleSaveToCloud}
                    className="py-2.5 px-3 text-sm font-medium rounded-md border border-hairline bg-surface hover:bg-surface-elevated inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{lang === 'vi' ? 'Lưu DB' : 'Save'}</span>
                  </button>
                )}
              </div>

              {saveMessage && <p className="text-xs text-accent">{saveMessage}</p>}
            </form>

            {savedProfiles.length > 0 && (
              <section className="space-y-2 pt-4 border-t border-hairline">
                <h3 className="text-xs font-medium text-muted">
                  {lang === 'vi' ? 'Hồ sơ đã lưu trong cơ sở dữ liệu' : 'Saved Profiles'}
                </h3>
                <div className="space-y-2">
                  {savedProfiles.map((prof) => (
                    <div
                      key={prof.id}
                      className="flex items-center justify-between p-2.5 rounded-md bg-surface border border-hairline text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveProfile(prof);
                          setDraft(prof);
                          setDrawerOpen(false);
                        }}
                        className="text-left flex-1 cursor-pointer"
                      >
                        <p className="font-medium text-ink">{prof.name}</p>
                        <p className="text-muted font-data tabular-nums">
                          {prof.birthDate} {prof.birthTime ?? ''} · {prof.birthPlace}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSavedProfile(prof.id)}
                        aria-label={`Delete ${prof.name}`}
                        className="p-1.5 text-muted hover:text-accent cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="pt-4 border-t border-hairline space-y-2 text-sm">
              <NavLink
                href="/so-sanh"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-2.5 py-2 px-3 rounded-md hover:bg-surface"
              >
                <Compass className="w-4 h-4 text-accent" />
                <span>{lang === 'vi' ? 'Soi chiếu Song hệ & Dò giờ sinh' : 'Cross-System & Rectification'}</span>
              </NavLink>
              <NavLink
                href="/nhat-ky"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-2.5 py-2 px-3 rounded-md hover:bg-surface"
              >
                <BookOpen className="w-4 h-4 text-accent" />
                <span>{lang === 'vi' ? 'Nhật ký Tarot & Vận hạn' : 'Tarot & Destiny Journal'}</span>
              </NavLink>
              <NavLink
                href="/admin"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-2.5 py-2 px-3 rounded-md hover:bg-surface"
              >
                <Database className="w-4 h-4 text-accent" />
                <span>{lang === 'vi' ? 'Quản trị kho tri thức RAG' : 'RAG Knowledge Console'}</span>
              </NavLink>
            </section>
          </div>
        </div>
      )}

      <AuthModal />
      <AuthModal />
    </div>
  );
}
