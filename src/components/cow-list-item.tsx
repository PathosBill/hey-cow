import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { CowAvatar } from '@/components/cow-avatar';
import { TagBadge } from '@/components/tag-badge';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { daysSince, getLastCheckIn } from '@/lib/check-in';
import { useTheme } from '@/hooks/use-theme';
import type { Cow } from '@/types/cattle';

export function CowListItem({ cow }: { cow: Cow }) {
  const router = useRouter();
  const theme = useTheme();

  const lastCheckIn = getLastCheckIn(cow);
  const checkInLabel = lastCheckIn
    ? (() => {
        const days = daysSince(lastCheckIn.createdAt);
        return `Checked in ${days === 0 ? 'today' : `${days}d ago`}`;
      })()
    : 'Never checked in';

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/cow/[id]', params: { id: cow.id } })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.7 : 1 },
      ]}>
      <CowAvatar cow={cow} size={48} />
      <View style={styles.details}>
        <TagBadge tagColor={cow.tagColor} tagNumber={cow.tagNumber} size="small" />
        <ThemedText type="small" themeColor="textSecondary">
          {cow.photos.length} photo{cow.photos.length === 1 ? '' : 's'} · {cow.notes.length} note
          {cow.notes.length === 1 ? '' : 's'}
        </ThemedText>
        <ThemedText type="small" themeColor={lastCheckIn ? 'textSecondary' : 'text'}>
          {checkInLabel}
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
