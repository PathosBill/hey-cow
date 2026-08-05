import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { TagBadge } from '@/components/tag-badge';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/lib/format-date';
import type { Cow } from '@/types/cattle';

export function CowListItem({ cow }: { cow: Cow }) {
  const router = useRouter();
  const theme = useTheme();

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/cow/[id]', params: { id: cow.id } })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.7 : 1 },
      ]}>
      <TagBadge tagColor={cow.tagColor} tagNumber={cow.tagNumber} size="medium" />
      <View style={styles.details}>
        <ThemedText type="small" themeColor="textSecondary">
          {cow.photos.length} photo{cow.photos.length === 1 ? '' : 's'} · {cow.notes.length} note
          {cow.notes.length === 1 ? '' : 's'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Added {formatDate(cow.createdAt)}
        </ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        ›
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  details: {
    flex: 1,
    gap: Spacing.half,
  },
});
