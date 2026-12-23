import { Client, ID, Query, TablesDB } from 'node-appwrite';

const API = 'https://www.googleapis.com/youtube/v3';

function parseDuration(value = '') {
  const match = value.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

async function youtube(path, apiKey, params = {}) {
  const url = new URL(`${API}/${path}`);
  Object.entries({ ...params, key: apiKey }).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = await fetch(url);
  if (!response.ok) throw new Error(`YouTube API ${response.status}: ${await response.text()}`);
  return response.json();
}

async function allPages(path, apiKey, params) {
  const items = [];
  let pageToken;
  do {
    const result = await youtube(path, apiKey, { ...params, maxResults: 50, ...(pageToken ? { pageToken } : {}) });
    items.push(...(result.items || []));
    pageToken = result.nextPageToken;
  } while (pageToken);
  return items;
}

async function fetchChannel(source, apiKey) {
  const result = await youtube('channels', apiKey, {
    part: 'snippet,contentDetails',
    id: source.channelId || source.sourceId,
  });
  const channel = result.items?.[0];
  if (!channel) throw new Error(`Channel not found: ${source.channelId || source.sourceId}`);
  const items = await allPages('playlistItems', apiKey, {
    part: 'snippet,contentDetails',
    playlistId: channel.contentDetails.relatedPlaylists.uploads,
  });
  return { name: channel.snippet.title, items };
}

async function fetchPlaylist(source, apiKey) {
  const playlist = await youtube('playlists', apiKey, {
    part: 'snippet',
    id: source.playlistId || source.sourceId.replace(/^playlist_/, ''),
  });
  const item = playlist.items?.[0];
  if (!item) throw new Error(`Playlist not found: ${source.playlistId || source.sourceId}`);
  return {
    name: item.snippet.title,
    items: await allPages('playlistItems', apiKey, {
      part: 'snippet,contentDetails',
      playlistId: item.id,
    }),
  };
}

async function hydrateVideos(items, apiKey) {
  const ids = [...new Set(items.map((item) => item.contentDetails?.videoId).filter(Boolean))];
  const videos = [];
  for (let index = 0; index < ids.length; index += 50) {
    const batch = ids.slice(index, index + 50);
    const result = await youtube('videos', apiKey, {
      part: 'snippet,contentDetails,statistics',
      id: batch.join(','),
    });
    videos.push(...(result.items || []));
  }
  return videos.map((video) => ({
    youtubeId: video.id,
    title: video.snippet.title,
    description: video.snippet.description || '',
    videoUrl: `https://www.youtube.com/watch?v=${video.id}`,
    embedUrl: `https://www.youtube.com/embed/${video.id}`,
    thumbnailUrl:
      video.snippet.thumbnails.maxres?.url ||
      video.snippet.thumbnails.high?.url ||
      video.snippet.thumbnails.medium?.url ||
      video.snippet.thumbnails.default?.url ||
      '',
    duration: parseDuration(video.contentDetails.duration),
    uploadDate: video.snippet.publishedAt,
    views: Number(video.statistics?.viewCount || 0),
    isLive: video.snippet.liveBroadcastContent === 'live',
  }));
}

async function listAllSources(tablesDB, databaseId, tableId) {
  const rows = [];
  let offset = 0;
  while (true) {
    const result = await tablesDB.listRows({
      databaseId,
      tableId,
      queries: [
        Query.limit(100),
        Query.offset(offset),
        Query.equal('enabled', true),
      ],
    });
    rows.push(...result.rows);
    if (result.rows.length < 100) return rows;
    offset += 100;
  }
}

async function findExisting(tablesDB, databaseId, tableId, youtubeId) {
  const result = await tablesDB.listRows({
    databaseId,
    tableId,
    queries: [Query.limit(1), Query.equal('youtubeId', youtubeId)],
  });
  return result.rows[0];
}

export default async ({ res, log, error }) => {
  const required = [
    'APPWRITE_FUNCTION_PROJECT_ID',
    'APPWRITE_DATABASE_ID',
    'YOUTUBE_API_KEY',
  ];
  const missing = required.filter((name) => !process.env[name]);
  if (!process.env.APPWRITE_VIDEOS_TABLE_ID && !process.env.APPWRITE_VIDEOS_COLLECTION_ID) {
    missing.push('APPWRITE_VIDEOS_TABLE_ID');
  }
  if (!process.env.APPWRITE_SOURCES_TABLE_ID && !process.env.APPWRITE_SOURCES_COLLECTION_ID) {
    missing.push('APPWRITE_SOURCES_TABLE_ID');
  }
  const appwriteKey = process.env.APPWRITE_API_KEY || process.env.APPWRITE_FUNCTION_API_KEY;
  if (!appwriteKey) missing.push('APPWRITE_API_KEY');
  if (missing.length) return res.json({ success: false, error: `Missing: ${missing.join(', ')}` }, 500);

  const databaseId = process.env.APPWRITE_DATABASE_ID;
  const videosTableId =
    process.env.APPWRITE_VIDEOS_TABLE_ID || process.env.APPWRITE_VIDEOS_COLLECTION_ID;
  const sourcesTableId =
    process.env.APPWRITE_SOURCES_TABLE_ID || process.env.APPWRITE_SOURCES_COLLECTION_ID;
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1')
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    .setKey(appwriteKey);
  const tablesDB = new TablesDB(client);
  const sources = await listAllSources(tablesDB, databaseId, sourcesTableId);
  const summary = { sourcesProcessed: 0, totalAdded: 0, totalUpdated: 0, totalUnchanged: 0, totalFiltered: 0, totalErrors: 0 };
  const sourceResults = [];

  for (const source of sources) {
    const result = { sourceId: source.sourceId || source.$id, sourceName: source.name || source.channelName, added: 0, updated: 0, unchanged: 0, filtered: 0, errors: [] };
    try {
      const fetched = source.type === 'playlist'
        ? await fetchPlaylist(source, process.env.YOUTUBE_API_KEY)
        : await fetchChannel(source, process.env.YOUTUBE_API_KEY);
      const videos = await hydrateVideos(fetched.items, process.env.YOUTUBE_API_KEY);
      for (const video of videos) {
        if (video.duration < 60 || video.duration > 3600 ||
            (source.minDuration && video.duration < source.minDuration) ||
            (source.maxDuration && video.duration > source.maxDuration) ||
            (source.titleFilter && !new RegExp(source.titleFilter, 'i').test(video.title))) {
          result.filtered++;
          continue;
        }
        const data = {
          ...video,
          channelId: source.channelId || source.sourceId,
          channelName: fetched.name,
          sourceId: source.sourceId || source.$id,
          sourceType: source.type || 'channel',
          lastSyncedAt: new Date().toISOString(),
        };
        try {
          const existing = await findExisting(tablesDB, databaseId, videosTableId, video.youtubeId);
          if (existing) {
            await tablesDB.updateRow({
              databaseId,
              tableId: videosTableId,
              rowId: existing.$id,
              data,
            });
            result.updated++;
          } else {
            await tablesDB.createRow({
              databaseId,
              tableId: videosTableId,
              rowId: ID.unique(),
              data,
            });
            result.added++;
          }
        } catch (cause) {
          result.errors.push(`${video.youtubeId}: ${cause.message}`);
        }
      }
    } catch (cause) {
      result.errors.push(cause.message);
    }
    result.unchanged = Math.max(0, (result.added + result.updated) - result.errors.length);
    summary.sourcesProcessed++;
    summary.totalAdded += result.added;
    summary.totalUpdated += result.updated;
    summary.totalUnchanged += result.unchanged;
    summary.totalFiltered += result.filtered;
    summary.totalErrors += result.errors.length;
    sourceResults.push(result);
    log(`${result.sourceName}: ${result.added} added, ${result.updated} updated, ${result.filtered} filtered`);
  }
  return res.json({ success: true, overall: summary, sources: sourceResults });
};

