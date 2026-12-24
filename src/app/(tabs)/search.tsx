import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/app-header';
import { HeaderSpacer } from '@/components/header-spacer';
import { TabBarSpacer } from '@/components/tab-bar-spacer';
import { VideoCard } from '@/components/video-card';
import { useTheme } from '@/hooks/use-theme';
import { useSearch } from '@/hooks/use-search';
import { addSearchHistory, getSearchHistory } from '@/services/history';
import { rememberVideo } from '@/services/video-handoff';
import { useScrollChrome } from '@/contexts/scroll-chrome-context';

export default function SearchScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const { onScroll, showChrome } = useScrollChrome();
  const { videos, loading, error } = useSearch(query);

  useFocusEffect(useCallback(() => { showChrome(); }, [showChrome]));

  useEffect(() => {
    getSearchHistory().then(setHistory).catch(() => setHistory([]));
  }, []);

  const submit = async () => {
    await addSearchHistory(query);
    setHistory(await getSearchHistory());
  };

  return (
    <View style={[styles.safe, { backgroundColor: theme.background }]}>
      <AppHeader
        showSearch
        searchValue={query}
        onSearchChange={setQuery}
        onSubmit={submit}
      />
      <FlatList
        data={videos}
        onScroll={onScroll}
        scrollEventThrottle={16}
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
        ListFooterComponent={<TabBarSpacer />}
        ListHeaderComponent={
          <View>
            <HeaderSpacer withSearch />
            {!query && history.length > 0 && (
              <View style={styles.history}>
                <Text style={[styles.historyTitle, { color: theme.text }]}>Recent searches</Text>
                {history.map((item) => (
                  <Pressable key={item} onPress={() => setQuery(item)} style={styles.historyRow}>
                    <Text style={{ color: theme.textSecondary }}>⌕</Text>
                    <Text style={{ color: theme.text }}>{item}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {loading && <ActivityIndicator style={styles.loading} color={theme.accent} />}
            {error && <Text style={[styles.message, { color: theme.textSecondary }]}>{error}</Text>}
            {!loading && query && videos.length === 0 && !error && (
              <Text style={[styles.message, { color: theme.textSecondary }]}>No matching videos.</Text>
            )}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  history: { paddingHorizontal: 20, paddingBottom: 12 },
  historyTitle: { fontWeight: '700', fontSize: 16, marginBottom: 8 },
  historyRow: { flexDirection: 'row', gap: 12, paddingVertical: 9, alignItems: 'center' },
  loading: { margin: 20 },
  message: { textAlign: 'center', padding: 24 },
});
