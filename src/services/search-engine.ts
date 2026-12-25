import { cachedDocument } from '@/services/document-cache';
import { isDemoMode, listVideos } from '@/services/appwrite';
import { hasStaticFallback, loadStaticVideos } from '@/services/static-fallback';
import type { Video } from '@/types/video';

const IGNORE_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for', 'with', 'from',
  'by', 'is', 'are', 'was', 'were', 'be', 'been', 'this', 'that', 'it', 'as',
  'e', 'ke', 'ka', 'ki', 'ko', 'se', 'me', 'mein', 'par', 'pe', 'aur', 'ya',
  'hai', 'hain', 'tha', 'the', 'thi', 'ho', 'he',
]);

const MIN_SCORE = 40;
const MAX_RESULTS = 100;
const CATALOG_TTL_MS = 15 * 60 * 1000;

const canonicalCache = new Map<string, string>();
const skeletonCache = new Map<string, string>();
const preparedCache = new Map<string, PreparedVideo>();

interface PreparedVideo {
  title: string;
  titleCanonical: string;
  titleWords: string[];
  channel: string;
  channelCanonical: string;
  channelWords: string[];
  category: string;
  description: string;
}

export async function loadSearchCatalog(force = false): Promise<Video[]> {
  return cachedDocument(
    'search:catalog',
    async () => {
      if (isDemoMode) return (await listVideos(100)).rows;
      if (hasStaticFallback) {
        try {
          return (await loadStaticVideos()).data;
        } catch (cause) {
          console.error('[Search] Static catalog unavailable:', cause);
        }
      }
      return (await listVideos(100)).rows;
    },
    { force, ttl: CATALOG_TTL_MS },
  );
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function canonicalizeWord(word: string): string {
  const cached = canonicalCache.get(word);
  if (cached !== undefined) return cached;
  const canonical = word
    .replace(/sch/g, 'sh')
    .replace(/ph/g, 'f')
    .replace(/q/g, 'k')
    .replace(/ck/g, 'k')
    .replace(/zh/g, 'z')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/aa|ah/g, 'a')
    .replace(/ee|ii|ei|ey/g, 'i')
    .replace(/oo|ou|ow|uu/g, 'u')
    .replace(/(.)\1+/g, '$1');
  if (canonicalCache.size > 10000) canonicalCache.clear();
  canonicalCache.set(word, canonical);
  return canonical;
}

function wordSkeleton(word: string): string {
  const cached = skeletonCache.get(word);
  if (cached !== undefined) return cached;
  const skeleton = canonicalizeWord(word).replace(/[^bcdfghjklmnpqrstvwyz]/g, '');
  if (skeletonCache.size > 10000) skeletonCache.clear();
  skeletonCache.set(word, skeleton);
  return skeleton;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 3) return 4;
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  const current = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost,
      );
    }
    for (let j = 0; j <= b.length; j += 1) previous[j] = current[j];
  }
  return previous[b.length];
}

function wordsInOrder(haystack: string[], needles: string[]): boolean {
  let index = 0;
  for (const word of haystack) {
    if (word === needles[index]) {
      index += 1;
      if (index === needles.length) return true;
    }
  }
  return false;
}

function wordMatchScore(queryWord: string, candidate: string): number {
  if (queryWord === candidate) return 100;
  const canonicalQuery = canonicalizeWord(queryWord);
  const canonicalCandidate = canonicalizeWord(candidate);
  if (canonicalQuery === canonicalCandidate) return 90;
  const querySkeleton = wordSkeleton(queryWord);
  const candidateSkeleton = wordSkeleton(candidate);
  if (querySkeleton && querySkeleton === candidateSkeleton) return 80;

  const maxDistance = queryWord.length <= 4 ? 1 : queryWord.length <= 8 ? 2 : 3;
  if (Math.abs(canonicalQuery.length - canonicalCandidate.length) > maxDistance) return 0;
  const canonicalDistance = levenshtein(canonicalQuery, canonicalCandidate);
  if (canonicalDistance <= maxDistance) return 70;
  if (querySkeleton && candidateSkeleton) {
    const skeletonDistance = levenshtein(querySkeleton, candidateSkeleton);
    if (skeletonDistance <= (querySkeleton.length <= 8 ? 1 : 2)) return 60;
  }
  return 0;
}

function prepareVideo(video: Video): PreparedVideo {
  const cached = preparedCache.get(video.$id);
  if (cached) return cached;
  const title = normalizeText(video.title);
  const channel = normalizeText(video.channelName);
  const prepared: PreparedVideo = {
    title,
    titleCanonical: canonicalizeWord(title),
    titleWords: title.split(' ').filter(Boolean),
    channel,
    channelCanonical: canonicalizeWord(channel),
    channelWords: channel.split(' ').filter(Boolean),
    category: normalizeText(video.category ?? ''),
    description: normalizeText(video.description ?? ''),
  };
  if (preparedCache.size > 10000) preparedCache.clear();
  preparedCache.set(video.$id, prepared);
  return prepared;
}

function fieldScore(
  query: string,
  queryWords: string[],
  queryCanonical: string,
  field: string,
  fieldCanonical: string,
  fieldWords: string[],
  weight: number,
): number {
  if (!field) return 0;
  if (field.includes(query)) return 100 * weight;
  if (fieldCanonical.includes(queryCanonical)) return 90 * weight;

  let score = 0;
  const matched = new Set<string>();
  for (const queryWord of queryWords) {
    let best = 0;
    for (const candidate of fieldWords) {
      const match = wordMatchScore(queryWord, candidate);
      if (match > best) best = match;
      if (best === 100) break;
    }
    if (best > 0) {
      matched.add(queryWord);
      score += best;
    }
  }
  if (matched.size < queryWords.length) return 0;
  const average = score / queryWords.length;
  if (wordsInOrder(fieldWords, queryWords)) return Math.max(75, average) * weight;
  return Math.max(60, average) * weight;
}

export function searchCatalog(
  catalog: Video[],
  query: string,
  { sourceId, limit = MAX_RESULTS }: { sourceId?: string; limit?: number } = {},
): Video[] {
  const normalized = normalizeText(query);
  if (!normalized) return [];
  const queryWords = normalized
    .split(' ')
    .filter((word) => word.length >= 2 && !IGNORE_WORDS.has(word));
  if (queryWords.length === 0) return [];
  const queryCanonical = canonicalizeWord(normalized);

  const ranked: { video: Video; score: number }[] = [];
  for (const video of catalog) {
    if (sourceId && video.sourceId !== sourceId) continue;
    const prepared = prepareVideo(video);
    const score = Math.max(
      fieldScore(normalized, queryWords, queryCanonical, prepared.title, prepared.titleCanonical, prepared.titleWords, 1),
      fieldScore(normalized, queryWords, queryCanonical, prepared.channel, prepared.channelCanonical, prepared.channelWords, 0.6),
      fieldScore(normalized, queryWords, queryCanonical, prepared.category, canonicalizeWord(prepared.category), prepared.category.split(' ').filter(Boolean), 0.5),
      fieldScore(normalized, queryWords, queryCanonical, prepared.description, canonicalizeWord(prepared.description), prepared.description.split(' ').filter(Boolean), 0.3),
    );
    if (score >= MIN_SCORE) ranked.push({ video, score });
  }

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.video.uploadDate.localeCompare(a.video.uploadDate);
  });
  return ranked.slice(0, limit).map((entry) => entry.video);
}
