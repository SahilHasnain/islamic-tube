import type { AppwriteListResponse, Video, VideoSource } from '@/types/video';
import { demoSources, demoVideos } from '@/services/demo-data';

const endpoint = process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT || '';
const projectId = process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID || '';
const databaseId = process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID || '';
const videosCollectionId =
  process.env.EXPO_PUBLIC_APPWRITE_VIDEOS_COLLECTION_ID || 'videos';
const sourcesCollectionId =
  process.env.EXPO_PUBLIC_APPWRITE_SOURCES_COLLECTION_ID || 'sources';

export const isDemoMode =
  process.env.EXPO_PUBLIC_DEMO_MODE === 'true' ||
  !endpoint ||
  !projectId ||
  !databaseId;

function assertConfigured() {
  if (!endpoint || !projectId || !databaseId) {
    throw new Error(
      'Appwrite is not configured. Set EXPO_PUBLIC_APPWRITE_ENDPOINT, EXPO_PUBLIC_APPWRITE_PROJECT_ID, and EXPO_PUBLIC_APPWRITE_DATABASE_ID.',
    );
  }
}

function buildUrl(collectionId: string, queries: string[]) {
  const url = new URL(
    `${endpoint.replace(/\/$/, '')}/databases/${encodeURIComponent(databaseId)}/collections/${encodeURIComponent(collectionId)}/documents`,
  );
  queries.forEach((query) => url.searchParams.append('queries[]', query));
  return url.toString();
}

async function request<T>(url: string): Promise<T> {
  assertConfigured();
  const response = await fetch(url, {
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
      documents: filtered.slice(offset, offset + limit),
    };
  }
  const queries = [
    `limit(${Math.min(Math.max(limit, 1), 100)})`,
    `offset(${Math.max(offset, 0)})`,
    'orderDesc(uploadDate)',
  ];
  if (sourceId) queries.push(`equal("sourceId",["${sourceId}"])`);
  return request<AppwriteListResponse<Video>>(
    buildUrl(videosCollectionId, queries),
  );
}

export async function searchVideos(
  query: string,
  limit = 50,
): Promise<AppwriteListResponse<Video>> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return { total: 0, documents: [] };
  if (isDemoMode) {
    const normalized = cleanQuery.toLowerCase();
    const documents = demoVideos.filter(
      (video) =>
        video.title.toLowerCase().includes(normalized) ||
        video.channelName.toLowerCase().includes(normalized) ||
        video.category?.toLowerCase().includes(normalized),
    );
    return { total: documents.length, documents: documents.slice(0, limit) };
  }
  const queries = [
    `limit(${Math.min(Math.max(limit, 1), 100)})`,
    'orderDesc(uploadDate)',
    `search("title","${cleanQuery.replace(/"/g, '\\"')}")`,
  ];
  return request<AppwriteListResponse<Video>>(
    buildUrl(videosCollectionId, queries),
  );
}

export async function getVideo(videoId: string): Promise<Video> {
  if (isDemoMode) {
    const video = demoVideos.find((item) => item.$id === videoId);
    if (!video) throw new Error('Demo video not found.');
    return video;
  }
  return request<Video>(
    `${endpoint.replace(/\/$/, '')}/databases/${encodeURIComponent(databaseId)}/collections/${encodeURIComponent(videosCollectionId)}/documents/${encodeURIComponent(videoId)}`,
  );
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
  return result.documents.filter((video) => video.$id !== excludeId);
}

export async function listSources(): Promise<VideoSource[]> {
  if (isDemoMode) return demoSources;
  const result = await request<AppwriteListResponse<VideoSource>>(
    buildUrl(sourcesCollectionId, ['limit(100)', 'orderAsc(name)']),
  );
  return result.documents.filter((source) => source.enabled !== false);
}

export function getEmbedUrl(video: Video): string {
  return (
    video.embedUrl ||
    `https://www.youtube.com/embed/${encodeURIComponent(video.youtubeId)}?autoplay=1&playsinline=1&rel=0`
  );
}
