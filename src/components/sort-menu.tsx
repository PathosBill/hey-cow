import { Modal, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SORT_OPTIONS, type SortOption } from '@/lib/sort-cattle';

export function SortMenu({
  value,
  onChange,
  visible,
  onRequestClose,
}: {
  value: SortOption;
  onChange: (value: SortOption) => void;
  visible: boolean;
  onRequestClose: () => void;
}) {
  const theme = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onRequestClose}>
      <Pressable style={styles.backdrop} onPress={onRequestClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.background }]}
          onPress={(event) => event.stopPropagation()}>
          <ThemedText type="smallBold" style={styles.title}>
            Sort by
          </ThemedText>
          {SORT_OPTIONS.map((option) => {
            const selected = option.value === value;
            return (
              <Pressable
                key={option.value}
                onPress={() => {
                  onChange(option.value);
                  onRequestClose();
                }}
                style={({ pressed }) => [
                  styles.option,
                  { backgroundColor: pressed || selected ? theme.backgroundElement : 'transparent' },
                ]}>
                <ThemedText
                  themeColor={selected ? 'text' : 'textSecondary'}
                  type={selected ? 'smallBold' : 'default'}>
                  {option.label}
                </ThemedText>
                {selected && <ThemedText>✓</ThemedText>}
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    padding: Spacing.four,
    gap: Spacing.one,
  },
  title: {
    marginBottom: Spacing.two,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.two,
  },
});
