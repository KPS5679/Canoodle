import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Platform, ActivityIndicator, Image, Animated, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ChevronLeft, Star, X, Navigation, Clock, BadgeCheck } from 'lucide-react-native';
import GlowIsland from '@/components/GlowIsland';
import { elevation } from '@/constants/design';
import { useApp } from '@/contexts/AppContext';
import { semanticColors } from '@/constants/colors';
import { getUserProfile } from '@/lib/supabase-users';
import { fetchPinsForUser } from '@/lib/supabase-data';
import type { Pin, User } from '@/types';

const doggyPositionIcon = Image.resolveAssetSource(require('@/assets/images/doggy-position-icon.png')).uri;
const otherPositionIcon = Image.resolveAssetSource(require('@/assets/images/other-category-icon.png')).uri;

const positionIcons: { [key: string]: string } = {
  'missionary': 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/wjlzk8ke65lz2v49gdtq3',
  'doggy': doggyPositionIcon,
  'cowgirl': 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/4gkzwx9g8178azhzxqoty',
  '69': 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/5p61150ij4fmouf31sxvx',
  'other': otherPositionIcon,
};

const getPositionIcon = (pin: Pin): string => {
  const position = pin.position?.toLowerCase() || 'other';
  return positionIcons[position] || positionIcons['other'];
};

const allPositionLabels: { [key: string]: string } = {
  'missionary': 'Missionary',
  'doggy': 'Doggy',
  'cowgirl': 'Cowgirl',
  '69': '69',
  'position1': 'Position 1',
  'position2': 'Position 2',
  'other': 'Other',
};

export default function UserMapScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { theme, currentUser, sentShagAuthenticationPinIds } = useApp();

  const [user, setUser] = useState<User | null>(null);
  const [userPins, setUserPins] = useState<Pin[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPin, setSelectedPin] = useState<Pin | null>(null);
  const slideAnim = useRef(new Animated.Value(300)).current;

  useEffect(() => {
    if (!userId) {
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    setIsLoading(true);

    Promise.all([
      getUserProfile(userId),
      fetchPinsForUser(userId),
    ])
      .then(([profile, pins]) => {
        if (!cancelled) {
          setUser(profile);
          setUserPins(pins);
        }
      })
      .catch((err) => {
        console.error('Error fetching user map data:', err);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, [userId]);

  const showPinDetail = (pin: Pin) => {
    setSelectedPin(pin);
    slideAnim.setValue(300);
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 60,
      friction: 12,
    }).start();
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const hidePinDetail = () => {
    Animated.timing(slideAnim, {
      toValue: 300,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setSelectedPin(null));
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getPositionLabel = (position: string) => {
    return allPositionLabels[position.toLowerCase()] || position;
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[styles.backButton, { backgroundColor: theme.cardBg }]}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <ChevronLeft color={theme.text} size={22} strokeWidth={2.4} style={{ marginLeft: -2 }} />
          </TouchableOpacity>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[styles.backButton, { backgroundColor: theme.cardBg }]}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <ChevronLeft color={theme.text} size={22} strokeWidth={2.4} style={{ marginLeft: -2 }} />
          </TouchableOpacity>
        </View>
        <View style={styles.errorContainer}>
          <Text style={[styles.errorText, { color: theme.textSecondary }]}>User not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const initialRegion = userPins.length > 0
    ? {
        latitude: userPins[0].latitude,
        longitude: userPins[0].longitude,
        latitudeDelta: 0.5,
        longitudeDelta: 0.5,
      }
    : {
        latitude: 51.5074,
        longitude: -0.1278,
        latitudeDelta: 0.5,
        longitudeDelta: 0.5,
      };

  return (
    <View style={styles.container}>
      {Platform.OS === 'web' ? (
        <View style={[styles.map, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
          <Text style={[styles.errorText, { color: theme.text }]}>Map view is only available on mobile devices</Text>
        </View>
      ) : (
        <MapView
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
          style={styles.map}
          initialRegion={initialRegion}
        >
          {userPins.map((pin) => (
            <Marker
              key={pin.id}
              coordinate={{ latitude: pin.latitude, longitude: pin.longitude }}
              onPress={() => showPinDetail(pin)}
            >
              {(() => {
                const markerCircle = (
                  <View style={[
                    styles.markerContainer,
                    { borderColor: pin.isSinglePlayer ? theme.pinSinglePlayer : theme.pinStandard },
                    selectedPin?.id === pin.id && { borderWidth: 4 },
                  ]}>
                    <Image
                      source={{ uri: getPositionIcon(pin) }}
                      style={styles.markerIcon}
                    />
                  </View>
                );
                return pin.isAuthenticated ? (
                  <View style={styles.markerAuthenticatedRing}>{markerCircle}</View>
                ) : markerCircle;
              })()}
            </Marker>
          ))}
        </MapView>
      )}

      <View style={styles.header} pointerEvents="box-none">
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backButton, { backgroundColor: theme.cardBg }]}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <ChevronLeft color={theme.text} size={22} strokeWidth={2.4} style={{ marginLeft: -2 }} />
        </TouchableOpacity>
        <GlowIsland borderRadius={20} style={styles.titlePill}>
          <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>{user.username}&apos;s map</Text>
        </GlowIsland>
        <View style={styles.headerSpacer} />
      </View>

      {userPins.length === 0 && (
        <View style={[styles.emptyState, { backgroundColor: theme.cardBg }]}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            No pins to display
          </Text>
        </View>
      )}

      {selectedPin && (
        <Animated.View
          style={[
            styles.pinDetailOverlay,
            { transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View style={[styles.pinDetailCard, { backgroundColor: theme.cardBg }]}>
            <View style={styles.pinDetailHandle} />
            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: theme.background }]}
              onPress={hidePinDetail}
              testID="close-pin-detail"
            >
              <X color={theme.textSecondary} size={18} />
            </TouchableOpacity>

            <ScrollView showsVerticalScrollIndicator={false} style={styles.pinDetailScroll}>
              {selectedPin.image && (
                <Image
                  source={{ uri: selectedPin.image }}
                  style={styles.pinDetailImage}
                  resizeMode="cover"
                />
              )}

              <View style={styles.pinDetailContent}>
                <View style={styles.pinDetailHeader}>
                  <View style={styles.pinDetailLocationRow}>
                    <Navigation color={theme.primary} size={16} />
                    <Text style={[styles.pinDetailLocation, { color: theme.text }]} numberOfLines={1}>
                      {selectedPin.locationName}
                    </Text>
                  </View>
                  <View style={styles.pinDetailDateRow}>
                    <Clock color={theme.textSecondary} size={13} />
                    <Text style={[styles.pinDetailDate, { color: theme.textSecondary }]}>
                      {formatDate(selectedPin.timestamp)}
                    </Text>
                  </View>
                </View>

                <View style={styles.pinDetailMeta}>
                  <View style={[styles.metaChip, { backgroundColor: theme.background }]}>
                    <Image source={{ uri: getPositionIcon(selectedPin) }} style={styles.metaChipIcon} />
                    <Text style={[styles.metaChipText, { color: theme.text }]}>
                      {getPositionLabel(selectedPin.position)}
                    </Text>
                  </View>
                  <View style={[styles.metaChip, { backgroundColor: theme.background }]}>
                    <View style={styles.starsRow}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          color={s <= selectedPin.rating ? theme.starRating : theme.border}
                          fill={s <= selectedPin.rating ? theme.starRating : 'transparent'}
                          size={14}
                        />
                      ))}
                    </View>
                  </View>
                  {selectedPin.isAuthenticated && (
                    <View style={[styles.metaChip, { backgroundColor: theme.background }]}>
                      <BadgeCheck color={semanticColors.medalGold} size={14} />
                      <Text style={[styles.metaChipText, { color: semanticColors.medalGold }]}>
                        Authenticated
                      </Text>
                    </View>
                  )}
                </View>

                {currentUser?.id === selectedPin.userId && (
                  selectedPin.isAuthenticated ? (
                    selectedPin.authenticatedByUsername ? (
                      <Text style={[styles.pinDetailAuthNote, { color: semanticColors.medalGold }]}>
                        Authenticated by @{selectedPin.authenticatedByUsername}
                      </Text>
                    ) : null
                  ) : (!selectedPin.isSinglePlayer && sentShagAuthenticationPinIds.has(selectedPin.id)) ? (
                    <Text style={[styles.pinDetailAuthNote, { color: theme.textSecondary }]}>
                      Tag sent — awaiting confirmation
                    </Text>
                  ) : null
                )}

                <Text style={[styles.pinDetailDescription, { color: theme.text }]}>
                  {selectedPin.description}
                </Text>
              </View>
            </ScrollView>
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
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 58,
    zIndex: 5,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.card,
  },
  titlePill: {
    paddingHorizontal: 16,
    height: 40,
    maxWidth: 240,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  headerSpacer: {
    width: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    fontWeight: '600' as const,
  },
  emptyState: {
    position: 'absolute',
    bottom: 100,
    left: 20,
    right: 20,
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600' as const,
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
  markerIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  markerAuthenticatedRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 3,
    borderColor: semanticColors.medalGold,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pinDetailOverlay: {
    position: 'absolute',
    bottom: 90,
    left: 12,
    right: 12,
  },
  pinDetailCard: {
    borderRadius: 24,
    overflow: 'hidden',
    maxHeight: 360,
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
  pinDetailScroll: {
    maxHeight: 350,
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
    gap: 5,
    marginTop: 2,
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
  pinDetailAuthNote: {
    fontSize: 13,
    fontWeight: '700' as const,
    marginTop: -4,
    marginBottom: 12,
  },
});
