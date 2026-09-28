import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { MapPin, MessageCircle, Lock, UserPlus, Check, MoreVertical } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import BackHeader from '@/components/BackHeader';
import { getUserProfile } from '@/lib/supabase-users';
import { fetchPinsForUser } from '@/lib/supabase-data';
import ProfileAnalytics from '@/components/ProfileAnalytics';
import type { Pin } from '@/types';

const REPORT_REASONS = ['Spam', 'Harassment', 'Inappropriate content', 'Fake profile', 'Other'] as const;

export default function UserProfileScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { theme, friends, sendFriendRequest, sentFriendRequestIds, currentUser, blockUser, reportUser } = useApp();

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

  // Same rules as the pins RLS policy: Public - everyone, Friends - friends
  // only, Secret Diary - nobody but the owner. Waits for the real profile
  // (fetchedUser) rather than trusting the friend-list fallback below,
  // whose privacyMode is only a placeholder.
  const canViewAnalytics = !!fetchedUser && (
    currentUser?.id === userId ||
    fetchedUser.privacyMode === 'public' ||
    (fetchedUser.privacyMode === 'friends' && isFriend)
  );
  const [userPins, setUserPins] = useState<Pin[]>([]);
  const [isLoadingPins, setIsLoadingPins] = useState(false);

  useEffect(() => {
    if (!userId || !canViewAnalytics) {
      setUserPins([]);
      return;
    }
    let cancelled = false;
    setIsLoadingPins(true);
    fetchPinsForUser(userId)
      .then((pins) => {
        if (!cancelled) setUserPins(pins);
      })
      .catch((err) => {
        console.error('Error fetching pins for user analytics:', err);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPins(false);
      });
    return () => { cancelled = true; };
  }, [userId, canViewAnalytics]);

  const displayUser = fetchedUser ?? (friend ? {
    ...friend,
    bio: '',
    shagsCount: 0,
    singlePlayerCount: 0,
    starRatings: { one: 0, two: 0, three: 0, four: 0, five: 0 },
    // Safe default for the friend-list fallback shape (Friend doesn't carry
    // privacyMode) - the real value loads moments later from getUserProfile.
    privacyMode: 'public' as const,
    email: '',
    id: friend.id,
  } : null);

  if (isLoadingUser) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
        <BackHeader theme={theme} onBack={() => router.back()} title="Profile" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!displayUser) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
        <BackHeader theme={theme} onBack={() => router.back()} title="Profile" />
        <View style={styles.errorContainer}>
          <Text style={[styles.errorText, { color: theme.textSecondary }]}>User not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const totalExperiences = displayUser.shagsCount + displayUser.singlePlayerCount;

  const isOwnProfile = currentUser?.id === userId;

  // Secret Diary locks out everyone, including friends. Friends-mode locks
  // out everyone except friends. Public never locks. Your own profile is
  // never locked to you. The badge/copy shown to a locked-out viewer is
  // deliberately identical for both tiers - it doesn't reveal which one.
  const isLocked = !isOwnProfile && (
    displayUser.privacyMode === 'secret' ||
    (displayUser.privacyMode === 'friends' && !isFriend)
  );

  const handleViewMap = () => {
    if (isLocked) {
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

  const handleReport = () => {
    if (!userId) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      'Report User',
      `Why are you reporting ${displayUser.username}?`,
      [
        ...REPORT_REASONS.map((reason) => ({
          text: reason,
          onPress: () => {
            reportUser(userId, reason);
            Alert.alert('Report Submitted', 'Thanks for letting us know. Our team will review it.');
          },
        })),
        { text: 'Cancel', style: 'cancel' as const },
      ],
    );
  };

  const handleBlock = () => {
    if (!userId) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      'Block User',
      `Block ${displayUser.username}? They won't be able to see your profile, message you, or send you friend requests. This also removes any existing friendship.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => {
            blockUser(userId);
            router.back();
          },
        },
      ],
    );
  };

  const handleMoreOptions = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      displayUser.username,
      undefined,
      [
        { text: 'Report User', onPress: handleReport },
        { text: 'Block User', style: 'destructive', onPress: handleBlock },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <BackHeader
        theme={theme}
        onBack={() => router.back()}
        title="Profile"
        rightElement={
          !isOwnProfile ? (
            <TouchableOpacity onPress={handleMoreOptions} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <MoreVertical color={theme.primary} size={22} />
            </TouchableOpacity>
          ) : undefined
        }
      />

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
          {isLocked && (
            <View style={[styles.privateBadge, { backgroundColor: theme.background }]}>
              <Lock color={theme.textSecondary} size={16} />
              <Text style={[styles.privateText, { color: theme.textSecondary }]}>Private Profile</Text>
            </View>
          )}
        </View>

        {/* A locked profile's counts come back as zeros (the database only
            returns identity fields), so hide them instead of showing 0s. */}
        {!isLocked && (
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
          </View>
        )}

        {canViewAnalytics ? (
          isLoadingPins ? (
            <View style={[styles.statsCard, styles.analyticsLoading, { backgroundColor: theme.cardBg }]}>
              <ActivityIndicator color={theme.primary} />
            </View>
          ) : (
            <ProfileAnalytics pins={userPins} theme={theme} />
          )
        ) : isLocked ? (
          <View style={[styles.statsCard, styles.analyticsLocked, { backgroundColor: theme.cardBg }]}>
            <Lock color={theme.textSecondary} size={22} />
            <Text style={[styles.analyticsLockedTitle, { color: theme.text }]}>Analytics are private</Text>
            <Text style={[styles.analyticsLockedText, { color: theme.textSecondary }]}>
              {displayUser.username} only shares their ratings, positions and durations with certain people.
            </Text>
          </View>
        ) : null}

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
            style={[styles.actionButton, { backgroundColor: !isLocked ? theme.primary : theme.border }]}
            onPress={handleViewMap}
            disabled={isLocked}
          >
            <MapPin color="#FFFFFF" size={20} />
            <Text style={styles.actionButtonText}>
              {isLocked ? 'Map Locked' : 'View Map'}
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
  analyticsLoading: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  analyticsLocked: {
    alignItems: 'center',
    gap: 8,
  },
  analyticsLockedTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  analyticsLockedText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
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
