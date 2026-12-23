import { useCallback, useEffect, useState } from 'react';

import { listSources, listVideos } from '@/services/appwrite';
import type { Video, VideoSource } from '@/types/video';

const PAGE_SIZE = 20;

export function useVideos(sourceId?: string) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [sources, setSources] = useState<VideoSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const load = useCallback(
    async (refresh = false) => {
      const offset = refresh ? 0 : videos.length;
      if (!refresh && (loadingMore || !hasMore)) return;
      if (refresh) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }
      setError(null);
      try {
        const result = await listVideos(PAGE_SIZE, offset, sourceId);
        setVideos((current) =>
          refresh ? result.rows : [...current, ...result.rows],
        );
        setHasMore(offset + result.rows.length < result.total);
      } catch (cause) {
        console.error('[Videos] Load failed:', cause);
        setError(cause instanceof Error ? cause.message : 'Unable to load videos.');
      } finally {
        if (refresh) {
          setLoading(false);
        } else {
          setLoadingMore(false);
        }
      }
    },
    [hasMore, loadingMore, sourceId, videos.length],
  );

  useEffect(() => {
    // Source changes intentionally trigger a fresh remote query.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(true);
  }, [sourceId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    listSources()
      .then(setSources)
      .catch((cause) => {
        console.error('[Sources] Load failed:', cause);
        setSources([]);
      });
  }, []);

  return {
    videos,
    sources,
    loading,
    loadingMore,
    error,
    hasMore,
    refresh: () => load(true),
    loadMore: () => load(false),
  };
}
