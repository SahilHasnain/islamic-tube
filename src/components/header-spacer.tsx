import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useScrollChrome } from '@/contexts/scroll-chrome-context';

export function HeaderSpacer() {
  const { headerTranslateY, headerHeight } = useScrollChrome();
  const style = useAnimatedStyle(() => ({
    height: Math.max(0, headerHeight + headerTranslateY.value),
  }));

  return <Animated.View pointerEvents="none" style={style} />;
}
