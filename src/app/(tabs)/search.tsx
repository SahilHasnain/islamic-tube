import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/app-header';
import { FallbackModeBanner } from '@/components/fallback-mode-banner';
import { VideoCard } from '@/components/video-card';
import { useTheme } from '@/hooks/use-theme';
import { useSearch } from '@/hooks/use-search';
import { addSearchHistory, getSearchHistory } from '@/services/history';

export default function SearchScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const { videos, loading, error } = useSearch(query);

  useEffect(() => {
    getSearchHistory().then(setHistory).catch(() => setHistory([]));
  }, []);

  const submit = async () => {
    await addSearchHistory(query);
    setHistory(await getSearchHistory());
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <AppHeader
        showSearch
        searchValue={query}
        onSearchChange={setQuery}
        onSubmit={submit}
      />
      <FallbackModeBanner />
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
      <FlatList
        data={videos}
        keyExtractor={(item) => item.$id}
        renderItem={({ item }) => (
          <VideoCard video={item} onPress={() => router.push(`/video/${item.$id}`)} />
        )}
        contentContainerStyle={styles.list}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { paddingBottom: 24 },
  history: { paddingHorizontal: 20, paddingBottom: 12 },
  historyTitle: { fontWeight: '700', fontSize: 16, marginBottom: 8 },
  historyRow: { flexDirection: 'row', gap: 12, paddingVertical: 9, alignItems: 'center' },
  loading: { margin: 20 },
  message: { textAlign: 'center', padding: 24 },
});
