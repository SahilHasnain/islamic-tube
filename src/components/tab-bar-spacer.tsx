import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useScrollChrome } from '@/contexts/scroll-chrome-context';

export function TabBarSpacer() {
  const { tabTranslateY, tabBarHeight } = useScrollChrome();
  const style = useAnimatedStyle(() => ({
    height: Math.max(0, tabBarHeight - tabTranslateY.value),
  }));

  return <Animated.View pointerEvents="none" style={style} />;
}
