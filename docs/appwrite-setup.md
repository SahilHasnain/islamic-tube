# Appwrite Setup (TablesDB)

Islamic Tube uses Appwrite **TablesDB** (`tables`, `columns`, `indexes`, `rows`).
The legacy `collections`/`documents`/`attributes` endpoints are no longer used.

## Database

The schema can be provisioned idempotently from the repository:

```bash
npm run provision:appwrite -- --dry-run
set APPWRITE_ENDPOINT=https://cloud.appwrite.io/v1
set APPWRITE_PROJECT_ID=your-project-id
set APPWRITE_API_KEY=your-server-api-key
set APPWRITE_DATABASE_ID=islamic-tube
npm run provision:appwrite
```

The API key needs `databases.write`, `tables.write`, `columns.write`, and
`indexes.write` scopes. Re-running the command safely ignores resources that
already exist.

Create a database and two tables:

- `sources`
- `videos`

The app reads these tables anonymously, so give both tables read permission for
`any` (`read("any")`). Keep create/update/delete permissions restricted to the
Appwrite API key used by ingestion.

## `sources` Columns

| Column | Type | Required |
| --- | --- | --- |
| `sourceId` | string (255) | yes |
| `type` | string (32) | yes |
| `name` | varchar (512) | yes |
| `channelId` | string (255) | no |
| `playlistId` | string (255) | no |
| `enabled` | boolean | no (default `true`) |
| `titleFilter` | varchar (512) | no |
| `minDuration` | integer | no |
| `maxDuration` | integer | no |
| `includeShorts` | boolean | no (default `true`) |
| `lastSyncedAt` | datetime | no |

Indexes: `sourceId` (key), `enabled` (key).

## `videos` Columns

| Column | Type | Required |
| --- | --- | --- |
| `youtubeId` | string (64) | yes |
| `title` | varchar (1000) | yes |
| `description` | text | no |
| `videoUrl` | url | yes |
| `embedUrl` | url | no |
| `thumbnailUrl` | url | yes |
| `channelId` | string (255) | yes |
| `channelName` | varchar (512) | yes |
| `sourceId` | string (255) | yes |
| `sourceType` | string (32) | yes |
| `duration` | integer | yes |
| `uploadDate` | datetime | yes |
| `views` | integer | yes |
| `category` | string (255) | no |
| `isLive` | boolean | no (default `false`) |
| `lastSyncedAt` | datetime | yes |

Indexes: `youtubeId` (unique), `uploadDate` (key), `views` (key), `sourceId`
(key), `channelId` (key), and `title_search` (fulltext on `title`).

## Seed Sources

Add a channel or playlist with the idempotent script (it fetches the real name
from YouTube and upserts the `sources` row):

```bash
npm run add:channel
npm run add:channel -- --channel UCbtWwdqkrLjEe5Z-htQv0UQ
npm run add:channel -- --playlist PLxxxxxxxx --include-shorts
npm run add:channel -- --channel https://www.youtube.com/channel/UC... --title-filter "Ramadan" --min-duration 300 --ingest
```

Running `npm run add:channel` with no arguments in a terminal starts an
interactive wizard that asks for the type, ID or YouTube URL, display name,
Shorts inclusion, enabled state, filters, ingestion, and confirmation. Pass
`--interactive` (`-i`) to force the wizard even when flags are supplied.

Options: `--name`, `--include-shorts`, `--title-filter`, `--min-duration`,
`--max-duration`, `--disabled`, `--ingest`, `--dry-run`.

You can also add rows manually in the Appwrite Console:

```json
{
  "sourceId": "UCxxxxxxxx",
  "type": "channel",
  "name": "Islamic Channel",
  "channelId": "UCxxxxxxxx",
  "enabled": true,
  "includeShorts": false
}
```

```json
{
  "sourceId": "playlist_PLxxxxxxxx",
  "type": "playlist",
  "name": "Ramadan Bayans",
  "playlistId": "PLxxxxxxxx",
  "enabled": true,
  "includeShorts": false
}
```

## Function Deployment

The repository includes `appwrite.config.example.json`. Copy it to
`appwrite.config.json`, replace `<APPWRITE_PROJECT_ID>`, then install and
authenticate the Appwrite CLI:

```bash
npm install -g appwrite-cli
appwrite login
appwrite push functions
```

This creates or updates the function, uploads `functions/ingest-youtube`, and
uses the daily schedule in the config. Configure these function variables in
the Appwrite Console or CLI:

```text
APPWRITE_FUNCTION_PROJECT_ID
APPWRITE_ENDPOINT
APPWRITE_API_KEY
APPWRITE_DATABASE_ID
APPWRITE_VIDEOS_TABLE_ID
APPWRITE_SOURCES_TABLE_ID
YOUTUBE_API_KEY
```

`APPWRITE_VIDEOS_COLLECTION_ID` and `APPWRITE_SOURCES_COLLECTION_ID` are also
accepted as aliases for the table IDs. The function API key needs table read/write
permissions for the `sources` and `videos` tables. Do not commit function
secrets or a real `appwrite.config.json`.

The function uses the YouTube Data API v3 and keeps the YouTube API key out of
the Expo bundle.

## Mobile Configuration

Copy `.env.example` to `.env.local` and provide the public Appwrite values:

```text
EXPO_PUBLIC_APPWRITE_ENDPOINT
EXPO_PUBLIC_APPWRITE_PROJECT_ID
EXPO_PUBLIC_APPWRITE_DATABASE_ID
EXPO_PUBLIC_APPWRITE_VIDEOS_TABLE_ID
EXPO_PUBLIC_APPWRITE_SOURCES_TABLE_ID
```

`EXPO_PUBLIC_APPWRITE_VIDEOS_COLLECTION_ID` and
`EXPO_PUBLIC_APPWRITE_SOURCES_COLLECTION_ID` are also accepted as aliases.
Restart Expo after changing environment variables.

## Local Ingestion

```bash
npm run ingest
npm run ingest -- --channel https://www.youtube.com/channel/UC... --limit 20
npm run ingest -- --playlist PLxxxxxxxx --limit 10 --dry-run
```

`npm run ingest` with no arguments in a terminal starts an interactive wizard
that first lists enabled sources from the Appwrite `sources` table. Select a
configured channel or playlist, then enter the **number of documents to
ingest** (default `20`; enter `0` or `all` for every video). The wizard also
supports manual source entry. Pass
`--interactive` (`-i`) to force the wizard even when flags are supplied.

`--limit` (or `--count`) caps the number of videos fetched and upserted in
non-interactive mode; omit it to ingest all videos. With `APPWRITE_API_KEY`,
`APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, and `APPWRITE_DATABASE_ID` set, the
local script upserts rows into the `videos` table. Add `--dry-run` to inspect
normalized JSON without writing.

For automation, select a configured source directly:

```bash
npm run ingest -- --source UCbtWwdqkrLjEe5Z-htQv0UQ --limit 20
```

## Static Catalog Fallback

The app prefers Appwrite TablesDB. If Appwrite is unavailable, it downloads
the static catalog from GitHub through jsDelivr and performs pagination and
search locally. If the CDN is also unavailable, the last downloaded catalog
is read from device storage.

Generate the catalog after ingestion:

```bash
npm run export:static
git add static-exports/
git commit -m "Update static catalog"
git push
```

Configure the public URLs in `.env.local` or the deployment environment:

```text
EXPO_PUBLIC_STATIC_VIDEOS_URL=https://cdn.jsdelivr.net/gh/OWNER/islamic-tube@main/static-exports/videos-export.json
EXPO_PUBLIC_STATIC_SOURCES_URL=https://cdn.jsdelivr.net/gh/OWNER/islamic-tube@main/static-exports/sources-export.json
```

The app displays a `Limited Mode Active` banner while using the static
catalog. Static data is read-only and may not contain the latest videos or
view counts.
