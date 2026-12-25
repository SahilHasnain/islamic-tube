import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';
import { isDemoMode } from '@/services/appwrite';
import { useLayoutMode } from '@/contexts/layout-mode-context';
import { useSearchContext } from '@/contexts/search-context';
import { useThemePreference } from '@/contexts/theme-context';
import { useScrollChrome } from '@/contexts/scroll-chrome-context';

interface AppHeaderProps {
  onOpenFilters?: () => void;
}

export function AppHeader({ onOpenFilters }: AppHeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { layoutMode, toggleLayoutMode } = useLayoutMode();
  const { themeMode, toggleTheme } = useThemePreference();
  const { headerTranslateY } = useScrollChrome();
  const {
    isSearchActive,
    searchInput,
    setSearchInput,
    deactivateSearch,
    searchFocusNonce,
    setSearchFocused,
  } = useSearchContext();
  const inputRef = useRef<TextInput>(null);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: headerTranslateY.value }],
  }));

  useEffect(() => {
    if (!isSearchActive) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(timer);
  }, [isSearchActive, searchFocusNonce]);

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: theme.background, paddingTop: insets.top + 12 },
        animatedStyle,
      ]}>
      {isSearchActive ? (
        <View style={styles.searchRow}>
          <Pressable
            accessibilityLabel="Close search"
            onPress={deactivateSearch}
            hitSlop={8}
            style={styles.searchBack}>
            <Ionicons name="chevron-back" size={24} color={theme.text} />
          </Pressable>
          <View
            style={[
              styles.searchPill,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
            <Ionicons name="search-outline" size={18} color={theme.textTertiary} />
            <TextInput
              ref={inputRef}
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder="Search Islamic videos"
              placeholderTextColor={theme.textTertiary}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              style={[styles.searchInput, { color: theme.text }]}
            />
            {searchInput.length > 0 ? (
              <Pressable
                accessibilityLabel="Clear search"
                onPress={() => {
                  setSearchInput('');
                  inputRef.current?.focus();
                }}
                hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={theme.textTertiary} />
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : (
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
            accessibilityLabel="Open more filters"
            accessibilityState={{ disabled: !onOpenFilters }}
            disabled={!onOpenFilters}
            onPress={onOpenFilters}
            style={({ pressed }) => [
              styles.headerButton,
              pressed && onOpenFilters && styles.headerButtonPressed,
            ]}>
            <Ionicons
              name="options-outline"
              size={22}
              color={onOpenFilters ? theme.text : theme.textTertiary}
            />
          </Pressable>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 50,
    elevation: 5,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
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
  headerButton: { minWidth: 38, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  headerButtonPressed: { opacity: 0.6 },
  headerButtonText: { fontSize: 19 },
  demoBadge: { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 3 },
  demoText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  searchBack: { width: 36, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  searchPill: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
});
