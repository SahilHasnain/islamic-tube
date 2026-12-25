import AsyncStorage from '@react-native-async-storage/async-storage';

const HISTORY_KEY = '@islamic_tube_watch_history';
const TIMESTAMPS_KEY = '@islamic_tube_watch_timestamps';
const SEARCH_KEY = '@islamic_tube_search_history';
const MAX_HISTORY = 100;

export interface HistoryState {
  ids: string[];
  timestamps: Record<string, number>;
}

export async function getHistory(): Promise<HistoryState> {
  const [idsValue, timestampsValue] = await Promise.all([
    AsyncStorage.getItem(HISTORY_KEY),
    AsyncStorage.getItem(TIMESTAMPS_KEY),
  ]);
  try {
    return {
      ids: idsValue ? (JSON.parse(idsValue) as string[]) : [],
      timestamps: timestampsValue
        ? (JSON.parse(timestampsValue) as Record<string, number>)
        : {},
    };
  } catch {
    return { ids: [], timestamps: {} };
  }
}

export async function addToHistory(videoId: string) {
  const state = await getHistory();
  const ids = [videoId, ...state.ids.filter((id) => id !== videoId)].slice(
    0,
    MAX_HISTORY,
  );
  const timestamps = { ...state.timestamps, [videoId]: Date.now() };
  await Promise.all([
    AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(ids)),
    AsyncStorage.setItem(TIMESTAMPS_KEY, JSON.stringify(timestamps)),
  ]);
}

export async function removeFromHistory(videoId: string) {
  const state = await getHistory();
  const timestamps = { ...state.timestamps };
  delete timestamps[videoId];
  await Promise.all([
    AsyncStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(state.ids.filter((id) => id !== videoId)),
    ),
    AsyncStorage.setItem(TIMESTAMPS_KEY, JSON.stringify(timestamps)),
  ]);
}

export async function clearHistory() {
  await Promise.all([
    AsyncStorage.removeItem(HISTORY_KEY),
    AsyncStorage.removeItem(TIMESTAMPS_KEY),
  ]);
}

export async function getSearchHistory(): Promise<string[]> {
  const value = await AsyncStorage.getItem(SEARCH_KEY);
  try {
    return value ? (JSON.parse(value) as string[]) : [];
  } catch {
    return [];
  }
}

export async function addSearchHistory(query: string): Promise<string[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return getSearchHistory();
  const history = await getSearchHistory();
  const next = [cleanQuery, ...history.filter((item) => item.toLowerCase() !== cleanQuery.toLowerCase())].slice(0, 10);
  await AsyncStorage.setItem(SEARCH_KEY, JSON.stringify(next));
  return next;
}

export async function removeSearchHistory(query: string): Promise<string[]> {
  const history = await getSearchHistory();
  const next = history.filter((item) => item !== query);
  await AsyncStorage.setItem(SEARCH_KEY, JSON.stringify(next));
  return next;
}

export async function clearSearchHistory(): Promise<void> {
  await AsyncStorage.removeItem(SEARCH_KEY);
}
