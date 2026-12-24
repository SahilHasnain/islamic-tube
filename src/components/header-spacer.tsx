import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useScrollChrome } from '@/contexts/scroll-chrome-context';

export function HeaderSpacer({ withSearch = false }: { withSearch?: boolean }) {
  const { headerTranslateY, headerHeight, searchHeaderHeight } = useScrollChrome();
  const height = withSearch ? searchHeaderHeight : headerHeight;
  const style = useAnimatedStyle(() => ({
    height: Math.max(0, height + headerTranslateY.value),
  }));

  return <Animated.View pointerEvents="none" style={style} />;
}
