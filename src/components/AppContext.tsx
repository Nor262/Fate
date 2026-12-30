'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase.ts';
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
  firebaseUser: FirebaseUser | null;
  userRole: 'guest' | 'user' | 'admin';
  authLoading: boolean;
  handleSignIn: () => Promise<void>;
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

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userRole, setUserRole] = useState<'guest' | 'user' | 'admin'>('guest');
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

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
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);
      if (!user) {
        setUserRole('guest');
        setSavedProfiles([]);
        return;
      }

      try {
        const res = await authFetch('/api/me');
        if (res.ok) {
          const data = (await res.json()) as { role?: 'guest' | 'user' | 'admin' };
          setUserRole(data.role ?? 'user');
        }
        await refreshSavedProfiles();
      } catch {
        setUserRole('user');
      }
    });
    return () => unsubscribe();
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
    if (!firebaseUser) return false;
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
  }, [activeProfile, firebaseUser, refreshSavedProfiles]);

  const deleteSavedProfile = useCallback(
    async (id: number) => {
      if (!firebaseUser) return;
      const res = await authFetch(`/api/profiles?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        await refreshSavedProfiles();
      }
    },
    [firebaseUser, refreshSavedProfiles],
  );

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    await logOut();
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
        firebaseUser,
        userRole,
        authLoading,
        handleSignIn,
        handleSignOut,
        authError,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}
