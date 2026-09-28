import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Text, TextInput, TouchableOpacity, Modal, Pressable, ScrollView, Alert, Image, Platform, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Star, X, Camera, ImagePlus, Trash2, Users, User, Search, Tag } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { searchUsers } from '@/lib/supabase-users';
import { DURATIONS, type DurationId } from '@/constants/durations';

interface TagCandidate {
  id: string;
  username: string;
  profileImage: string | null;
}

const otherPositionIcon = Image.resolveAssetSource(require('@/assets/images/other-category-icon.png')).uri;

const multiplayerPositions = [
  { id: 'missionary', label: 'Missionary', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/wjlzk8ke65lz2v49gdtq3' },
  { id: 'doggy', label: 'Doggy', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/7hrn6wsf79k5lby6zkp59' },
  { id: 'cowgirl', label: 'Cowgirl', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/4gkzwx9g8178azhzxqoty' },
  { id: '69', label: '69', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/5p61150ij4fmouf31sxvx' },
  { id: 'other', label: 'Other', icon: otherPositionIcon },
];

const singlePlayerPositions = [
  { id: 'position1', label: 'Position 1', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/wpikc0g06ei65oyjnml8b' },
  { id: 'position2', label: 'Position 2', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/v9f32j8o72psr4liapeyn' },
];

export default function AddPinModal() {
  const { theme, currentUser, addPin, createShagAuthentication } = useApp();
  // Single Player used to be an app-wide mode you switched into before
  // dropping a pin; now that it's gone, this is just a per-pin choice made
  // right here, so logging a solo visit doesn't require leaving the mode
  // switched on (or remembering to switch it back).
  const [entryMode, setEntryMode] = useState<'standard' | 'singlePlayer'>('standard');
  const isSinglePlayerEntry = entryMode === 'singlePlayer';
  const positions = isSinglePlayerEntry ? singlePlayerPositions : multiplayerPositions;
  const [rating, setRating] = useState(0);
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationName, setLocationName] = useState('Current Location');
  const [locationStatus, setLocationStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [selectedPosition, setSelectedPosition] = useState<string>('');
  const [customPosition, setCustomPosition] = useState('');
  const [selectedDuration, setSelectedDuration] = useState<DurationId | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  // Optional "tag a partner to authenticate this shag" - Standard pins only
  // (see handleEntryModeChange below, which clears this when switching to
  // Single Player). Search mirrors friends.tsx's user search exactly:
  // debounced searchUsers() call, not limited to existing friends.
  const [isTaggingOpen, setIsTaggingOpen] = useState(false);
  const [taggedUser, setTaggedUser] = useState<TagCandidate | null>(null);
  const [tagQuery, setTagQuery] = useState('');
  const [tagDebouncedQuery, setTagDebouncedQuery] = useState('');
  const [tagSearchResults, setTagSearchResults] = useState<TagCandidate[]>([]);
  const [tagSearchLoading, setTagSearchLoading] = useState(false);
  const tagDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const detectLocation = React.useCallback(async () => {
    setLocationStatus('loading');
    try {
      const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 12000));
      const currentLocation = await Promise.race([
        Location.getCurrentPositionAsync({}),
        timeout,
      ]);

      if (!currentLocation) {
        setLocationStatus('error');
        return;
      }

      setLocation(currentLocation);
      setLocationStatus('ready');

      try {
        const reverseGeocode = await Location.reverseGeocodeAsync({
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
        });

        if (reverseGeocode[0]) {
          const place = reverseGeocode[0];
          const name = [place.name, place.city, place.region].filter(Boolean).join(', ');
          setLocationName(name || 'Current Location');
        }
      } catch (geocodeErr) {
        // Reverse geocoding is a nice-to-have label — the pin still has real
        // coordinates from getCurrentPositionAsync, so don't block on this.
        console.error('Reverse geocode failed:', geocodeErr);
      }
    } catch (err) {
      console.error('Failed to get location for new pin:', err);
      setLocationStatus('error');
    }
  }, []);

  useEffect(() => {
    detectLocation();
  }, [detectLocation]);

  const takePhoto = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Camera access is required to take photos.');
        return;
      }
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
    }
  };

  const pickFromLibrary = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
    }
  };

  const removeImage = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedImage(null);
  };

  const handleEntryModeChange = (next: 'standard' | 'singlePlayer') => {
    if (next === entryMode) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setEntryMode(next);
    // The two modes have different position lists, so a selection made in
    // one doesn't carry a meaningful match into the other.
    setSelectedPosition('');
    setCustomPosition('');
    // A Single Player entry has no second person to tag/authenticate.
    if (next === 'singlePlayer') {
      setIsTaggingOpen(false);
      setTaggedUser(null);
      setTagQuery('');
      setTagDebouncedQuery('');
      setTagSearchResults([]);
    }
  };

  useEffect(() => {
    if (tagDebounceTimerRef.current) {
      clearTimeout(tagDebounceTimerRef.current);
    }
    if (tagQuery.trim().length === 0) {
      setTagDebouncedQuery('');
      return;
    }
    tagDebounceTimerRef.current = setTimeout(() => {
      setTagDebouncedQuery(tagQuery.trim());
    }, 400);
    return () => {
      if (tagDebounceTimerRef.current) {
        clearTimeout(tagDebounceTimerRef.current);
      }
    };
  }, [tagQuery]);

  useEffect(() => {
    if (tagDebouncedQuery.length < 1) {
      setTagSearchResults([]);
      return;
    }
    let cancelled = false;
    setTagSearchLoading(true);
    searchUsers(tagDebouncedQuery, currentUser ? [currentUser.id] : [])
      .then((results) => {
        if (!cancelled) setTagSearchResults(results);
      })
      .catch((err) => {
        console.error('Failed to search users to tag:', err);
        if (!cancelled) setTagSearchResults([]);
      })
      .finally(() => {
        if (!cancelled) setTagSearchLoading(false);
      });
    return () => { cancelled = true; };
  }, [tagDebouncedQuery, currentUser]);

  const handleSelectTagCandidate = (user: TagCandidate) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTaggedUser(user);
    setIsTaggingOpen(false);
    setTagQuery('');
    setTagDebouncedQuery('');
    setTagSearchResults([]);
  };

  const handleRemoveTaggedUser = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTaggedUser(null);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (rating === 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Rating required', 'Please select a rating');
      return;
    }
    if (!selectedPosition) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Position required', 'Please select a position');
      return;
    }
    if (!isSinglePlayerEntry && selectedPosition === 'other' && !customPosition.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Position required', 'Please specify the position');
      return;
    }
    if (!description.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Description required', 'Please add a description');
      return;
    }
    if (!location) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Location error', 'Unable to get your location');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsSubmitting(true);

    try {
      const createdPin = await addPin({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        rating,
        description,
        locationName,
        isSinglePlayer: isSinglePlayerEntry,
        position: selectedPosition === 'other' ? customPosition : selectedPosition,
        duration: selectedDuration,
        image: selectedImage,
      });

      // Tagging is best-effort and never blocks the pin itself from being
      // created - if it fails, the pin still exists, just unauthenticated,
      // and the owner can tag someone from the map later.
      if (!isSinglePlayerEntry && taggedUser) {
        try {
          await createShagAuthentication(
            createdPin.id,
            taggedUser.id,
            taggedUser.username,
            createdPin.locationName,
            createdPin.description,
          );
        } catch (tagErr) {
          console.error('Failed to send shag authentication tag:', tagErr);
          Alert.alert(
            'Pin created',
            `Your pin was dropped, but tagging ${taggedUser.username} failed. You can try tagging them again from the pin later.`,
          );
        }
      }

      router.back();
    } catch (err) {
      console.error('Failed to create pin:', err);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Something went wrong', 'Could not drop the pin. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <Modal animationType="slide" transparent={true} visible={true} onRequestClose={() => router.back()}>
      <Pressable style={styles.overlay} onPress={() => router.back()}>
        <Pressable style={[styles.modalContent, { backgroundColor: theme.cardBg }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.primary }]}>
              {isSinglePlayerEntry ? 'Log Single Player' : 'Drop Pin'}
            </Text>
            <TouchableOpacity onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.back();
            }}>
              <X color={theme.textSecondary} size={28} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.section}>
              <View style={[styles.entryModeToggle, { backgroundColor: theme.background, borderColor: theme.border }]}>
                <TouchableOpacity
                  style={[
                    styles.entryModeOption,
                    entryMode === 'standard' && { backgroundColor: theme.primary },
                  ]}
                  onPress={() => handleEntryModeChange('standard')}
                >
                  <Users color={entryMode === 'standard' ? '#FFFFFF' : theme.textSecondary} size={18} />
                  <Text style={[styles.entryModeLabel, { color: entryMode === 'standard' ? '#FFFFFF' : theme.textSecondary }]}>
                    Standard
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.entryModeOption,
                    entryMode === 'singlePlayer' && { backgroundColor: theme.primary },
                  ]}
                  onPress={() => handleEntryModeChange('singlePlayer')}
                >
                  <User color={entryMode === 'singlePlayer' ? '#FFFFFF' : theme.textSecondary} size={18} />
                  <Text style={[styles.entryModeLabel, { color: entryMode === 'singlePlayer' ? '#FFFFFF' : theme.textSecondary }]}>
                    Single Player
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={[styles.label, { color: theme.text }]}>Location</Text>
              {locationStatus === 'loading' ? (
                <View style={[styles.locationBox, { backgroundColor: theme.background, borderColor: theme.border }]}>
                  <ActivityIndicator size="small" color={theme.primary} />
                  <Text style={[styles.locationText, { color: theme.textSecondary }]}>Detecting location...</Text>
                </View>
              ) : locationStatus === 'error' ? (
                <TouchableOpacity
                  style={[styles.locationBox, { backgroundColor: theme.background, borderColor: theme.border }]}
                  onPress={detectLocation}
                >
                  <Text style={[styles.locationText, { color: theme.textSecondary }]}>
                    Couldn't detect location. Tap to retry.
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={[styles.locationBox, { backgroundColor: theme.background, borderColor: theme.border }]}>
                  <Text style={[styles.locationText, { color: theme.text }]}>{locationName}</Text>
                </View>
              )}
            </View>

            <View style={styles.section}>
              <Text style={[styles.label, { color: theme.text }]}>Position</Text>
              <View style={styles.positionsGrid}>
                {positions.map((pos) => (
                  <TouchableOpacity
                    key={pos.id}
                    style={[
                      styles.positionCard,
                      { backgroundColor: theme.background, borderColor: theme.border },
                      selectedPosition === pos.id && { borderColor: theme.primary, borderWidth: 3 },
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setSelectedPosition(pos.id);
                    }}
                  >
                    <Image source={{ uri: pos.icon }} style={styles.positionIcon} />
                    <Text style={[styles.positionLabel, { color: theme.text }]}>{pos.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {!isSinglePlayerEntry && selectedPosition === 'other' && (
                <TextInput
                  style={[styles.textInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.background, marginTop: 12 }]}
                  placeholder="Specify position..."
                  placeholderTextColor={theme.textSecondary}
                  value={customPosition}
                  onChangeText={setCustomPosition}
                />
              )}
            </View>

            <View style={styles.section}>
              <Text style={[styles.label, { color: theme.text }]}>Duration (optional)</Text>
              <View style={styles.durationGrid}>
                {DURATIONS.map((duration) => {
                  const isSelected = selectedDuration === duration.id;
                  return (
                    <TouchableOpacity
                      key={duration.id}
                      style={[
                        styles.durationChip,
                        { backgroundColor: theme.background, borderColor: theme.border },
                        isSelected && { backgroundColor: theme.primary, borderColor: theme.primary },
                      ]}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        // Tapping the selected range again clears it, since it's optional.
                        setSelectedDuration(isSelected ? null : duration.id);
                      }}
                      testID={`duration-${duration.id}`}
                    >
                      <Text style={[styles.durationChipText, { color: isSelected ? '#FFFFFF' : theme.text }]}>
                        {duration.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={[styles.label, { color: theme.text }]}>Rating</Text>
              <View style={styles.stars}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity key={star} onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setRating(star);
                  }}>
                    <Star
                      color={star <= rating ? theme.primary : theme.border}
                      fill={star <= rating ? theme.primary : 'transparent'}
                      size={48}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={[styles.label, { color: theme.text }]}>Description</Text>
              <TextInput
                style={[styles.textInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.background }]}
                placeholder="Share the details..."
                placeholderTextColor={theme.textSecondary}
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={4}
              />
            </View>

            <View style={styles.section}>
              <Text style={[styles.label, { color: theme.text }]}>Photo</Text>
              {selectedImage ? (
                <View style={styles.imagePreviewContainer}>
                  <Image source={{ uri: selectedImage }} style={styles.imagePreview} />
                  <TouchableOpacity
                    style={[styles.removeImageButton, { backgroundColor: theme.primary }]}
                    onPress={removeImage}
                    testID="remove-image-button"
                  >
                    <Trash2 color="#FFFFFF" size={18} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.mediaButtons}>
                  <TouchableOpacity
                    style={[styles.mediaButton, { backgroundColor: theme.background, borderColor: theme.border }]}
                    onPress={takePhoto}
                    testID="take-photo-button"
                  >
                    <Camera color={theme.primary} size={24} />
                    <Text style={[styles.mediaButtonText, { color: theme.text }]}>Camera</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.mediaButton, { backgroundColor: theme.background, borderColor: theme.border }]}
                    onPress={pickFromLibrary}
                    testID="pick-image-button"
                  >
                    <ImagePlus color={theme.primary} size={24} />
                    <Text style={[styles.mediaButtonText, { color: theme.text }]}>Gallery</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {!isSinglePlayerEntry && (
              <View style={styles.section}>
                <Text style={[styles.label, { color: theme.text }]}>Authenticate (optional)</Text>
                {taggedUser ? (
                  <View style={[styles.taggedUserRow, { backgroundColor: theme.background, borderColor: theme.border }]}>
                    <View style={[styles.tagAvatar, { backgroundColor: theme.secondary }]}>
                      {taggedUser.profileImage ? (
                        <Image source={{ uri: taggedUser.profileImage }} style={styles.tagAvatarImage} />
                      ) : (
                        <Text style={[styles.tagAvatarText, { color: theme.primary }]}>
                          {taggedUser.username[0]?.toUpperCase() ?? '?'}
                        </Text>
                      )}
                    </View>
                    <Text style={[styles.taggedUserName, { color: theme.text }]}>
                      Tagged {taggedUser.username}
                    </Text>
                    <TouchableOpacity onPress={handleRemoveTaggedUser} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <X color={theme.textSecondary} size={20} />
                    </TouchableOpacity>
                  </View>
                ) : isTaggingOpen ? (
                  <View>
                    <View style={[styles.searchBox, { backgroundColor: theme.background, borderColor: theme.border }]}>
                      <Search color={theme.textSecondary} size={18} />
                      <TextInput
                        style={[styles.searchInput, { color: theme.text }]}
                        placeholder="Search by username..."
                        placeholderTextColor={theme.textSecondary}
                        value={tagQuery}
                        onChangeText={setTagQuery}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoFocus
                      />
                      <TouchableOpacity onPress={() => { setIsTaggingOpen(false); setTagQuery(''); setTagDebouncedQuery(''); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <X color={theme.textSecondary} size={18} />
                      </TouchableOpacity>
                    </View>
                    {tagDebouncedQuery.length >= 1 && (
                      tagSearchLoading ? (
                        <View style={styles.tagSearchLoading}>
                          <ActivityIndicator size="small" color={theme.primary} />
                        </View>
                      ) : tagSearchResults.length > 0 ? (
                        <ScrollView style={[styles.tagResultsList, { borderColor: theme.border }]} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
                          {tagSearchResults.map(user => (
                            <TouchableOpacity
                              key={user.id}
                              style={styles.tagResultRow}
                              onPress={() => handleSelectTagCandidate(user)}
                            >
                              <View style={[styles.tagAvatar, { backgroundColor: theme.secondary }]}>
                                {user.profileImage ? (
                                  <Image source={{ uri: user.profileImage }} style={styles.tagAvatarImage} />
                                ) : (
                                  <Text style={[styles.tagAvatarText, { color: theme.primary }]}>
                                    {user.username[0]?.toUpperCase() ?? '?'}
                                  </Text>
                                )}
                              </View>
                              <Text style={[styles.tagResultName, { color: theme.text }]}>{user.username}</Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      ) : (
                        <Text style={[styles.tagNoResults, { color: theme.textSecondary }]}>
                          No users found matching "{tagDebouncedQuery}"
                        </Text>
                      )
                    )}
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[styles.tagPromptRow, { backgroundColor: theme.background, borderColor: theme.border }]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setIsTaggingOpen(true);
                    }}
                  >
                    <Tag color={theme.primary} size={20} />
                    <Text style={[styles.tagPromptText, { color: theme.text }]}>
                      Tag someone to authenticate this shag
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <TouchableOpacity
              style={[styles.submitButton, { backgroundColor: theme.primary, opacity: isSubmitting ? 0.7 : 1 }]}
              onPress={handleSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitButtonText}>
                  {isSinglePlayerEntry ? 'Log Experience' : 'Drop Pin'}
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
  },
  section: {
    marginBottom: 24,
  },
  entryModeToggle: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  entryModeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  entryModeLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  locationBox: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  locationText: {
    fontSize: 15,
    fontWeight: '600',
  },
  stars: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    fontSize: 15,
    minHeight: 120,
    textAlignVertical: 'top',
  },
  submitButton: {
    paddingVertical: 18,
    borderRadius: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  positionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  positionCard: {
    width: '30%',
    aspectRatio: 1,
    borderRadius: 16,
    borderWidth: 2,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  positionIcon: {
    width: '70%',
    height: '70%',
    borderRadius: 8,
  },
  positionLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },
  durationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  durationChip: {
    width: '31%',
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
  },
  durationChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  mediaButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  mediaButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  mediaButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  imagePreviewContainer: {
    position: 'relative',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    borderRadius: 16,
  },
  removeImageButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagPromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  tagPromptText: {
    fontSize: 14,
    fontWeight: '600',
  },
  taggedUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  taggedUserName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  tagAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagAvatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  tagAvatarText: {
    fontSize: 14,
    fontWeight: '700',
  },
  tagSearchLoading: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  tagResultsList: {
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1,
    maxHeight: 220,
    overflow: 'hidden',
  },
  tagResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  tagResultName: {
    fontSize: 14,
    fontWeight: '600',
  },
  tagNoResults: {
    marginTop: 8,
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 8,
  },
});
