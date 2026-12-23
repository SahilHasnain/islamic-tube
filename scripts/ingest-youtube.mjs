import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const API = 'https://www.googleapis.com/youtube/v3';
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const interactive =
  args.includes('--interactive') ||
  args.includes('-i') ||
  (!args.includes('--channel') && !args.includes('--playlist') && Boolean(input.isTTY));

function argValue(flag) {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

function parseId(raw, type) {
  const value = raw.trim();
  if (type === 'channel') {
    const match = value.match(/youtube\.com\/channel\/([^/?#]+)/i);
    return match ? match[1] : value;
  }
  const match = value.match(/[?&]list=([^&#]+)/i);
  if (match) return match[1];
  return value.replace(/^playlist_/, '');
}

function loadEnvFiles() {
  const shellEnv = { ...process.env };
  const loaded = {};
  for (const file of ['.env', '.env.local']) {
    const filePath = path.join(process.cwd(), file);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^([^#=\s][^=]*)=(.*)$/);
      if (match) loaded[match[1]] = match[2].trim();
    }
  }
  Object.assign(process.env, loaded, shellEnv);
}

loadEnvFiles();

const apiKey = process.env.YOUTUBE_API_KEY;

async function youtube(pathName, params) {
  const url = new URL(`${API}/${pathName}`);
  Object.entries({ ...params, key: apiKey }).forEach(([key, value]) => {
    if (value !== undefined) url.searchParams.set(key, value);
  });
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
  return response.json();
}

async function pages(pathName, params, maxItems = 0) {
  const items = [];
  let pageToken;
  do {
    const remaining = maxItems > 0 ? maxItems - items.length : undefined;
    if (remaining === 0) break;
    const result = await youtube(pathName, {
      ...params,
      maxResults: remaining ? Math.min(50, remaining) : 50,
      ...(pageToken ? { pageToken } : {}),
    });
    items.push(...(result.items || []));
    pageToken = result.nextPageToken;
  } while (pageToken && (maxItems === 0 || items.length < maxItems));
  return maxItems > 0 ? items.slice(0, maxItems) : items;
}

function durationToSeconds(value = '') {
  const match = value.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

async function appwriteRequest(pathName, options = {}) {
  const endpoint = process.env.APPWRITE_ENDPOINT || process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT;
  const projectId = process.env.APPWRITE_PROJECT_ID || process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID;
  const apiKeyValue = process.env.APPWRITE_API_KEY;
  if (!endpoint || !projectId || !apiKeyValue) {
    throw new Error('Set APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, and APPWRITE_API_KEY to sync.');
  }
  const response = await fetch(`${endpoint.replace(/\/$/, '')}${pathName}`, {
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

async function listConfiguredSources() {
  const databaseId = process.env.APPWRITE_DATABASE_ID || process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID;
  const tableId =
    process.env.APPWRITE_SOURCES_TABLE_ID ||
    process.env.APPWRITE_SOURCES_COLLECTION_ID ||
    process.env.EXPO_PUBLIC_APPWRITE_SOURCES_TABLE_ID ||
    process.env.EXPO_PUBLIC_APPWRITE_SOURCES_COLLECTION_ID ||
    'sources';
  if (!databaseId) throw new Error('Set APPWRITE_DATABASE_ID to select a source from Appwrite.');
  const query = encodeURIComponent(JSON.stringify({ method: 'limit', values: [100] }));
  const result = await appwriteRequest(
    `/tablesdb/${databaseId}/tables/${tableId}/rows?queries[]=${query}`,
  );
  return (result.rows || []).filter((source) => source.enabled !== false);
}

async function syncToAppwrite(source, videos, channelId, playlistId) {
  const databaseId = process.env.APPWRITE_DATABASE_ID || process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID;
  const tableId =
    process.env.APPWRITE_VIDEOS_TABLE_ID ||
    process.env.APPWRITE_VIDEOS_COLLECTION_ID ||
    process.env.EXPO_PUBLIC_APPWRITE_VIDEOS_TABLE_ID ||
    process.env.EXPO_PUBLIC_APPWRITE_VIDEOS_COLLECTION_ID ||
    'videos';
  if (!databaseId) throw new Error('Set APPWRITE_DATABASE_ID to sync.');
  let added = 0;
  let updated = 0;
  for (const video of videos) {
    const query = encodeURIComponent(
      JSON.stringify({ method: 'equal', attribute: 'youtubeId', values: [video.youtubeId] }),
    );
    const existing = await appwriteRequest(
      `/tablesdb/${databaseId}/tables/${tableId}/rows?queries[]=${query}&limit=1`,
    );
    const data = {
      ...video,
      channelId: channelId || source.id,
      channelName: source.snippet.title,
      sourceId: channelId || `playlist_${playlistId}`,
      sourceType: channelId ? 'channel' : 'playlist',
      lastSyncedAt: new Date().toISOString(),
    };
    if (existing.rows?.[0]) {
      await appwriteRequest(
        `/tablesdb/${databaseId}/tables/${tableId}/rows/${existing.rows[0].$id}`,
        { method: 'PATCH', body: JSON.stringify(data) },
      );
      updated++;
    } else {
      await appwriteRequest(
        `/tablesdb/${databaseId}/tables/${tableId}/rows`,
        { method: 'POST', body: JSON.stringify({ rowId: 'unique()', data }) },
      );
      added++;
    }
  }
  return { added, updated };
}

async function ask(rl, label, defaultValue = '') {
  const suffix = defaultValue ? ` [${defaultValue}]` : '';
  const answer = (await rl.question(`${label}${suffix}: `)).trim();
  return answer || defaultValue;
}

async function confirm(rl, label, defaultValue = true) {
  const hint = defaultValue ? 'Y/n' : 'y/N';
  const answer = (await rl.question(`${label} (${hint}): `)).trim().toLowerCase();
  if (!answer) return defaultValue;
  return answer === 'y' || answer === 'yes';
}

function parseLimit(raw) {
  if (raw === '' || raw.toLowerCase() === 'all') return 0;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error('Document count must be a positive whole number, 0, or "all".');
  }
  return value;
}

let rl;
try {
  if (interactive) {
    rl = readline.createInterface({ input, output });
  }

  if (
    !interactive &&
    !args.includes('--channel') &&
    !args.includes('--playlist') &&
    !args.includes('--source')
  ) {
    console.error(
    'Usage: npm run ingest -- [--source SOURCE_ID] | --channel UC... | --playlist PL... [--limit 20] [--dry-run]',
    );
    console.error('Or run `npm run ingest` in a terminal for interactive mode.');
    process.exit(1);
  }
  if (args.includes('--channel') && args.includes('--playlist')) {
    console.error('Use either --channel or --playlist, not both.');
    process.exit(1);
  }
  if (!apiKey) {
    console.error('Set YOUTUBE_API_KEY in .env.local.');
    process.exit(1);
  }

  let type = args.includes('--channel') ? 'channel' : args.includes('--playlist') ? 'playlist' : '';
  let id = type ? parseId(argValue(`--${type}`) || '', type) : '';
  let limit = parseLimit(argValue('--limit') ?? argValue('--count') ?? '0');
  let previewOnly = dryRun;
  let selectedSource;

  if (!type && argValue('--source')) {
    selectedSource = (await listConfiguredSources()).find(
      (source) =>
        source.$id === argValue('--source') || source.sourceId === argValue('--source'),
    );
    if (!selectedSource) throw new Error(`Configured source not found: ${argValue('--source')}`);
    type = selectedSource.type;
    id = type === 'channel'
      ? selectedSource.channelId || selectedSource.sourceId
      : selectedSource.playlistId || selectedSource.sourceId.replace(/^playlist_/, '');
  }

  if (interactive && !type) {
    const sources = await listConfiguredSources();
    if (sources.length > 0) {
      console.log('\nConfigured sources:');
      sources.forEach((source, index) => {
        const identifier = source.channelId || source.playlistId || source.sourceId;
        console.log(`  ${index + 1}. ${source.name} (${source.type}: ${identifier})`);
      });
      const choice = await ask(rl, 'Select a source number, or enter m for manual source', '1');
      const selectedIndex = Number(choice) - 1;
      if (choice.toLowerCase() !== 'm' && Number.isInteger(selectedIndex) && sources[selectedIndex]) {
        selectedSource = sources[selectedIndex];
        type = selectedSource.type;
        id = type === 'channel'
          ? selectedSource.channelId || selectedSource.sourceId
          : selectedSource.playlistId || selectedSource.sourceId.replace(/^playlist_/, '');
      }
    }
    if (!type) {
      const choice = await ask(rl, 'Ingest from a (1) channel or (2) playlist?', '1');
      type = choice === '2' ? 'playlist' : 'channel';
    }
  }
  if (interactive && !id) {
    const raw = await ask(
      rl,
      type === 'channel' ? 'Channel ID or YouTube URL' : 'Playlist ID or YouTube URL',
    );
    if (!raw) throw new Error('No ID provided.');
    id = parseId(raw, type);
  }
  if (interactive && argValue('--limit') === undefined && argValue('--count') === undefined) {
    limit = parseLimit(await ask(rl, 'Number of documents to ingest (0 or "all" for all)', '20'));
  }
  if (interactive && !dryRun) {
    previewOnly = await confirm(rl, 'Dry run (preview only, do not save)', false);
  }

  const channelId = type === 'channel' ? id : undefined;
  const playlistId = type === 'playlist' ? id : undefined;

  const source = channelId
    ? (await youtube('channels', { part: 'snippet,contentDetails', id: channelId })).items?.[0]
    : (await youtube('playlists', { part: 'snippet', id: playlistId })).items?.[0];
  if (!source) throw new Error('YouTube source not found');

  const uploadsPlaylistId = channelId
    ? source.contentDetails.relatedPlaylists.uploads
    : source.id;
  const itemLimit = limit > 0 ? limit * 2 : 0;
  const items = await pages('playlistItems', {
    part: 'snippet,contentDetails',
    playlistId: uploadsPlaylistId,
  }, itemLimit);
  const ids = [...new Set(items.map((item) => item.contentDetails?.videoId).filter(Boolean))]
    .slice(0, limit > 0 ? limit : undefined);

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
    .filter((video) => {
      const minimumDuration = selectedSource?.includeShorts
        ? Number(selectedSource.minDuration || 0)
        : Math.max(60, Number(selectedSource?.minDuration || 0));
      const maximumDuration = Number(selectedSource?.maxDuration || 3600);
      const matchesTitle = selectedSource?.titleFilter
        ? new RegExp(selectedSource.titleFilter, 'i').test(video.title)
        : true;
      return (
        video.duration >= minimumDuration &&
        video.duration <= maximumDuration &&
        matchesTitle
      );
    })
    .slice(0, limit > 0 ? limit : undefined);

  if (previewOnly || !process.env.APPWRITE_API_KEY) {
    console.log(JSON.stringify({ source: source.snippet.title, requested: limit, videos }, null, 2));
  } else {
    const result = await syncToAppwrite(source, videos, channelId, playlistId);
    console.log(
      JSON.stringify(
        { source: source.snippet.title, requested: limit, processed: videos.length, ...result },
        null,
        2,
      ),
    );
  }
} finally {
  rl?.close();
}
