import type { AppwriteListResponse, Video, VideoSource } from '@/types/video';
import { demoSources, demoVideos } from '@/services/demo-data';
import { publicConfig } from '@/config/public';
import {
  hasStaticFallback,
  loadStaticSources,
  loadStaticVideos,
  paginate,
} from '@/services/static-fallback';

const endpoint = publicConfig.appwriteEndpoint;
const projectId = publicConfig.appwriteProjectId;
const databaseId = publicConfig.appwriteDatabaseId;
const videosTableId = publicConfig.appwriteVideosTableId;
const sourcesTableId = publicConfig.appwriteSourcesTableId;
const APPWRITE_REQUEST_TIMEOUT_MS = 5000;

export const isDemoMode =
  publicConfig.demoMode ||
  ((!endpoint || !projectId || !databaseId) && !hasStaticFallback);

let fallbackActive = false;
const fallbackListeners = new Set<(active: boolean) => void>();

export function isStaticFallbackActive() {
  return fallbackActive;
}

export function subscribeToFallback(listener: (active: boolean) => void) {
  fallbackListeners.add(listener);
  return () => fallbackListeners.delete(listener);
}

function setFallbackActive(active: boolean) {
  if (fallbackActive === active) return;
  fallbackActive = active;
  fallbackListeners.forEach((listener) => listener(active));
}

function assertConfigured() {
  if (!endpoint || !projectId || !databaseId) {
    throw new Error('Appwrite public configuration is incomplete.');
  }
}

function buildQuery(method: string, values?: unknown[], attribute?: string) {
  return JSON.stringify({
    method,
    ...(attribute ? { attribute } : {}),
    ...(values ? { values } : {}),
  });
}

function buildRowsUrl(tableId: string, queries: string[]) {
  const url = new URL(
    `${endpoint.replace(/\/$/, '')}/tablesdb/${encodeURIComponent(databaseId)}/tables/${encodeURIComponent(tableId)}/rows`,
  );
  queries.forEach((query) => url.searchParams.append('queries[]', query));
  return url.toString();
}

async function request<T>(url: string): Promise<T> {
  assertConfigured();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), APPWRITE_REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'X-Appwrite-Project': projectId,
        'Content-Type': 'application/json',
      },
    });
    if (!response.ok) {
      const message = await response.text();
      throw new Error(`Appwrite request failed (${response.status}): ${message}`);
    }
    return response.json() as Promise<T>;
  } catch (cause) {
    const error =
      cause instanceof Error && cause.name === 'AbortError'
        ? new Error(`Appwrite request timed out after ${APPWRITE_REQUEST_TIMEOUT_MS}ms.`)
        : cause;
    console.error('[Appwrite] Request failed:', {
      url,
      endpoint,
      projectId,
      error: error instanceof Error ? error.message : error,
    });
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function staticVideos(
  limit: number,
  offset: number,
  sourceId?: string,
): Promise<AppwriteListResponse<Video>> {
  const result = await loadStaticVideos();
  const rows = result.data
    .filter((video) => !sourceId || video.sourceId === sourceId)
    .sort((a, b) => b.uploadDate.localeCompare(a.uploadDate));
  return paginate(rows, limit, offset);
}

async function staticSources(): Promise<VideoSource[]> {
  const result = await loadStaticSources();
  return result.data.filter((source) => source.enabled !== false);
}

export async function listVideos(
  limit = 20,
  offset = 0,
  sourceId?: string,
): Promise<AppwriteListResponse<Video>> {
  if (isDemoMode) {
    const filtered = sourceId
      ? demoVideos.filter((video) => video.sourceId === sourceId)
      : demoVideos;
    return {
      total: filtered.length,
      rows: filtered.slice(offset, offset + limit),
    };
  }
  const queries = [
    buildQuery('limit', [Math.min(Math.max(limit, 1), 100)]),
    buildQuery('offset', [Math.max(offset, 0)]),
    buildQuery('orderDesc', undefined, 'uploadDate'),
  ];
  if (sourceId) queries.push(buildQuery('equal', [sourceId], 'sourceId'));
  try {
    const result = await request<AppwriteListResponse<Video>>(
      buildRowsUrl(videosTableId, queries),
    );
    setFallbackActive(false);
    return result;
  } catch (cause) {
    console.error('[Appwrite] Falling back to static videos:', cause);
    if (!hasStaticFallback) throw cause;
    try {
      const result = await staticVideos(limit, offset, sourceId);
      setFallbackActive(true);
      return result;
    } catch (fallbackCause) {
      console.error('[Static fallback] Videos failed:', fallbackCause);
      throw fallbackCause;
    }
  }
}

export async function searchVideos(
  query: string,
  limit = 50,
): Promise<AppwriteListResponse<Video>> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return { total: 0, rows: [] };
  if (isDemoMode) {
    const normalized = cleanQuery.toLowerCase();
    const rows = demoVideos.filter(
      (video) =>
        video.title.toLowerCase().includes(normalized) ||
        video.channelName.toLowerCase().includes(normalized) ||
        video.category?.toLowerCase().includes(normalized),
    );
    return { total: rows.length, rows: rows.slice(0, limit) };
  }
  const queries = [
    buildQuery('limit', [Math.min(Math.max(limit, 1), 100)]),
    buildQuery('orderDesc', undefined, 'uploadDate'),
    buildQuery('search', [cleanQuery], 'title'),
  ];
  try {
    const result = await request<AppwriteListResponse<Video>>(
      buildRowsUrl(videosTableId, queries),
    );
    setFallbackActive(false);
    return result;
  } catch (cause) {
    console.error('[Appwrite] Falling back to static search:', cause);
    if (!hasStaticFallback) throw cause;
    try {
      const catalog = (await loadStaticVideos()).data;
      const normalized = cleanQuery.toLowerCase();
      const rows = catalog.filter(
        (video) =>
          video.title.toLowerCase().includes(normalized) ||
          video.channelName.toLowerCase().includes(normalized) ||
          video.description?.toLowerCase().includes(normalized) ||
          video.category?.toLowerCase().includes(normalized),
      );
      setFallbackActive(true);
      return paginate(rows, limit, 0);
    } catch (fallbackCause) {
      console.error('[Static fallback] Search failed:', fallbackCause);
      throw fallbackCause;
    }
  }
}

export async function getVideo(videoId: string): Promise<Video> {
  if (isDemoMode) {
    const video = demoVideos.find((item) => item.$id === videoId);
    if (!video) throw new Error('Demo video not found.');
    return video;
  }
  try {
    const result = await request<Video>(
      `${endpoint.replace(/\/$/, '')}/tablesdb/${encodeURIComponent(databaseId)}/tables/${encodeURIComponent(videosTableId)}/rows/${encodeURIComponent(videoId)}`,
    );
    setFallbackActive(false);
    return result;
  } catch (cause) {
    console.error('[Appwrite] Falling back to static video:', { videoId, cause });
    if (!hasStaticFallback) throw cause;
    try {
      const video = (await loadStaticVideos()).data.find(
        (item) => item.$id === videoId || item.youtubeId === videoId,
      );
      if (!video) throw cause;
      setFallbackActive(true);
      return video;
    } catch (fallbackCause) {
      console.error('[Static fallback] Video failed:', fallbackCause);
      throw fallbackCause;
    }
  }
}

export async function listRelatedVideos(
  sourceId: string,
  excludeId: string,
): Promise<Video[]> {
  if (isDemoMode) {
    return demoVideos
      .filter((video) => video.sourceId === sourceId && video.$id !== excludeId)
      .slice(0, 10);
  }
  const result = await listVideos(10, 0, sourceId);
  return result.rows.filter((video) => video.$id !== excludeId);
}

export async function listSources(): Promise<VideoSource[]> {
  if (isDemoMode) return demoSources;
  try {
    const result = await request<AppwriteListResponse<VideoSource>>(
      buildRowsUrl(sourcesTableId, [
        buildQuery('limit', [100]),
        buildQuery('orderAsc', undefined, 'name'),
      ]),
    );
    setFallbackActive(false);
    return result.rows.filter((source) => source.enabled !== false);
  } catch (cause) {
    console.error('[Appwrite] Falling back to static sources:', cause);
    if (!hasStaticFallback) throw cause;
    try {
      const result = await staticSources();
      setFallbackActive(true);
      return result;
    } catch (fallbackCause) {
      console.error('[Static fallback] Sources failed:', fallbackCause);
      throw fallbackCause;
    }
  }
}

export function getEmbedUrl(video: Video): string {
  return (
    video.embedUrl ||
    `https://www.youtube.com/embed/${encodeURIComponent(video.youtubeId)}?autoplay=1&playsinline=1&rel=0`
  );
}
