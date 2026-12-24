import type { Video } from '@/types/video';

const MAX_HANDOFF_ITEMS = 50;
const handoff = new Map<string, Video>();

export function rememberVideo(video: Video) {
  handoff.delete(video.$id);
  handoff.set(video.$id, video);
  while (handoff.size > MAX_HANDOFF_ITEMS) {
    const oldest = handoff.keys().next().value;
    if (oldest === undefined) break;
    handoff.delete(oldest);
  }
}

export function getRememberedVideo(videoId: string): Video | undefined {
  return handoff.get(videoId);
}
