import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { tagColorConfig } from '@/constants/tag-colors';
import type { Cow } from '@/types/cattle';

export function CowAvatar({ cow, size = 48 }: { cow: Cow; size?: number }) {
  const profilePhoto = cow.photos.find((photo) => photo.id === cow.profilePhotoId);
  const config = tagColorConfig(cow.tagColor);

  if (profilePhoto) {
    return (
      <Image
        source={{ uri: profilePhoto.uri }}
        style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]}
        contentFit="cover"
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: config.swatch,
          borderWidth: config.name === 'White' ? StyleSheet.hairlineWidth * 2 : 0,
        },
      ]}>
      <ThemedText style={[styles.letter, { color: config.onSwatch, fontSize: size * 0.32 }]}>
        {config.letter}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: '#00000011',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: '#00000022',
  },
  letter: {
    fontWeight: '700',
  },
});
