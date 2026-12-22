# Islamic Tube MVP Plan

## 1. MVP Goal

Build a YouTube-inspired Expo app for Islamic videos:

- Videos are ingested from configured YouTube channels and playlists.
- Video metadata is stored in Appwrite.
- YouTube videos are played through an embedded player.
- The app includes Home, Search, Video, and History screens.
- The visual language follows the Naat Collection reference app.

The target repository is currently an Expo Router starter using Expo SDK 57.

## 2. MVP Screens

### Home

- Header with app logo/title.
- Search button/input.
- Optional category/source chips.
- Full-width thumbnail cards.
- Video title, channel name, view count, relative upload date, and duration.
- Pull-to-refresh.
- Paginated loading.
- Loading, empty, error, and offline states.

### Video

- 16:9 embedded YouTube player.
- Autoplay when opened.
- Video title and source/channel name.
- View count and upload date.
- Description, if available.
- Related videos.
- Share button.
- Add to history when playback starts.
- Back navigation and fullscreen support where available.

### History

- Locally stored watch history.
- Newest watched videos first.
- Compact row-card layout matching the reference app.
- Grouping by Today, Yesterday, This Week, This Month, and Older.
- Remove an individual item.
- Clear all history.
- Tap an item to replay it.

### Search

- Search the Appwrite video collection.
- Debounced input.
- Search by title and channel name.
- Locally stored search history.
- Reuse the Home video-card layout.

### Navigation

Bottom tabs:

1. Home
2. Search
3. History

The Video screen should be a stack route outside the tabs.

## 3. Visual Design

Use the reference repo's YouTube-inspired design system.

### Colors

Dark mode:

- Main background: `#0f0f0f`
- Secondary surface: `#1f1f1f`
- Card/elevated surface: `#272727`
- Primary text: soft white
- Secondary text: `#aaaaaa`
- Active navigation accent: amber `#F59E0B`
- Primary action accent: blue `#2563eb`

Light mode:

- Background: `#f7f7f8`
- Cards: white
- Secondary surface: `#f0f0f2`
- Text: neutral dark colors

### Components

- YouTube-style full-width thumbnail card.
- Duration overlay badge.
- Kebab/action menu.
- Compact history row.
- Skeleton loading cards.
- Animated press feedback.
- Responsive web layout with constrained content width.
- Dark/light theme support.

The reference repo's `NaatCard`, `HistoryCard`, theme constants, header, and tab bar are design references. Islamic Tube should use simpler video-specific components instead of audio/download functionality.

## 4. Appwrite Data Model

### `sources` Collection

Stores ingestion configuration.

```ts
{
  sourceId: string,          // YouTube channel ID or generated playlist ID
  type: "channel" | "playlist",
  name: string,
  channelId?: string,
  playlistId?: string,
  enabled: boolean,
  titleFilter?: string,
  minDuration?: number,
  maxDuration?: number,
  includeShorts: boolean,
  lastSyncedAt?: string
}
```

Example channel source:

```ts
{
  sourceId: "UCxxxxxxxx",
  type: "channel",
  name: "Islamic Channel",
  channelId: "UCxxxxxxxx",
  enabled: true,
  includeShorts: false
}
```

Example playlist source:

```ts
{
  sourceId: "playlist_PLxxxxxxxx",
  type: "playlist",
  name: "Ramadan Bayans",
  playlistId: "PLxxxxxxxx",
  enabled: true,
  includeShorts: false
}
```

### `videos` Collection

```ts
{
  youtubeId: string,
  title: string,
  description?: string,
  videoUrl: string,
  embedUrl: string,
  thumbnailUrl: string,
  channelId: string,
  channelName: string,
  sourceId: string,
  sourceType: "channel" | "playlist",
  duration: number,
  uploadDate: string,
  views: number,
  category?: string,
  isLive?: boolean,
  lastSyncedAt: string
}
```

Recommended indexes:

- Unique `youtubeId`.
- `uploadDate`.
- `views`.
- `channelId`.
- `sourceId`.
- Full-text indexes for title/channel search, if supported.

## 5. Ingestion Architecture

Reuse the approach from:

```text
D:\Projects\naat-collection\functions\ingest-playlists
```

Create:

```text
functions/ingest-youtube
```

The Appwrite Function should:

1. Load enabled source documents from Appwrite.
2. For channel sources, fetch channel metadata, resolve the uploads playlist, and fetch paginated playlist items.
3. For playlist sources, fetch playlist metadata and paginated playlist items.
4. Fetch video details in batches of 50.
5. Parse ISO 8601 durations.
6. Optionally exclude Shorts.
7. Apply duration and title filters.
8. Upsert records by `youtubeId`.
9. Update view counts and metadata.
10. Return a per-source ingestion summary.

Required environment variables:

```text
APPWRITE_FUNCTION_PROJECT_ID
APPWRITE_API_KEY
APPWRITE_DATABASE_ID
APPWRITE_VIDEOS_COLLECTION_ID
APPWRITE_SOURCES_COLLECTION_ID
YOUTUBE_API_KEY
APPWRITE_ENDPOINT
```

Example result:

```json
{
  "success": true,
  "overall": {
    "sourcesProcessed": 4,
    "totalAdded": 120,
    "totalUpdated": 36,
    "totalUnchanged": 800,
    "totalFiltered": 20,
    "totalErrors": 0
  }
}
```

For the MVP, run ingestion once or twice daily through an Appwrite schedule and support manual invocation for initial imports. The YouTube API key must remain server-side.

## 6. Local Ingestion Alternative

Add:

```text
scripts/ingest-youtube.ts
```

Where practical, share its core logic with the Appwrite Function.

Supported modes:

```bash
npm run ingest -- --source sources.json
npm run ingest -- --channel UCxxxxxxxx
npm run ingest -- --playlist PLxxxxxxxx
npm run ingest -- --dry-run
```

The local script is useful for initial bulk imports, debugging YouTube API responses, running ingestion without deploying Appwrite, and exporting static JSON fallback data.

## 7. Expo App Architecture

Suggested structure:

```text
src/
  app/
    _layout.tsx
    index.tsx
    search.tsx
    history.tsx
    video/
      [videoId].tsx

  components/
    AppHeader.tsx
    VideoCard.tsx
    HistoryCard.tsx
    SearchBar.tsx
    SourceChip.tsx
    EmptyState.tsx
    SkeletonVideoCard.tsx
    YouTubePlayer.tsx

  constants/
    theme.ts

  hooks/
    useVideos.ts
    useSearch.ts
    useHistory.ts
    useVideo.ts

  services/
    appwrite.ts
    videoService.ts
    historyService.ts

  types/
    video.ts
```

The app should expose data-access methods for:

- `listVideos`
- `getVideoById`
- `searchVideos`
- `listVideosBySource`

Use Appwrite pagination instead of loading the entire collection.

For the MVP, use local storage:

```text
@islamic_tube_watch_history
@islamic_tube_watch_timestamps
@islamic_tube_search_history
```

Authentication and cloud history sync are not required initially.

## 8. YouTube Player

Use a reusable abstraction:

```tsx
<YouTubePlayer videoId={video.youtubeId} />
```

Recommended implementation:

- Mobile: `react-native-youtube-iframe`.
- Web: iframe-compatible implementation or platform-specific player component.
- Isolate player-specific code in `components/YouTubePlayer.tsx`.

Player requirements:

- 16:9 aspect ratio.
- Loading overlay.
- Error state.
- Autoplay support.
- YouTube controls enabled.
- Fullscreen support.
- Playback-start callback for history tracking.

Verify native dependency compatibility with Expo SDK 57. A development build may be required after adding native dependencies.

## 9. MVP Phases

### Phase 1 — Foundation

- Configure Expo Router tabs and stack navigation.
- Replace starter screens.
- Add theme tokens.
- Add Appwrite client configuration.
- Add video/source TypeScript models.
- Add environment configuration.

### Phase 2 — Backend Schema and Ingestion

- Create the Appwrite database.
- Create `sources` and `videos` collections.
- Add indexes and permissions.
- Port channel/playlist ingestion logic.
- Add manual ingestion support.
- Add scheduled ingestion.
- Seed two test sources.

### Phase 3 — Home Feed

- Implement paginated Appwrite video queries.
- Build the YouTube-style `VideoCard`.
- Add refresh and loading states.
- Add source filtering.
- Add duration, view, and date formatting.

### Phase 4 — Video Playback

- Add the dynamic video route.
- Add the embedded YouTube player.
- Add metadata.
- Track playback start.
- Add related videos.
- Add sharing.

### Phase 5 — Search and History

- Add title/channel search.
- Add debouncing and search history.
- Add local watch history.
- Build grouped history.
- Add remove and clear-history actions.

### Phase 6 — QA and Release

- Test Android, iOS, and web.
- Test dark/light mode.
- Test poor network conditions.
- Test unavailable/deleted YouTube videos.
- Test empty Appwrite collections.
- Run:

```bash
npx expo lint
npx tsc --noEmit
npx expo-doctor
```

- Configure EAS development and production builds.

## 10. MVP Acceptance Criteria

The MVP is complete when:

- An admin can add a YouTube channel or playlist to Appwrite.
- The ingestion function imports its videos.
- Existing videos are updated rather than duplicated.
- The app displays imported videos on Home.
- Users can search videos.
- Users can open and play a YouTube video.
- Playback works on Android, iOS, and web where supported.
- Opening a video adds it to local History.
- History can be replayed, individually deleted, or cleared.
- Loading, error, empty, and offline states are handled.
- API keys are not shipped in the mobile app.

## 11. Explicitly Out of Scope

Defer these until after the first usable release:

- User accounts.
- Cloud-synced history.
- Likes and subscriptions.
- Comments.
- Push notifications.
- Downloading videos.
- Offline video playback.
- Custom video hosting.
- AI recommendations.
- Admin dashboard.
- Multiple-language localization.
- Live streams.
- Complex recommendation algorithms.

The first implementation should focus on a reliable ingestion pipeline, a polished feed, embedded playback, search, and local history.
