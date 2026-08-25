import { Stack } from 'expo-router';
import { useColorScheme } from 'react-native';

import { SyncErrorBanner } from '@/components/sync-error-banner';
import { Colors } from '@/constants/theme';
import { CattleProvider } from '@/lib/cattle-store';

export default function AppLayout() {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? Colors.dark : Colors.light;

  return (
    <CattleProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          contentStyle: { backgroundColor: theme.background },
        }}>
        <Stack.Screen name="index" options={{ title: 'Herd' }} />
        <Stack.Screen name="cow/[id]" options={{ title: 'Cow' }} />
        <Stack.Screen name="new-cow" options={{ title: 'Add Cow', presentation: 'modal' }} />
      </Stack>
      <SyncErrorBanner />
    </CattleProvider>
  );
}
