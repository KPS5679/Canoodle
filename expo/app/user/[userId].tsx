import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { MapPin, MessageCircle, Lock, UserPlus, Check, MoreHorizontal } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import PressableScale from '@/components/motion/PressableScale';
import BackHeader from '@/components/BackHeader';
import { getUserProfile } from '@/lib/supabase-users';
import { fetchPinsForUser } from '@/lib/supabase-data';
import ProfileAnalytics from '@/components/ProfileAnalytics';
import Avatar from '@/components/Avatar';
import ProfileBadges from '@/components/ProfileBadges';
import { type, radius, elevation } from '@/constants/design';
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
  // Whose pins userPins currently holds - loading is derived from it rather
  // than set inside the effect.
  const [pinsLoadedFor, setPinsLoadedFor] = useState<string | null>(null);
  const isLoadingPins = canViewAnalytics && pinsLoadedFor !== userId;

  useEffect(() => {
    if (!userId || !canViewAnalytics) return;
    let cancelled = false;
    fetchPinsForUser(userId)
      .then((pins) => {
        if (!cancelled) setUserPins(pins);
      })
      .catch((err) => {
        console.error('Error fetching pins for user analytics:', err);
      })
      .finally(() => {
        if (!cancelled) setPinsLoadedFor(userId);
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
            <TouchableOpacity
              onPress={handleMoreOptions}
              style={[styles.moreButton, { backgroundColor: theme.cardBg }]}
              accessibilityRole="button"
              accessibilityLabel="More options"
            >
              <MoreHorizontal color={theme.text} size={20} strokeWidth={2.4} />
            </TouchableOpacity>
          ) : undefined
        }
      />

      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Avatar uri={displayUser.profileImage} name={displayUser.username} size={96} ring />
          <Text style={[styles.username, { color: theme.text }]}>{displayUser.username}</Text>
          {displayUser.bio ? (
            <Text style={[styles.bio, { color: theme.textSecondary }]}>{displayUser.bio}</Text>
          ) : null}
          <ProfileBadges
            relationshipStatus={'relationshipStatus' in displayUser ? displayUser.relationshipStatus : null}
            isSample={'isSample' in displayUser ? displayUser.isSample : false}
          />
          {isLocked && (
            <View style={[styles.privateBadge, { backgroundColor: theme.cardBg }]}>
              <Lock color={theme.textSecondary} size={13} strokeWidth={2.3} />
              <Text style={[styles.privateText, { color: theme.textSecondary }]}>Private profile</Text>
            </View>
          )}

          <View style={styles.actions}>
            {!isOwnProfile && !isFriend && (
              <PressableScale
                activeScale={0.96}
                style={[
                  styles.actionButton,
                  styles.actionPrimary,
                  { backgroundColor: hasSentRequest ? theme.surfaceMuted : theme.primary },
                  hasSentRequest && styles.actionFlat,
                ]}
                onPress={handleAddFriend}
                disabled={hasSentRequest}
              >
                {hasSentRequest ? (
                  <Check color={theme.textSecondary} size={17} strokeWidth={2.4} />
                ) : (
                  <UserPlus color="#FFFFFF" size={17} strokeWidth={2.4} />
                )}
                <Text style={[styles.actionText, { color: hasSentRequest ? theme.textSecondary : '#FFFFFF' }]}>
                  {hasSentRequest ? 'Requested' : 'Add Friend'}
                </Text>
              </PressableScale>
            )}
            {!isOwnProfile && (
              <PressableScale
                activeScale={0.96}
                style={[styles.actionButton, styles.actionPrimary, styles.actionFlat, { backgroundColor: theme.cardBg }]}
                onPress={handleMessage}
              >
                <MessageCircle color={theme.text} size={17} strokeWidth={2.2} />
                <Text style={[styles.actionText, { color: theme.text }]}>Message</Text>
              </PressableScale>
            )}
            {/* Icon-only beside the other buttons; labelled when it's the
                only action (your own profile). */}
            <PressableScale
              activeScale={0.94}
              style={[
                styles.actionButton,
                isOwnProfile ? styles.actionPrimary : styles.actionSquare,
                styles.actionFlat,
                { backgroundColor: theme.cardBg, opacity: isLocked ? 0.5 : 1 },
              ]}
              onPress={handleViewMap}
              disabled={isLocked}
              accessibilityRole="button"
              accessibilityLabel={isLocked ? 'Map locked' : `View ${displayUser.username}'s map`}
            >
              <MapPin color={theme.text} size={18} strokeWidth={2.2} />
              {isOwnProfile && <Text style={[styles.actionText, { color: theme.text }]}>View Map</Text>}
            </PressableScale>
          </View>
        </View>

        {/* A locked profile's counts come back as zeros (the database only
            returns identity fields), so hide them instead of showing 0s. */}
        {!isLocked && (
          <View style={[styles.statsCard, { backgroundColor: theme.cardBg }]}>
            {[
              { label: 'Total', value: totalExperiences },
              { label: 'Shags', value: displayUser.shagsCount },
              { label: 'Solo', value: displayUser.singlePlayerCount },
            ].map((stat, index) => (
              <View key={stat.label} style={[styles.stat, index > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: theme.hairline }]}>
                <Text style={[styles.statValue, { color: theme.text }]}>{stat.value}</Text>
                <Text style={[styles.statLabel, { color: theme.textSecondary }]}>{stat.label}</Text>
              </View>
            ))}
          </View>
        )}

        {canViewAnalytics ? (
          isLoadingPins ? (
            <View style={styles.analyticsLoading}>
              <ActivityIndicator color={theme.primary} />
            </View>
          ) : (
            <ProfileAnalytics pins={canViewAnalytics ? userPins : []} theme={theme} />
          )
        ) : isLocked ? (
          <View style={[styles.lockedCard, { backgroundColor: theme.cardBg }]}>
            <View style={[styles.lockedIcon, { backgroundColor: theme.surfaceMuted }]}>
              <Lock color={theme.textSecondary} size={22} />
            </View>
            <Text style={[styles.lockedTitle, { color: theme.text }]}>Analytics are private</Text>
            <Text style={[styles.lockedText, { color: theme.textSecondary }]}>
              {displayUser.username} only shares their ratings, positions and durations with certain people.
            </Text>
          </View>
        ) : null}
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
  contentInner: {
    paddingBottom: 40,
  },
  moreButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.card,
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
    ...type.callout,
  },
  hero: {
    alignItems: 'center',
    paddingTop: 12,
    paddingHorizontal: 24,
    paddingBottom: 22,
  },
  username: {
    ...type.title1,
    marginTop: 14,
    textAlign: 'center',
  },
  bio: {
    ...type.callout,
    fontWeight: '400',
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 300,
  },
  privateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    ...elevation.card,
  },
  privateText: {
    ...type.caption,
  },
  actions: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: 8,
    marginTop: 18,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 44,
    borderRadius: radius.md,
  },
  actionPrimary: {
    flex: 1,
    ...elevation.accent,
  },
  actionFlat: {
    ...elevation.card,
  },
  actionSquare: {
    width: 44,
  },
  actionText: {
    ...type.callout,
    fontWeight: '700',
  },
  statsCard: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 24,
    paddingVertical: 16,
    borderRadius: radius.xl,
    ...elevation.card,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    ...type.title2,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    ...type.caption,
    fontWeight: '500',
  },
  analyticsLoading: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  lockedCard: {
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    padding: 24,
    borderRadius: radius.xl,
    ...elevation.card,
  },
  lockedIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  lockedTitle: {
    ...type.title3,
  },
  lockedText: {
    ...type.subhead,
    fontWeight: '400',
    textAlign: 'center',
  },
});
