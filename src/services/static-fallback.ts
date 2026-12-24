import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AppwriteListResponse, Video, VideoSource } from '@/types/video';
import { publicConfig } from '@/config/public';

export interface StaticExport<T> {
  metadata?: {
    exportedAt?: string;
    totalItems?: number;
    version?: string;
    source?: string;
    note?: string;
  };
  data: T[];
}

const VIDEO_CACHE_KEY = '@islamic_tube_static_videos';
const SOURCE_CACHE_KEY = '@islamic_tube_static_sources';
const STATIC_REQUEST_TIMEOUT_MS = 10000;

export const staticVideosUrl = publicConfig.staticVideosUrl;
export const staticSourcesUrl = publicConfig.staticSourcesUrl;

export const hasStaticFallback =
  Boolean(staticVideosUrl) && Boolean(staticSourcesUrl);

function unwrap<T>(value: StaticExport<T> | T[]): StaticExport<T> {
  return Array.isArray(value) ? { data: value } : value;
}

const memoryCache = new Map<string, StaticExport<unknown>>();
const inFlight = new Map<string, Promise<StaticExport<unknown>>>();

async function fetchJson<T>(url: string): Promise<StaticExport<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), STATIC_REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    throw new Error(`Static catalog request failed (${response.status}).`);
  }
  return unwrap<T>((await response.json()) as StaticExport<T> | T[]);
}

async function readCached<T>(key: string): Promise<StaticExport<T>> {
  const value = await AsyncStorage.getItem(key);
  if (!value) throw new Error('No cached static catalog is available.');
  return unwrap<T>(JSON.parse(value) as StaticExport<T> | T[]);
}

async function load<T>(url: string, key: string): Promise<StaticExport<T>> {
  const cached = memoryCache.get(key);
  if (cached) return cached as StaticExport<T>;

  const pending = inFlight.get(key);
  if (pending) return pending as Promise<StaticExport<T>>;

  const request = (async () => {
    try {
      const result = await fetchJson<T>(url);
      memoryCache.set(key, result);
      void AsyncStorage.setItem(key, JSON.stringify(result)).catch(() => undefined);
      return result;
    } catch (networkError) {
      console.error('[Static fallback] CDN request failed, trying cache:', {
        url,
        error: networkError instanceof Error ? networkError.message : networkError,
      });
      try {
        const result = await readCached<T>(key);
        memoryCache.set(key, result);
        return result;
      } catch {
        console.error('[Static fallback] No cached catalog available:', {
          key,
          error: networkError,
        });
        throw networkError;
      }
    }
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, request);
  return request;
}

export async function loadStaticVideos(): Promise<StaticExport<Video>> {
  if (!staticVideosUrl) throw new Error('Static videos URL is not configured.');
  return load<Video>(staticVideosUrl, VIDEO_CACHE_KEY);
}

export async function loadStaticSources(): Promise<StaticExport<VideoSource>> {
  if (!staticSourcesUrl) throw new Error('Static sources URL is not configured.');
  return load<VideoSource>(staticSourcesUrl, SOURCE_CACHE_KEY);
}

export function paginate<T>(
  rows: T[],
  limit: number,
  offset: number,
): AppwriteListResponse<T> {
  return {
    total: rows.length,
    rows: rows.slice(offset, offset + limit),
  };
}
