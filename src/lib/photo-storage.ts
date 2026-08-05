import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

function ensurePhotosDirectory(): Directory {
  const photosDirectory = new Directory(Paths.document, 'cattle-photos');
  if (!photosDirectory.exists) {
    photosDirectory.create({ idempotent: true, intermediates: true });
  }
  return photosDirectory;
}

/**
 * Image picker results live in a cache/temp location that the OS can clear.
 * Copy the picked asset into the app's documents directory so it survives restarts.
 * expo-file-system has no native backing on web, so the picked uri is used as-is there.
 */
export async function persistPickedPhoto(pickedUri: string): Promise<string> {
  if (Platform.OS === 'web') {
    return pickedUri;
  }
  const photosDirectory = ensurePhotosDirectory();
  const extension = pickedUri.split('.').pop()?.split('?')[0] || 'jpg';
  const source = new File(pickedUri);
  const destination = new File(photosDirectory, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`);
  await source.copy(destination);
  return destination.uri;
}

export function deletePhotoFile(uri: string) {
  if (Platform.OS === 'web') return;
  const file = new File(uri);
  if (file.exists) {
    file.delete();
  }
}
