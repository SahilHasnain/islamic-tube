import fs from 'node:fs/promises';
import path from 'node:path';

async function loadEnv() {
  const values = {};
  for (const file of ['.env', '.env.local']) {
    try {
      const content = (await fs.readFile(path.join(process.cwd(), file), 'utf8'))
        .replace(/^\uFEFF/, '');
      for (const line of content.split(/\r?\n/)) {
        const match = line.match(/^([^#=\s][^=]*)=(.*)$/);
        if (match) values[match[1]] = match[2].trim();
      }
    } catch {
      // Optional environment files.
    }
  }
  Object.assign(values, process.env);
  return values;
}

const env = await loadEnv();
const endpoint = (env.APPWRITE_ENDPOINT || '').replace(/\/$/, '');
const projectId = env.APPWRITE_PROJECT_ID || '';
const databaseId = env.APPWRITE_DATABASE_ID || '';
const apiKey = env.APPWRITE_API_KEY || '';
const outputDir = path.join(process.cwd(), 'static-exports');

if (!endpoint || !projectId || !databaseId || !apiKey) {
  throw new Error(
    'Set APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_DATABASE_ID, and APPWRITE_API_KEY.',
  );
}

function query(method, values, attribute) {
  return JSON.stringify({
    method,
    ...(attribute ? { attribute } : {}),
    ...(values ? { values } : {}),
  });
}

async function listRows(tableId) {
  const rows = [];
  let offset = 0;
  while (true) {
    const url = new URL(
      `${endpoint}/tablesdb/${encodeURIComponent(databaseId)}/tables/${encodeURIComponent(tableId)}/rows`,
    );
    url.searchParams.append('queries[]', query('limit', [100]));
    url.searchParams.append('queries[]', query('offset', [offset]));
    const response = await fetch(url, {
      headers: {
        'X-Appwrite-Project': projectId,
        'X-Appwrite-Key': apiKey,
      },
    });
    if (!response.ok) {
      throw new Error(`Appwrite ${response.status}: ${await response.text()}`);
    }
    const result = await response.json();
    rows.push(...(result.rows || []));
    if (result.rows?.length < 100) return rows;
    offset += 100;
  }
}

function exportDocument(data, source) {
  return {
    metadata: {
      exportedAt: new Date().toISOString(),
      totalItems: data.length,
      version: '1.0',
      source,
      note: 'Static fallback catalog; data may be outdated.',
    },
    data,
  };
}

await fs.mkdir(outputDir, { recursive: true });
const videos = await listRows('videos');
const sources = await listRows('sources');

await fs.writeFile(
  path.join(outputDir, 'videos-export.json'),
  `${JSON.stringify(exportDocument(videos, 'Appwrite TablesDB'), null, 2)}\n`,
);
await fs.writeFile(
  path.join(outputDir, 'sources-export.json'),
  `${JSON.stringify(exportDocument(sources, 'Appwrite TablesDB'), null, 2)}\n`,
);

console.log(`Exported ${videos.length} videos and ${sources.length} sources.`);
console.log(`Output: ${outputDir}`);
