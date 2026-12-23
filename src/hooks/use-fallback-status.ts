import { useSyncExternalStore } from 'react';

import {
  isStaticFallbackActive,
  subscribeToFallback,
} from '@/services/appwrite';

export function useFallbackStatus() {
  return useSyncExternalStore(
    subscribeToFallback,
    isStaticFallbackActive,
    isStaticFallbackActive,
  );
}
