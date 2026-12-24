import { useEffect, useRef, useState } from 'react';

import { searchVideos } from '@/services/appwrite';
import type { Video } from '@/types/video';

export function useSearch(query: string) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cacheRef = useRef(new Map<string, Video[]>());

  useEffect(() => {
    const cleanQuery = query.trim();
    if (!cleanQuery) {
      // This is a derived reset when the input is cleared.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setVideos([]);
      setLoading(false);
      return;
    }

    let active = true;
    const key = cleanQuery.toLowerCase();
    const cached = cacheRef.current.get(key);
    if (cached) {
      void Promise.resolve().then(() => {
        if (!active) return;
        setVideos(cached);
        setLoading(false);
        setError(null);
      });
      return () => {
        active = false;
      };
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await searchVideos(cleanQuery);
        if (!active) return;
        cacheRef.current.set(key, result.rows);
        setVideos(result.rows);
      } catch (cause) {
        if (!active) return;
        console.error('[Search] Load failed:', cause);
        setError(cause instanceof Error ? cause.message : 'Search failed.');
      } finally {
        if (active) setLoading(false);
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return { videos, loading, error };
}
