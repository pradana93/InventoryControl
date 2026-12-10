'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_MODE,
  DEFAULT_THEME,
  MODE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  isThemeName,
  type ThemeMode,
  type ThemeName,
} from '@/lib/themes';

interface ThemeContextValue {
  theme: ThemeName;
  mode: ThemeMode;
  setTheme: (theme: ThemeName) => void;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyToDocument(theme: ThemeName, mode: ThemeMode) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle('dark', mode === 'dark');
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // storage unavailable — ignore
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>(DEFAULT_THEME);
  const [mode, setModeState] = useState<ThemeMode>(DEFAULT_MODE);

  // Hydrate from localStorage (the blocking script in layout already
  // applied these to <html>; this keeps React state in sync).
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      const savedMode = localStorage.getItem(MODE_STORAGE_KEY);
      if (isThemeName(savedTheme)) setThemeState(savedTheme);
      if (savedMode === 'light' || savedMode === 'dark') setModeState(savedMode);
    } catch {
      // ignore
    }
  }, []);

  const setTheme = useCallback(
    (next: ThemeName) => {
      setThemeState(next);
      applyToDocument(next, mode);
    },
    [mode]
  );

  const setMode = useCallback(
    (next: ThemeMode) => {
      setModeState(next);
      applyToDocument(theme, next);
    },
    [theme]
  );

  const toggleMode = useCallback(() => {
    setMode(mode === 'dark' ? 'light' : 'dark');
  }, [mode, setMode]);

  return (
    <ThemeContext.Provider value={{ theme, mode, setTheme, setMode, toggleMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
