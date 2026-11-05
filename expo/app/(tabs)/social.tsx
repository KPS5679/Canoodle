import React, { useMemo, useState } from 'react';
import { View, StyleSheet, Text, FlatList, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Users, Plus, Send, Sparkles, Heart, ChevronRight, Globe } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { router } from 'expo-router';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import ScreenHeader from '@/components/ScreenHeader';
import PastelBackdrop from '@/components/PastelBackdrop';
import PostCard from '@/components/PostCard';
import PressableScale from '@/components/motion/PressableScale';
import FadeInView from '@/components/motion/FadeInView';
import SegmentedControl from '@/components/SegmentedControl';
import { pastel } from '@/constants/colors';
import { type, elevation, radius } from '@/constants/design';
import { fetchReactions, setReaction, type PostReactions } from '@/lib/reactions';
import type { ReactionEmoji } from '@/types';

type FeedScope = 'friends' | 'everyone';

export default function SocialScreen() {
  const { theme, posts, currentUser, likePost, getConversations, isFetchingPosts, refetchPosts, friendRequests, pendingShagAuthentications, friends } = useApp();
  const tabBarInset = useTabBarInset();
  const queryClient = useQueryClient();
  // Everyone by default: while the community is small, a friends-only feed
  // (often just a partner) looks empty.
  const [scope, setScope] = useState<FeedScope>('everyone');

  const visiblePosts = useMemo(() => {
    if (scope === 'everyone') return posts;
    const ids = new Set([currentUser?.id, ...friends.map((f) => f.id)]);
    return posts.filter((post) => ids.has(post.userId));
  }, [scope, posts, friends, currentUser?.id]);

  const postIds = useMemo(() => visiblePosts.map((post) => post.id), [visiblePosts]);
  const reactionsKey = ['postReactions', currentUser?.id, postIds.join(',')];
  const reactionsQuery = useQuery({
    queryKey: reactionsKey,
    queryFn: () => fetchReactions(postIds, currentUser!.id),
    enabled: !!currentUser && postIds.length > 0,
    staleTime: 30_000,
  });

  const react = (postId: string, emoji: ReactionEmoji | null) => {
    if (!currentUser) return;
    // Show it straight away; refetch if saving fails.
    queryClient.setQueryData<Record<string, PostReactions>>(reactionsKey, (old) => {
      const current = old?.[postId] ?? { counts: [], mine: null };
      const counts = new Map(current.counts.map((c) => [c.emoji, c.count]));
      if (current.mine) counts.set(current.mine, (counts.get(current.mine) ?? 1) - 1);
      if (emoji) counts.set(emoji, (counts.get(emoji) ?? 0) + 1);
      const next: PostReactions = {
        mine: emoji,
        counts: [...counts.entries()].filter(([, n]) => n > 0).map(([e, count]) => ({ emoji: e, count })).sort((a, b) => b.count - a.count),
      };
      return { ...old, [postId]: next };
    });
    setReaction(postId, currentUser.id, emoji).catch((err) => {
      console.error('Failed to save reaction:', err);
      void reactionsQuery.refetch();
    });
  };
  const unreadCount = getConversations().reduce((sum, c) => sum + c.unreadCount, 0);
  const pendingRequestCount = friendRequests.length + pendingShagAuthentications.length;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <PastelBackdrop />
      <ScreenHeader
        title="Social"
        actions={[
          { Icon: Users, onPress: () => router.push('/friends'), accessibilityLabel: 'Friends', badge: pendingRequestCount, testID: 'open-friends' },
          { Icon: Send, onPress: () => router.push('/messages'), accessibilityLabel: 'Messages', badge: unreadCount, testID: 'open-messages' },
        ]}
      />

      <View style={styles.scope}>
        <SegmentedControl
          size="compact"
          segments={[
            { value: 'everyone', label: 'Everyone', Icon: Globe },
            { value: 'friends', label: 'Friends', Icon: Users },
          ]}
          value={scope}
          onChange={(next) => {
            Haptics.selectionAsync();
            setScope(next);
          }}
        />
      </View>

      <FlatList
        style={styles.feed}
        // Clears the floating tab island plus the compose button above it.
        contentContainerStyle={{ paddingBottom: tabBarInset + 80 }}
        showsVerticalScrollIndicator={false}
        data={visiblePosts}
        keyExtractor={(post) => post.id}
        renderItem={({ item, index }) =>
          // The first few posts settle in on open; the rest just appear as you scroll.
          index < 5 ? (
            <FadeInView delay={index * 60}>
              <PostCard post={item} currentUserId={currentUser?.id} onLike={likePost} reactions={reactionsQuery.data?.[item.id]} onReact={react} />
            </FadeInView>
          ) : (
            <PostCard post={item} currentUserId={currentUser?.id} onLike={likePost} reactions={reactionsQuery.data?.[item.id]} onReact={react} />
          )
        }
        removeClippedSubviews
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        refreshControl={
          <RefreshControl
            refreshing={isFetchingPosts}
            onRefresh={refetchPosts}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
        ListHeaderComponent={
          friends.length === 0 ? (
            <PressableScale
              activeScale={0.98}
              style={[styles.inviteCard, { backgroundColor: pastel.blush.bg }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push('/invite');
              }}
              accessibilityRole="button"
              testID="feed-invite-card"
            >
              <View style={[styles.inviteIcon, { backgroundColor: theme.cardBg }]}>
                <Heart color={pastel.blush.fg} size={22} strokeWidth={2.3} />
              </View>
              <View style={styles.inviteText}>
                <Text style={[styles.inviteTitle, { color: theme.text }]}>Canoodle’s better together</Text>
                <Text style={[styles.inviteSubtitle, { color: theme.textSecondary }]}>Invite your partner to confirm pins and fill your feed</Text>
              </View>
              <ChevronRight color={pastel.blush.fg} size={20} />
            </PressableScale>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={[styles.emptyIcon, { backgroundColor: theme.secondary }]}>
              <Sparkles color={theme.primary} size={28} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Nothing here yet</Text>
            <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
              {scope === 'friends'
                ? 'Posts from you and your friends show up here. Switch to Everyone to see the whole community.'
                : 'Posts from you and the people you follow will show up here.'}
            </Text>
          </View>
        }
      />

      <PressableScale
        activeScale={0.9}
        style={[styles.fab, { backgroundColor: theme.primary, bottom: tabBarInset + 16 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push('/create-post');
        }}
        accessibilityRole="button"
        accessibilityLabel="New post"
      >
        <Plus color="#FFFFFF" size={26} strokeWidth={2.6} />
      </PressableScale>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scope: {
    marginHorizontal: 16,
    marginBottom: 4,
  },
  inviteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 12,
    marginTop: 12,
    padding: 14,
    borderRadius: radius.xl,
  },
  inviteIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteText: {
    flex: 1,
    gap: 2,
  },
  inviteTitle: {
    ...type.headline,
  },
  inviteSubtitle: {
    ...type.footnote,
    fontWeight: '400',
  },
  feed: {
    flex: 1,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 96,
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
  emptySubtitle: {
    ...type.callout,
    fontWeight: '400',
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    justifyContent: 'center',
    alignItems: 'center',
    ...elevation.accent,
  },
});
