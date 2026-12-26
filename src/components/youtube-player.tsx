import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import YoutubePlayer from 'react-native-youtube-iframe';

import { useTheme } from '@/hooks/use-theme';

export function YouTubePlayer({
  videoId,
  onStarted,
}: {
  videoId: string;
  onStarted?: () => void;
}) {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const webOrigin =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? window.location.origin
      : 'https://www.youtube.com';
  const embedUrl = `https://www.youtube.com/embed/${encodeURIComponent(
    videoId,
  )}?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(
    webOrigin,
  )}&widget_referrer=${encodeURIComponent(webOrigin)}`;
  // Keep the iframe document mounted. Video changes are sent through the
  // YouTube player API instead of changing the iframe src.
  const [initialEmbedUrl] = useState(embedUrl);

  useEffect(() => {
    const timer = setTimeout(() => onStarted?.(), 1200);
    return () => clearTimeout(timer);
  }, [onStarted]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !iframeRef.current || !videoId) return;

    iframeRef.current.contentWindow?.postMessage(
      JSON.stringify({
        event: 'command',
        func: 'loadVideoById',
        args: [videoId],
      }),
      '*',
    );
  }, [videoId]);

  if (!videoId) {
    return <View style={[styles.error, { backgroundColor: '#000' }]}><Text style={styles.errorText}>Invalid YouTube video.</Text></View>;
  }

  const onLoad = () => setLoading(false);

  return (
    <View style={styles.container}>
      {Platform.OS === 'web' ? (
        <iframe
          ref={iframeRef}
          title="YouTube video player"
          src={initialEmbedUrl}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          style={{ border: 0, width: '100%', height: '100%' }}
        />
      ) : (
        <YoutubePlayer
          height={300}
          videoId={videoId}
          play
          onReady={onLoad}
          onError={() => onLoad()}
          initialPlayerParams={{
            controls: true,
            rel: false,
            modestbranding: true,
            playsinline: true,
          }}
        />
      )}
      {Platform.OS !== 'web' && loading && (
        <View style={styles.loading}>
          <ActivityIndicator color={theme.accent} size="large" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' },
  loading: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' },
  error: { width: '100%', aspectRatio: 16 / 9, alignItems: 'center', justifyContent: 'center' },
  errorText: { color: '#fff' },
});
