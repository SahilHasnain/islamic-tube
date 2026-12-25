import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { View, useColorScheme } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { FilterSheetProvider } from '@/contexts/filter-sheet-context';
import { LayoutModeProvider } from '@/contexts/layout-mode-context';
import { AppThemeProvider, useThemePreference } from '@/contexts/theme-context';
import { ScrollChromeProvider } from '@/contexts/scroll-chrome-context';
import { SearchProvider } from '@/contexts/search-context';
import { useTheme } from '@/hooks/use-theme';

SplashScreen.preventAutoHideAsync();

function RootLayoutContent() {
  const colorScheme = useColorScheme();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { themeMode } = useThemePreference();
  const isVideoScreen = pathname.startsWith('/video/');

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar
        barStyle={themeMode === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
        translucent
      />
      {!isVideoScreen && insets.top > 0 && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: insets.top,
            backgroundColor: theme.background,
            zIndex: 49,
          }}
        />
      )}
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="video/[videoId]" options={{ presentation: 'card' }} />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <LayoutModeProvider>
          <ScrollChromeProvider>
            <FilterSheetProvider>
              <SearchProvider>
                <RootLayoutContent />
              </SearchProvider>
            </FilterSheetProvider>
          </ScrollChromeProvider>
        </LayoutModeProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}
