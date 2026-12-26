import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/app-header';
import { HeaderSpacer } from '@/components/header-spacer';
import { HistoryCard } from '@/components/history-card';
import { TabBarSpacer } from '@/components/tab-bar-spacer';
import { useTheme } from '@/hooks/use-theme';
import { getVideo } from '@/services/appwrite';
import { clearHistory, getHistory, removeFromHistory } from '@/services/history';
import { rememberVideo } from '@/services/video-handoff';
import { historyGroup } from '@/utils/format';
import { useScrollChrome } from '@/contexts/scroll-chrome-context';
import type { Video } from '@/types/video';

interface HistoryVideo {
  video: Video;
  watchedAt: number;
}

export default function HistoryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [items, setItems] = useState<HistoryVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const { onScroll, showChrome } = useScrollChrome();

  useFocusEffect(useCallback(() => { showChrome(); }, [showChrome]));

  const load = useCallback(async () => {
    setLoading(true);
    const state = await getHistory();
    const result = await Promise.all(
      state.ids.map(async (id) => {
        try {
          const video = await getVideo(id);
          return { video, watchedAt: state.timestamps[id] || Date.now() };
        } catch {
          return null;
        }
      }),
    );
    setItems(result.filter((item): item is HistoryVideo => item !== null));
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const clear = () => {
    if (!items.length) return;
    Alert.alert('Clear history?', 'This will remove all locally saved watch history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: async () => { await clearHistory(); setItems([]); } },
    ]);
  };

  const groups = items.reduce<Record<string, HistoryVideo[]>>((acc, item) => {
    const group = historyGroup(item.watchedAt);
    (acc[group] ||= []).push(item);
    return acc;
  }, {});

  return (
    <View style={[styles.safe, { backgroundColor: theme.background }]}>
      <AppHeader />
      <FlatList
        data={Object.entries(groups)}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyExtractor={([group]) => group}
        contentContainerStyle={styles.list}
        ListFooterComponent={<TabBarSpacer />}
        ListHeaderComponent={
          <View>
            <HeaderSpacer />
            <View style={styles.heading}>
              <Text style={[styles.title, { color: theme.text }]}>Watch history</Text>
              <Pressable onPress={clear}><Text style={{ color: theme.accent, fontWeight: '700' }}>Clear</Text></Pressable>
            </View>
            {loading ? (
              <Text style={[styles.message, { color: theme.textSecondary }]}>Loading history…</Text>
            ) : items.length === 0 ? (
              <Text style={[styles.message, { color: theme.textSecondary }]}>Videos you watch will appear here.</Text>
            ) : null}
          </View>
        }
        renderItem={({ item: [group, videos] }) => (
          <View>
            <Text style={[styles.group, { color: theme.text }]}>{group}</Text>
            {videos.map(({ video }) => (
              <HistoryCard
                key={video.$id}
                video={video}
                onPress={() => {
                  rememberVideo(video);
                  router.navigate(`/video/${video.$id}`);
                }}
                onRemove={async () => {
                  await removeFromHistory(video.$id);
                  setItems((current) => current.filter((item) => item.video.$id !== video.$id));
                }}
              />
            ))}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontSize: 22, fontWeight: '800' },
  list: { paddingHorizontal: 16 },
  group: { fontSize: 16, fontWeight: '800', marginTop: 12, marginBottom: 12 },
  message: { textAlign: 'center', padding: 30 },
});
