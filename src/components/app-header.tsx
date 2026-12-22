import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';
import { isDemoMode } from '@/services/appwrite';
import { useLayoutMode } from '@/contexts/layout-mode-context';
import { useThemePreference } from '@/contexts/theme-context';

interface AppHeaderProps {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  onSubmit?: () => void;
  showSearch?: boolean;
}

export function AppHeader({
  searchValue,
  onSearchChange,
  onSubmit,
  showSearch = false,
}: AppHeaderProps) {
  const theme = useTheme();
  const router = useRouter();
  const { layoutMode, toggleLayoutMode } = useLayoutMode();
  const { themeMode, toggleTheme } = useThemePreference();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <View style={[styles.logo, { backgroundColor: theme.accent }]}>
            <Text style={styles.logoText}>▶</Text>
          </View>
          <Text style={[styles.brand, { color: theme.text }]}>Islamic Tube</Text>
          {isDemoMode && (
            <View style={[styles.demoBadge, { backgroundColor: theme.backgroundSelected }]}>
              <Text style={[styles.demoText, { color: theme.accent }]}>DEMO</Text>
            </View>
          )}
        </View>
        <Pressable
          accessibilityLabel={layoutMode === 'grid' ? 'Switch to YouTube layout' : 'Switch to grid layout'}
          onPress={toggleLayoutMode}
          style={styles.headerButton}>
          <Text style={[styles.headerButtonText, { color: theme.text }]}>
            {layoutMode === 'grid' ? '☰' : '▦'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityLabel={themeMode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          onPress={toggleTheme}
          style={styles.headerButton}>
          <Text style={[styles.headerButtonText, { color: theme.text }]}>
            {themeMode === 'dark' ? '☀' : '☾'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityLabel="Open search"
          onPress={() => router.push('/search')}
          style={styles.headerButton}>
          <Text style={[styles.searchIcon, { color: theme.text }]}>⌕</Text>
        </Pressable>
      </View>
      {showSearch && (
        <TextInput
          autoFocus
          value={searchValue}
          onChangeText={onSearchChange}
          onSubmitEditing={onSubmit}
          placeholder="Search Islamic videos"
          placeholderTextColor={theme.textTertiary}
          returnKeyType="search"
          style={[
            styles.input,
            {
              backgroundColor: theme.backgroundElement,
              borderColor: theme.border,
              color: theme.text,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: {
    width: 34,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#fff', fontSize: 13 },
  brand: { fontSize: 20, fontWeight: '800' },
  searchButton: { minWidth: 44, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  headerButton: { minWidth: 38, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  headerButtonText: { fontSize: 19 },
  searchIcon: { fontSize: 30, fontWeight: '300' },
  demoBadge: { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 3 },
  demoText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    marginTop: 10,
    fontSize: 16,
  },
});
