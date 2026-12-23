/**
 * Public Expo configuration.
 *
 * These values are safe to ship in the client bundle. Server credentials such
 * as APPWRITE_API_KEY and YOUTUBE_API_KEY remain environment-only.
 */
export const publicConfig = {
  appwriteEndpoint: 'http://localhost/v1',
  appwriteProjectId: '6b2b98f2001490a52de1',
  appwriteDatabaseId: 'production',
  appwriteVideosTableId: 'videos',
  appwriteSourcesTableId: 'sources',
  demoMode: false,
  staticVideosUrl:
    'https://cdn.jsdelivr.net/gh/SahilHasnain/islamic-tube@main/static-exports/videos-export.json',
  staticSourcesUrl:
    'https://cdn.jsdelivr.net/gh/SahilHasnain/islamic-tube@main/static-exports/sources-export.json',
} as const;
