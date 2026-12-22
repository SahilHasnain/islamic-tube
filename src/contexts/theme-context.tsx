import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import type { ThemeName } from '@/constants/theme';

const STORAGE_KEY = '@islamic_tube_theme';

interface ThemeContextValue {
  themeMode: ThemeName;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeName) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const systemTheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeName>(
    systemTheme === 'dark' ? 'dark' : 'light',
  );

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark') setThemeModeState(saved);
      })
      .catch(() => undefined);
  }, []);

  const setThemeMode = useCallback((mode: ThemeName) => {
    setThemeModeState(mode);
    void AsyncStorage.setItem(STORAGE_KEY, mode).catch(() => undefined);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  }, [setThemeMode, themeMode]);

  const value = useMemo(
    () => ({ themeMode, toggleTheme, setThemeMode }),
    [setThemeMode, themeMode, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemePreference() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useThemePreference must be used within AppThemeProvider');
  return context;
}
