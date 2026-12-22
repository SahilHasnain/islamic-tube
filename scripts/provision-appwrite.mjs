const endpoint = (process.env.APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1').replace(/\/$/, '');
const projectId = process.env.APPWRITE_PROJECT_ID || '';
const apiKey = process.env.APPWRITE_API_KEY || '';
const databaseId = process.env.APPWRITE_DATABASE_ID || 'islamic-tube';
const dryRun = process.argv.includes('--dry-run');

const sourceAttributes = [
  ['string', 'sourceId', { size: 255, required: true }],
  ['string', 'type', { size: 32, required: true }],
  ['string', 'name', { size: 512, required: true }],
  ['string', 'channelId', { size: 255, required: false }],
  ['string', 'playlistId', { size: 255, required: false }],
  ['boolean', 'enabled', { required: true, default: true }],
  ['string', 'titleFilter', { size: 512, required: false }],
  ['integer', 'minDuration', { required: false }],
  ['integer', 'maxDuration', { required: false }],
  ['boolean', 'includeShorts', { required: true, default: false }],
  ['datetime', 'lastSyncedAt', { required: false }],
];

const videoAttributes = [
  ['string', 'youtubeId', { size: 64, required: true }],
  ['string', 'title', { size: 1000, required: true }],
  ['string', 'description', { size: 20000, required: false }],
  ['url', 'videoUrl', { required: true }],
  ['url', 'embedUrl', { required: false }],
  ['url', 'thumbnailUrl', { required: true }],
  ['string', 'channelId', { size: 255, required: true }],
  ['string', 'channelName', { size: 512, required: true }],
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

async function provisionCollection(id, name, attributes) {
  await create(`/databases/${databaseId}/collections`, {
    collectionId: id,
    name,
    permissions: ['read("any")'],
    documentSecurity: false,
    enabled: true,
  });
  for (const [type, key, options] of attributes) {
    const body = { key, required: options.required, ...options };
    delete body.size;
    if (type === 'string') body.size = options.size;
    await create(`/databases/${databaseId}/collections/${id}/attributes/${type}`, body);
  }
  for (const [key, type, attributesForIndex] of indexDefinitions[id]) {
    await create(`/databases/${databaseId}/collections/${id}/indexes`, {
      key,
      type,
      attributes: attributesForIndex,
    });
  }
}

if (!dryRun && (!projectId || !apiKey)) {
  console.error('Set APPWRITE_PROJECT_ID and APPWRITE_API_KEY, or use --dry-run.');
  process.exit(1);
}

await create('/databases', {
  databaseId,
  name: 'Islamic Tube',
  enabled: true,
});
await provisionCollection('sources', 'Video Sources', sourceAttributes);
await provisionCollection('videos', 'Videos', videoAttributes);
console.log(JSON.stringify({ success: true, databaseId, collections: ['sources', 'videos'], dryRun }, null, 2));
