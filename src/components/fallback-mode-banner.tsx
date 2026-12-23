import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useFallbackStatus } from '@/hooks/use-fallback-status';

export function FallbackModeBanner() {
  const active = useFallbackStatus();
  const theme = useTheme();
  if (!active) return null;

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundSelected }]}>
      <Text style={[styles.title, { color: theme.accent }]}>📦 Limited Mode Active</Text>
      <Text style={[styles.message, { color: theme.textSecondary }]}>
        Using a cached catalog. New videos may appear after Appwrite recovers.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginHorizontal: 16, marginBottom: 8, borderRadius: 10, padding: 10 },
  title: { fontSize: 13, fontWeight: '800' },
  message: { marginTop: 2, fontSize: 12 },
});
