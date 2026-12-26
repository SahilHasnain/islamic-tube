import type { HistoryState } from '@/services/history';
import type { Video } from '@/types/video';

const STOP_WORDS = new Set([
  'and',
  'the',
  'for',
  'with',
  'from',
  'this',
  'that',
  'abdul',
  'habib',
  'attari',
  'maulana',
  'ke',
  'ka',
  'ki',
  'mein',
  'se',
  'aur',
]);

function terms(value: string) {
  return new Set(
    value
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((term) => term.length > 2 && !STOP_WORDS.has(term)),
  );
}

function recencyScore(uploadDate: string) {
  const ageDays = Math.max(
    0,
    (Date.now() - new Date(uploadDate).getTime()) / 86_400_000,
  );
  return Math.max(0, 15 - Math.min(ageDays, 15));
}

function diversify(
  scored: { video: Video; score: number }[],
  limit: number,
) {
  const remaining = [...scored];
  const selected: Video[] = [];

  while (remaining.length > 0 && selected.length < limit) {
    const recentChannels = new Set(
      selected.slice(-2).map((video) => video.channelId),
    );
    const recentSources = new Set(
      selected.slice(-1).map((video) => video.sourceId),
    );

    // Prefer a new channel, then a new source, but use the best remaining
    // video when the catalog does not contain enough variety.
    const differentChannel = remaining.filter(
      ({ video }) => !recentChannels.has(video.channelId),
    );
    const differentSource = remaining.filter(
      ({ video }) => !recentSources.has(video.sourceId),
    );
    const candidates =
      differentChannel.length > 0
        ? differentChannel
        : differentSource.length > 0
          ? differentSource
          : remaining;
    const bestCandidate = candidates.reduce((best, item) =>
      item.score > best.score ? item : best,
    );
    const bestIndex = remaining.indexOf(bestCandidate);

    const [next] = remaining.splice(bestIndex, 1);
    selected.push(next.video);
  }

  return selected;
}

export function rankForYou(videos: Video[], history: HistoryState, limit = 100) {
  if (videos.length === 0) return [];

  const watched = new Set(history.ids);
  const watchedVideos = videos.filter((video) => watched.has(video.$id));
  const preferredSources = new Map<string, number>();
  const preferredChannels = new Map<string, number>();
  const preferredTerms = new Map<string, number>();

  watchedVideos.forEach((video, index) => {
    const weight = Math.max(1, 10 - index);
    preferredSources.set(video.sourceId, (preferredSources.get(video.sourceId) || 0) + weight);
    preferredChannels.set(video.channelId, (preferredChannels.get(video.channelId) || 0) + weight);
    terms(`${video.title} ${video.category || ''}`).forEach((term) => {
      preferredTerms.set(term, (preferredTerms.get(term) || 0) + weight);
    });
  });

  const scored = videos.map((video) => {
    const videoTerms = terms(`${video.title} ${video.category || ''}`);
    const matchingTerms = [...videoTerms].reduce(
      (score, term) => score + (preferredTerms.get(term) || 0),
      0,
    );
    const popularity = Math.min(10, Math.log10(Math.max(video.views, 1)) * 2);
    const watchedPenalty = watched.has(video.$id) ? -35 : 12;
    const score =
      watchedPenalty +
      (preferredSources.get(video.sourceId) || 0) * 3 +
      (preferredChannels.get(video.channelId) || 0) * 2 +
      Math.min(25, matchingTerms * 2) +
      recencyScore(video.uploadDate) +
      popularity;

    return { video, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return diversify(scored, limit);
}
