import { useCallback, useEffect, useRef, useState } from 'react';

import { listSources, listVideos, type FeedSort } from '@/services/appwrite';
import type { Video, VideoSource } from '@/types/video';

const PAGE_SIZE = 20;

interface CachedFeed {
  videos: Video[];
  hasMore: boolean;
}

export function useVideos(
  sourceId?: string,
  enabled = true,
  sort: Exclude<FeedSort, 'forYou'> = 'latest',
) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [sources, setSources] = useState<VideoSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const cacheRef = useRef(new Map<string, CachedFeed>());
  const isLoadingRef = useRef(false);
  const filterKey = `${sourceId ?? 'all'}:${sort}`;

  const load = useCallback(
    async (refresh = false) => {
      if (!enabled) return;
      const offset = refresh ? 0 : videos.length;
      if (isLoadingRef.current || (!refresh && !hasMore)) return;
      isLoadingRef.current = true;
      if (refresh) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }
      setError(null);
      try {
        const result = await listVideos(PAGE_SIZE, offset, sourceId, sort, refresh);
        const next = refresh ? result.rows : [...videos, ...result.rows];
        const more = offset + result.rows.length < result.total;
        cacheRef.current.set(filterKey, { videos: next, hasMore: more });
        setVideos(next);
        setHasMore(more);
      } catch (cause) {
        console.error('[Videos] Load failed:', cause);
        setError(cause instanceof Error ? cause.message : 'Unable to load videos.');
      } finally {
        isLoadingRef.current = false;
        if (refresh) {
          setLoading(false);
        } else {
          setLoadingMore(false);
        }
      }
    },
    [enabled, filterKey, hasMore, sort, sourceId, videos],
  );

  useEffect(() => {
    // Synchronize the active feed with the cached page list or refresh when uncached.
    void (async () => {
      await Promise.resolve();
      if (!enabled) return;
      const cached = cacheRef.current.get(filterKey);
      if (cached) {
        setVideos(cached.videos);
        setHasMore(cached.hasMore);
        setLoading(false);
        setError(null);
        return;
      }
      await load(true);
    })();
  }, [enabled, filterKey]); // eslint-disable-line react-hooks/exhaustive-deps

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
