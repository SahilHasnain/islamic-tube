const API = 'https://www.googleapis.com/youtube/v3';
const apiKey = process.env.YOUTUBE_API_KEY;
const args = process.argv.slice(2);
const channelId = args[args.indexOf('--channel') + 1];
const playlistId = args[args.indexOf('--playlist') + 1];
const dryRun = args.includes('--dry-run');

if (!apiKey || (!channelId && !playlistId)) {
  console.error(
    'Usage: YOUTUBE_API_KEY=... npm run ingest -- --channel UC... [--dry-run]',
  );
  process.exit(1);
}

async function youtube(path, params) {
  const url = new URL(`${API}/${path}`);
  Object.entries({ ...params, key: apiKey }).forEach(([key, value]) =>
    url.searchParams.set(key, value),
  );
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
  return response.json();
}

async function pages(path, params) {
  const items = [];
  let pageToken;
  do {
    const result = await youtube(path, {
      ...params,
      maxResults: 50,
      ...(pageToken ? { pageToken } : {}),
    });
    items.push(...(result.items || []));
    pageToken = result.nextPageToken;
  } while (pageToken);
  return items;
}

function durationToSeconds(value = '') {
  const match = value.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

async function appwriteRequest(path, options = {}) {
  const endpoint = process.env.APPWRITE_ENDPOINT || process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT;
  const projectId = process.env.APPWRITE_PROJECT_ID || process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID;
  const apiKeyValue = process.env.APPWRITE_API_KEY;
  if (!endpoint || !projectId || !apiKeyValue) {
    throw new Error('Set APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, and APPWRITE_API_KEY to sync.');
  }
  const response = await fetch(`${endpoint.replace(/\/$/, '')}${path}`, {
    ...options,
    headers: {
      'X-Appwrite-Project': projectId,
      'X-Appwrite-Key': apiKeyValue,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!response.ok) throw new Error(`Appwrite ${response.status}: ${await response.text()}`);
  return response.json();
}

async function syncToAppwrite(source, videos) {
  const databaseId = process.env.APPWRITE_DATABASE_ID || process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID;
  const collectionId =
    process.env.APPWRITE_VIDEOS_COLLECTION_ID ||
    process.env.EXPO_PUBLIC_APPWRITE_VIDEOS_COLLECTION_ID ||
    'videos';
  if (!databaseId) throw new Error('Set APPWRITE_DATABASE_ID to sync.');
  let added = 0;
  let updated = 0;
  for (const video of videos) {
    const query = encodeURIComponent(`equal("youtubeId",["${video.youtubeId}"])`);
    const existing = await appwriteRequest(
      `/databases/${databaseId}/collections/${collectionId}/documents?queries[]=${query}&limit=1`,
    );
    const data = {
      ...video,
      channelId: channelId || source.id,
      channelName: source.snippet.title,
      sourceId: channelId || `playlist_${playlistId}`,
      sourceType: channelId ? 'channel' : 'playlist',
      lastSyncedAt: new Date().toISOString(),
    };
    if (existing.documents?.[0]) {
      await appwriteRequest(
        `/databases/${databaseId}/collections/${collectionId}/documents/${existing.documents[0].$id}`,
        { method: 'PATCH', body: JSON.stringify(data) },
      );
      updated++;
    } else {
      await appwriteRequest(
        `/databases/${databaseId}/collections/${collectionId}/documents`,
        {
          method: 'POST',
          body: JSON.stringify({ documentId: 'unique()', data }),
        },
      );
      added++;
    }
  }
  return { added, updated };
}

const source = channelId
  ? (await youtube('channels', { part: 'snippet,contentDetails', id: channelId })).items?.[0]
  : (await youtube('playlists', { part: 'snippet', id: playlistId })).items?.[0];
if (!source) throw new Error('YouTube source not found');

const uploadsPlaylistId = channelId
  ? source.contentDetails.relatedPlaylists.uploads
  : source.id;
const items = await pages('playlistItems', {
  part: 'snippet,contentDetails',
  playlistId: uploadsPlaylistId,
});
const ids = [...new Set(items.map((item) => item.contentDetails.videoId))];
const rawVideos = [];
for (let index = 0; index < ids.length; index += 50) {
  const result = await youtube('videos', {
    part: 'snippet,contentDetails,statistics',
    id: ids.slice(index, index + 50).join(','),
  });
  rawVideos.push(...(result.items || []));
}

const videos = rawVideos
  .map((video) => ({
    youtubeId: video.id,
    title: video.snippet.title,
    description: video.snippet.description || '',
    videoUrl: `https://www.youtube.com/watch?v=${video.id}`,
    embedUrl: `https://www.youtube.com/embed/${video.id}`,
    thumbnailUrl:
      video.snippet.thumbnails.maxres?.url ||
      video.snippet.thumbnails.high?.url ||
      video.snippet.thumbnails.default?.url ||
      '',
    duration: durationToSeconds(video.contentDetails.duration),
    uploadDate: video.snippet.publishedAt,
    views: Number(video.statistics?.viewCount || 0),
  }))
  .filter((video) => video.duration >= 60 && video.duration <= 3600);

if (dryRun || !process.env.APPWRITE_API_KEY) {
  console.log(JSON.stringify({ source: source.snippet.title, videos }, null, 2));
} else {
  const result = await syncToAppwrite(source, videos);
  console.log(
    JSON.stringify(
      { source: source.snippet.title, processed: videos.length, ...result },
      null,
      2,
    ),
  );
}
