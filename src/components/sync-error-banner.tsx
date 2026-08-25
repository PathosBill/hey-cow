import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSyncStatus } from '@/lib/sync/engine';

/** Surfaces sync errors the app can't otherwise absorb (e.g. a cross-device duplicate-tag rejection
 * arriving after a screen already optimistically saved and navigated away). */
export function SyncErrorBanner() {
  const status = useSyncStatus();
  const [dismissedMessage, setDismissedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (status.state !== 'error') setDismissedMessage(null);
  }, [status]);

  if (status.state !== 'error' || status.message === dismissedMessage) return null;

  return (
    <SafeAreaView style={styles.wrapper} edges={['top']} pointerEvents="box-none">
      <View style={styles.banner}>
        <ThemedText type="small" style={styles.text}>
          {status.count > 1 ? `${status.count} changes couldn't sync: ` : `Couldn't sync: `}
          {status.message}
        </ThemedText>
        <Pressable onPress={() => setDismissedMessage(status.message)} hitSlop={8}>
          <ThemedText type="smallBold" style={styles.text}>
            Dismiss
          </ThemedText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginHorizontal: Spacing.two,
    marginTop: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
    backgroundColor: '#DB4437',
    boxShadow: '0px 2px 6px rgba(0, 0, 0, 0.25)',
  },
  text: {
    color: '#FFFFFF',
    flexShrink: 1,
  },
});
