import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { listSources, type FeedSort } from '@/services/appwrite';
import { useTheme } from '@/hooks/use-theme';
import type { VideoSource } from '@/types/video';

interface FilterSheetValue {
  filtersOpen: boolean;
  openFilters: () => void;
  closeFilters: () => void;
  sort: FeedSort;
  setSort: (sort: FeedSort) => void;
  sourceId?: string;
  setSourceId: (sourceId?: string) => void;
  sources: VideoSource[];
}

const FilterSheetContext = createContext<FilterSheetValue | undefined>(undefined);

export function FilterSheetProvider({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, setSort] = useState<FeedSort>('forYou');
  const [sourceId, setSourceId] = useState<string | undefined>();
  const [sources, setSources] = useState<VideoSource[]>([]);

  useEffect(() => {
    listSources()
      .then(setSources)
      .catch((cause) => {
        console.error('[Sources] Load failed:', cause);
        setSources([]);
      });
  }, []);

  const openFilters = useCallback(() => setFiltersOpen(true), []);
  const closeFilters = useCallback(() => setFiltersOpen(false), []);

  const selectChannel = (nextSourceId?: string) => {
    setSort(sort === 'forYou' ? 'latest' : sort);
    setSourceId(nextSourceId);
    setFiltersOpen(false);
  };

  const value = useMemo(
    () => ({
      filtersOpen,
      openFilters,
      closeFilters,
      sort,
      setSort,
      sourceId,
      setSourceId,
      sources,
    }),
    [closeFilters, filtersOpen, openFilters, sort, sourceId, sources],
  );

  return (
    <FilterSheetContext.Provider value={value}>
      {children}
      <Modal
        animationType="slide"
        transparent
        presentationStyle="overFullScreen"
        statusBarTranslucent
        navigationBarTranslucent
        visible={filtersOpen}
        onRequestClose={closeFilters}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={closeFilters} />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.background,
                borderTopColor: theme.border,
                paddingBottom: 24,
              },
            ]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleRow}>
                <View style={[styles.sheetIcon, { backgroundColor: theme.backgroundSelected }]}>
                  <Ionicons name="options-outline" size={18} color={theme.accent} />
                </View>
                <View>
                  <Text style={[styles.sheetTitle, { color: theme.text }]}>Filters</Text>
                  <Text style={[styles.sheetSubtitle, { color: theme.textSecondary }]}>
                    {sources.length} {sources.length === 1 ? 'channel' : 'channels'} available
                  </Text>
                </View>
              </View>
              <Pressable
                accessibilityLabel="Close filters"
                onPress={closeFilters}
                hitSlop={12}
                style={[styles.sheetClose, { backgroundColor: theme.backgroundElement }]}>
                <Ionicons name="close" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.sheetSectionHeader}>
              <Text style={[styles.sheetLabel, { color: theme.textSecondary }]}>CHANNEL</Text>
              {sourceId ? (
                <Pressable onPress={() => selectChannel(undefined)}>
                  <Text style={[styles.sheetReset, { color: theme.accent }]}>Reset</Text>
                </Pressable>
              ) : null}
            </View>
            <ScrollView contentContainerStyle={styles.channelOptions}>
              {[{ $id: 'all', name: 'All channels', sourceId: '' }, ...sources].map((item) => {
                const active = !forYouActive(sort) && (item.$id === 'all' ? !sourceId : sourceId === item.sourceId);
                return (
                  <Pressable
                    key={item.$id}
                    onPress={() => selectChannel(item.$id === 'all' ? undefined : item.sourceId)}
                    style={({ pressed }) => [
                      styles.channelOption,
                      {
                        backgroundColor: active ? theme.accent : theme.backgroundElement,
                        borderColor: active ? theme.accent : theme.border,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}>
                    <View style={styles.channelOptionLeft}>
                      <Ionicons
                        name={item.$id === 'all' ? 'apps-outline' : 'tv-outline'}
                        size={18}
                        color={active ? '#fff' : theme.textSecondary}
                      />
                      <Text
                        numberOfLines={1}
                        style={[styles.channelOptionText, { color: active ? '#fff' : theme.text }]}>
                        {item.name}
                      </Text>
                    </View>
                    {active ? <Ionicons name="checkmark-circle" size={20} color="#fff" /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </FilterSheetContext.Provider>
  );
}

function forYouActive(sort: FeedSort) {
  return sort === 'forYou';
}

export function useFilterSheet() {
  const context = useContext(FilterSheetContext);
  if (!context) throw new Error('useFilterSheet must be used inside FilterSheetProvider');
  return context;
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheet: {
    maxHeight: '75%',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: { elevation: 16 },
    }),
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#9ca3af',
    marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  sheetTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: { fontSize: 18, fontWeight: '800' },
  sheetSubtitle: { fontSize: 12, marginTop: 2 },
  sheetClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sheetLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  sheetReset: { fontSize: 13, fontWeight: '700' },
  channelOptions: { gap: 8, paddingBottom: 24 },
  channelOption: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  channelOptionLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  channelOptionText: { flex: 1, fontSize: 14, fontWeight: '600' },
});
