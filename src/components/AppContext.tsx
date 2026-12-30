'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  authFetch,
  fetchCurrentSession,
  logoutSession,
  type SessionUser,
} from '../lib/auth-client.ts';
import { AuthModal } from './AuthModal.tsx';
import {
  DEFAULT_BIRTH_INPUT,
  type BirthInput,
  type Language,
  type ReadingMode,
} from '../engines/types.ts';

export type EasternVariant = 'eastern-paper' | 'eastern-ink';

export interface SavedProfileRecord extends BirthInput {
  id: number;
  isDefault?: boolean;
}

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  readingMode: ReadingMode;
  setReadingMode: (mode: ReadingMode) => void;
  easternVariant: EasternVariant;
  toggleEasternVariant: () => void;
  activeProfile: BirthInput;
  setActiveProfile: (profile: BirthInput) => void;
  savedProfiles: SavedProfileRecord[];
  saveCurrentProfileToDb: () => Promise<boolean>;
  deleteSavedProfile: (id: number) => Promise<void>;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  currentUser: SessionUser | null;
  userRole: 'guest' | 'user' | 'admin';
  authLoading: boolean;
  openAuthModal: (mode?: 'login' | 'register') => void;
  handleSignOut: () => Promise<void>;
  authError: string | null;
}

const AppContext = createContext<AppContextValue | null>(null);

const PROFILE_STORAGE_KEY = 'minhkinh_active_profile_v1';
const LANG_STORAGE_KEY = 'minhkinh_lang_v1';
const MODE_STORAGE_KEY = 'minhkinh_mode_v1';
const EASTERN_THEME_KEY = 'minhkinh_eastern_variant_v1';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>('vi');
  const [readingMode, setReadingModeState] = useState<ReadingMode>('psychology');
  const [easternVariant, setEasternVariantState] = useState<EasternVariant>('eastern-paper');
  const [activeProfile, setActiveProfileState] = useState<BirthInput>(DEFAULT_BIRTH_INPUT);
  const [savedProfiles, setSavedProfiles] = useState<SavedProfileRecord[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [userRole, setUserRole] = useState<'guest' | 'user' | 'admin'>('guest');
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY);
        if (savedLang === 'vi' || savedLang === 'en') setLangState(savedLang);

        const savedMode = window.localStorage.getItem(MODE_STORAGE_KEY);
        if (savedMode === 'psychology' || savedMode === 'academic') setReadingModeState(savedMode);

        const savedVariant = window.localStorage.getItem(EASTERN_THEME_KEY);
        if (savedVariant === 'eastern-paper' || savedVariant === 'eastern-ink') {
          setEasternVariantState(savedVariant);
        }

        const savedProf = window.localStorage.getItem(PROFILE_STORAGE_KEY);
        if (savedProf) {
          const parsed = JSON.parse(savedProf) as Partial<BirthInput>;
          if (parsed.birthDate && parsed.name) {
            setActiveProfileState((prev) => ({ ...prev, ...parsed }));
          }
        }
      } catch {
        // Ignore storage restrictions
      }
    });
  }, []);

  const refreshSavedProfiles = useCallback(async () => {
    try {
      const res = await authFetch('/api/profiles');
      if (res.ok) {
        const data = (await res.json()) as { profiles: SavedProfileRecord[] };
        setSavedProfiles(data.profiles ?? []);
      }
    } catch {
      // Guest or unavailable
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const user = await fetchCurrentSession();
        if (!active) return;
        setCurrentUser(user);
        setUserRole(user ? user.role : 'guest');
        if (user) {
          await refreshSavedProfiles();
        } else {
          setSavedProfiles([]);
        }
      } catch {
        if (active) {
          setCurrentUser(null);
          setUserRole('guest');
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshSavedProfiles]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // noop
    }
  }, []);

  const setReadingMode = useCallback((next: ReadingMode) => {
    setReadingModeState(next);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // noop
    }
  }, []);

  const toggleEasternVariant = useCallback(() => {
    const applySwitch = () => {
      setEasternVariantState((prev) => {
        const next: EasternVariant = prev === 'eastern-paper' ? 'eastern-ink' : 'eastern-paper';
        try {
          window.localStorage.setItem(EASTERN_THEME_KEY, next);
        } catch {
          // noop
        }
        return next;
      });
    };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isVisible =
      typeof document !== 'undefined' && document.visibilityState === 'visible';
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => {
        ready?: Promise<unknown>;
        finished?: Promise<unknown>;
        updateCallbackDone?: Promise<unknown>;
      };
    };

    if (!reducedMotion && isVisible && typeof doc.startViewTransition === 'function') {
      try {
        const transition = doc.startViewTransition(() => applySwitch());
        transition?.ready?.catch(() => {});
        transition?.updateCallbackDone?.catch(() => {});
        transition?.finished?.catch(() => {});
      } catch {
        applySwitch();
      }
    } else {
      applySwitch();
    }
  }, []);

  const setActiveProfile = useCallback((profile: BirthInput) => {
    setActiveProfileState(profile);
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // noop
    }
  }, []);

  const saveCurrentProfileToDb = useCallback(async () => {
    if (!currentUser) return false;
    try {
      const res = await authFetch('/api/profiles', {
        method: 'POST',
        body: JSON.stringify({ ...activeProfile, isDefault: true }),
      });
      if (res.ok) {
        await refreshSavedProfiles();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [activeProfile, currentUser, refreshSavedProfiles]);

  const deleteSavedProfile = useCallback(
    async (id: number) => {
      if (!currentUser) return;
      const res = await authFetch(`/api/profiles?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        await refreshSavedProfiles();
      }
    },
    [currentUser, refreshSavedProfiles],
  );

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthError(null);
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const handleAuthSuccess = useCallback(
    async (user: SessionUser) => {
      // Explicitly preserve activeProfile (guest chart state) across login/register
      setCurrentUser(user);
      setUserRole(user.role);
      setAuthError(null);
      await refreshSavedProfiles();
    },
    [refreshSavedProfiles],
  );

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    try {
      await logoutSession();
      setCurrentUser(null);
      setUserRole('guest');
      setSavedProfiles([]);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign out.');
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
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
        authLoading,
        openAuthModal,
        handleSignOut,
        authError,
      }}
    >
      {children}
      <AuthModal
        open={authModalOpen}
        lang={lang}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}
