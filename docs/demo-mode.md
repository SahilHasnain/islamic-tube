# Demo Mode

Islamic Tube includes a local demo catalog so the UI can be reviewed before
Appwrite is provisioned.

## Enable explicitly

Create `.env.local` with:

```text
EXPO_PUBLIC_DEMO_MODE=true
```

Then restart Expo:

```bash
npx expo start -c
```

Demo mode includes:

- Home feed and pagination-compatible data.
- Source filters.
- Search results.
- Video detail pages.
- Related videos.
- YouTube thumbnails and embed URLs.
- Local watch history.

The catalog is in `src/services/demo-data.ts` and currently mirrors recent
public entries from Abdul Habib Attari's channel:

```text
UCbtWwdqkrLjEe5Z-htQv0UQ
```

The demo records use the original YouTube IDs, titles, thumbnails, and channel
name. Some entries are Shorts because they are part of the channel's latest
public feed.

If `EXPO_PUBLIC_DEMO_MODE` is not set, the app automatically uses demo mode when
the Appwrite endpoint, project ID, or database ID is missing. Once all public
Appwrite values are configured, the app reads from Appwrite unless demo mode is
explicitly set to `true`.
