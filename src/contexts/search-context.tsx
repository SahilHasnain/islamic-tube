import { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { useScrollChrome } from '@/contexts/scroll-chrome-context';

interface SearchContextValue {
  isSearchActive: boolean;
  searchInput: string;
  setSearchInput: (input: string) => void;
  activateSearch: () => void;
  deactivateSearch: () => void;
  requestSearchFocus: () => void;
  searchFocusNonce: number;
  searchSourceId?: string;
  setSearchSourceId: (sourceId?: string) => void;
  isSearchFocused: boolean;
  setSearchFocused: (focused: boolean) => void;
}

const SearchContext = createContext<SearchContextValue | undefined>(undefined);

export function SearchProvider({ children }: { children: React.ReactNode }) {
  const [isSearchActive, setSearchActive] = useState(false);
  const [searchInput, setSearchInputState] = useState('');
  const [searchFocusNonce, setSearchFocusNonce] = useState(0);
  const [searchSourceId, setSearchSourceId] = useState<string | undefined>();
  const [isSearchFocused, setSearchFocused] = useState(false);
  const { setHeaderLocked, showChrome } = useScrollChrome();

  const activateSearch = useCallback(() => {
    setHeaderLocked(true);
    setSearchActive(true);
  }, [setHeaderLocked]);

  const deactivateSearch = useCallback(() => {
    setHeaderLocked(false);
    setSearchActive(false);
    setSearchInputState('');
    setSearchSourceId(undefined);
    setSearchFocused(false);
    showChrome();
  }, [setHeaderLocked, showChrome]);

  const requestSearchFocus = useCallback(() => {
    setHeaderLocked(true);
    setSearchActive(true);
    setSearchFocused(true);
    setSearchFocusNonce((nonce) => nonce + 1);
  }, [setHeaderLocked]);

  const setSearchInput = useCallback((input: string) => {
    setSearchInputState(input);
  }, []);

  const value = useMemo(
    () => ({
      isSearchActive,
      searchInput,
      setSearchInput,
      activateSearch,
      deactivateSearch,
      requestSearchFocus,
      searchFocusNonce,
      searchSourceId,
      setSearchSourceId,
      isSearchFocused,
      setSearchFocused,
    }),
    [
      deactivateSearch,
      activateSearch,
      isSearchActive,
      isSearchFocused,
      requestSearchFocus,
      searchFocusNonce,
      searchInput,
      searchSourceId,
      setSearchInput,
    ],
  );

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearchContext() {
  const context = useContext(SearchContext);
  if (!context) throw new Error('useSearchContext must be used inside SearchProvider');
  return context;
}
