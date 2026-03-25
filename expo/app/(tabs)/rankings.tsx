import React from 'react';
import { View, StyleSheet, Text, ScrollView, Image, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Crown, Medal, Award } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { useRouter } from 'expo-router';

export default function RankingsScreen() {
  const { theme, currentUser, isSinglePlayerMode } = useApp();
  const router = useRouter();

  const handleUserPress = (userId: string) => {
    if (userId === currentUser?.id) return;
    router.push(`/user/${userId}`);
  };

  const rankings = currentUser ? [{ 
    id: currentUser.id, 
    username: currentUser.username, 
    count: isSinglePlayerMode ? currentUser.singlePlayerCount : currentUser.shagsCount, 
    profileImage: currentUser.profileImage 
  }] : [];

  const getRankIcon = (index: number) => {
    switch (index) {
      case 0:
        return <Crown color="#FFD700" size={32} fill="#FFD700" />;
      case 1:
        return <Medal color="#C0C0C0" size={28} fill="#C0C0C0" />;
      case 2:
        return <Award color="#CD7F32" size={28} fill="#CD7F32" />;
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
        <Text style={[styles.headerTitle, { color: theme.primary }]}>Rankings</Text>
        <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
          {isSinglePlayerMode ? 'Single Player' : 'Standard'} Mode
        </Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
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
                    {user.username[0].toUpperCase()}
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
                      {user.username[0].toUpperCase()}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 15,
    fontWeight: '600',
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
    fontWeight: '700',
  },
  podiumUsername: {
    fontSize: 14,
    fontWeight: '700',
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
    fontWeight: '800',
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
  },
  listTitle: {
    fontSize: 18,
    fontWeight: '800',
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
    fontWeight: '700',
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
    fontWeight: '700',
  },
  listUsername: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  listCountBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  listCountText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
