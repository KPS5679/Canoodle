import React from 'react';
import { View, StyleSheet, Text, TouchableOpacity, FlatList, Image, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Heart, MessageCircle, Users, Plus, Mail } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { router } from 'expo-router';
import GlowIsland from '@/components/GlowIsland';
import { chromeIconActive } from '@/constants/colors';
import { useTabBarInset } from '@/hooks/useTabBarInset';

type Post = ReturnType<typeof useApp>['posts'][number];

export default function SocialScreen() {
  const { theme, posts, currentUser, likePost, getConversations, isFetchingPosts, refetchPosts, friendRequests, pendingShagAuthentications } = useApp();
  const tabBarInset = useTabBarInset();
  const unreadCount = getConversations().reduce((sum, c) => sum + c.unreadCount, 0);
  const pendingRequestCount = friendRequests.length + pendingShagAuthentications.length;

  const formatTime = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  const renderPost = ({ item: post }: { item: Post }) => {
    const hasLiked = currentUser ? (post.likedBy || []).includes(currentUser.id) : false;
    return (
      <TouchableOpacity
        style={[styles.postCard, { backgroundColor: theme.cardBg }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.push(`/post/${post.id}`);
        }}
        activeOpacity={0.7}
      >
              <TouchableOpacity
                style={styles.postHeader}
                onPress={(e) => {
                  e.stopPropagation();
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push(`/user/${post.userId}`);
                }}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              >
                <View style={[styles.postAvatar, { backgroundColor: theme.secondary }]}>
                  {post.profileImage ? (
                    <Image source={{ uri: post.profileImage }} style={styles.avatarImage} />
                  ) : (
                    <Text style={[styles.avatarText, { color: theme.primary }]}>
                      {post.username[0].toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={styles.postInfo}>
                  <Text style={[styles.postUsername, { color: theme.text }]}>{post.username}</Text>
                  <Text style={[styles.postTime, { color: theme.textSecondary }]}>
                    {formatTime(post.timestamp)}
                  </Text>
                </View>
              </TouchableOpacity>
              {post.content && (
                <Text style={[styles.postContent, { color: theme.text }]}>{post.content}</Text>
              )}
              {post.image && <Image source={{ uri: post.image }} style={styles.postImage} />}
              <View style={styles.postFooter}>
                <TouchableOpacity
                  style={styles.footerButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    likePost(post.id);
                  }}
                >
                  <Heart
                    color={hasLiked ? theme.primary : theme.textSecondary}
                    size={20}
                    fill={hasLiked ? theme.primary : 'none'}
                  />
                  <Text style={[styles.footerButtonText, { color: hasLiked ? theme.primary : theme.textSecondary }]}>
                    {post.likes}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.footerButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push(`/post/${post.id}`);
                  }}
                >
                  <MessageCircle color={theme.primary} size={20} />
                  <Text style={[styles.footerButtonText, { color: theme.textSecondary }]}>
                    {(post.comments || []).length}
                  </Text>
                </TouchableOpacity>
              </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Social Feed</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push('/messages');
            }}
            style={styles.iconButton}
            testID="open-messages"
          >
            <GlowIsland borderRadius={20} style={styles.iconPillInner}>
              <Mail color={chromeIconActive} size={20} />
            </GlowIsland>
            {unreadCount > 0 && (
              <View style={styles.headerBadge}>
                <Text style={styles.headerBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push('/friends');
            }}
            style={styles.iconButton}
            testID="open-friends"
          >
            <GlowIsland borderRadius={20} style={styles.iconPillInner}>
              <Users color={chromeIconActive} size={20} />
            </GlowIsland>
            {pendingRequestCount > 0 && (
              <View style={styles.headerBadge}>
                <Text style={styles.headerBadgeText}>{pendingRequestCount > 9 ? '9+' : pendingRequestCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        style={styles.feed}
        // Clears the floating tab island plus the compose button above it.
        contentContainerStyle={{ paddingBottom: tabBarInset + 80 }}
        showsVerticalScrollIndicator={false}
        data={posts}
        keyExtractor={(post) => post.id}
        renderItem={renderPost}
        removeClippedSubviews
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        refreshControl={
          <RefreshControl
            refreshing={isFetchingPosts}
            onRefresh={refetchPosts}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No posts yet</Text>
            <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
              Tap the + button to share something
            </Text>
          </View>
        }
        ListFooterComponent={<View style={styles.feedBottomSpacer} />}
      />

      <TouchableOpacity
        style={[styles.fab, { backgroundColor: theme.primary, bottom: tabBarInset + 16 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push('/create-post');
        }}
        activeOpacity={0.85}
      >
        <Plus color="#FFFFFF" size={28} strokeWidth={2.5} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: chromeIconActive,
    textShadowColor: 'rgba(255,255,255,0.85)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  iconButton: {
    width: 40,
    height: 40,
  },
  iconPillInner: {
    width: 40,
    height: 40,
  },
  headerBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: chromeIconActive,
  },
  headerBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  feed: {
    flex: 1,
  },
  feedBottomSpacer: {
    height: 20,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  emptySubtitle: {
    fontSize: 15,
  },
  // Sized to match the map's pin-detail popup (large rounded card, generous
  // padding, big media) so a post reads as its own moment rather than a
  // cramped list row - each one now takes up most of the screen width and
  // a good chunk of its height.
  postCard: {
    marginHorizontal: 16,
    marginTop: 20,
    padding: 20,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 5,
  },
  postHeader: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  postAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
  },
  postInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  postUsername: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 2,
  },
  postTime: {
    fontSize: 13,
  },
  postContent: {
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 14,
  },
  postImage: {
    width: '100%',
    height: 340,
    borderRadius: 18,
    marginBottom: 14,
  },
  postFooter: {
    flexDirection: 'row',
    gap: 28,
    paddingTop: 2,
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
});
