import React from 'react';
import { View, StyleSheet, Text, FlatList, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Users, Plus, Send, Sparkles } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { router } from 'expo-router';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import ScreenHeader from '@/components/ScreenHeader';
import PastelBackdrop from '@/components/PastelBackdrop';
import PostCard from '@/components/PostCard';
import PressableScale from '@/components/motion/PressableScale';
import FadeInView from '@/components/motion/FadeInView';
import { type, elevation } from '@/constants/design';

export default function SocialScreen() {
  const { theme, posts, currentUser, likePost, getConversations, isFetchingPosts, refetchPosts, friendRequests, pendingShagAuthentications } = useApp();
  const tabBarInset = useTabBarInset();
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

      <FlatList
        style={styles.feed}
        // Clears the floating tab island plus the compose button above it.
        contentContainerStyle={{ paddingBottom: tabBarInset + 80 }}
        showsVerticalScrollIndicator={false}
        data={posts}
        keyExtractor={(post) => post.id}
        renderItem={({ item, index }) =>
          // The first few posts settle in on open; the rest just appear as you scroll.
          index < 5 ? (
            <FadeInView delay={index * 60}>
              <PostCard post={item} currentUserId={currentUser?.id} onLike={likePost} />
            </FadeInView>
          ) : (
            <PostCard post={item} currentUserId={currentUser?.id} onLike={likePost} />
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
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={[styles.emptyIcon, { backgroundColor: theme.secondary }]}>
              <Sparkles color={theme.primary} size={28} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Nothing here yet</Text>
            <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
              Posts from you and the people you follow will show up here.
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
