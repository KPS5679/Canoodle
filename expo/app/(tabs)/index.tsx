import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, Alert, Platform, Image, Animated, Dimensions, ScrollView, ActivityIndicator, Linking } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { MapPin, Power, Star, X, Navigation, Clock, User, Users, Globe } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { semanticColors } from '@/constants/colors';
import type { Pin, PinScope } from '@/types';

const pinScopeConfig: Record<PinScope, { label: string; Icon: typeof User }> = {
  mine: { label: 'My Pins', Icon: User },
  friends: { label: 'Friends', Icon: Users },
  global: { label: 'Global', Icon: Globe },
};

const positionIcons: { [key: string]: string } = {
  'missionary': 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/wjlzk8ke65lz2v49gdtq3',
  'doggy': 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/7hrn6wsf79k5lby6zkp59',
  'cowgirl': 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/4gkzwx9g8178azhzxqoty',
  '69': 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/5p61150ij4fmouf31sxvx',
  'other': 'https://r2-pub.rork.com/generated-images/46c8dba9-de01-4fbd-9075-65a500d0d247.png',
};

const getPositionIcon = (pin: Pin): string => {
  const position = pin.position?.toLowerCase() || 'other';
  return positionIcons[position] || positionIcons['other'];
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');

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
  const { theme, pins, isSinglePlayerMode, toggleSinglePlayerMode, pinScope, cyclePinScope } = useApp();
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  // On web there is no native map to center, so skip the location gate
  // entirely and go straight to the "not available on this platform"
  // message instead of hanging on a permission/GPS prompt that may never
  // resolve in a browser.
  const [status, setStatus] = useState<LocationStatus>(Platform.OS === 'web' ? 'granted' : 'loading');
  const [selectedPin, setSelectedPin] = useState<Pin | null>(null);
  const slideAnim = useRef(new Animated.Value(300)).current;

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

  const filteredPins = pins.filter(pin => pin.isSinglePlayer === isSinglePlayerMode);

  const showPinDetail = (pin: Pin) => {
    setSelectedPin(pin);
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
    }).start(() => setSelectedPin(null));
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
          body: 'ShagMaps uses your location to show the map and let you drop pins nearby. Enable location access to continue.',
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
          {filteredPins.map((pin) => (
            <Marker
              key={pin.id}
              coordinate={{ latitude: pin.latitude, longitude: pin.longitude }}
              onPress={() => showPinDetail(pin)}
            >
              <View style={[
                styles.markerContainer,
                selectedPin?.id === pin.id && { borderColor: theme.primary, borderWidth: 4 },
              ]}>
                <Image
                  source={{ uri: getPositionIcon(pin) }}
                  style={styles.markerIcon}
                />
              </View>
            </Marker>
          ))}
        </MapView>
      )}

      <View style={[styles.header, { backgroundColor: theme.cardBg }]}>
        <Text style={[styles.appName, { color: theme.primary }]}>ShagMaps</Text>
        <TouchableOpacity
          style={[styles.modeButton, { backgroundColor: theme.primary }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            toggleSinglePlayerMode();
          }}
        >
          <Power color="#FFFFFF" size={20} />
          <Text style={styles.modeButtonText}>{isSinglePlayerMode ? 'Multiplayer' : 'Single Player'}</Text>
        </TouchableOpacity>
      </View>

      {isSinglePlayerMode && (
        <View style={[styles.banner, { backgroundColor: theme.primary }]}>
          <Text style={styles.bannerText}>Single Player</Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.dropPinButton, { backgroundColor: theme.primary }]}
        onPress={handleDropPin}
      >
        <MapPin color="#FFFFFF" size={28} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.pinScopeButton, { backgroundColor: theme.primary }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          cyclePinScope();
        }}
        testID="cycle-pin-scope"
      >
        {React.createElement(pinScopeConfig[pinScope].Icon, { color: '#FFFFFF', size: 16 })}
        <Text style={styles.pinScopeButtonText}>{pinScopeConfig[pinScope].label}</Text>
      </TouchableOpacity>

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
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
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
                </View>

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
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  appName: {
    fontSize: 24,
    fontWeight: '800',
  },
  modeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  modeButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  banner: {
    position: 'absolute',
    top: 120,
    left: 20,
    right: 20,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 16,
    alignItems: 'center',
  },
  bannerText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  dropPinButton: {
    position: 'absolute',
    bottom: 40,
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
    bottom: 40,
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
  markerIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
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
});
