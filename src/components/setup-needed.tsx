import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

/** Shown instead of the app when the build has no Supabase keys, so a misconfigured build explains itself rather than crashing. */
export function SetupNeeded() {
  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.content}>
        <ThemedText type="title" style={styles.centered}>
          Hey Cow
        </ThemedText>
        <ThemedText type="smallBold" style={styles.centered}>
          Sync isn&apos;t set up in this build
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centered}>
          The app needs EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env, fill in
          your Supabase project&apos;s values, then restart with `npx expo start -c`.
        </ThemedText>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  centered: {
    textAlign: 'center',
  },
});
