import { useFocusEffect, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppHeader } from '@/components/app-header';
import { HeaderSpacer } from '@/components/header-spacer';
import { TabBarSpacer } from '@/components/tab-bar-spacer';
import { VideoCard } from '@/components/video-card';
import { useFilterSheet } from '@/contexts/filter-sheet-context';
import { useLayoutMode } from '@/contexts/layout-mode-context';
import { useScrollChrome } from '@/contexts/scroll-chrome-context';
import { useSearchContext } from '@/contexts/search-context';
import { useTheme } from '@/hooks/use-theme';
import { useForYou } from '@/hooks/use-for-you';
import { useSearch } from '@/hooks/use-search';
import { useVideos } from '@/hooks/use-videos';
import {
  addSearchHistory,
  clearSearchHistory,
  getSearchHistory,
  removeSearchHistory,
} from '@/services/history';
import { rememberVideo } from '@/services/video-handoff';
import type { Video } from '@/types/video';

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { layoutMode } = useLayoutMode();
  const { width } = useWindowDimensions();
  const { onScroll, showChrome } = useScrollChrome();
  const { sort, setSort, sourceId, setSourceId, openFilters, sources } = useFilterSheet();
  const {
    isSearchActive,
    searchInput,
    setSearchInput,
    deactivateSearch,
    searchSourceId,
    setSearchSourceId,
    isSearchFocused,
  } = useSearchContext();
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const listRef = useRef<FlatList<Video>>(null);
  const showingSearchResults = isSearchActive && searchInput.trim().length > 0;

  useFocusEffect(useCallback(() => { showChrome(); }, [showChrome]));

  useEffect(() => {
    getSearchHistory().then(setSearchHistory).catch(() => setSearchHistory([]));
  }, []);

  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [showingSearchResults]);

  useEffect(() => {
    if (!isSearchActive || Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      deactivateSearch();
      return true;
    });
    return () => subscription.remove();
  }, [deactivateSearch, isSearchActive]);

  useEffect(() => {
    const clean = searchInput.trim();
    if (!isSearchActive || clean.length < 2) return;
    const timer = setTimeout(() => {
      void addSearchHistory(clean).then(setSearchHistory).catch(() => undefined);
    }, 800);
    return () => clearTimeout(timer);
  }, [isSearchActive, searchInput]);

  const forYou = sort === 'forYou';
  const regularFeed = useVideos(sourceId, !forYou && !isSearchActive, forYou ? 'latest' : sort);
  const personalizedFeed = useForYou(forYou && !isSearchActive);
  const search = useSearch(showingSearchResults ? searchInput.trim() : '', searchSourceId);

  const videos = showingSearchResults
    ? search.videos
    : forYou
      ? personalizedFeed.videos
      : regularFeed.videos;
  const loading = showingSearchResults
    ? search.loading
    : forYou
      ? personalizedFeed.loading
      : regularFeed.loading;
  const error = showingSearchResults
    ? search.error
    : forYou
      ? personalizedFeed.error
      : regularFeed.error;
  const loadingMore = !showingSearchResults && regularFeed.loadingMore;
  const hasMore = !showingSearchResults && !forYou && regularFeed.hasMore;
  const refresh = showingSearchResults
    ? () => { void search.refresh(); }
    : forYou
      ? personalizedFeed.refresh
      : regularFeed.refresh;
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
      router.navigate(`/video/${video.$id}`);
    },
    [router],
  );

  const runSearch = (value: string) => {
    const clean = value.trim();
    if (!clean) return;
    setSearchInput(clean);
    void addSearchHistory(clean).then(setSearchHistory).catch(() => undefined);
  };

  return (
    <View style={[styles.safe, { backgroundColor: theme.background }]}>
      <AppHeader onOpenFilters={openFilters} />
      <FlatList
        ref={listRef}
        data={videos}
        key={`${layoutMode}-${columns}-${showingSearchResults ? 'search' : 'feed'}`}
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
            {isSearchActive ? (
              showingSearchResults ? (
                <View>
                  <View style={styles.searchBar}>
                    <Text style={[styles.resultsCount, { color: theme.textSecondary }]}>
                      {loading
                        ? 'Searching…'
                        : `${videos.length} ${videos.length === 1 ? 'result' : 'results'} for "${searchInput.trim()}"`}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.searchChips}>
                      {[{ sourceId: undefined, name: 'All channels' }, ...sources].map((item) => {
                        const active = searchSourceId === item.sourceId;
                        return (
                          <Pressable
                            key={item.sourceId || 'all'}
                            onPress={() => setSearchSourceId(item.sourceId)}
                            style={[
                              styles.searchChip,
                              {
                                backgroundColor: active ? theme.accent : theme.backgroundElement,
                                borderColor: active ? theme.accent : theme.border,
                              },
                            ]}>
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.searchChipText,
                                { color: active ? '#fff' : theme.text },
                              ]}>
                              {item.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>
                </View>
              ) : !isSearchFocused ? (
                <View style={styles.discover}>
                  <View style={styles.discoverHeader}>
                    <Text style={[styles.discoverTitle, { color: theme.text }]}>Recent searches</Text>
                    {searchHistory.length > 0 ? (
                      <Pressable
                        onPress={() => {
                          void clearSearchHistory().then(() => setSearchHistory([]));
                        }}>
                        <Text style={[styles.discoverAction, { color: theme.accent }]}>Clear all</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  {searchHistory.length > 0 ? (
                    searchHistory.map((item) => (
                      <View key={item} style={styles.historyRow}>
                        <Pressable
                          onPress={() => runSearch(item)}
                          style={styles.historyItem}>
                          <Ionicons name="time-outline" size={16} color={theme.textTertiary} />
                          <Text numberOfLines={1} style={[styles.historyText, { color: theme.text }]}>
                            {item}
                          </Text>
                        </Pressable>
                        <Pressable
                          accessibilityLabel={`Remove ${item} from recent searches`}
                          hitSlop={8}
                          onPress={() => {
                            void removeSearchHistory(item).then(setSearchHistory);
                          }}>
                          <Ionicons name="close" size={16} color={theme.textTertiary} />
                        </Pressable>
                      </View>
                    ))
                  ) : (
                    <Text style={[styles.discoverHint, { color: theme.textSecondary }]}>
                      Search by title, channel, or topic.
                    </Text>
                  )}
                  {sources.length > 0 ? (
                    <View style={styles.suggestions}>
                      <Text style={[styles.discoverTitle, { color: theme.text }]}>Channels</Text>
                      <View style={styles.suggestionWrap}>
                        {sources.slice(0, 8).map((source) => (
                          <Pressable
                            key={source.$id}
                            onPress={() => runSearch(source.name)}
                            style={[
                              styles.suggestionChip,
                              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                            ]}>
                            <Text style={[styles.suggestionText, { color: theme.text }]}>
                              {source.name}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : null
            ) : (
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
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <ActivityIndicator size="large" color={theme.accent} />
            ) : isSearchActive ? (
              <>
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                  {error ? 'Unable to search' : 'No matching videos'}
                </Text>
                <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                  {error || 'Try a different keyword or switch to All channels.'}
                </Text>
                {error ? (
                  <Pressable onPress={refresh}>
                    <Text style={[styles.retry, { color: theme.accent }]}>Retry</Text>
                  </Pressable>
                ) : null}
              </>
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
  filterChip: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  searchBar: { paddingTop: 8, paddingBottom: 10 },
  resultsCount: { fontSize: 12, fontWeight: '600', paddingHorizontal: 16, paddingBottom: 6 },
  searchChips: { gap: 8, paddingHorizontal: 16 },
  searchChip: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxWidth: 200,
  },
  searchChipText: { fontSize: 13, fontWeight: '600' },
  discover: { paddingHorizontal: 16, paddingTop: 12 },
  discoverHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  discoverTitle: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  discoverAction: { fontSize: 13, fontWeight: '700' },
  discoverHint: { fontSize: 13, paddingVertical: 8 },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  historyItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  historyText: { flex: 1, fontSize: 14 },
  suggestions: { marginTop: 18 },
  suggestionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, paddingBottom: 8 },
  suggestionChip: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: '48%',
  },
  suggestionText: { fontSize: 13, fontWeight: '600' },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 40, minHeight: 280 },
  emptyTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptyText: { marginTop: 8, textAlign: 'center', lineHeight: 20 },
  retry: { marginTop: 16, fontWeight: '700' },
  footer: { padding: 20 },
});
