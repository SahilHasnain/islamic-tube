import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { stdin as input, stdout as output } from 'node:process';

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

const youtubeApiKey = process.env.YOUTUBE_API_KEY;

async function youtube(pathName, params) {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${pathName}`);
  Object.entries({ ...params, key: youtubeApiKey }).forEach(([key, value]) => {
    if (value !== undefined) url.searchParams.set(key, value);
  });
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`YouTube API ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

async function fetchSourceName(type, id) {
  const result = type === 'channel'
    ? await youtube('channels', { part: 'snippet', id })
    : await youtube('playlists', { part: 'snippet', id });
  const item = result.items?.[0];
  if (!item) {
    throw new Error(`YouTube ${type} not found: ${id}`);
  }
  return item.snippet.title;
}

function appwriteConfig() {
  const endpoint =
    process.env.APPWRITE_ENDPOINT || process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT || '';
  const projectId =
    process.env.APPWRITE_PROJECT_ID || process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID || '';
  const databaseId =
    process.env.APPWRITE_DATABASE_ID || process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID || '';
  const tableId =
    process.env.APPWRITE_SOURCES_TABLE_ID ||
    process.env.APPWRITE_SOURCES_COLLECTION_ID ||
    process.env.EXPO_PUBLIC_APPWRITE_SOURCES_TABLE_ID ||
    process.env.EXPO_PUBLIC_APPWRITE_SOURCES_COLLECTION_ID ||
    'sources';
  const apiKey = process.env.APPWRITE_API_KEY || '';

  if (!endpoint || !projectId || !databaseId || !apiKey) {
    throw new Error(
      'Set APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_DATABASE_ID, and APPWRITE_API_KEY in .env.local.',
    );
  }
  return { endpoint: endpoint.replace(/\/$/, ''), projectId, databaseId, tableId, apiKey };
}

async function appwriteRequest(config, pathName, options = {}) {
  const response = await fetch(`${config.endpoint}${pathName}`, {
    ...options,
    headers: {
      'X-Appwrite-Project': config.projectId,
      'X-Appwrite-Key': config.apiKey,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!response.ok) {
    throw new Error(`Appwrite ${response.status}: ${await response.text()}`);
  }
  return response.status === 204 ? {} : response.json();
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

function buildSource(type, id, options) {
  const source = {
    sourceId: type === 'channel' ? id : `playlist_${id}`,
    type,
    name: options.name,
    enabled: options.enabled,
    includeShorts: options.includeShorts,
  };
  if (type === 'channel') source.channelId = id;
  if (type === 'playlist') source.playlistId = id;
  if (options.titleFilter) source.titleFilter = options.titleFilter;
  if (options.minDuration !== '') source.minDuration = Number(options.minDuration);
  if (options.maxDuration !== '') source.maxDuration = Number(options.maxDuration);
  return source;
}

let rl;
try {
  if (interactive) {
    rl = readline.createInterface({ input, output });
  }

  if (!interactive && !args.includes('--channel') && !args.includes('--playlist')) {
    console.error(
      'Usage: npm run add:channel -- --channel UC... | --playlist PL... [--name "..."] [--include-shorts] [--title-filter "regex"] [--min-duration 60] [--max-duration 3600] [--disabled] [--ingest] [--dry-run]',
    );
    console.error('Or run `npm run add:channel` in a terminal for interactive mode.');
    process.exit(1);
  }
  if (args.includes('--channel') && args.includes('--playlist')) {
    console.error('Use either --channel or --playlist, not both.');
    process.exit(1);
  }

  let type = args.includes('--channel') ? 'channel' : args.includes('--playlist') ? 'playlist' : '';
  let id = type ? parseId(argValue(`--${type}`) || '', type) : '';

  if (interactive && !type) {
    const choice = await ask(rl, 'Add a (1) channel or (2) playlist?', '1');
    type = choice === '2' ? 'playlist' : 'channel';
  }
  if (interactive && !id) {
    const raw = await ask(
      rl,
      type === 'channel' ? 'Channel ID or YouTube URL' : 'Playlist ID or YouTube URL',
    );
    if (!raw) throw new Error('No ID provided.');
    id = parseId(raw, type);
  }

  if (!youtubeApiKey && !argValue('--name') && !interactive) {
    console.error('Set YOUTUBE_API_KEY in .env.local or pass --name "..." to skip the YouTube lookup.');
    process.exit(1);
  }

  let fetchedName = '';
  if (youtubeApiKey) {
    try {
      fetchedName = await fetchSourceName(type, id);
    } catch (cause) {
      if (!interactive) throw cause;
      console.warn(`Could not fetch name from YouTube: ${cause.message}`);
    }
  }

  const options = {
    name: argValue('--name') || fetchedName,
    enabled: !args.includes('--disabled'),
    includeShorts: args.includes('--include-shorts'),
    titleFilter: argValue('--title-filter') || '',
    minDuration: argValue('--min-duration') || '',
    maxDuration: argValue('--max-duration') || '',
    ingest: args.includes('--ingest'),
  };

  if (interactive) {
    console.log(`\nAdding ${type}: ${id}`);
    options.name = await ask(rl, 'Display name', options.name);
    if (!options.name) throw new Error('Display name is required.');
    options.includeShorts = await confirm(rl, 'Include Shorts', options.includeShorts);
    options.enabled = await confirm(rl, 'Enabled', options.enabled);
    options.titleFilter = await ask(rl, 'Title filter regex (optional)', options.titleFilter);
    options.minDuration = await ask(rl, 'Min duration in seconds (optional)', options.minDuration);
    options.maxDuration = await ask(rl, 'Max duration in seconds (optional)', options.maxDuration);
    if (!dryRun) {
      options.ingest = await confirm(rl, 'Run ingestion now', options.ingest);
    }
  } else if (!options.name) {
    throw new Error('Display name is required.');
  }

  if (options.minDuration !== '' && !Number.isFinite(Number(options.minDuration))) {
    throw new Error('Min duration must be a number.');
  }
  if (options.maxDuration !== '' && !Number.isFinite(Number(options.maxDuration))) {
    throw new Error('Max duration must be a number.');
  }

  const source = buildSource(type, id, options);

  if (dryRun) {
    console.log(JSON.stringify({ action: 'dry-run', source }, null, 2));
  } else {
    if (interactive) {
      console.log('\nSource to save:');
      console.log(JSON.stringify(source, null, 2));
      if (!(await confirm(rl, 'Save this source', true))) {
        console.log('Cancelled.');
        process.exit(0);
      }
    }

    const config = appwriteConfig();
    const rowsPath = `/tablesdb/${config.databaseId}/tables/${config.tableId}/rows`;
    const query = encodeURIComponent(
      JSON.stringify({ method: 'equal', attribute: 'sourceId', values: [source.sourceId] }),
    );
    const existing = await appwriteRequest(config, `${rowsPath}?queries[]=${query}&limit=1`);
    const row = existing.rows?.[0];

    let action;
    if (row) {
      await appwriteRequest(config, `${rowsPath}/${row.$id}`, {
        method: 'PATCH',
        body: JSON.stringify(source),
      });
      action = 'updated';
    } else {
      await appwriteRequest(config, rowsPath, {
        method: 'POST',
        body: JSON.stringify({ rowId: 'unique()', data: source }),
      });
      action = 'created';
    }
    console.log(JSON.stringify({ action, source }, null, 2));
  }

  if (options.ingest && !dryRun) {
    const ingestArgs = type === 'channel' ? ['--channel', id] : ['--playlist', id];
    const result = spawnSync(
      process.execPath,
      [path.join(process.cwd(), 'scripts', 'ingest-youtube.mjs'), ...ingestArgs],
      { stdio: 'inherit', env: process.env },
    );
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
} finally {
  rl?.close();
}
