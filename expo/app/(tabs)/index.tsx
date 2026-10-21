import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, Alert, Platform, Image, Animated, ScrollView, FlatList, ActivityIndicator, Linking } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { MapPin, MapPinPlus, Star, X, Navigation, Clock, User, Users, Globe, Layers, BadgeCheck, Flag, Timer, Tag, Trash2, ChevronsUpDown } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { semanticColors, chromeIconActive, pastel } from '@/constants/colors';
import GlowIsland from '@/components/GlowIsland';
import PressableScale from '@/components/motion/PressableScale';
import { type, radius, elevation } from '@/constants/design';
import type { Pin, PinScope } from '@/types';
import { getDurationLabel } from '@/constants/durations';
import { findPosition } from '@/constants/positions';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import { usePinActions } from '@/hooks/usePinActions';
import SessionStats from '@/components/SessionStats';
import { rateLimitMessage } from '@/lib/errors';

const pinScopeConfig: Record<PinScope, { label: string; Icon: typeof User }> = {
  mine: { label: 'My Pins', Icon: User },
  friends: { label: 'Friends', Icon: Users },
  global: { label: 'Global', Icon: Globe },
};

// Shared with Drop Pin / Personal, so Single Player positions get their own
// icons instead of falling back to Other.
const getPositionIcon = (pin: Pin): string => findPosition(pin.position).icon;

/** Fixed height every pin-detail page snaps to when swiping through a
 * multi-pin location stack - lets FlatList page cleanly between pins.
 * Shorter when none of the stack's pins has a photo, so a text-only card
 * doesn't end in a large empty area. Longer content scrolls within the page. */
const PIN_CARD_HEIGHT = 400;
const PIN_CARD_HEIGHT_NO_PHOTO = 290;

/** Groups pins by location so a spot visited more than once shows one
 * marker you can swipe through, newest visit first, instead of several
 * overlapping markers. locationName is the reverse-geocoded address the
 * app already captures per pin, so two pins from the same building/address
 * naturally share a group. */
function groupPinsByLocation(pins: Pin[]): Pin[][] {
  const groups = new Map<string, Pin[]>();
  pins.forEach((pin) => {
    const key = pin.locationName.trim().toLowerCase() || `${pin.latitude.toFixed(5)},${pin.longitude.toFixed(5)}`;
    const existing = groups.get(key);
    if (existing) {
      existing.push(pin);
    } else {
      groups.set(key, [pin]);
    }
  });
  return Array.from(groups.values()).map((group) =>
    [...group].sort((a, b) => b.timestamp - a.timestamp)
  );
}

const allPositionLabels: { [key: string]: string } = {
  'missionary': 'Missionary',
  'doggy': 'Doggy',
  'cowgirl': 'Cowgirl',
  '69': '69',
  'seedbump': 'Seedbump',
  'position1': 'Male',
  'position2': 'Female',
  'other': 'Other',
};

type LocationStatus = 'loading' | 'granted' | 'denied' | 'timeout' | 'error';

const LOCATION_TIMEOUT_MS = 12000;

export default function MapScreen() {
  const { theme, currentUser, pins, pinScope, cyclePinScope, sentShagAuthenticationPinIds, reportContent } = useApp();

  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  // On web there is no native map to center, so skip the location gate
  // entirely and go straight to the "not available on this platform"
  // message instead of hanging on a permission/GPS prompt that may never
  // resolve in a browser.
  const [status, setStatus] = useState<LocationStatus>(Platform.OS === 'web' ? 'granted' : 'loading');
  // The group of pins at whichever marker was tapped (newest first) - more
  // than one entry means this spot has been visited before, and the detail
  // card becomes a vertical, swipeable stack of them.
  const [selectedGroup, setSelectedGroup] = useState<Pin[] | null>(null);
  const slideAnim = useRef(new Animated.Value(300)).current;
  const pinStackListRef = useRef<FlatList<Pin>>(null);
  const tabBarInset = useTabBarInset();
  const { isOwnPin, canTag, openTag, confirmDelete } = usePinActions();

  const requestLocation = React.useCallback(async () => {
    if (Platform.OS === 'web') return;
    setStatus('loading');
    try {
      const { status: permStatus } = await Location.requestForegroundPermissionsAsync();
      if (permStatus !== 'granted') {
        setStatus('denied');
        return;
      }

      const timeout = new Promise<null>((resolve) => {
        setTimeout(() => resolve(null), LOCATION_TIMEOUT_MS);
      });
      const currentLocation = await Promise.race([
        Location.getCurrentPositionAsync({}),
        timeout,
      ]);

      if (!currentLocation) {
        setStatus('timeout');
        return;
      }
      setLocation(currentLocation);
      setStatus('granted');
    } catch (err) {
      console.error('Failed to get location:', err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  // All pins together now - there's no app-wide Single Player mode to
  // filter by anymore, single-player entries just carry a small badge in
  // their card (see PinDetailContent). Grouped by location so a spot
  // visited more than once gets one marker with a swipeable stack.
  const pinGroups = useMemo(() => groupPinsByLocation(pins), [pins]);

  const showPinDetail = (group: Pin[]) => {
    setSelectedGroup(group);
    slideAnim.setValue(300);
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 60,
      friction: 12,
    }).start();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const hidePinDetail = () => {
    Animated.timing(slideAnim, {
      toValue: 300,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setSelectedGroup(null));
  };

  // selectedGroup is a snapshot taken when the marker was tapped, so a pins
  // refetch alone won't remove a reported or deleted pin from the open card -
  // drop it here, and close the card if it was the last one.
  const removeFromOpenCard = (pinId: string) => {
    const remaining = (selectedGroup ?? []).filter((p) => p.id !== pinId);
    if (remaining.length === 0) {
      hidePinDetail();
    } else {
      setSelectedGroup(remaining);
    }
  };

  const REPORT_REASONS = ['Spam', 'Explicit/non-consensual content', 'Harassment', 'Fake or misleading', 'Other'] as const;

  const handleReportPin = (pinId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert('Report Pin', 'Why are you reporting this pin? It will be hidden immediately pending review.', [
      { text: 'Cancel', style: 'cancel' },
      ...REPORT_REASONS.map((reason) => ({
        text: reason,
        onPress: async () => {
          try {
            await reportContent('pin', pinId, reason);
          } catch (err) {
            Alert.alert('Report Failed', rateLimitMessage(err) ?? 'We couldn\'t submit your report. Check your connection and try again.');
            return;
          }
          removeFromOpenCard(pinId);
          Alert.alert('Report Submitted', 'This pin is now hidden pending review. Thanks for letting us know.');
        },
      })),
    ]);
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getPositionLabel = (position: string) => {
    return allPositionLabels[position.toLowerCase()] || position;
  };

  const handleDropPin = () => {
    if (Platform.OS === 'web') {
      Alert.alert('Not available on web', 'Dropping a pin requires the mobile app.');
      return;
    }
    if (!location) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('No location', 'Please wait for location to be detected, or try again below.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/add-pin');
  };

  if (status === 'loading') {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loadingText, { color: theme.text, marginTop: 16 }]}>Finding your location...</Text>
      </View>
    );
  }

  if (status === 'denied' || status === 'timeout' || status === 'error') {
    const copy = status === 'denied'
      ? {
          title: 'Location access needed',
          body: 'Canoodle uses your location to show the map and let you drop pins nearby. Enable location access to continue.',
        }
      : status === 'timeout'
      ? {
          title: "Couldn't get your location",
          body: 'This is taking longer than expected. Check that location services are on and try again.',
        }
      : {
          title: 'Something went wrong',
          body: "We couldn't get your location. Please try again.",
        };

    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background, paddingHorizontal: 32 }]}>
        <MapPin color={theme.textSecondary} size={48} />
        <Text style={[styles.errorTitle, { color: theme.text }]}>{copy.title}</Text>
        <Text style={[styles.errorBody, { color: theme.textSecondary }]}>{copy.body}</Text>
        <TouchableOpacity
          style={[styles.retryButton, { backgroundColor: theme.primary }]}
          onPress={requestLocation}
        >
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
        {status === 'denied' && (
          <TouchableOpacity style={styles.settingsLink} onPress={() => Linking.openSettings()}>
            <Text style={[styles.settingsLinkText, { color: theme.primary }]}>Open Settings</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  // Guaranteed non-null here: status only reaches 'granted' on native after
  // requestLocation successfully calls setLocation (web short-circuits to
  // the branch above and never reaches the native MapView).
  if (Platform.OS !== 'web' && !location) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {Platform.OS === 'web' ? (
        <View style={[styles.map, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
          <Text style={[styles.loadingText, { color: theme.text }]}>Map view is only available on mobile devices</Text>
        </View>
      ) : (
        <MapView
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
          style={styles.map}
          initialRegion={{
            latitude: location!.coords.latitude,
            longitude: location!.coords.longitude,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          }}
          showsUserLocation
          showsMyLocationButton
        >
          {pinGroups.map((group) => {
            const topPin = group[0];
            const isSelected = selectedGroup?.[0]?.id === topPin.id;
            return (
              <Marker
                key={topPin.id}
                coordinate={{ latitude: topPin.latitude, longitude: topPin.longitude }}
                onPress={() => showPinDetail(group)}
              >
                {(() => {
                  const markerCircle = (
                    <View style={[
                      styles.markerContainer,
                      topPin.isSinglePlayer && { borderColor: semanticColors.pinSinglePlayer },
                      isSelected && { borderColor: theme.primary, borderWidth: 4 },
                    ]}>
                      <Image
                        source={{ uri: getPositionIcon(topPin) }}
                        style={styles.markerIcon}
                      />
                      {group.length > 1 && (
                        <View style={[styles.markerStackBadge, { backgroundColor: theme.primary }]}>
                          <Text style={styles.markerStackBadgeText}>{group.length}</Text>
                        </View>
                      )}
                    </View>
                  );
                  // A gold ring OUTSIDE the existing pink/blue ring, not a
                  // recolor - only shown once the tagged partner has
                  // actually confirmed the pin (topPin.isAuthenticated).
                  return topPin.isAuthenticated ? (
                    <View style={styles.markerAuthenticatedRing}>{markerCircle}</View>
                  ) : markerCircle;
                })()}
              </Marker>
            );
          })}
        </MapView>
      )}

      <View style={styles.headerWrap} pointerEvents="box-none">
        <GlowIsland borderRadius={20} style={styles.wordmarkPill}>
          <View style={[styles.wordmarkDot, { backgroundColor: theme.primary }]} />
          <Text style={styles.appName}>Canoodle</Text>
        </GlowIsland>
      </View>

      <PressableScale
        activeScale={0.9}
        style={[styles.dropPinButton, { backgroundColor: theme.primary, bottom: tabBarInset + 16 }]}
        onPress={handleDropPin}
        accessibilityRole="button"
        accessibilityLabel="Drop a pin"
      >
        <MapPinPlus color="#FFFFFF" size={26} strokeWidth={2.3} />
      </PressableScale>

      <PressableScale
        activeScale={0.95}
        style={[styles.pinScopeButton, { bottom: tabBarInset + 22 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          cyclePinScope();
        }}
        testID="cycle-pin-scope"
        accessibilityRole="button"
        accessibilityLabel={`Showing ${pinScopeConfig[pinScope].label}. Tap to switch`}
      >
        <GlowIsland borderRadius={22} style={styles.pinScopePill}>
          {React.createElement(pinScopeConfig[pinScope].Icon, { color: theme.primary, size: 16, strokeWidth: 2.4 })}
          <Text style={[styles.pinScopeButtonText, { color: theme.text }]}>{pinScopeConfig[pinScope].label}</Text>
          <ChevronsUpDown color={theme.textTertiary} size={14} />
        </GlowIsland>
      </PressableScale>

      {selectedGroup && (() => {
        const pinCardHeight = selectedGroup.some((p) => p.image) ? PIN_CARD_HEIGHT : PIN_CARD_HEIGHT_NO_PHOTO;
        return (
        <Animated.View
          style={[
            styles.pinDetailOverlay,
            { bottom: tabBarInset + 12 },
            { transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View style={[styles.pinDetailCard, { backgroundColor: theme.cardBg }]}>
            <View style={[styles.pinDetailHandle, { backgroundColor: theme.border }]} />
            <View style={styles.pinCardTopBar}>
              {selectedGroup.length > 1 ? (
                <View style={[styles.stackHint, { backgroundColor: theme.secondary }]}>
                  <Layers color={theme.primary} size={12} strokeWidth={2.4} />
                  <Text style={[styles.stackHintText, { color: theme.primary }]}>
                    {selectedGroup.length} visits here · swipe up
                  </Text>
                </View>
              ) : (
                <View />
              )}
              <TouchableOpacity
                style={[styles.closeButton, { backgroundColor: theme.surfaceMuted }]}
                onPress={hidePinDetail}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                testID="close-pin-detail"
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <X color={theme.textSecondary} size={16} strokeWidth={2.4} />
              </TouchableOpacity>
            </View>

            <FlatList
              ref={pinStackListRef}
              data={selectedGroup}
              keyExtractor={(pin) => pin.id}
              showsVerticalScrollIndicator={false}
              pagingEnabled
              snapToInterval={pinCardHeight}
              decelerationRate="fast"
              style={{ maxHeight: pinCardHeight }}
              renderItem={({ item: pin }) => (
                <View style={{ height: pinCardHeight }}>
                  <ScrollView showsVerticalScrollIndicator={false} style={styles.pinDetailScroll}>
                    {pin.image && (
                      <Image
                        source={{ uri: pin.image }}
                        style={styles.pinDetailImage}
                        resizeMode="cover"
                      />
                    )}

                    <View style={styles.pinDetailContent}>
                      <View style={styles.pinDetailHeader}>
                        <View style={styles.pinDetailLocationRow}>
                          <Navigation color={theme.primary} size={16} />
                          <Text style={[styles.pinDetailLocation, { color: theme.text }]} numberOfLines={1}>
                            {pin.locationName}
                          </Text>
                        </View>
                        <View style={styles.pinDetailDateRow}>
                          <View style={styles.pinDetailDateInner}>
                            <Clock color={theme.textSecondary} size={13} />
                            <Text style={[styles.pinDetailDate, { color: theme.textSecondary }]}>
                              {formatDate(pin.timestamp)}
                            </Text>
                          </View>
                          {pin.userId !== currentUser?.id && (
                            <TouchableOpacity
                              style={styles.reportPinButton}
                              onPress={() => handleReportPin(pin.id)}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              testID={`report-pin-${pin.id}`}
                            >
                              <Flag color={theme.textSecondary} size={13} />
                              <Text style={[styles.reportPinButtonText, { color: theme.textSecondary }]}>Report</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>

                      <View style={styles.pinDetailMeta}>
                        <View style={[styles.metaChip, { backgroundColor: pastel.blush.bg }]}>
                          <Image source={{ uri: getPositionIcon(pin) }} style={styles.metaChipIcon} />
                          <Text style={[styles.metaChipText, { color: theme.text }]}>
                            {getPositionLabel(pin.position)}
                          </Text>
                        </View>
                        <View style={[styles.metaChip, { backgroundColor: pastel.butter.bg }]}>
                          <View style={styles.starsRow}>
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                color={s <= pin.rating ? theme.starRating : theme.border}
                                fill={s <= pin.rating ? theme.starRating : 'transparent'}
                                size={14}
                              />
                            ))}
                          </View>
                        </View>
                        {getDurationLabel(pin.duration) && (
                          <View style={[styles.metaChip, { backgroundColor: pastel.sky.bg }]}>
                            <Timer color={pastel.sky.fg} size={14} />
                            <Text style={[styles.metaChipText, { color: pastel.sky.fg }]}>
                              {getDurationLabel(pin.duration)}
                            </Text>
                          </View>
                        )}
                        {pin.isSinglePlayer && (
                          <View style={[styles.metaChip, { backgroundColor: pastel.lavender.bg }]}>
                            <User color={pastel.lavender.fg} size={14} />
                            <Text style={[styles.metaChipText, { color: pastel.lavender.fg }]}>
                              Single Player
                            </Text>
                          </View>
                        )}
                        {pin.isAuthenticated && (
                          <View style={[styles.metaChip, { backgroundColor: pastel.butter.bg }]}>
                            <BadgeCheck color={pastel.butter.fg} size={14} />
                            <Text style={[styles.metaChipText, { color: pastel.butter.fg }]}>
                              Authenticated
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Who confirmed this (or that a tag is still out) is
                          only ever shown to the pin's own owner - never to
                          anyone else viewing the map. The gold badge above
                          is public proof; the identity behind it is not. */}
                      {currentUser?.id === pin.userId && (
                        pin.isAuthenticated ? (
                          pin.authenticatedByUsername ? (
                            <Text style={[styles.pinDetailAuthNote, { color: semanticColors.medalGold }]}>
                              Authenticated by @{pin.authenticatedByUsername}
                            </Text>
                          ) : null
                        ) : (!pin.isSinglePlayer && sentShagAuthenticationPinIds.has(pin.id)) ? (
                          <Text style={[styles.pinDetailAuthNote, { color: theme.textSecondary }]}>
                            Tag sent — awaiting confirmation
                          </Text>
                        ) : null
                      )}

                      <Text style={[styles.pinDetailDescription, { color: theme.text }]}>
                        {pin.description}
                      </Text>

                      <SessionStats pin={pin} />

                      {isOwnPin(pin) && (
                        <View style={styles.ownerActions}>
                          {canTag(pin) && (
                            <TouchableOpacity
                              style={[styles.ownerActionButton, { backgroundColor: theme.surfaceMuted }]}
                              onPress={() => openTag(pin)}
                              testID={`tag-pin-${pin.id}`}
                            >
                              <Tag color={theme.primary} size={16} />
                              <Text style={[styles.ownerActionText, { color: theme.primary }]}>Tag Partner</Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={[styles.ownerActionButton, { backgroundColor: theme.surfaceMuted }]}
                            onPress={() => confirmDelete(pin, () => removeFromOpenCard(pin.id))}
                            testID={`delete-pin-${pin.id}`}
                          >
                            <Trash2 color={theme.danger} size={16} />
                            <Text style={[styles.ownerActionText, { color: theme.danger }]}>Delete</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  </ScrollView>
                </View>
              )}
            />
          </View>
        </Animated.View>
        );
      })()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '600',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 20,
    textAlign: 'center',
  },
  errorBody: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  retryButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 14,
    minHeight: 48,
    justifyContent: 'center',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  settingsLink: {
    marginTop: 16,
    padding: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  settingsLinkText: {
    fontSize: 14,
    fontWeight: '600',
  },
  headerWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 54,
    alignItems: 'center',
    zIndex: 5,
  },
  wordmarkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    height: 40,
  },
  wordmarkDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  appName: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: chromeIconActive,
  },
  dropPinButton: {
    position: 'absolute',
    right: 20,
    width: 62,
    height: 62,
    borderRadius: 31,
    justifyContent: 'center',
    alignItems: 'center',
    ...elevation.accent,
  },
  pinScopeButton: {
    position: 'absolute',
    left: 20,
  },
  pinScopePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    height: 44,
  },
  pinScopeButtonText: {
    ...type.subhead,
    fontWeight: '700',
  },
  markerContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: semanticColors.pinStandard,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  pinDetailAuthNote: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: -4,
    marginBottom: 12,
  },
  markerIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  // Outer ring for an authenticated pin - deliberately larger than the
  // 50x50 markerContainer with a real gap between them, so it reads as two
  // separate concentric rings (gold outside pink/blue) rather than one
  // thick recolored border.
  markerAuthenticatedRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 3,
    borderColor: semanticColors.medalGold,
    justifyContent: 'center',
    alignItems: 'center',
  },
  markerStackBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  markerStackBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800' as const,
  },
  pinDetailOverlay: {
    position: 'absolute',
    left: 12,
    right: 12,
  },
  pinDetailCard: {
    borderRadius: radius.xl + 2,
    overflow: 'hidden',
    maxHeight: PIN_CARD_HEIGHT + 40,
    ...elevation.raised,
  },
  pinDetailHandle: {
    width: 36,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    marginTop: 8,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinCardTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 8,
  },
  stackHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  stackHintText: {
    fontSize: 11,
    fontWeight: '700' as const,
  },
  pinDetailScroll: {
    flex: 1,
  },
  pinDetailImage: {
    width: '100%',
    height: 180,
  },
  pinDetailContent: {
    padding: 16,
    gap: 12,
  },
  pinDetailHeader: {
    gap: 4,
  },
  pinDetailLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pinDetailLocation: {
    ...type.title3,
    fontSize: 17,
    flex: 1,
  },
  pinDetailDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  pinDetailDateInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ownerActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  ownerActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
  },
  ownerActionText: {
    fontSize: 14,
    fontWeight: '700' as const,
  },
  reportPinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reportPinButtonText: {
    fontSize: 11,
    fontWeight: '600' as const,
  },
  pinDetailDate: {
    fontSize: 12,
    fontWeight: '500' as const,
  },
  pinDetailMeta: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  metaChipIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
  },
  metaChipText: {
    fontSize: 13,
    fontWeight: '600' as const,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 2,
  },
  pinDetailDescription: {
    ...type.body,
    fontSize: 15,
    lineHeight: 21,
  },
});
