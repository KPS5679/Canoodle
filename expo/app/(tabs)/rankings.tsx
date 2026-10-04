import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Crown, Globe, Users, Trophy } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { useRouter } from 'expo-router';
import { fetchGlobalRankings, fetchFriendsRankings, type RankingUser } from '@/lib/supabase-data';
import ScreenHeader from '@/components/ScreenHeader';
import { pastel } from '@/constants/colors';
import PastelBackdrop from '@/components/PastelBackdrop';
import SegmentedControl from '@/components/SegmentedControl';
import Avatar from '@/components/Avatar';
import PressableScale from '@/components/motion/PressableScale';
import FadeInView from '@/components/motion/FadeInView';
import { type, radius, elevation } from '@/constants/design';
import { useTabBarInset } from '@/hooks/useTabBarInset';

export default function RankingsScreen() {
  const { theme, currentUser } = useApp();
  const tabBarInset = useTabBarInset();
  const router = useRouter();

  const [rankingsScope, setRankingsScope] = useState<'global' | 'friends'>('global');
  // Local to this screen only - there's no app-wide "Single Player mode"
  // anymore (that used to fork the whole theme/map). This just picks which
  // count column the leaderboard ranks by.
  const [statMode, setStatMode] = useState<'standard' | 'singlePlayer'>('standard');
  const [rankings, setRankings] = useState<RankingUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    const fetchRankings = async () => {
      try {
        const isSinglePlayer = statMode === 'singlePlayer';
        const data = rankingsScope === 'global'
          ? await fetchGlobalRankings(isSinglePlayer)
          : await fetchFriendsRankings(isSinglePlayer);

        if (!cancelled) {
          setRankings(data);
        }
      } catch (err) {
        console.error('Error fetching rankings:', err);
        if (!cancelled) setRankings([]);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    };

    fetchRankings();
    return () => { cancelled = true; };
  }, [rankingsScope, statMode, refreshKey]);

  const handleRefresh = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsRefreshing(true);
    setRefreshKey((key) => key + 1);
  }, []);

  const handleUserPress = useCallback((userId: string) => {
    if (userId === currentUser?.id) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/user/${userId}`);
  }, [currentUser?.id, router]);

  const handleScopeToggle = useCallback((scope: 'global' | 'friends') => {
    if (scope === rankingsScope) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRankingsScope(scope);
  }, [rankingsScope]);

  const handleStatModeToggle = useCallback((mode: 'standard' | 'singlePlayer') => {
    if (mode === statMode) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setStatMode(mode);
  }, [statMode]);

  // Podium order: 2nd, 1st, 3rd - the winner in the middle, raised.
  const podium = [rankings[1], rankings[0], rankings[2]]
    .map((user, slot) => (user ? { user, place: [2, 1, 3][slot] } : null))
    .filter((entry): entry is { user: RankingUser; place: number } => entry !== null);
  const rest = rankings.slice(3);
  const medalColor = (place: number) => (place === 1 ? theme.medalGold : place === 2 ? theme.medalSilver : theme.medalBronze);
  const placeTone = (place: number) => (place === 1 ? pastel.butter : place === 2 ? pastel.lavender : pastel.peach);
  // Global Standard ranks by confirmed shags only; the friends view counts
  // every shag (see get_friends_rankings in migration 4).
  const unit = statMode === 'singlePlayer' ? 'solo' : rankingsScope === 'global' ? 'verified' : 'shags';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <PastelBackdrop />
      <ScreenHeader title="Rankings" />

      <View style={styles.controls}>
        <SegmentedControl
          segments={[
            { value: 'global', label: 'Global', Icon: Globe },
            { value: 'friends', label: 'Friends', Icon: Users },
          ]}
          value={rankingsScope}
          onChange={handleScopeToggle}
        />
        <SegmentedControl
          size="compact"
          segments={[
            { value: 'standard', label: 'Standard' },
            { value: 'singlePlayer', label: 'Single Player' },
          ]}
          value={statMode}
          onChange={handleStatModeToggle}
        />
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : rankings.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={[styles.emptyIcon, { backgroundColor: theme.secondary }]}>
            <Trophy color={theme.primary} size={28} />
          </View>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            {rankingsScope === 'global' ? 'No rankings yet' : 'No friends ranked yet'}
          </Text>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            {rankingsScope === 'global'
              ? 'Rankings appear once people start logging pins.'
              : 'Add friends to see how you compare.'}
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          contentContainerStyle={{ paddingBottom: tabBarInset + 8 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
        >
          <View style={styles.podium}>
            {podium.map(({ user, place }, slot) => {
              const isFirst = place === 1;
              const isMe = user.id === currentUser?.id;
              return (
                // 1st rises first, then 2nd and 3rd either side of it.
                <FadeInView key={`podium-${user.id}`} delay={[90, 0, 160][slot] ?? 0} offset={16} style={styles.podiumCell}>
                <PressableScale
                  activeScale={isMe ? 1 : 0.96}
                  style={[styles.podiumSlot, { backgroundColor: placeTone(place).bg }, isFirst && styles.podiumSlotFirst]}
                  onPress={() => handleUserPress(user.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Number ${place}, ${user.username}, ${user.count}`}
                >
                  {isFirst && <Crown color={theme.medalGold} fill={theme.medalGold} size={26} style={styles.crown} />}
                  <View>
                    <Avatar uri={user.profileImage} name={user.username} size={isFirst ? 84 : 64} ring={isFirst} />
                    <View style={[styles.placeBadge, { backgroundColor: medalColor(place), borderColor: theme.background }]}>
                      <Text style={styles.placeBadgeText}>{place}</Text>
                    </View>
                  </View>
                  <Text style={[styles.podiumName, { color: theme.text }]} numberOfLines={1}>
                    {isMe ? 'You' : user.username}
                  </Text>
                  <Text style={[styles.podiumCount, { color: placeTone(place).fg }]}>{user.count}</Text>
                  <Text style={[styles.podiumUnit, { color: theme.textTertiary }]}>{unit}</Text>
                </PressableScale>
                </FadeInView>
              );
            })}
          </View>

          {rest.length > 0 && (
            <View style={[styles.list, { backgroundColor: theme.cardBg }]}>
              {rest.map((user, i) => {
                const isMe = user.id === currentUser?.id;
                return (
                  <TouchableOpacity
                    key={`list-${user.id}`}
                    style={[
                      styles.row,
                      i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.hairline },
                      isMe && { backgroundColor: theme.secondary },
                    ]}
                    onPress={() => handleUserPress(user.id)}
                    activeOpacity={isMe ? 1 : 0.7}
                  >
                    <Text style={[styles.rank, { color: theme.textTertiary }]}>{i + 4}</Text>
                    <Avatar uri={user.profileImage} name={user.username} size={40} />
                    <Text style={[styles.rowName, { color: theme.text }]} numberOfLines={1}>
                      {isMe ? `${user.username} (you)` : user.username}
                    </Text>
                    <Text style={[styles.rowCount, { color: theme.text }]}>{user.count}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  controls: {
    marginHorizontal: 16,
    gap: 10,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 80,
    paddingHorizontal: 40,
    gap: 10,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: {
    ...type.title3,
  },
  emptyText: {
    ...type.callout,
    fontWeight: '400',
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  podium: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingTop: 28,
    paddingBottom: 24,
    gap: 8,
  },
  podiumCell: {
    flex: 1,
  },
  podiumSlot: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 16,
    paddingHorizontal: 6,
    borderRadius: radius.xl,
  },
  podiumSlotFirst: {
    paddingTop: 30,
    paddingBottom: 24,
  },
  crown: {
    position: 'absolute',
    top: -14,
  },
  placeBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  podiumName: {
    ...type.subhead,
    fontWeight: '600',
    marginTop: 12,
    maxWidth: '100%',
  },
  podiumCount: {
    ...type.title2,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  podiumUnit: {
    ...type.caption,
    fontWeight: '500',
  },
  list: {
    marginHorizontal: 16,
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...elevation.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rank: {
    ...type.subhead,
    fontWeight: '700',
    width: 22,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  rowName: {
    ...type.headline,
    fontWeight: '500',
    flex: 1,
  },
  rowCount: {
    ...type.headline,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
