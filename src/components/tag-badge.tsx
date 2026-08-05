import { StyleSheet, Text, View } from 'react-native';

import { tagColorConfig, formatTag } from '@/constants/tag-colors';
import type { TagColor } from '@/types/cattle';

type Size = 'small' | 'medium' | 'large';

const SIZES: Record<Size, { paddingVertical: number; paddingHorizontal: number; fontSize: number; borderRadius: number }> = {
  small: { paddingVertical: 4, paddingHorizontal: 8, fontSize: 13, borderRadius: 8 },
  medium: { paddingVertical: 6, paddingHorizontal: 12, fontSize: 16, borderRadius: 10 },
  large: { paddingVertical: 10, paddingHorizontal: 18, fontSize: 28, borderRadius: 14 },
};

export function TagBadge({
  tagColor,
  tagNumber,
  size = 'medium',
}: {
  tagColor: TagColor;
  tagNumber: string;
  size?: Size;
}) {
  const config = tagColorConfig(tagColor);
  const sizing = SIZES[size];

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: config.swatch,
          paddingVertical: sizing.paddingVertical,
          paddingHorizontal: sizing.paddingHorizontal,
          borderRadius: sizing.borderRadius,
          borderWidth: config.name === 'White' ? StyleSheet.hairlineWidth * 2 : 0,
        },
      ]}>
      <Text style={[styles.text, { color: config.onSwatch, fontSize: sizing.fontSize }]}>
        {formatTag(tagColor, tagNumber)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderColor: '#00000022',
  },
  text: {
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
