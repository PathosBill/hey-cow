import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CowListItem } from '@/components/cow-list-item';
import { SortMenu } from '@/components/sort-menu';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCattle } from '@/lib/cattle-store';
import { SORT_OPTIONS, sortCattle, type SortOption } from '@/lib/sort-cattle';
import { useSyncStatus } from '@/lib/sync/engine';

const SYNC_STATUS_LABEL: Record<string, string> = {
  syncing: 'Syncing…',
  offline: 'Offline',
  error: 'Sync issue',
};

export default function HerdScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { cattle, isLoaded } = useCattle();
  const syncStatus = useSyncStatus();
  const [sort, setSort] = useState<SortOption>('name-asc');
  const [sortMenuVisible, setSortMenuVisible] = useState(false);

  const sortedCattle = useMemo(() => sortCattle(cattle, sort), [cattle, sort]);
  const sortLabel = SORT_OPTIONS.find((option) => option.value === sort)?.label ?? '';
  const syncLabel = SYNC_STATUS_LABEL[syncStatus.state];

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        {!isLoaded ? (
          <ThemedView style={styles.centered}>
            <ActivityIndicator />
          </ThemedView>
        ) : (
          <FlatList
            data={sortedCattle}
            keyExtractor={(cow) => cow.id}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => <CowListItem cow={item} />}
            ListHeaderComponent={
              cattle.length > 0 ? (
                <View style={styles.headerRow}>
                  <ThemedText type="small" themeColor="textSecondary">
                    {cattle.length} head{syncLabel ? ` · ${syncLabel}` : ''}
                  </ThemedText>
                  <Pressable onPress={() => setSortMenuVisible(true)} style={styles.sortButton}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Sort: {sortLabel} ▾
                    </ThemedText>
                  </Pressable>
                </View>
              ) : null
            }
            ListEmptyComponent={
              <ThemedView style={styles.centered}>
                <ThemedText type="subtitle" style={styles.emptyTitle}>
                  No cattle yet
                </ThemedText>
                <ThemedText themeColor="textSecondary" style={styles.emptyBody}>
                  Tap + to add your first cow, e.g. Y17 for Yellow 17.
                </ThemedText>
              </ThemedView>
            }
          />
        )}

        <Pressable
          onPress={() => router.push('/new-cow')}
          style={({ pressed }) => [
            styles.fab,
            { backgroundColor: theme.text, opacity: pressed ? 0.85 : 1 },
          ]}>
          <ThemedText style={[styles.fabLabel, { color: theme.background }]}>+</ThemedText>
        </Pressable>

        <SortMenu
          value={sort}
          onChange={setSort}
          visible={sortMenuVisible}
          onRequestClose={() => setSortMenuVisible(false)}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  listContent: {
    flexGrow: 1,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.one,
    marginLeft: Spacing.one,
  },
  sortButton: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.one,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.six,
  },
  emptyTitle: {
    textAlign: 'center',
  },
  emptyBody: {
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    right: Spacing.four,
    bottom: Spacing.four,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.25)',
    elevation: 4,
  },
  fabLabel: {
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '600',
  },
});
