import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type LayoutMode = 'grid' | 'youtube';

const STORAGE_KEY = '@islamic_tube_layout_mode';

interface LayoutModeContextValue {
  layoutMode: LayoutMode;
  toggleLayoutMode: () => void;
  setLayoutMode: (mode: LayoutMode) => void;
}

const LayoutModeContext = createContext<LayoutModeContextValue | undefined>(undefined);

export function LayoutModeProvider({ children }: { children: React.ReactNode }) {
  const [layoutMode, setLayoutModeState] = useState<LayoutMode>('youtube');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'grid' || saved === 'youtube') setLayoutModeState(saved);
      })
      .catch(() => undefined);
  }, []);

  const setLayoutMode = useCallback((mode: LayoutMode) => {
    setLayoutModeState(mode);
    void AsyncStorage.setItem(STORAGE_KEY, mode).catch(() => undefined);
  }, []);

  const toggleLayoutMode = useCallback(() => {
    setLayoutMode(layoutMode === 'grid' ? 'youtube' : 'grid');
  }, [layoutMode, setLayoutMode]);

  const value = useMemo(
    () => ({ layoutMode, toggleLayoutMode, setLayoutMode }),
    [layoutMode, setLayoutMode, toggleLayoutMode],
  );

  return <LayoutModeContext.Provider value={value}>{children}</LayoutModeContext.Provider>;
}

export function useLayoutMode() {
  const context = useContext(LayoutModeContext);
  if (!context) throw new Error('useLayoutMode must be used within LayoutModeProvider');
  return context;
}
