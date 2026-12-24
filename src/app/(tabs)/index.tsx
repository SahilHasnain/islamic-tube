import { useFocusEffect, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useMemo } from 'react';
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

import { AppHeader } from '@/components/app-header';
import { HeaderSpacer } from '@/components/header-spacer';
import { TabBarSpacer } from '@/components/tab-bar-spacer';
import { VideoCard } from '@/components/video-card';
import { useTheme } from '@/hooks/use-theme';
import { useForYou } from '@/hooks/use-for-you';
import { useVideos } from '@/hooks/use-videos';
import { rememberVideo } from '@/services/video-handoff';
import type { Video } from '@/types/video';
import { useFilterSheet } from '@/contexts/filter-sheet-context';
import { useLayoutMode } from '@/contexts/layout-mode-context';
import { useScrollChrome } from '@/contexts/scroll-chrome-context';

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { layoutMode } = useLayoutMode();
  const { width } = useWindowDimensions();
  const { onScroll, showChrome } = useScrollChrome();
  useFocusEffect(useCallback(() => { showChrome(); }, [showChrome]));
  const { sort, setSort, sourceId, setSourceId, openFilters } = useFilterSheet();
  const forYou = sort === 'forYou';
  const regularFeed = useVideos(sourceId, !forYou, forYou ? 'latest' : sort);
  const personalizedFeed = useForYou(forYou);
  const videos = forYou ? personalizedFeed.videos : regularFeed.videos;
  const loading = forYou ? personalizedFeed.loading : regularFeed.loading;
  const error = forYou ? personalizedFeed.error : regularFeed.error;
  const loadingMore = regularFeed.loadingMore;
  const hasMore = forYou ? false : regularFeed.hasMore;
  const refresh = forYou ? personalizedFeed.refresh : regularFeed.refresh;
  const loadMore = regularFeed.loadMore;
  const columns = useMemo(() => {
    if (layoutMode === 'youtube') return 1;
    if (width >= 1200) return 4;
    if (width >= 800) return 3;
    return 2;
  }, [layoutMode, width]);

  const openVideo = useCallback(
    (video: Video) => {
      rememberVideo(video);
      router.push(`/video/${video.$id}`);
    },
    [router],
  );

  return (
    <View style={[styles.safe, { backgroundColor: theme.background }]}>
      <AppHeader onOpenFilters={openFilters} />
      <FlatList
        data={videos}
        key={`${layoutMode}-${columns}`}
        numColumns={columns}
        keyExtractor={(item) => item.$id}
        renderItem={({ item }) => (
          <VideoCard
            video={item}
            variant={layoutMode}
            onPress={() => openVideo(item)}
          />
        )}
        columnWrapperStyle={columns > 1 ? styles.columnWrapper : undefined}
        contentContainerStyle={[
          styles.list,
          layoutMode === 'youtube' ? styles.youtubeList : styles.gridList,
        ]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={theme.accent} />}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onEndReached={() => hasMore && loadMore()}
        onEndReachedThreshold={0.7}
        ListHeaderComponent={
          <View>
            <HeaderSpacer />
            <FlatList
              data={[
                { id: 'forYou', label: 'For You', icon: 'sparkles' },
                { id: 'latest', label: 'Latest', icon: 'time' },
                { id: 'popular', label: 'Popular', icon: 'flame' },
                { id: 'oldest', label: 'Oldest', icon: 'calendar' },
              ] as const}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.chips}
              renderItem={({ item }) => {
                const active = sort === item.id;
                return (
                  <Pressable
                    onPress={() => {
                      setSort(item.id);
                      if (item.id === 'forYou') setSourceId(undefined);
                    }}
                    style={[
                      styles.filterChip,
                      { backgroundColor: active ? theme.accent : theme.backgroundElement },
                    ]}>
                    <Ionicons
                      name={item.icon}
                      size={16}
                      color={active ? '#fff' : theme.textSecondary}
                    />
                    <Text style={{ color: active ? '#fff' : theme.text, fontWeight: '600' }}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>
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
          <View>
            {loadingMore ? <ActivityIndicator style={styles.footer} color={theme.accent} /> : null}
            <TabBarSpacer />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { width: '100%', alignSelf: 'center' },
  youtubeList: { maxWidth: 800 },
  gridList: { maxWidth: 1200, paddingHorizontal: 12 },
  columnWrapper: { gap: 12 },
  chips: { gap: 8, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14 },
  chip: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9 },
  filterChip: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 40, minHeight: 280 },
  emptyTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptyText: { marginTop: 8, textAlign: 'center', lineHeight: 20 },
  retry: { marginTop: 16, fontWeight: '700' },
  footer: { padding: 20 },
});
