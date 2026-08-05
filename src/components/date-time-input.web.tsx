import { createElement, useEffect, useState } from 'react';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

function toLocalInputValue(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function DateTimeInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const theme = useTheme();
  const [text, setText] = useState(() => toLocalInputValue(value));

  useEffect(() => {
    setText(toLocalInputValue(value));
  }, [value]);

  return createElement('input', {
    type: 'datetime-local',
    value: text,
    onChange: (event: { target: { value: string } }) => {
      const next = event.target.value;
      setText(next);
      const parsed = new Date(next);
      if (!Number.isNaN(parsed.getTime())) {
        onChange(parsed.getTime());
      }
    },
    style: {
      borderRadius: Spacing.two,
      padding: Spacing.two,
      fontSize: 16,
      color: theme.text,
      backgroundColor: theme.backgroundElement,
      border: 'none',
      fontFamily: 'inherit',
      width: '100%',
      boxSizing: 'border-box',
    },
  });
}
