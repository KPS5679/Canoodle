import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, Alert, Platform, Image, Animated, ScrollView, FlatList, ActivityIndicator, Linking } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { MapPin, Star, X, Navigation, Clock, User, Users, Globe, Layers, BadgeCheck, Flag, Timer, Tag, Trash2 } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { semanticColors, chromeIconActive } from '@/constants/colors';
import type { Pin, PinScope } from '@/types';
import { getDurationLabel } from '@/constants/durations';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import { usePinActions } from '@/hooks/usePinActions';

const pinScopeConfig: Record<PinScope, { label: string; Icon: typeof User }> = {
  mine: { label: 'My Pins', Icon: User },
  friends: { label: 'Friends', Icon: Users },
  global: { label: 'Global', Icon: Globe },
};

const otherPositionIcon = Image.resolveAssetSource(require('@/assets/images/other-category-icon.png')).uri;

const positionIcons: { [key: string]: string } = {
  'missionary': 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/wjlzk8ke65lz2v49gdtq3',
  'doggy': 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/7hrn6wsf79k5lby6zkp59',
  'cowgirl': 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/4gkzwx9g8178azhzxqoty',
  '69': 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/5p61150ij4fmouf31sxvx',
  'other': otherPositionIcon,
};

const getPositionIcon = (pin: Pin): string => {
  const position = pin.position?.toLowerCase() || 'other';
  return positionIcons[position] || positionIcons['other'];
};

/** Fixed height every pin-detail page snaps to when swiping through a
 * multi-pin location stack - lets FlatList page cleanly between pins. */
const PIN_CARD_HEIGHT = 400;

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
  'position1': 'Position 1',
  'position2': 'Position 2',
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
          } catch {
            Alert.alert('Report Failed', 'We couldn\'t submit your report. Check your connection and try again.');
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
          body: 'Shagg uses your location to show the map and let you drop pins nearby. Enable location access to continue.',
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
        <Text style={styles.appName}>Shagg</Text>
      </View>

      <TouchableOpacity
        style={[styles.dropPinButton, { backgroundColor: theme.primary, bottom: tabBarInset + 16 }]}
        onPress={handleDropPin}
      >
        <MapPin color="#FFFFFF" size={28} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.pinScopeButton, { backgroundColor: theme.primary, bottom: tabBarInset + 16 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          cyclePinScope();
        }}
        testID="cycle-pin-scope"
      >
        {React.createElement(pinScopeConfig[pinScope].Icon, { color: '#FFFFFF', size: 16 })}
        <Text style={styles.pinScopeButtonText}>{pinScopeConfig[pinScope].label}</Text>
      </TouchableOpacity>

      {selectedGroup && (
        <Animated.View
          style={[
            styles.pinDetailOverlay,
            { bottom: tabBarInset + 12 },
            { transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View style={[styles.pinDetailCard, { backgroundColor: theme.cardBg }]}>
            <View style={styles.pinDetailHandle} />
            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: theme.background }]}
              onPress={hidePinDetail}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              testID="close-pin-detail"
            >
              <X color={theme.textSecondary} size={18} />
            </TouchableOpacity>

            {selectedGroup.length > 1 && (
              <View style={[styles.stackHint, { backgroundColor: theme.background }]}>
                <Layers color={theme.primary} size={12} />
                <Text style={[styles.stackHintText, { color: theme.primary }]}>
                  {selectedGroup.length} visits here — swipe up
                </Text>
              </View>
            )}

            <FlatList
              ref={pinStackListRef}
              data={selectedGroup}
              keyExtractor={(pin) => pin.id}
              showsVerticalScrollIndicator={false}
              pagingEnabled
              snapToInterval={PIN_CARD_HEIGHT}
              decelerationRate="fast"
              style={styles.pinStackList}
              renderItem={({ item: pin }) => (
                <View style={styles.pinStackPage}>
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
                        <View style={[styles.metaChip, { backgroundColor: theme.background }]}>
                          <Image source={{ uri: getPositionIcon(pin) }} style={styles.metaChipIcon} />
                          <Text style={[styles.metaChipText, { color: theme.text }]}>
                            {getPositionLabel(pin.position)}
                          </Text>
                        </View>
                        <View style={[styles.metaChip, { backgroundColor: theme.background }]}>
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
                          <View style={[styles.metaChip, { backgroundColor: theme.background }]}>
                            <Timer color={theme.textSecondary} size={14} />
                            <Text style={[styles.metaChipText, { color: theme.text }]}>
                              {getDurationLabel(pin.duration)}
                            </Text>
                          </View>
                        )}
                        {pin.isSinglePlayer && (
                          <View style={[styles.metaChip, { backgroundColor: theme.background }]}>
                            <User color={semanticColors.pinSinglePlayer} size={14} />
                            <Text style={[styles.metaChipText, { color: semanticColors.pinSinglePlayer }]}>
                              Single Player
                            </Text>
                          </View>
                        )}
                        {pin.isAuthenticated && (
                          <View style={[styles.metaChip, { backgroundColor: theme.background }]}>
                            <BadgeCheck color={semanticColors.medalGold} size={14} />
                            <Text style={[styles.metaChipText, { color: semanticColors.medalGold }]}>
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

                      {isOwnPin(pin) && (
                        <View style={styles.ownerActions}>
                          {canTag(pin) && (
                            <TouchableOpacity
                              style={[styles.ownerActionButton, { backgroundColor: theme.background }]}
                              onPress={() => openTag(pin)}
                              testID={`tag-pin-${pin.id}`}
                            >
                              <Tag color={theme.primary} size={16} />
                              <Text style={[styles.ownerActionText, { color: theme.primary }]}>Tag Partner</Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={[styles.ownerActionButton, { backgroundColor: theme.background }]}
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
      )}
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
  appName: {
    fontSize: 20,
    fontWeight: '800',
    color: chromeIconActive,
    textShadowColor: 'rgba(255,255,255,0.85)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  dropPinButton: {
    position: 'absolute',
    right: 20,
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  pinScopeButton: {
    position: 'absolute',
    left: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    minHeight: 44,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  pinScopeButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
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
    borderRadius: 24,
    overflow: 'hidden',
    maxHeight: PIN_CARD_HEIGHT + 40,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 12,
  },
  pinDetailHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(150,150,150,0.3)',
    alignSelf: 'center',
    marginTop: 10,
  },
  closeButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackHint: {
    position: 'absolute',
    top: 12,
    left: 12,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    maxWidth: 200,
  },
  stackHintText: {
    fontSize: 11,
    fontWeight: '700' as const,
  },
  pinStackList: {
    maxHeight: PIN_CARD_HEIGHT,
  },
  pinStackPage: {
    height: PIN_CARD_HEIGHT,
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
    fontSize: 16,
    fontWeight: '700' as const,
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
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
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400' as const,
  },
});
