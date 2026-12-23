const endpoint = (process.env.APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1').replace(/\/$/, '');
const projectId = process.env.APPWRITE_PROJECT_ID || '';
const apiKey = process.env.APPWRITE_API_KEY || '';
const databaseId = process.env.APPWRITE_DATABASE_ID || 'islamic-tube';
const dryRun = process.argv.includes('--dry-run');

// [type, key, options]
const sourceColumns = [
  ['string', 'sourceId', { size: 255, required: true }],
  ['string', 'type', { size: 32, required: true }],
  ['varchar', 'name', { size: 512, required: true }],
  ['string', 'channelId', { size: 255, required: false }],
  ['string', 'playlistId', { size: 255, required: false }],
  ['boolean', 'enabled', { required: false, default: true }],
  ['varchar', 'titleFilter', { size: 512, required: false }],
  ['integer', 'minDuration', { required: false }],
  ['integer', 'maxDuration', { required: false }],
  ['boolean', 'includeShorts', { required: false, default: true }],
  ['datetime', 'lastSyncedAt', { required: false }],
];

const videoColumns = [
  ['string', 'youtubeId', { size: 64, required: true }],
  ['varchar', 'title', { size: 1000, required: true }],
  ['text', 'description', { required: false }],
  ['url', 'videoUrl', { required: true }],
  ['url', 'embedUrl', { required: false }],
  ['url', 'thumbnailUrl', { required: true }],
  ['string', 'channelId', { size: 255, required: true }],
  ['varchar', 'channelName', { size: 512, required: true }],
  ['string', 'sourceId', { size: 255, required: true }],
  ['string', 'sourceType', { size: 32, required: true }],
  ['integer', 'duration', { required: true, min: 0 }],
  ['datetime', 'uploadDate', { required: true }],
  ['integer', 'views', { required: true, min: 0 }],
  ['string', 'category', { size: 255, required: false }],
  ['boolean', 'isLive', { required: false, default: false }],
  ['datetime', 'lastSyncedAt', { required: true }],
];

const indexDefinitions = {
  sources: [
    ['sourceId', 'key', ['sourceId']],
    ['enabled', 'key', ['enabled']],
  ],
  videos: [
    ['youtubeId', 'unique', ['youtubeId']],
    ['uploadDate', 'key', ['uploadDate']],
    ['views', 'key', ['views']],
    ['sourceId', 'key', ['sourceId']],
    ['channelId', 'key', ['channelId']],
    ['title_search', 'fulltext', ['title']],
  ],
};

const tableDefinitions = [
  ['sources', 'Video Sources', sourceColumns],
  ['videos', 'Videos', videoColumns],
];

async function request(path, options = {}) {
  const response = await fetch(`${endpoint}${path}`, {
    ...options,
    headers: {
      'X-Appwrite-Project': projectId,
      'X-Appwrite-Key': apiKey,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (response.status === 409) return { alreadyExists: true };
  if (!response.ok) {
    throw new Error(`${options.method || 'GET'} ${path} failed (${response.status}): ${await response.text()}`);
  }
  return response.status === 204 ? {} : response.json();
}

async function create(path, body) {
  if (dryRun) {
    console.log(`DRY-RUN POST ${path}`, JSON.stringify(body));
    return {};
  }
  return request(path, { method: 'POST', body: JSON.stringify(body) });
}

async function waitUntilAvailable(path) {
  if (dryRun) return;
  for (let attempt = 0; attempt < 40; attempt++) {
    const resource = await request(path);
    if (resource.status === 'available' || resource.status === undefined) return;
    if (resource.status === 'failed') {
      throw new Error(`${path} failed: ${resource.error || 'unknown error'}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Timed out waiting for ${path} to become available.`);
}

async function provisionTable(id, name, columns) {
  await create(`/tablesdb/${databaseId}/tables`, {
    tableId: id,
    name,
    permissions: ['read("any")'],
    rowSecurity: false,
    enabled: true,
  });

  for (const [type, key, options] of columns) {
    await create(`/tablesdb/${databaseId}/tables/${id}/columns/${type}`, {
      key,
      ...options,
    });
    await waitUntilAvailable(`/tablesdb/${databaseId}/tables/${id}/columns/${key}`);
  }

  for (const [key, type, columnKeys] of indexDefinitions[id]) {
    await create(`/tablesdb/${databaseId}/tables/${id}/indexes`, {
      key,
      type,
      columns: columnKeys,
    });
    await waitUntilAvailable(`/tablesdb/${databaseId}/tables/${id}/indexes/${key}`);
  }
}

if (!dryRun && (!projectId || !apiKey)) {
  console.error('Set APPWRITE_PROJECT_ID and APPWRITE_API_KEY, or use --dry-run.');
  process.exit(1);
}

await create('/tablesdb', {
  databaseId,
  name: 'Islamic Tube',
  enabled: true,
});

for (const [id, name, columns] of tableDefinitions) {
  await provisionTable(id, name, columns);
}

console.log(
  JSON.stringify(
    { success: true, databaseId, tables: ['sources', 'videos'], dryRun },
    null,
    2,
  ),
);
