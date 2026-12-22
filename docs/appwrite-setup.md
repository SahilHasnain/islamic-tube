# Appwrite Setup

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

The API key needs database, collection, attribute, and index management
permissions. Re-running the command safely ignores resources that already
exist.

Create a database and two document collections:

- `sources`
- `videos`

The mobile app reads these collections anonymously, so give both collections
read permission for `any`. Keep create/update/delete permissions restricted to
the Appwrite API key used by the ingestion function.

## `sources` Attributes

| Attribute | Type | Required |
| --- | --- | --- |
| `sourceId` | string | yes |
| `type` | enum (`channel`, `playlist`) or string | yes |
| `name` | string | yes |
| `channelId` | string | no |
| `playlistId` | string | no |
| `enabled` | boolean | yes |
| `titleFilter` | string | no |
| `minDuration` | integer | no |
| `maxDuration` | integer | no |
| `includeShorts` | boolean | yes |
| `lastSyncedAt` | datetime/string | no |

Create indexes on `sourceId` and `enabled`.

## `videos` Attributes

| Attribute | Type | Required |
| --- | --- | --- |
| `youtubeId` | string | yes |
| `title` | string | yes |
| `description` | string | no |
| `videoUrl` | URL/string | yes |
| `embedUrl` | URL/string | no |
| `thumbnailUrl` | URL/string | yes |
| `channelId` | string | yes |
| `channelName` | string | yes |
| `sourceId` | string | yes |
| `sourceType` | string | yes |
| `duration` | integer | yes |
| `uploadDate` | datetime/string | yes |
| `views` | integer | yes |
| `category` | string | no |
| `isLive` | boolean | no |
| `lastSyncedAt` | datetime/string | yes |

Create indexes on `youtubeId` (unique), `uploadDate`, `views`, `sourceId`,
`channelId`, and a full-text index on `title`.

## Seed Sources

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
APPWRITE_VIDEOS_COLLECTION_ID
APPWRITE_SOURCES_COLLECTION_ID
YOUTUBE_API_KEY
```

The function API key should have database read/write permissions for the
`sources` and `videos` collections. Do not commit function secrets or a real
`appwrite.config.json`.

The function uses the YouTube Data API v3 and keeps the YouTube API key out of
the Expo bundle.

## Mobile Configuration

Copy `.env.example` to `.env.local` and provide the public Appwrite values:

```text
EXPO_PUBLIC_APPWRITE_ENDPOINT
EXPO_PUBLIC_APPWRITE_PROJECT_ID
EXPO_PUBLIC_APPWRITE_DATABASE_ID
EXPO_PUBLIC_APPWRITE_VIDEOS_COLLECTION_ID
EXPO_PUBLIC_APPWRITE_SOURCES_COLLECTION_ID
```

Restart Expo after changing environment variables.

## Local Ingestion

```bash
set YOUTUBE_API_KEY=your-key
npm run ingest -- --channel UCxxxxxxxx
npm run ingest -- --playlist PLxxxxxxxx
```

With `APPWRITE_API_KEY`, `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, and
`APPWRITE_DATABASE_ID` set, the local script also upserts into the `videos`
collection. Add `--dry-run` to inspect normalized JSON without writing.
