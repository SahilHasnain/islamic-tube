import { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { Easing, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ScrollChromeValue {
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  showChrome: () => void;
  headerTranslateY: SharedValue<number>;
  tabTranslateY: SharedValue<number>;
  headerHeight: number;
  tabBarHeight: number;
  setHeaderLocked: (locked: boolean) => void;
}

const ScrollChromeContext = createContext<ScrollChromeValue | undefined>(undefined);

const SCROLL_THRESHOLD = 5;
const DURATION = 300;

export function ScrollChromeProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const headerHeight = insets.top + 66;
  const headerHideDistance = headerHeight + 6;
  const tabBarHeight = 60 + insets.bottom;
  const tabHideDistance = tabBarHeight + 8;

  const headerTranslateY = useSharedValue(0);
  const tabTranslateY = useSharedValue(0);
  const previousScrollY = useRef(0);
  const lastDirection = useRef<'up' | 'down'>('up');
  const needsSync = useRef(false);
  const headerLocked = useRef(false);

  const setHeaderLocked = useCallback(
    (locked: boolean) => {
      headerLocked.current = locked;
      if (locked) {
        headerTranslateY.set(0);
        tabTranslateY.set(0);
        lastDirection.current = 'up';
      }
    },
    [headerTranslateY, tabTranslateY],
  );

  const showChrome = useCallback(() => {
    headerTranslateY.set(
      withTiming(0, { duration: DURATION, easing: Easing.out(Easing.ease) }),
    );
    tabTranslateY.set(
      withTiming(0, { duration: DURATION, easing: Easing.out(Easing.ease) }),
    );
    lastDirection.current = 'up';
    needsSync.current = true;
  }, [headerTranslateY, tabTranslateY]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (headerLocked.current) {
        previousScrollY.current = 0;
        return;
      }
      const currentY = event.nativeEvent.contentOffset.y;

      if (needsSync.current) {
        previousScrollY.current = currentY;
        needsSync.current = false;
      }

      if (currentY <= 0) {
        headerTranslateY.set(
          withTiming(0, { duration: DURATION, easing: Easing.out(Easing.ease) }),
        );
        tabTranslateY.set(
          withTiming(0, { duration: DURATION, easing: Easing.out(Easing.ease) }),
        );
        previousScrollY.current = currentY;
        lastDirection.current = 'up';
        return;
      }

      const difference = currentY - previousScrollY.current;
      if (Math.abs(difference) > SCROLL_THRESHOLD) {
        const direction = difference > 0 ? 'down' : 'up';
        if (lastDirection.current !== direction) {
          lastDirection.current = direction;
          const hiding = direction === 'down';
          const easing = hiding ? Easing.in(Easing.ease) : Easing.out(Easing.ease);

          headerTranslateY.set(
            withTiming(hiding ? -headerHideDistance : 0, { duration: DURATION, easing }),
          );
          tabTranslateY.set(
            withTiming(hiding ? tabHideDistance : 0, { duration: DURATION, easing }),
          );
        }
      }

      previousScrollY.current = currentY;
    },
    [headerHideDistance, headerTranslateY, tabHideDistance, tabTranslateY],
  );

  const value = useMemo(
    () => ({
      onScroll,
      showChrome,
      headerTranslateY,
      tabTranslateY,
      headerHeight,
      tabBarHeight,
      setHeaderLocked,
    }),
    [
      onScroll,
      showChrome,
      headerTranslateY,
      tabTranslateY,
      headerHeight,
      tabBarHeight,
      setHeaderLocked,
    ],
  );

  return <ScrollChromeContext.Provider value={value}>{children}</ScrollChromeContext.Provider>;
}

export function useScrollChrome() {
  const context = useContext(ScrollChromeContext);
  if (!context) throw new Error('useScrollChrome must be used inside ScrollChromeProvider');
  return context;
}
