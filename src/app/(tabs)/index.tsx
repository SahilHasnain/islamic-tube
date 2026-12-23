import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/app-header';
import { FallbackModeBanner } from '@/components/fallback-mode-banner';
import { VideoCard } from '@/components/video-card';
import { useTheme } from '@/hooks/use-theme';
import { useVideos } from '@/hooks/use-videos';
import { useLayoutMode } from '@/contexts/layout-mode-context';

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { layoutMode } = useLayoutMode();
  const { width } = useWindowDimensions();
  const [sourceId, setSourceId] = useState<string | undefined>();
  const { videos, sources, loading, loadingMore, error, hasMore, refresh, loadMore } =
    useVideos(sourceId);
  const columns = useMemo(() => {
    if (layoutMode === 'youtube') return 1;
    if (width >= 1200) return 4;
    if (width >= 800) return 3;
    return 2;
  }, [layoutMode, width]);

  const openVideo = useCallback(
    (videoId: string) => router.push(`/video/${videoId}`),
    [router],
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <AppHeader />
      <FallbackModeBanner />
      <FlatList
        data={videos}
        key={`${layoutMode}-${columns}`}
        numColumns={columns}
        keyExtractor={(item) => item.$id}
        renderItem={({ item }) => (
          <VideoCard
            video={item}
            variant={layoutMode}
            onPress={() => openVideo(item.$id)}
          />
        )}
        columnWrapperStyle={columns > 1 ? styles.columnWrapper : undefined}
        contentContainerStyle={[
          styles.list,
          layoutMode === 'youtube' ? styles.youtubeList : styles.gridList,
        ]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={theme.accent} />}
        onEndReached={() => hasMore && loadMore()}
        onEndReachedThreshold={0.7}
        ListHeaderComponent={
          sources.length > 0 ? (
            <FlatList
              data={[{ $id: 'all', name: 'All', sourceId: '' }, ...sources]}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.$id}
              contentContainerStyle={styles.chips}
              renderItem={({ item }) => {
                const active = item.$id === 'all' ? !sourceId : sourceId === item.sourceId;
                return (
                  <Pressable
                    onPress={() => setSourceId(item.$id === 'all' ? undefined : item.sourceId)}
                    style={[
                      styles.chip,
                      { backgroundColor: active ? theme.accent : theme.backgroundElement },
                    ]}>
                    <Text style={{ color: active ? '#fff' : theme.text, fontWeight: '600' }}>
                      {item.name}
                    </Text>
                  </Pressable>
                );
              }}
            />
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <ActivityIndicator size="large" color={theme.accent} />
            ) : (
              <>
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                  {error ? 'Unable to load videos' : 'No videos yet'}
                </Text>
                <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                  {error || 'Run the YouTube ingestion function to populate Islamic Tube.'}
                </Text>
                {error && <Pressable onPress={refresh}><Text style={[styles.retry, { color: theme.accent }]}>Retry</Text></Pressable>}
              </>
            )}
          </View>
        }
        ListFooterComponent={
          loadingMore ? <ActivityIndicator style={styles.footer} color={theme.accent} /> : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { paddingBottom: 24, width: '100%', alignSelf: 'center' },
  youtubeList: { maxWidth: 800 },
  gridList: { maxWidth: 1200, paddingHorizontal: 12 },
  columnWrapper: { gap: 12 },
  chips: { gap: 8, paddingHorizontal: 16, paddingBottom: 14 },
  chip: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9 },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 40, minHeight: 280 },
  emptyTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptyText: { marginTop: 8, textAlign: 'center', lineHeight: 20 },
  retry: { marginTop: 16, fontWeight: '700' },
  footer: { padding: 20 },
});
