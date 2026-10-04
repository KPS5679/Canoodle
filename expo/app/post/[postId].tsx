import React, { useState } from 'react';
import { View, StyleSheet, Text, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { MessageCircle, ArrowUp, Flag } from 'lucide-react-native';
import { Alert } from 'react-native';
import { useApp } from '@/contexts/AppContext';
import BackHeader from '@/components/BackHeader';
import { useLocalSearchParams, router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { fetchPostsForUser, myPostsQueryKey } from '@/lib/supabase-data';
import PostCard from '@/components/PostCard';
import Avatar from '@/components/Avatar';
import { type, radius, elevation } from '@/constants/design';
import { formatRelativeTime } from '@/lib/format';
import { rateLimitMessage } from '@/lib/errors';

export default function PostDetailScreen() {
  const { postId } = useLocalSearchParams();
  const { theme, posts, currentUser, likePost, addComment, reportContent } = useApp();
  const [commentText, setCommentText] = useState('');

  // The feed only holds the latest 100 posts, so also look in the user's own
  // posts (loaded by Experience History) to open older ones from there.
  const myPostsQuery = useQuery({
    queryKey: myPostsQueryKey(currentUser?.id),
    queryFn: () => fetchPostsForUser(currentUser!.id),
    enabled: !!currentUser,
  });
  const post = posts.find(p => p.id === postId) ?? myPostsQuery.data?.find(p => p.id === postId);

  if (!post) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
        <BackHeader theme={theme} onBack={() => router.back()} title="Post" />
        <Text style={[styles.errorText, { color: theme.text }]}>Post not found</Text>
      </SafeAreaView>
    );
  }

  const REPORT_REASONS = ['Spam', 'Explicit/non-consensual content', 'Harassment', 'Fake or misleading', 'Other'] as const;

  const handleReportPost = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert('Report Post', 'Why are you reporting this post? It will be hidden immediately pending review.', [
      { text: 'Cancel', style: 'cancel' },
      ...REPORT_REASONS.map((reason) => ({
        text: reason,
        onPress: async () => {
          try {
            await reportContent('post', post.id, reason);
          } catch (err) {
            Alert.alert('Report Failed', rateLimitMessage(err) ?? 'We couldn\'t submit your report. Check your connection and try again.');
            return;
          }
          // The post is hidden now, so this screen would fall through to
          // "Post not found" - go back to wherever the user came from.
          router.back();
          Alert.alert('Report Submitted', 'This post is now hidden pending review. Thanks for letting us know.');
        },
      })),
    ]);
  };

  // PostCard gives its own haptic and animation when liked.
  const handleLikeId = (id: string) => likePost(id);

  const handleComment = () => {
    if (!commentText.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addComment(post.id, commentText);
    setCommentText('');
  };


  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <BackHeader
          theme={theme}
          onBack={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
          title="Post"
          rightElement={
            post.userId !== currentUser?.id ? (
              <TouchableOpacity
                style={[styles.headerButton, { backgroundColor: theme.cardBg }]}
                onPress={handleReportPost}
                testID="report-post"
                accessibilityRole="button"
                accessibilityLabel="Report post"
              >
                <Flag color={theme.text} size={17} strokeWidth={2.2} />
              </TouchableOpacity>
            ) : undefined
          }
        />

        <ScrollView style={styles.content} contentContainerStyle={styles.contentInner} showsVerticalScrollIndicator={false}>
          <PostCard post={post} currentUserId={currentUser?.id} onLike={handleLikeId} detail />

          <Text style={[styles.commentsTitle, { color: theme.textSecondary }]}>
            {(post.comments || []).length === 0 ? 'Comments' : (post.comments || []).length === 1 ? '1 comment' : `${(post.comments || []).length} comments`}
          </Text>
          {(post.comments || []).length === 0 ? (
            <View style={[styles.emptyComments, { backgroundColor: theme.cardBg }]}>
              <View style={[styles.emptyIcon, { backgroundColor: theme.surfaceMuted }]}>
                <MessageCircle color={theme.textSecondary} size={22} />
              </View>
              <Text style={[styles.emptyCommentsText, { color: theme.text }]}>No comments yet</Text>
              <Text style={[styles.emptyCommentsSubtext, { color: theme.textSecondary }]}>Start the conversation.</Text>
            </View>
          ) : (
            <View style={[styles.commentsCard, { backgroundColor: theme.cardBg }]}>
              {(post.comments || []).map((comment, index) => (
                <View
                  key={comment.id}
                  style={[styles.commentRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.hairline }]}
                >
                  <TouchableOpacity
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push(`/user/${comment.userId}`);
                    }}
                    accessibilityLabel={`${comment.username}'s profile`}
                  >
                    <Avatar uri={comment.profileImage} name={comment.username} size={34} />
                  </TouchableOpacity>
                  <View style={styles.commentContent}>
                    <Text style={[styles.commentText, { color: theme.text }]}>
                      <Text
                        style={styles.commentUsername}
                        onPress={() => router.push(`/user/${comment.userId}`)}
                      >
                        {comment.username}
                      </Text>
                      {'  '}
                      {comment.content}
                    </Text>
                    <Text style={[styles.commentTime, { color: theme.textTertiary }]}>{formatRelativeTime(comment.timestamp)}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        <View style={[styles.composer, { backgroundColor: theme.cardBg, borderTopColor: theme.hairline }]}>
          <Avatar uri={currentUser?.profileImage} name={currentUser?.username} size={34} />
          <View style={[styles.inputPill, { backgroundColor: theme.surfaceMuted }]}>
            <TextInput
              style={[styles.input, { color: theme.text }]}
              placeholder="Add a comment…"
              placeholderTextColor={theme.textTertiary}
              value={commentText}
              onChangeText={setCommentText}
              multiline
            />
            <TouchableOpacity
              onPress={handleComment}
              style={[styles.sendButton, { backgroundColor: commentText.trim() ? theme.primary : theme.border }]}
              disabled={!commentText.trim()}
              accessibilityRole="button"
              accessibilityLabel="Post comment"
            >
              <ArrowUp color="#FFFFFF" size={17} strokeWidth={2.6} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingBottom: 24,
  },
  errorText: {
    ...type.callout,
    textAlign: 'center',
    marginTop: 40,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.card,
  },
  commentsTitle: {
    ...type.overline,
    marginTop: 24,
    marginBottom: 8,
    marginHorizontal: 18,
  },
  commentsCard: {
    marginHorizontal: 12,
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...elevation.card,
  },
  commentRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  commentContent: {
    flex: 1,
    gap: 4,
  },
  commentText: {
    ...type.subhead,
    fontWeight: '400',
    lineHeight: 20,
  },
  commentUsername: {
    fontWeight: '700',
  },
  commentTime: {
    ...type.caption,
    fontWeight: '500',
  },
  emptyComments: {
    alignItems: 'center',
    gap: 4,
    marginHorizontal: 12,
    paddingVertical: 28,
    borderRadius: radius.xl,
    ...elevation.card,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyCommentsText: {
    ...type.headline,
  },
  emptyCommentsSubtext: {
    ...type.footnote,
    fontWeight: '400',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 26,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: 20,
    paddingLeft: 14,
    paddingRight: 5,
    paddingVertical: 5,
    minHeight: 40,
  },
  input: {
    flex: 1,
    ...type.subhead,
    fontWeight: '400',
    maxHeight: 100,
    paddingTop: 6,
    paddingBottom: 6,
  },
  sendButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
});
