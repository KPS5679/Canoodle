import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, Alert, Platform, Image, Animated, Dimensions, ScrollView } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { MapPin, Power, Star, X, Navigation, Clock } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import type { Pin } from '@/types';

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

export default function MapScreen() {
  const { theme, pins, isSinglePlayerMode, toggleSinglePlayerMode } = useApp();
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [selectedPin, setSelectedPin] = useState<Pin | null>(null);
  const slideAnim = useRef(new Animated.Value(300)).current;

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is required to use this app');
        return;
      }
      setHasPermission(true);
      const currentLocation = await Location.getCurrentPositionAsync({});
      setLocation(currentLocation);
    })();
  }, []);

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
    if (!location) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('No location', 'Please wait for location to be detected');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/add-pin');
  };

  if (!hasPermission || !location) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
        <Text style={[styles.loadingText, { color: theme.text }]}>Loading map...</Text>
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
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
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
                          color={s <= selectedPin.rating ? '#FFB800' : theme.border}
                          fill={s <= selectedPin.rating ? '#FFB800' : 'transparent'}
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
    bottom: 100,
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
  markerContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FF1493',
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
