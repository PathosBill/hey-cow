import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EditTimestampModal } from '@/components/edit-timestamp-modal';
import { TagBadge } from '@/components/tag-badge';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { formatTag } from '@/constants/tag-colors';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { daysSince, getLastCheckIn } from '@/lib/check-in';
import { useTheme } from '@/hooks/use-theme';
import { useCattle } from '@/lib/cattle-store';
import { formatDate, formatDateTime } from '@/lib/format-date';
import { formatLocation } from '@/lib/format-location';
import { getCurrentLocation } from '@/lib/geo';
import { persistPickedPhoto } from '@/lib/photo-storage';

const PHOTO_SIZE = 96;

export default function CowDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { cattle, addPhoto, setProfilePhoto, addNote, addCheckIn, updateNoteTimestamp, removeCow } = useCattle();
  const [draftNote, setDraftNote] = useState('');
  const [isPicking, setIsPicking] = useState(false);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  const cow = cattle.find((c) => c.id === id);

  async function savePhoto(uri: string) {
    if (!cow) return;
    setIsPicking(true);
    try {
      const persistedUri = await persistPickedPhoto(uri);
      addPhoto(cow.id, persistedUri);
    } finally {
      setIsPicking(false);
    }
  }

  async function pickFromCamera() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Camera access needed', 'Enable camera access in Settings to take photos.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) await savePhoto(result.assets[0].uri);
  }

  async function pickFromLibrary() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photo library access needed', 'Enable photo access in Settings to attach photos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) await savePhoto(result.assets[0].uri);
  }

  function handleAddPhoto() {
    if (Platform.OS === 'web') {
      pickFromLibrary();
      return;
    }
    Alert.alert('Add photo', undefined, [
      { text: 'Take Photo', onPress: pickFromCamera },
      { text: 'Choose from Library', onPress: pickFromLibrary },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function handleAddNote() {
    if (!cow) return;
    const text = draftNote.trim();
    if (!text) return;
    addNote(cow.id, text);
    setDraftNote('');
  }

  async function handleCheckIn() {
    if (!cow) return;
    setIsCheckingIn(true);
    try {
      const location = await getCurrentLocation();
      addCheckIn(cow.id, location);
    } finally {
      setIsCheckingIn(false);
    }
  }

  function handleDeleteCow() {
    if (!cow) return;
    Alert.alert('Delete cow', `Remove ${formatTag(cow.tagColor, cow.tagNumber)} and all of its photos and notes?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeCow(cow.id);
          router.back();
        },
      },
    ]);
  }

  if (!cow) {
    return (
      <ThemedView style={styles.screen}>
        <SafeAreaView style={styles.centered}>
          <ThemedText themeColor="textSecondary">This cow was removed.</ThemedText>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const lastCheckIn = getLastCheckIn(cow);
  const checkInLabel = lastCheckIn
    ? (() => {
        const days = daysSince(lastCheckIn.createdAt);
        return days === 0 ? 'Checked in today' : `${days} day${days === 1 ? '' : 's'} since check-in`;
      })()
    : 'Never checked in';

  const sortedNotes = [...cow.notes].sort((a, b) => b.createdAt - a.createdAt);
  const editingNote = editingNoteId ? cow.notes.find((n) => n.id === editingNoteId) ?? null : null;

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen options={{ title: formatTag(cow.tagColor, cow.tagNumber) }} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <TagBadge tagColor={cow.tagColor} tagNumber={cow.tagNumber} size="large" />
              <ThemedText type="small" themeColor="textSecondary">
                Added {formatDate(cow.createdAt)}
              </ThemedText>
            </View>

            <View style={[styles.checkInCard, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.checkInInfo}>
                <ThemedText type="smallBold">{checkInLabel}</ThemedText>
                {lastCheckIn && (
                  <ThemedText type="small" themeColor="textSecondary">
                    Last: {formatDateTime(lastCheckIn.createdAt)}
                    {lastCheckIn.location ? ` · ${formatLocation(lastCheckIn.location)}` : ''}
                  </ThemedText>
                )}
              </View>
              <Pressable
                onPress={handleCheckIn}
                disabled={isCheckingIn}
                style={({ pressed }) => [
                  styles.checkInButton,
                  { backgroundColor: theme.text, opacity: pressed || isCheckingIn ? 0.8 : 1 },
                ]}>
                <ThemedText style={[styles.checkInButtonLabel, { color: theme.background }]}>
                  {isCheckingIn ? 'Checking in…' : 'Check In'}
                </ThemedText>
              </Pressable>
            </View>

            <ThemedText type="smallBold" style={styles.sectionLabel}>
              Photos
            </ThemedText>
            {cow.photos.length > 0 && (
              <ThemedText type="small" themeColor="textSecondary" style={styles.photoHint}>
                Tap a photo to set it as the profile picture.
              </ThemedText>
            )}
            <FlatList
              data={cow.photos}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(photo) => photo.id}
              contentContainerStyle={styles.photoList}
              renderItem={({ item }) => {
                const isProfile = item.id === cow.profilePhotoId;
                return (
                  <Pressable onPress={() => setProfilePhoto(cow.id, item.id)} style={styles.photoWrap}>
                    <Image
                      source={{ uri: item.uri }}
                      style={[styles.photo, isProfile && { borderWidth: 3, borderColor: theme.text }]}
                      contentFit="cover"
                    />
                    {isProfile && (
                      <View style={[styles.profileBadge, { backgroundColor: theme.text }]}>
                        <ThemedText style={[styles.profileBadgeText, { color: theme.background }]}>★</ThemedText>
                      </View>
                    )}
                  </Pressable>
                );
              }}
              ListFooterComponent={
                <Pressable
                  onPress={handleAddPhoto}
                  disabled={isPicking}
                  style={({ pressed }) => [
                    styles.addPhotoTile,
                    { backgroundColor: theme.backgroundElement, opacity: pressed || isPicking ? 0.7 : 1 },
                  ]}>
                  <ThemedText style={styles.addPhotoPlus}>+</ThemedText>
                </Pressable>
              }
            />

            <ThemedText type="smallBold" style={styles.sectionLabel}>
              Notes
            </ThemedText>
            <View style={[styles.noteComposer, { backgroundColor: theme.backgroundElement }]}>
              <TextInput
                value={draftNote}
                onChangeText={setDraftNote}
                placeholder="Add a note…"
                placeholderTextColor={theme.textSecondary}
                style={[styles.noteInput, { color: theme.text }]}
                multiline
              />
              <Pressable onPress={handleAddNote} disabled={!draftNote.trim()} style={styles.noteSubmit}>
                <ThemedText themeColor={draftNote.trim() ? 'text' : 'textSecondary'} type="smallBold">
                  Add
                </ThemedText>
              </Pressable>
            </View>

            {sortedNotes.length === 0 ? (
              <ThemedText themeColor="textSecondary" style={styles.emptyNotes}>
                No notes yet.
              </ThemedText>
            ) : (
              sortedNotes.map((note) => (
                <View key={note.id} style={[styles.noteRow, { borderColor: theme.backgroundSelected }]}>
                  <View style={styles.noteHeader}>
                    <Pressable onPress={() => setEditingNoteId(note.id)} hitSlop={8}>
                      <ThemedText type="small" themeColor="textSecondary">
                        {formatDateTime(note.createdAt)} ✎
                      </ThemedText>
                    </Pressable>
                    {note.isCheckIn && (
                      <View style={[styles.checkInTag, { backgroundColor: theme.backgroundSelected }]}>
                        <ThemedText type="small">📍 Check-in</ThemedText>
                      </View>
                    )}
                  </View>
                  <ThemedText>{note.text}</ThemedText>
                  {note.location && (
                    <ThemedText type="small" themeColor="textSecondary">
                      {formatLocation(note.location)}
                    </ThemedText>
                  )}
                </View>
              ))
            )}

            <Pressable onPress={handleDeleteCow} style={styles.deleteButton}>
              <ThemedText style={styles.deleteLabel}>Delete cow</ThemedText>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>

      <EditTimestampModal
        visible={editingNote !== null}
        initialValue={editingNote?.createdAt ?? Date.now()}
        onSave={(value) => {
          if (editingNote) updateNoteTimestamp(cow.id, editingNote.id, value);
          setEditingNoteId(null);
        }}
        onCancel={() => setEditingNoteId(null)}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: Spacing.four,
    gap: Spacing.two,
    paddingBottom: Spacing.six,
  },
  header: {
    alignItems: 'flex-start',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  checkInCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    borderRadius: Spacing.three,
    padding: Spacing.three,
    marginBottom: Spacing.one,
  },
  checkInInfo: {
    flex: 1,
    gap: Spacing.half,
  },
  checkInButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  checkInButtonLabel: {
    fontWeight: '700',
    fontSize: 14,
  },
  sectionLabel: {
    marginTop: Spacing.three,
    marginBottom: Spacing.one,
  },
  photoHint: {
    marginBottom: Spacing.one,
  },
  photoList: {
    gap: Spacing.two,
  },
  photoWrap: {
    position: 'relative',
  },
  photo: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    borderRadius: Spacing.two,
  },
  profileBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBadgeText: {
    fontSize: 13,
    lineHeight: 15,
  },
  addPhotoTile: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhotoPlus: {
    fontSize: 32,
    lineHeight: 34,
    fontWeight: '600',
  },
  noteComposer: {
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.two,
  },
  noteInput: {
    fontSize: 16,
    minHeight: 40,
    maxHeight: 120,
  },
  noteSubmit: {
    alignSelf: 'flex-end',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  emptyNotes: {
    marginTop: Spacing.one,
  },
  noteRow: {
    gap: Spacing.half,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkInTag: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
  },
  deleteButton: {
    marginTop: Spacing.five,
    alignItems: 'center',
    paddingVertical: Spacing.two,
  },
  deleteLabel: {
    color: '#DB4437',
    fontWeight: '600',
  },
});
