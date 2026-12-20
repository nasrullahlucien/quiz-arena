'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type ColorSchemePreference = 'light dark' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';

function getMetaElement(): HTMLMetaElement | null {
  if (typeof document === 'undefined') return null;
  return document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function readStoredPreference(): ColorSchemePreference {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Ignore storage access errors
  }
  return 'light dark';
}

function applyMetaPreference(pref: ColorSchemePreference) {
  const meta = getMetaElement();
  if (meta) {
    meta.content = pref;
  }
}

interface ThemeContextValue {
  preference: ColorSchemePreference;
  resolvedTheme: ResolvedTheme;
  toggleTheme: () => void;
  setPreference: (pref: ColorSchemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] =
    useState<ColorSchemePreference>('light dark');
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>('dark');

  useEffect(() => {
    const initialPref = readStoredPreference();
    setPreferenceState(initialPref);
    setSystemTheme(getSystemTheme());
    applyMetaPreference(initialPref);

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onMediaChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', onMediaChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const synced = readStoredPreference();
        setPreferenceState(synced);
        applyMetaPreference(synced);
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      media.removeEventListener('change', onMediaChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const resolvedTheme: ResolvedTheme =
    preference === 'light dark' ? systemTheme : preference;

  const setPreference = (next: ColorSchemePreference) => {
    setPreferenceState(next);
    applyMetaPreference(next);
    try {
      if (next === 'light dark') {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // Theme still applied even if storage is unavailable
    }
  };

  // Modern Web Guidance two-state toggle: flips rendered theme,
  // removes stored override when returning to OS preference.
  const toggleTheme = () => {
    const target: ResolvedTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    const currentSys = getSystemTheme();
    if (target === currentSys) {
      setPreference('light dark');
    } else {
      setPreference(target);
    }
  };

  return (
    <ThemeContext.Provider
      value={{ preference, resolvedTheme, toggleTheme, setPreference }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
