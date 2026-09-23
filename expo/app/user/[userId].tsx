import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, MapPin, MessageCircle, Lock, UserPlus, Check } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { getUserProfile } from '@/lib/supabase-users';

export default function UserProfileScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { theme, friends, sendFriendRequest, sentFriendRequestIds, currentUser } = useApp();

  const [fetchedUser, setFetchedUser] = useState<import('@/types').User | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);

  useEffect(() => {
    if (!userId) {
      setIsLoadingUser(false);
      return;
    }
    let cancelled = false;
    setIsLoadingUser(true);
    getUserProfile(userId)
      .then((profile) => {
        if (!cancelled) setFetchedUser(profile);
      })
      .catch((err) => {
        console.error('Error fetching user profile from Supabase:', err);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingUser(false);
      });
    return () => { cancelled = true; };
  }, [userId]);
  const friend = friends.find(f => f.id === userId);
  const isFriend = !!friend;

  const displayUser = fetchedUser ?? (friend ? {
    ...friend,
    bio: '',
    shagsCount: 0,
    singlePlayerCount: 0,
    starRatings: { one: 0, two: 0, three: 0, four: 0, five: 0 },
    isPrivate: false,
    email: '',
    id: friend.id,
  } : null);

  if (isLoadingUser) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
        <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
          <TouchableOpacity onPress={() => router.back()}>
            <ArrowLeft color={theme.primary} size={24} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.primary }]}>Profile</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!displayUser) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
        <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
          <TouchableOpacity onPress={() => router.back()}>
            <ArrowLeft color={theme.primary} size={24} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.primary }]}>Profile</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.errorContainer}>
          <Text style={[styles.errorText, { color: theme.textSecondary }]}>User not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const totalExperiences = displayUser.shagsCount + displayUser.singlePlayerCount;
  const totalRatings = displayUser.starRatings.one + displayUser.starRatings.two + displayUser.starRatings.three + displayUser.starRatings.four + displayUser.starRatings.five;

  const getStarPercentage = (count: number) => {
    if (totalRatings === 0) return 0;
    return Math.round((count / totalRatings) * 100);
  };

  const handleViewMap = () => {
    if (displayUser.isPrivate && !isFriend) {
      return;
    }
    router.push(`/user-map/${userId}` as any);
  };

  const handleMessage = () => {
    router.push(`/messages/${userId}` as any);
  };

  const hasSentRequest = !!userId && sentFriendRequestIds.has(userId);

  const handleAddFriend = () => {
    if (!userId || !displayUser.username || hasSentRequest) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    sendFriendRequest(userId, displayUser.username);
  };

  const isOwnProfile = currentUser?.id === userId;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <ArrowLeft color={theme.primary} size={24} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.primary }]}>Profile</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.profileCard, { backgroundColor: theme.cardBg }]}>
          <View style={[styles.avatar, { backgroundColor: theme.secondary }]}>
            {displayUser.profileImage ? (
              <Image source={{ uri: displayUser.profileImage }} style={styles.avatarImage} />
            ) : (
              <Text style={[styles.avatarText, { color: theme.primary }]}>
                {displayUser.username[0].toUpperCase()}
              </Text>
            )}
          </View>
          <Text style={[styles.username, { color: theme.text }]}>{displayUser.username}</Text>
          {displayUser.bio ? (
            <Text style={[styles.bio, { color: theme.textSecondary }]}>{displayUser.bio}</Text>
          ) : null}
          {displayUser.isPrivate && !isFriend && (
            <View style={[styles.privateBadge, { backgroundColor: theme.background }]}>
              <Lock color={theme.textSecondary} size={16} />
              <Text style={[styles.privateText, { color: theme.textSecondary }]}>Private Profile</Text>
            </View>
          )}
        </View>

        <View style={[styles.statsCard, { backgroundColor: theme.cardBg }]}>
          <Text style={[styles.statsTitle, { color: theme.text }]}>Experience Breakdown</Text>
          <View style={styles.statsGrid}>
            <View style={[styles.statItem, { backgroundColor: theme.background }]}>
              <Text style={[styles.statValue, { color: theme.primary }]}>{totalExperiences}</Text>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Total</Text>
            </View>
            <View style={[styles.statItem, { backgroundColor: theme.background }]}>
              <Text style={[styles.statValue, { color: theme.primary }]}>{displayUser.shagsCount}</Text>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Shags</Text>
            </View>
            <View style={[styles.statItem, { backgroundColor: theme.background }]}>
              <Text style={[styles.statValue, { color: theme.primary }]}>{displayUser.singlePlayerCount}</Text>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Single Player</Text>
            </View>
          </View>

          {!displayUser.isPrivate || isFriend ? (
            <View style={styles.ratingsContainer}>
              <Text style={[styles.ratingsTitle, { color: theme.text }]}>Star Ratings</Text>
              {[5, 4, 3, 2, 1].map((stars) => {
                const keys = ['one', 'two', 'three', 'four', 'five'] as const;
                const key = keys[stars - 1];
                const count = displayUser.starRatings[key] || 0;
                const percentage = getStarPercentage(count);
                return (
                  <View key={stars} style={styles.ratingRow}>
                    <Text style={[styles.ratingStars, { color: theme.textSecondary }]}>
                      {'⭐'.repeat(stars)}
                    </Text>
                    <View style={[styles.ratingBar, { backgroundColor: theme.border }]}>
                      <View
                        style={[styles.ratingBarFill, { backgroundColor: theme.primary, width: `${percentage}%` }]}
                      />
                    </View>
                    <Text style={[styles.ratingPercentage, { color: theme.textSecondary }]}>
                      {percentage}%
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>

        <View style={styles.actions}>
          {!isOwnProfile && !isFriend && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: hasSentRequest ? theme.border : theme.primary }]}
              onPress={handleAddFriend}
              disabled={hasSentRequest}
            >
              {hasSentRequest ? (
                <Check color={theme.textSecondary} size={20} />
              ) : (
                <UserPlus color="#FFFFFF" size={20} />
              )}
              <Text style={[styles.actionButtonText, hasSentRequest && { color: theme.textSecondary }]}>
                {hasSentRequest ? 'Friend Request Sent' : 'Add Friend'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: isFriend || !displayUser.isPrivate ? theme.primary : theme.border }]}
            onPress={handleViewMap}
            disabled={displayUser.isPrivate && !isFriend}
          >
            <MapPin color="#FFFFFF" size={20} />
            <Text style={styles.actionButtonText}>
              {displayUser.isPrivate && !isFriend ? 'Map Locked' : 'View Map'}
            </Text>
          </TouchableOpacity>

          {!isOwnProfile && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: theme.cardBg }]}
              onPress={handleMessage}
            >
              <MessageCircle color={theme.primary} size={20} />
              <Text style={[styles.actionButtonTextAlt, { color: theme.primary }]}>Message</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
  },
  headerSpacer: {
    width: 24,
  },
  content: {
    flex: 1,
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
  profileCard: {
    margin: 16,
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarText: {
    fontSize: 40,
    fontWeight: '700' as const,
  },
  username: {
    fontSize: 24,
    fontWeight: '800' as const,
    marginBottom: 8,
  },
  bio: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  privateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 12,
  },
  privateText: {
    fontSize: 14,
    fontWeight: '600' as const,
  },
  statsCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statsTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  statItem: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800' as const,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600' as const,
  },
  ratingsContainer: {
    gap: 12,
  },
  ratingsTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    marginBottom: 8,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ratingStars: {
    fontSize: 12,
    width: 70,
  },
  ratingBar: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  ratingBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  ratingPercentage: {
    fontSize: 13,
    fontWeight: '600' as const,
    width: 40,
    textAlign: 'right',
  },
  actions: {
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 32,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 16,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700' as const,
  },
  actionButtonTextAlt: {
    fontSize: 16,
    fontWeight: '700' as const,
  },
});
