import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, Text, ScrollView, Image, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Crown, Medal, Award, Globe, Users, Heart, User } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { useRouter } from 'expo-router';
import { fetchGlobalRankings, fetchFriendsRankings, type RankingUser } from '@/lib/supabase-data';
import { chromeIconActive } from '@/constants/colors';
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

  const getRankIcon = (index: number) => {
    switch (index) {
      case 0:
        return <Crown color={theme.medalGold} size={32} fill={theme.medalGold} />;
      case 1:
        return <Medal color={theme.medalSilver} size={28} fill={theme.medalSilver} />;
      case 2:
        return <Award color={theme.medalBronze} size={28} fill={theme.medalBronze} />;
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.headerWrap}>
        <Text style={styles.headerTitle}>Rankings</Text>
      </View>

      <View style={[styles.toggleContainer, { backgroundColor: theme.cardBg }]}>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            rankingsScope === 'global' && { backgroundColor: theme.primary },
          ]}
          onPress={() => handleScopeToggle('global')}
          activeOpacity={0.8}
        >
          <Globe color={rankingsScope === 'global' ? '#FFFFFF' : theme.textSecondary} size={18} />
          <Text
            style={[
              styles.toggleText,
              { color: rankingsScope === 'global' ? '#FFFFFF' : theme.textSecondary },
            ]}
          >
            Global
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            rankingsScope === 'friends' && { backgroundColor: theme.primary },
          ]}
          onPress={() => handleScopeToggle('friends')}
          activeOpacity={0.8}
        >
          <Users color={rankingsScope === 'friends' ? '#FFFFFF' : theme.textSecondary} size={18} />
          <Text
            style={[
              styles.toggleText,
              { color: rankingsScope === 'friends' ? '#FFFFFF' : theme.textSecondary },
            ]}
          >
            Friends
          </Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.toggleContainer, styles.statModeToggleContainer, { backgroundColor: theme.cardBg }]}>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            statMode === 'standard' && { backgroundColor: theme.primary },
          ]}
          onPress={() => handleStatModeToggle('standard')}
          activeOpacity={0.8}
        >
          <Heart color={statMode === 'standard' ? '#FFFFFF' : theme.textSecondary} size={18} />
          <Text
            style={[
              styles.toggleText,
              { color: statMode === 'standard' ? '#FFFFFF' : theme.textSecondary },
            ]}
          >
            Standard
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            statMode === 'singlePlayer' && { backgroundColor: theme.primary },
          ]}
          onPress={() => handleStatModeToggle('singlePlayer')}
          activeOpacity={0.8}
        >
          <User color={statMode === 'singlePlayer' ? '#FFFFFF' : theme.textSecondary} size={18} />
          <Text
            style={[
              styles.toggleText,
              { color: statMode === 'singlePlayer' ? '#FFFFFF' : theme.textSecondary },
            ]}
          >
            Single Player
          </Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : rankings.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            {rankingsScope === 'global'
              ? 'No rankings data yet'
              : 'Add friends to see friend rankings'}
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          contentContainerStyle={{ paddingBottom: tabBarInset }}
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
          <View style={styles.topThree}>
            {rankings.slice(0, 3).map((user, index) => (
              <TouchableOpacity
                key={`top-${user.id}`}
                style={[styles.podiumCard, { backgroundColor: theme.cardBg }]}
                onPress={() => handleUserPress(user.id)}
                activeOpacity={user.id === currentUser?.id ? 1 : 0.7}
              >
                <View style={styles.rankIconContainer}>{getRankIcon(index)}</View>
                <View style={[styles.podiumAvatar, { backgroundColor: theme.secondary }]}>
                  {user.profileImage ? (
                    <Image source={{ uri: user.profileImage }} style={styles.avatarImage} />
                  ) : (
                    <Text style={[styles.avatarText, { color: theme.primary }]}>
                      {user.username[0]?.toUpperCase() ?? '?'}
                    </Text>
                  )}
                </View>
                <Text style={[styles.podiumUsername, { color: theme.text }]} numberOfLines={1}>
                  {user.username}
                </Text>
                <View style={[styles.countBadge, { backgroundColor: theme.primary }]}>
                  <Text style={styles.countText}>{user.count}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <View style={[styles.listContainer, { backgroundColor: theme.cardBg }]}>
            <Text style={[styles.listTitle, { color: theme.text }]}>All Rankings</Text>
            {rankings.map((user, index) => (
              <TouchableOpacity
                key={`list-${user.id}`}
                style={[styles.listItem, { borderBottomColor: theme.border }]}
                onPress={() => handleUserPress(user.id)}
                activeOpacity={user.id === currentUser?.id ? 1 : 0.7}
              >
                <View style={styles.listLeft}>
                  <Text style={[styles.rank, { color: theme.textSecondary }]}>#{index + 1}</Text>
                  <View style={[styles.listAvatar, { backgroundColor: theme.secondary }]}>
                    {user.profileImage ? (
                      <Image source={{ uri: user.profileImage }} style={styles.listAvatarImage} />
                    ) : (
                      <Text style={[styles.listAvatarText, { color: theme.primary }]}>
                        {user.username[0]?.toUpperCase() ?? '?'}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.listUsername, { color: theme.text }]}>{user.username}</Text>
                </View>
                <View style={[styles.listCountBadge, { backgroundColor: theme.secondary }]}>
                  <Text style={[styles.listCountText, { color: theme.primary }]}>{user.count}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerWrap: {
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: chromeIconActive,
    textShadowColor: 'rgba(255,255,255,0.85)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  toggleContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  statModeToggleContainer: {
    marginTop: 10,
  },
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  toggleText: {
    fontSize: 15,
    fontWeight: '700' as const,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600' as const,
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  topThree: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 24,
    gap: 12,
    marginBottom: 24,
  },
  podiumCard: {
    flex: 1,
    padding: 16,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  rankIconContainer: {
    marginBottom: 12,
  },
  podiumAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  avatarImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '700' as const,
  },
  podiumUsername: {
    fontSize: 14,
    fontWeight: '700' as const,
    textAlign: 'center',
    marginBottom: 8,
  },
  countBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  countText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800' as const,
  },
  listContainer: {
    marginHorizontal: 16,
    borderRadius: 20,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 32,
  },
  listTitle: {
    fontSize: 18,
    fontWeight: '800' as const,
    marginBottom: 16,
  },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  listLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  rank: {
    fontSize: 16,
    fontWeight: '700' as const,
    width: 32,
  },
  listAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listAvatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  listAvatarText: {
    fontSize: 16,
    fontWeight: '700' as const,
  },
  listUsername: {
    fontSize: 16,
    fontWeight: '600' as const,
    flex: 1,
  },
  listCountBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  listCountText: {
    fontSize: 14,
    fontWeight: '800' as const,
  },
});
