import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Text, TextInput, TouchableOpacity, Modal, Pressable, ScrollView, Alert, Image, Platform, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Star, X, Camera, ImagePlus, Trash2, Users, User, Search, Tag, MapPin } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import Avatar from '@/components/Avatar';
import { searchUsers } from '@/lib/supabase-users';
import { DURATIONS, type DurationId } from '@/constants/durations';
import { MULTIPLAYER_POSITIONS, SINGLE_PLAYER_POSITIONS } from '@/constants/positions';
import SegmentedControl from '@/components/SegmentedControl';
import PressableScale from '@/components/motion/PressableScale';
import PopOnSelect from '@/components/motion/PopOnSelect';
import { rateLimitMessage } from '@/lib/errors';
import { type, radius, elevation } from '@/constants/design';

interface TagCandidate {
  id: string;
  username: string;
  profileImage: string | null;
}

export default function AddPinModal() {
  const { theme, currentUser, addPin, createShagAuthentication } = useApp();
  // Single Player used to be an app-wide mode you switched into before
  // dropping a pin; now that it's gone, this is just a per-pin choice made
  // right here, so logging a solo visit doesn't require leaving the mode
  // switched on (or remembering to switch it back).
  const [entryMode, setEntryMode] = useState<'standard' | 'singlePlayer'>('standard');
  const isSinglePlayerEntry = entryMode === 'singlePlayer';
  const positions = isSinglePlayerEntry ? SINGLE_PLAYER_POSITIONS : MULTIPLAYER_POSITIONS;
  const [rating, setRating] = useState(0);
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationName, setLocationName] = useState('Current Location');
  const [locationStatus, setLocationStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [selectedPosition, setSelectedPosition] = useState<string>('');
  const [customPosition, setCustomPosition] = useState('');
  const [positionsWidth, setPositionsWidth] = useState(0);
  const positionCardWidth = positionsWidth ? (positionsWidth - POSITION_GAP * 2) / 3 : undefined;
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
    if (selectedPosition === 'other' && !customPosition.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Position required', 'Please specify the position');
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
        description: description.trim(),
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
      Alert.alert('Couldn\'t drop pin', rateLimitMessage(err) ?? 'Could not drop the pin. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <Modal animationType="slide" transparent={true} visible={true} onRequestClose={() => router.back()}>
      <View style={styles.overlay}>
        {/* The backdrop sits behind the sheet rather than wrapping it, so
            touches on the sheet's empty space reach the ScrollView and
            scroll instead of being swallowed by a tap handler. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={() => router.back()} accessibilityLabel="Close" />
        <View style={[styles.modalContent, { backgroundColor: theme.cardBg }]}>
          <View style={[styles.grabber, { backgroundColor: theme.border }]} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>
              {isSinglePlayerEntry ? 'Log Single Player' : 'Drop a Pin'}
            </Text>
            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: theme.surfaceMuted }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.back();
              }}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <X color={theme.textSecondary} size={18} strokeWidth={2.4} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.section}>
              <SegmentedControl
                segments={[
                  { value: 'standard', label: 'Standard', Icon: Users },
                  { value: 'singlePlayer', label: 'Single Player', Icon: User },
                ]}
                value={entryMode}
                onChange={handleEntryModeChange}
              />
            </View>

            <View style={styles.section}>
              <Text style={[styles.label, { color: theme.text }]}>Location</Text>
              {locationStatus === 'loading' ? (
                <View style={[styles.locationBox, { backgroundColor: theme.surfaceMuted, borderColor: 'transparent' }]}>
                  <ActivityIndicator size="small" color={theme.primary} />
                  <Text style={[styles.locationText, { color: theme.textSecondary }]}>Detecting location...</Text>
                </View>
              ) : locationStatus === 'error' ? (
                <TouchableOpacity
                  style={[styles.locationBox, { backgroundColor: theme.surfaceMuted, borderColor: 'transparent' }]}
                  onPress={detectLocation}
                >
                  <Text style={[styles.locationText, { color: theme.textSecondary }]}>
                    Couldn't detect location. Tap to retry.
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={[styles.locationBox, { backgroundColor: theme.surfaceMuted, borderColor: 'transparent' }]}>
                  <MapPin color={theme.primary} size={18} strokeWidth={2.3} />
                  <Text style={[styles.locationText, { color: theme.text }]} numberOfLines={2}>{locationName}</Text>
                </View>
              )}
            </View>

            <View style={styles.section}>
              <Text style={[styles.label, { color: theme.text }]}>Position</Text>
              <View style={styles.positionsGrid} onLayout={(e) => setPositionsWidth(e.nativeEvent.layout.width)}>
                {positions.map((pos) => (
                  <PressableScale
                    key={pos.id}
                    activeScale={0.95}
                    style={[
                      styles.positionCard,
                      positionCardWidth !== undefined && { width: positionCardWidth },
                      { backgroundColor: theme.surfaceMuted, borderColor: 'transparent' },
                      selectedPosition === pos.id && { borderColor: theme.primary, backgroundColor: theme.secondary },
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setSelectedPosition(pos.id);
                    }}
                  >
                    <PopOnSelect selected={selectedPosition === pos.id} style={styles.positionContent}>
                      <Image source={{ uri: pos.icon }} style={styles.positionIcon} />
                      <Text style={[styles.positionLabel, { color: theme.text }]}>{pos.label}</Text>
                    </PopOnSelect>
                  </PressableScale>
                ))}
              </View>
              {selectedPosition === 'other' && (
                <TextInput
                  style={[styles.textInput, { color: theme.text, borderColor: 'transparent', backgroundColor: theme.surfaceMuted, marginTop: 12 }]}
                  placeholder="Specify position..."
                  placeholderTextColor={theme.textSecondary}
                  value={customPosition}
                  onChangeText={setCustomPosition}
                />
              )}
            </View>

            <View style={styles.section}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, styles.labelInRow, { color: theme.text }]}>Duration</Text>
                <Text style={[styles.optional, { color: theme.textTertiary }]}>Optional</Text>
              </View>
              <View style={styles.durationGrid}>
                {DURATIONS.map((duration) => {
                  const isSelected = selectedDuration === duration.id;
                  return (
                    <PressableScale
                      key={duration.id}
                      activeScale={0.94}
                      style={[
                        styles.durationChip,
                        { backgroundColor: theme.surfaceMuted, borderColor: 'transparent' },
                        isSelected && { backgroundColor: theme.primary, borderColor: theme.primary },
                      ]}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        // Tapping the selected range again clears it, since it's optional.
                        setSelectedDuration(isSelected ? null : duration.id);
                      }}
                      testID={`duration-${duration.id}`}
                    >
                      <Text style={[styles.durationChipText, { color: isSelected ? '#FFFFFF' : theme.textSecondary }]}>
                        {duration.label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={[styles.label, { color: theme.text }]}>Rating</Text>
              <View style={styles.stars}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity
                    key={star}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setRating(star);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${star} star${star === 1 ? '' : 's'}`}
                    accessibilityState={{ selected: star <= rating }}
                  >
                    {/* Each newly filled star pops as the rating rises. */}
                    <PopOnSelect selected={star <= rating}>
                      <Star
                        color={star <= rating ? theme.starRating : theme.border}
                        fill={star <= rating ? theme.starRating : 'transparent'}
                        size={44}
                        strokeWidth={1.6}
                      />
                    </PopOnSelect>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, styles.labelInRow, { color: theme.text }]}>Description</Text>
                <Text style={[styles.optional, { color: theme.textTertiary }]}>Optional</Text>
              </View>
              <TextInput
                style={[styles.textInput, { color: theme.text, borderColor: 'transparent', backgroundColor: theme.surfaceMuted }]}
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
                    style={[styles.mediaButton, { backgroundColor: theme.surfaceMuted, borderColor: 'transparent' }]}
                    onPress={takePhoto}
                    testID="take-photo-button"
                  >
                    <Camera color={theme.primary} size={24} />
                    <Text style={[styles.mediaButtonText, { color: theme.text }]}>Camera</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.mediaButton, { backgroundColor: theme.surfaceMuted, borderColor: 'transparent' }]}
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
                  <View style={[styles.taggedUserRow, { backgroundColor: theme.surfaceMuted, borderColor: 'transparent' }]}>
                    <Avatar uri={taggedUser.profileImage} name={taggedUser.username} size={36} />
                    <Text style={[styles.taggedUserName, { color: theme.text }]}>
                      Tagged {taggedUser.username}
                    </Text>
                    <TouchableOpacity onPress={handleRemoveTaggedUser} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <X color={theme.textSecondary} size={20} />
                    </TouchableOpacity>
                  </View>
                ) : isTaggingOpen ? (
                  <View>
                    <View style={[styles.searchBox, { backgroundColor: theme.surfaceMuted, borderColor: 'transparent' }]}>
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
                              <Avatar uri={user.profileImage} name={user.username} size={36} />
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
                    style={[styles.tagPromptRow, { backgroundColor: theme.surfaceMuted, borderColor: 'transparent' }]}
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

            <PressableScale
              activeScale={0.97}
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
            </PressableScale>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const POSITION_GAP = 10;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 24,
    maxHeight: '92%',
    ...elevation.raised,
  },
  grabber: {
    width: 38,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    ...type.title1,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  labelInRow: {
    marginBottom: 0,
  },
  optional: {
    ...type.caption,
    fontWeight: '500',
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
    ...type.headline,
    fontSize: 17,
    marginBottom: 12,
  },
  locationBox: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  locationText: {
    ...type.callout,
    flex: 1,
  },
  stars: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 16,
    ...type.body,
    minHeight: 120,
    textAlignVertical: 'top',
  },
  submitButton: {
    paddingVertical: 17,
    borderRadius: radius.md + 2,
    alignItems: 'center',
    marginBottom: 20,
    ...elevation.accent,
  },
  submitButtonText: {
    ...type.headline,
    fontSize: 17,
    color: '#FFFFFF',
  },
  // flex-start, not space-between: with 5 positions the last row's two
  // cards used to sit at the far edges with a hole between them.
  positionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: POSITION_GAP,
    justifyContent: 'flex-start',
  },
  // Width comes from the grid's measured width (three per row); this is
  // only the first-frame fallback.
  positionCard: {
    width: '30%',
    aspectRatio: 1,
    borderRadius: radius.lg,
    borderWidth: 2,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  positionContent: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  positionIcon: {
    width: '66%',
    height: '66%',
    borderRadius: 10,
  },
  positionLabel: {
    ...type.caption,
    marginTop: 6,
    textAlign: 'center',
  },
  durationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    rowGap: 10,
  },
  durationChip: {
    width: '31.5%',
    paddingVertical: 11,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  durationChipText: {
    ...type.footnote,
    fontWeight: '600',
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
    paddingVertical: 15,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  mediaButtonText: {
    ...type.callout,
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
