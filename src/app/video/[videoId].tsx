import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { VideoCard } from '@/components/video-card';
import { YouTubePlayer } from '@/components/youtube-player';
import { useTheme } from '@/hooks/use-theme';
import { getVideo, listRelatedVideos } from '@/services/appwrite';
import { addToHistory } from '@/services/history';
import { formatRelativeDate, formatViews } from '@/utils/format';
import type { Video } from '@/types/video';

export default function VideoScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const [video, setVideo] = useState<Video | null>(null);
  const [related, setRelated] = useState<Video[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!videoId) return;
    Promise.all([getVideo(videoId), getVideo(videoId).then((item) => listRelatedVideos(item.sourceId, item.$id))])
      .then(([item, relatedVideos]) => { setVideo(item); setRelated(relatedVideos); })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load video.'));
  }, [videoId]);

  const started = useCallback(() => {
    if (video) void addToHistory(video.$id);
  }, [video]);

  if (!video && !error) {
    return <View style={[styles.center, { backgroundColor: theme.background }]}><ActivityIndicator color={theme.accent} /></View>;
  }
  if (error || !video) {
    return <View style={[styles.center, { backgroundColor: theme.background }]}><Text style={{ color: theme.text }}>{error || 'Video not found.'}</Text></View>;
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView>
        <View style={styles.toolbar}>
          <Pressable onPress={() => router.back()} hitSlop={12}><Text style={[styles.back, { color: theme.text }]}>‹</Text></Pressable>
          <Text numberOfLines={1} style={[styles.toolbarTitle, { color: theme.text }]}>{video.title}</Text>
          <Pressable onPress={() => Share.share({ title: video.title, message: video.videoUrl })} hitSlop={12}>
            <Text style={[styles.share, { color: theme.text }]}>↗</Text>
          </Pressable>
        </View>
        <YouTubePlayer videoId={video.youtubeId} onStarted={started} />
        <View style={styles.info}>
          <Text style={[styles.title, { color: theme.text }]}>{video.title}</Text>
          <Text style={[styles.meta, { color: theme.textSecondary }]}>
            {video.channelName} · {formatViews(video.views)} views · {formatRelativeDate(video.uploadDate)}
          </Text>
          {video.description ? <Text style={[styles.description, { color: theme.textSecondary }]}>{video.description}</Text> : null}
        </View>
        {related.length > 0 && (
          <View style={styles.related}>
            <Text style={[styles.relatedTitle, { color: theme.text }]}>Related videos</Text>
            {related.map((item) => <VideoCard key={item.$id} video={item} onPress={() => router.push(`/video/${item.$id}`)} />)}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  toolbar: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16 },
  back: { fontSize: 38, fontWeight: '300', lineHeight: 38 },
  toolbarTitle: { flex: 1, fontWeight: '700' },
  share: { fontSize: 25 },
  info: { padding: 16 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '800' },
  meta: { fontSize: 13, marginTop: 8 },
  description: { fontSize: 14, lineHeight: 21, marginTop: 14 },
  related: { paddingTop: 4 },
  relatedTitle: { fontSize: 18, fontWeight: '800', paddingHorizontal: 16, marginBottom: 12 },
});
