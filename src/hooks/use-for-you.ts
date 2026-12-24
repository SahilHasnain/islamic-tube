import { useCallback, useEffect, useState } from 'react';

import { listVideos } from '@/services/appwrite';
import { getHistory } from '@/services/history';
import { rankForYou } from '@/utils/for-you';
import type { Video } from '@/types/video';

export function useForYou(enabled: boolean) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (force = false) => {
      if (!enabled) return;
      setLoading(true);
      setError(null);
      try {
        const [result, history] = await Promise.all([
          listVideos(100, 0, undefined, 'latest', force),
          getHistory(),
        ]);
        setVideos(rankForYou(result.rows, history));
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Unable to build your feed.');
      } finally {
        setLoading(false);
      }
    },
    [enabled],
  );

  useEffect(() => {
    // Loading the personalized feed synchronizes local state with persisted history.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  return { videos, loading, error, refresh: () => load(true) };
}
