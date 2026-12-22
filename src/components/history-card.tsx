import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { formatDuration, formatViews } from '@/utils/format';
import type { Video } from '@/types/video';

export function HistoryCard({
  video,
  onPress,
  onRemove,
}: {
  video: Video;
  onPress: () => void;
  onRemove: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.thumbnailWrap, { backgroundColor: theme.backgroundSelected }]}>
        <Image source={{ uri: video.thumbnailUrl }} contentFit="cover" style={styles.thumbnail} />
        <View style={styles.duration}>
          <Text style={styles.durationText}>{formatDuration(video.duration)}</Text>
        </View>
      </View>
      <View style={styles.details}>
        <Text numberOfLines={2} style={[styles.title, { color: theme.text }]}>
          {video.title}
        </Text>
        <Text numberOfLines={1} style={[styles.meta, { color: theme.textSecondary }]}>
          {video.channelName} · {formatViews(video.views)} views
        </Text>
      </View>
      <Pressable accessibilityLabel="Remove from history" onPress={onRemove} hitSlop={12} style={styles.remove}>
        <Text style={[styles.removeText, { color: theme.textSecondary }]}>×</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  thumbnailWrap: { width: 140, aspectRatio: 16 / 9, borderRadius: 6, overflow: 'hidden', position: 'relative' },
  thumbnail: { width: '100%', height: '100%' },
  duration: { position: 'absolute', right: 4, bottom: 4, backgroundColor: 'rgba(0,0,0,.8)', paddingHorizontal: 4, borderRadius: 3 },
  durationText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  details: { flex: 1 },
  title: { fontSize: 14, fontWeight: '600', lineHeight: 19 },
  meta: { fontSize: 11, marginTop: 5 },
  remove: { width: 28, alignItems: 'center' },
  removeText: { fontSize: 24 },
});
