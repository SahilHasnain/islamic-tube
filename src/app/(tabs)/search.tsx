import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { useSearchContext } from '@/contexts/search-context';
import { useTheme } from '@/hooks/use-theme';

export default function SearchScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { requestSearchFocus } = useSearchContext();

  useFocusEffect(
    useCallback(() => {
      requestSearchFocus();
      router.replace('/');
    }, [requestSearchFocus, router]),
  );

  return <View style={{ flex: 1, backgroundColor: theme.background }} />;
}
