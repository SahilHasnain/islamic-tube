import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { VideoCard } from '@/components/video-card';
import { YouTubePlayer } from '@/components/youtube-player';
import { useTheme } from '@/hooks/use-theme';
import { getVideo, listRelatedVideos, listVideos } from '@/services/appwrite';
import { addToHistory, getHistory } from '@/services/history';
import { getRememberedVideo, rememberVideo } from '@/services/video-handoff';
import { formatRelativeDate, formatViews } from '@/utils/format';
import { rankForYou } from '@/utils/for-you';
import type { Video } from '@/types/video';

type RelatedTab = 'forYou' | 'channel';

export default function VideoScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const initialVideo = useMemo(() => getRememberedVideo(videoId ?? ''), [videoId]);
  const [videoState, setVideoState] = useState<{
    id: string;
    video: Video | null;
    error: string | null;
  }>(() => ({ id: initialVideo?.$id ?? '', video: initialVideo ?? null, error: null }));
  const [tabState, setTabState] = useState<{ id: string; tab: RelatedTab }>({
    id: '',
    tab: 'forYou',
  });
  const [forYouState, setForYouState] = useState<{
    id: string;
    videos: Video[];
    loading: boolean;
  }>({ id: '', videos: [], loading: false });
  const [channelState, setChannelState] = useState<{
    id: string;
    videos: Video[];
    loading: boolean;
  }>({ id: '', videos: [], loading: false });
  const [expandedState, setExpandedState] = useState<{ id: string; expanded: boolean }>({
    id: '',
    expanded: false,
  });
  const video =
    videoState.id === videoId
      ? videoState.video
      : initialVideo?.$id === videoId
        ? initialVideo
        : null;
  const error = videoState.id === videoId ? videoState.error : null;
  const resolvedId = video?.$id;
  const resolvedSourceId = video?.sourceId;
  const infoExpanded = expandedState.id === videoId && expandedState.expanded;
  const activeTab = tabState.id === videoId ? tabState.tab : 'forYou';
  const forYouVideos = forYouState.id === videoId ? forYouState.videos : [];
  const forYouLoading = forYouState.id !== videoId || forYouState.loading;
  const channelVideos = channelState.id === videoId ? channelState.videos : [];
  const channelLoading = channelState.id !== videoId || channelState.loading;
  const activeVideos = activeTab === 'forYou' ? forYouVideos : channelVideos;
  const activeLoading = activeTab === 'forYou' ? forYouLoading : channelLoading;

  useEffect(() => {
    if (!videoId) return;
    let active = true;

    getVideo(videoId)
      .then((item) => {
        if (active) setVideoState({ id: videoId, video: item, error: null });
      })
      .catch((cause) => {
        if (active && !initialVideo) {
          setVideoState({
            id: videoId,
            video: null,
            error: cause instanceof Error ? cause.message : 'Unable to load video.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [initialVideo, videoId]);

  useEffect(() => {
    if (!resolvedId || !resolvedSourceId || !videoId) return;
    let active = true;
    const excludeId = resolvedId;

    void (async () => {
      try {
        const [result, history] = await Promise.all([listVideos(100), getHistory()]);
        if (active) {
          setForYouState({
            id: videoId,
            videos: rankForYou(result.rows, history).filter((item) => item.$id !== excludeId),
            loading: false,
          });
        }
      } catch {
        if (active) setForYouState({ id: videoId, videos: [], loading: false });
      }
    })();

    void (async () => {
      try {
        const items = await listRelatedVideos(resolvedSourceId, excludeId);
        if (active) setChannelState({ id: videoId, videos: items, loading: false });
      } catch {
        if (active) setChannelState({ id: videoId, videos: [], loading: false });
      }
    })();

    return () => {
      active = false;
    };
  }, [resolvedId, resolvedSourceId, videoId]);

  const started = useCallback(() => {
    if (video) void addToHistory(video.$id);
  }, [video]);

  if (!video && !error) {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
        <View style={styles.playerPlaceholder}>
          <ActivityIndicator color="#fff" />
        </View>
      </SafeAreaView>
    );
  }
  if (error || !video) {
    return <View style={[styles.center, { backgroundColor: theme.background }]}><Text style={{ color: theme.text }}>{error || 'Video not found.'}</Text></View>;
  }

  const tabs: { id: RelatedTab; label: string }[] = [
    { id: 'forYou', label: 'For You' },
    { id: 'channel', label: video.channelName },
  ];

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
        data={activeVideos}
        keyExtractor={(item) => item.$id}
        renderItem={({ item }) => (
          <VideoCard
            video={item}
            onPress={() => {
              rememberVideo(item);
              router.push(`/video/${item.$id}`);
            }}
          />
        )}
        ListHeaderComponent={
          <View>
            <View style={styles.info}>
              <Text
                numberOfLines={infoExpanded ? undefined : 2}
                style={[styles.title, { color: theme.text }]}>
                {video.title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={infoExpanded ? 'Collapse video info' : 'Expand video info'}
                onPress={() => setExpandedState({ id: videoId, expanded: !infoExpanded })}
                style={styles.expandButton}>
                <Text style={[styles.expandLabel, { color: theme.accent }]}>
                  {infoExpanded ? 'Show less' : 'Show more'}
                </Text>
              </Pressable>
              {infoExpanded ? (
                <View>
                  <Text style={[styles.meta, { color: theme.textSecondary }]}>
                    {video.channelName} · {formatViews(video.views)} views · {formatRelativeDate(video.uploadDate)}
                  </Text>
                  {video.description ? (
                    <Text style={[styles.description, { color: theme.textSecondary }]}>
                      {video.description}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
            <View style={[styles.tabs, { borderBottomColor: theme.border }]}>
              {tabs.map(({ id, label }) => {
                const selected = activeTab === id;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="tab"
                    accessibilityLabel={id === 'channel' ? `Same channel: ${label}` : label}
                    accessibilityState={{ selected }}
                    onPress={() => setTabState({ id: videoId, tab: id })}
                    style={[
                      styles.tab,
                      { borderBottomColor: selected ? theme.accent : 'transparent' },
                    ]}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.tabLabel,
                        { color: selected ? theme.accent : theme.textSecondary },
                      ]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {activeLoading ? (
              <ActivityIndicator style={styles.relatedLoading} color={theme.accent} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          activeLoading ? null : (
            <Text style={[styles.emptyRelated, { color: theme.textSecondary }]}>
              No videos to show.
            </Text>
          )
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
  playerPlaceholder: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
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
  expandButton: { alignSelf: 'flex-start', paddingVertical: 6 },
  expandLabel: { fontSize: 13, fontWeight: '700' },
  meta: { fontSize: 13, marginTop: 4 },
  description: { fontSize: 14, lineHeight: 21, marginTop: 12 },
  tabs: {
    flexDirection: 'row',
    gap: 16,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab: { paddingVertical: 12, borderBottomWidth: 2, maxWidth: '60%' },
  tabLabel: { fontSize: 14, fontWeight: '700' },
  relatedLoading: { marginVertical: 24 },
  emptyRelated: { textAlign: 'center', padding: 24 },
  related: { paddingTop: 4, paddingBottom: 24 },
});
