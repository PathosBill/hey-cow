import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CowListItem } from '@/components/cow-list-item';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCattle } from '@/lib/cattle-store';

export default function HerdScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { cattle, isLoaded } = useCattle();

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        {!isLoaded ? (
          <ThemedView style={styles.centered}>
            <ActivityIndicator />
          </ThemedView>
        ) : (
          <FlatList
            data={cattle}
            keyExtractor={(cow) => cow.id}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => <CowListItem cow={item} />}
            ListHeaderComponent={
              cattle.length > 0 ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.count}>
                  {cattle.length} head
                </ThemedText>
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
  count: {
    marginBottom: Spacing.one,
    marginLeft: Spacing.one,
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
