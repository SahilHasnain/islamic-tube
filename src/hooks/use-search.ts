import { useCallback, useEffect, useRef, useState } from 'react';

import { loadSearchCatalog, searchCatalog } from '@/services/search-engine';
import type { Video } from '@/types/video';

const DEBOUNCE_MS = 150;

export function useSearch(query: string, sourceId?: string) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const catalogRef = useRef<Video[] | null>(null);
  const cacheRef = useRef(new Map<string, Video[]>());
  const requestIdRef = useRef(0);

  useEffect(() => {
    let active = true;
    loadSearchCatalog()
      .then((catalog) => {
        if (active) {
          catalogRef.current = catalog;
          setCatalogLoading(false);
        }
      })
      .catch(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const cleanQuery = query.trim();
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;

    if (!cleanQuery) {
      // Derived reset when the search input is cleared.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setVideos([]);
      setLoading(false);
      setError(null);
      return;
    }

    const cacheKey = `${sourceId ?? 'all'}:${cleanQuery.toLowerCase()}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      void Promise.resolve().then(() => {
        if (requestId !== requestIdRef.current) return;
        setVideos(cached);
        setLoading(false);
        setError(null);
      });
      return;
    }

    setLoading(true);
    setError(null);
    const timer = setTimeout(async () => {
      try {
        const catalog = catalogRef.current ?? (await loadSearchCatalog());
        catalogRef.current = catalog;
        const results = searchCatalog(catalog, cleanQuery, { sourceId });
        if (requestId !== requestIdRef.current) return;
        cacheRef.current.set(cacheKey, results);
        setVideos(results);
      } catch (cause) {
        if (requestId !== requestIdRef.current) return;
        console.error('[Search] Failed:', cause);
        setError(cause instanceof Error ? cause.message : 'Search failed.');
      } finally {
        if (requestId === requestIdRef.current) setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query, sourceId]);

  const refresh = useCallback(async () => {
    cacheRef.current.clear();
    const catalog = await loadSearchCatalog(true);
    catalogRef.current = catalog;
    const results = searchCatalog(catalog, query.trim(), { sourceId });
    setVideos(results);
  }, [query, sourceId]);

  return {
    videos,
    loading: loading || (catalogLoading && Boolean(query.trim())),
    catalogLoading,
    error,
    refresh,
  };
}
