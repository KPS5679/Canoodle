import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { getUserProfile } from '@/lib/supabase-users';
import { fetchPinsForUser } from '@/lib/supabase-data';
import type { Pin, User } from '@/types';

export default function UserMapScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { theme } = useApp();

  const [user, setUser] = useState<User | null>(null);
  const [userPins, setUserPins] = useState<Pin[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
        <View style={[styles.header, { backgroundColor: theme.cardBg }]}>
          <TouchableOpacity onPress={() => router.back()}>
            <ArrowLeft color={theme.primary} size={24} />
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
        <View style={[styles.header, { backgroundColor: theme.cardBg }]}>
          <TouchableOpacity onPress={() => router.back()}>
            <ArrowLeft color={theme.primary} size={24} />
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
              pinColor={pin.isSinglePlayer ? '#4169E1' : '#FF69B4'}
            />
          ))}
        </MapView>
      )}

      <View style={[styles.header, { backgroundColor: theme.cardBg }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <ArrowLeft color={theme.primary} size={24} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.primary }]}>{user.username}&apos;s Map</Text>
        <View style={{ width: 24 }} />
      </View>

      {userPins.length === 0 && (
        <View style={[styles.emptyState, { backgroundColor: theme.cardBg }]}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            No pins to display
          </Text>
        </View>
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
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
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
});
