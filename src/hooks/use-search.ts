import { useEffect, useState } from 'react';

import { searchVideos } from '@/services/appwrite';
import type { Video } from '@/types/video';

export function useSearch(query: string) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const cleanQuery = query.trim();
    if (!cleanQuery) {
      // This is a derived reset when the input is cleared.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setVideos([]);
      setLoading(false);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await searchVideos(cleanQuery);
        setVideos(result.rows);
      } catch (cause) {
        console.error('[Search] Load failed:', cause);
        setError(cause instanceof Error ? cause.message : 'Search failed.');
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  return { videos, loading, error };
}
