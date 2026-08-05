import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

function toDateText(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toTimeText(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function DateTimeInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const theme = useTheme();
  const [dateText, setDateText] = useState(() => toDateText(value));
  const [timeText, setTimeText] = useState(() => toTimeText(value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDateText(toDateText(value));
    setTimeText(toTimeText(value));
    setInvalid(false);
  }, [value]);

  function commit(nextDate: string, nextTime: string) {
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nextDate);
    const timeMatch = /^(\d{2}):(\d{2})$/.exec(nextTime);
    if (!dateMatch || !timeMatch) {
      setInvalid(true);
      return;
    }
    const [, year, month, day] = dateMatch;
    const [, hour, minute] = timeMatch;
    const parsed = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
    if (Number.isNaN(parsed.getTime())) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onChange(parsed.getTime());
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            Date
          </ThemedText>
          <TextInput
            value={dateText}
            onChangeText={(text) => {
              setDateText(text);
              commit(text, timeText);
            }}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={theme.textSecondary}
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
        </View>
        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            Time (24h)
          </ThemedText>
          <TextInput
            value={timeText}
            onChangeText={(text) => {
              setTimeText(text);
              commit(dateText, text);
            }}
            placeholder="HH:MM"
            placeholderTextColor={theme.textSecondary}
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
        </View>
      </View>
      {invalid && (
        <ThemedText type="small" style={styles.error}>
          Use YYYY-MM-DD and 24-hour HH:MM.
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  field: {
    flex: 1,
    gap: Spacing.half,
  },
  input: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  error: {
    color: '#DB4437',
  },
});
