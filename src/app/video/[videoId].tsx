import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Share, StyleSheet, Text, View } from 'react-native';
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
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);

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
      <View style={styles.fixedVideo}>
        <YouTubePlayer videoId={video.youtubeId} onStarted={started} />
        <View pointerEvents="box-none" style={styles.overlayToolbar}>
          <Pressable
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            hitSlop={12}
            style={styles.overlayButton}>
            <Text style={styles.back}>‹</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Share video"
            onPress={() => Share.share({ title: video.title, message: video.videoUrl })}
            hitSlop={12}
            style={styles.overlayButton}>
            <Text style={styles.share}>↗</Text>
          </Pressable>
        </View>
      </View>
      <FlatList
        style={styles.relatedList}
        data={related}
        keyExtractor={(item) => item.$id}
        renderItem={({ item }) => (
          <VideoCard video={item} onPress={() => router.push(`/video/${item.$id}`)} />
        )}
        ListHeaderComponent={
          <View>
            <View style={styles.info}>
              <Text style={[styles.title, { color: theme.text }]}>{video.title}</Text>
              <Text style={[styles.meta, { color: theme.textSecondary }]}>
                {video.channelName} · {formatViews(video.views)} views · {formatRelativeDate(video.uploadDate)}
              </Text>
              {video.description ? (
                <View
                  style={[
                    styles.descriptionBox,
                    { borderColor: theme.border, backgroundColor: theme.backgroundElement },
                  ]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      descriptionExpanded ? 'Collapse description' : 'Expand description'
                    }
                    onPress={() => setDescriptionExpanded((current) => !current)}
                    style={styles.descriptionHeader}>
                    <Text style={[styles.descriptionLabel, { color: theme.text }]}>
                      Description
                    </Text>
                    <Text style={[styles.descriptionToggle, { color: theme.accent }]}>
                      {descriptionExpanded ? 'Show less' : 'Show more'}
                    </Text>
                  </Pressable>
                  {descriptionExpanded ? (
                    <Text style={[styles.description, { color: theme.textSecondary }]}>
                      {video.description}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
            {related.length > 0 ? (
              <Text style={[styles.relatedTitle, { color: theme.text }]}>Related videos</Text>
            ) : null}
          </View>
        }
        contentContainerStyle={styles.related}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fixedVideo: { flexShrink: 0 },
  relatedList: { flex: 1 },
  overlayToolbar: {
    position: 'absolute',
    top: 8,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  overlayButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  back: { color: '#fff', fontSize: 34, fontWeight: '300', lineHeight: 34 },
  share: { color: '#fff', fontSize: 23 },
  info: { padding: 16 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '800' },
  meta: { fontSize: 13, marginTop: 8 },
  descriptionBox: { borderWidth: 1, borderRadius: 12, marginTop: 14, padding: 12 },
  descriptionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  descriptionLabel: { fontSize: 14, fontWeight: '700' },
  descriptionToggle: { fontSize: 13, fontWeight: '700' },
  description: { fontSize: 14, lineHeight: 21, marginTop: 10 },
  related: { paddingTop: 4, paddingBottom: 24 },
  relatedTitle: { fontSize: 18, fontWeight: '800', paddingHorizontal: 16, marginBottom: 12 },
});
