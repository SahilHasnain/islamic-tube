# Islamic Tube

An Expo/React Native YouTube-inspired app for discovering Islamic videos.

## MVP implementation

- Appwrite-backed paginated Home feed.
- Channel/source filtering.
- YouTube embedded playback.
- Search with local search history.
- Local grouped watch history.
- Appwrite channel/playlist ingestion function.
- Local YouTube ingestion inspection script.

See [docs/mvp-plan.md](docs/mvp-plan.md) for the product plan and
[docs/appwrite-setup.md](docs/appwrite-setup.md) for backend setup.

Provision the Appwrite schema with:

```bash
npm run provision:appwrite -- --dry-run
```

## Install and run

```bash
npm install
npx expo start
```

Copy `.env.example` to `.env.local` and fill in the public Appwrite values
before running against a configured backend. Without those values, the app
automatically uses Demo Mode.

## Demo mode

Run the complete app without Appwrite by setting:

```text
EXPO_PUBLIC_DEMO_MODE=true
```

Demo mode includes a local catalog of Islamic video titles, sources, thumbnails,
search results, related videos, and playable YouTube embed URLs. It is also
automatically enabled when the Appwrite public configuration is missing.

## Validation

```bash
npm run lint
npx tsc --noEmit
npx expo-doctor
npx expo export --platform web
```

## Local YouTube inspection

```bash
set YOUTUBE_API_KEY=your-key
npm run ingest -- --channel UCxxxxxxxx
npm run ingest -- --playlist PLxxxxxxxx
```

Set the Appwrite variables from `.env.example` as well to make this script
upsert the fetched videos. Add `--dry-run` to print normalized JSON only.
