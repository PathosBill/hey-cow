import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TagBadge } from '@/components/tag-badge';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TAG_COLORS } from '@/constants/tag-colors';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCattle } from '@/lib/cattle-store';
import type { TagColor } from '@/types/cattle';

export default function NewCowScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { cattle, addCow } = useCattle();

  const [tagColor, setTagColor] = useState<TagColor | null>(null);
  const [tagNumber, setTagNumber] = useState('');

  const trimmedNumber = tagNumber.trim();
  const isValidNumber = /^\d+$/.test(trimmedNumber);
  const isDuplicate = useMemo(
    () => tagColor !== null && cattle.some((c) => c.tagColor === tagColor && c.tagNumber === trimmedNumber),
    [cattle, tagColor, trimmedNumber],
  );
  const canSave = tagColor !== null && isValidNumber && !isDuplicate;

  function handleSave() {
    if (!tagColor || !isValidNumber) return;
    if (isDuplicate) {
      Alert.alert('Tag already in use', 'A cow with this color and number already exists.');
      return;
    }
    addCow(tagColor, trimmedNumber);
    router.back();
  }

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.preview}>
            {tagColor ? (
              <TagBadge tagColor={tagColor} tagNumber={trimmedNumber || '?'} size="large" />
            ) : (
              <ThemedText themeColor="textSecondary">Pick a tag color</ThemedText>
            )}
          </View>

          <ThemedText type="smallBold" style={styles.sectionLabel}>
            Tag color
          </ThemedText>
          <View style={styles.colorGrid}>
            {TAG_COLORS.map((color) => {
              const selected = tagColor === color.name;
              return (
                <Pressable
                  key={color.name}
                  onPress={() => setTagColor(color.name)}
                  style={({ pressed }) => [
                    styles.colorSwatch,
                    {
                      backgroundColor: color.swatch,
                      borderColor: selected ? theme.text : '#00000022',
                      borderWidth: selected ? 3 : StyleSheet.hairlineWidth * 2,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}>
                  <ThemedText style={[styles.colorLetter, { color: color.onSwatch }]}>{color.letter}</ThemedText>
                </Pressable>
              );
            })}
          </View>

          <ThemedText type="smallBold" style={styles.sectionLabel}>
            Number
          </ThemedText>
          <TextInput
            value={tagNumber}
            onChangeText={setTagNumber}
            placeholder="17"
            placeholderTextColor={theme.textSecondary}
            keyboardType="number-pad"
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          {isDuplicate && (
            <ThemedText type="small" style={styles.error}>
              A cow with this tag already exists.
            </ThemedText>
          )}

          <Pressable
            onPress={handleSave}
            disabled={!canSave}
            style={({ pressed }) => [
              styles.saveButton,
              {
                backgroundColor: canSave ? theme.text : theme.backgroundSelected,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <ThemedText style={[styles.saveLabel, { color: canSave ? theme.background : theme.textSecondary }]}>
              Add cow
            </ThemedText>
          </Pressable>
        </ScrollView>
        </KeyboardAvoidingView>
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
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.four,
    gap: Spacing.two,
  },
  preview: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 72,
    marginBottom: Spacing.two,
  },
  sectionLabel: {
    marginTop: Spacing.three,
    marginBottom: Spacing.one,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  colorSwatch: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorLetter: {
    fontWeight: '700',
    fontSize: 14,
  },
  input: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 18,
  },
  error: {
    color: '#DB4437',
    marginTop: Spacing.one,
  },
  saveButton: {
    marginTop: Spacing.four,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
  },
  saveLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
});
