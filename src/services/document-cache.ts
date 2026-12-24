interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const DEFAULT_TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

export function cachedDocument<T>(
  key: string,
  loader: () => Promise<T>,
  { force = false, ttl = DEFAULT_TTL_MS }: { force?: boolean; ttl?: number } = {},
): Promise<T> {
  const entry = cache.get(key);
  if (!force && entry && Date.now() - entry.timestamp < ttl) {
    return Promise.resolve(entry.data as T);
  }

  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;

  const request = loader()
    .then((data) => {
      cache.set(key, { data, timestamp: Date.now() });
      return data;
    })
    .catch((cause) => {
      if (entry) return entry.data as T;
      throw cause;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, request);
  return request;
}

export function clearDocumentCache(prefix?: string) {
  if (!prefix) {
    cache.clear();
    return;
  }
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) cache.delete(key);
  }
}
