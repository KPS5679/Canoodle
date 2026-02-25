import React from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Heart, MessageCircle, Users, Plus } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { router } from 'expo-router';

export default function SocialScreen() {
  const { theme, posts, currentUser, likePost } = useApp();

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

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
        <Text style={[styles.headerTitle, { color: theme.primary }]}>Social Feed</Text>
        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push('/friends');
          }}
          style={[styles.friendsHeaderButton, { backgroundColor: theme.secondary }]}
        >
          <Users color={theme.primary} size={20} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.feed} showsVerticalScrollIndicator={false} contentContainerStyle={styles.feedContent}>
        {posts.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No posts yet</Text>
            <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
              Tap the + button to share something
            </Text>
          </View>
        )}
        {posts.map((post) => {
          const hasLiked = currentUser ? (post.likedBy || []).includes(currentUser.id) : false;
          return (
            <TouchableOpacity
              key={post.id}
              style={[styles.postCard, { backgroundColor: theme.cardBg }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push(`/post/${post.id}`);
              }}
              activeOpacity={0.7}
            >
              <View style={styles.postHeader}>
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
              </View>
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
        })}
        <View style={styles.feedBottomSpacer} />
      </ScrollView>

      <TouchableOpacity
        style={[styles.fab, { backgroundColor: theme.primary }]}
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
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
  },
  friendsHeaderButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  feed: {
    flex: 1,
  },
  feedContent: {
    paddingBottom: 80,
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
  postCard: {
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  postHeader: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  postAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
  },
  postInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  postUsername: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  postTime: {
    fontSize: 13,
  },
  postContent: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
  },
  postImage: {
    width: '100%',
    height: 240,
    borderRadius: 12,
    marginBottom: 12,
  },
  postFooter: {
    flexDirection: 'row',
    gap: 24,
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    bottom: 24,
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
