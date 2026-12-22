export type VideoSourceType = 'channel' | 'playlist';

export interface Video {
  $id: string;
  youtubeId: string;
  title: string;
  description?: string;
  videoUrl: string;
  embedUrl?: string;
  thumbnailUrl: string;
  channelId: string;
  channelName: string;
  sourceId: string;
  sourceType: VideoSourceType;
  duration: number;
  uploadDate: string;
  views: number;
  category?: string;
  isLive?: boolean;
  lastSyncedAt?: string;
}

export interface VideoSource {
  $id: string;
  sourceId: string;
  type: VideoSourceType;
  name: string;
  channelId?: string;
  playlistId?: string;
  enabled: boolean;
}

export interface AppwriteListResponse<T> {
  total: number;
  documents: T[];
}
