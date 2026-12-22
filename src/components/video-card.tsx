import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { formatDuration, formatRelativeDate, formatViews } from '@/utils/format';
import type { Video } from '@/types/video';

interface VideoCardProps {
  video: Video;
  onPress: () => void;
  variant?: 'youtube' | 'grid';
}

export function VideoCard({ video, onPress, variant = 'youtube' }: VideoCardProps) {
  const theme = useTheme();
  const isGrid = variant === 'grid';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        isGrid && styles.gridCard,
        { opacity: pressed ? 0.72 : 1 },
      ]}>
      <View style={[styles.thumbnailWrap, { backgroundColor: theme.backgroundSelected }]}>
        {video.thumbnailUrl ? (
          <Image source={{ uri: video.thumbnailUrl }} contentFit="cover" transition={200} style={styles.thumbnail} />
        ) : (
          <Text style={[styles.noThumbnail, { color: theme.textTertiary }]}>No thumbnail</Text>
        )}
        <View style={styles.duration}>
          <Text style={styles.durationText}>{formatDuration(video.duration)}</Text>
        </View>
      </View>
      <View style={[styles.content, isGrid && styles.gridContent]}>
        <View style={styles.titleColumn}>
          <Text numberOfLines={2} style={[styles.title, { color: theme.text }]}>
            {video.title}
          </Text>
          <Text numberOfLines={isGrid ? 1 : 2} style={[styles.metadata, { color: theme.textSecondary }]}>
            {isGrid
              ? `${formatViews(video.views)} views · ${formatRelativeDate(video.uploadDate)}`
              : `${video.channelName} · ${formatViews(video.views)} views · ${formatRelativeDate(video.uploadDate)}`}
          </Text>
        </View>
        <Text style={[styles.menu, { color: theme.textSecondary }]}>⋮</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 20 },
  gridCard: { flex: 1, marginBottom: 12, minWidth: 0 },
  thumbnailWrap: { width: '100%', aspectRatio: 16 / 9, position: 'relative' },
  thumbnail: { width: '100%', height: '100%' },
  noThumbnail: { flex: 1, textAlign: 'center', textAlignVertical: 'center' },
  duration: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  durationText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  content: { flexDirection: 'row', paddingHorizontal: 12, paddingTop: 10, gap: 8 },
  gridContent: { paddingHorizontal: 4, paddingTop: 7 },
  titleColumn: { flex: 1 },
  title: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  metadata: { fontSize: 12, lineHeight: 18, marginTop: 4 },
  menu: { fontSize: 22, paddingHorizontal: 4 },
});
