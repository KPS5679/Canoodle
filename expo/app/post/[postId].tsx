import React, { useState } from 'react';
import { View, StyleSheet, Text, TextInput, TouchableOpacity, ScrollView, Image, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Heart, MessageCircle, Send, Flag } from 'lucide-react-native';
import { Alert } from 'react-native';
import { useApp } from '@/contexts/AppContext';
import BackHeader from '@/components/BackHeader';
import { useLocalSearchParams, router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { fetchPostsForUser, myPostsQueryKey } from '@/lib/supabase-data';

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

  const hasLiked = currentUser ? (post.likedBy || []).includes(currentUser.id) : false;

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
          } catch {
            Alert.alert('Report Failed', 'We couldn\'t submit your report. Check your connection and try again.');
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

  const handleLike = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    likePost(post.id);
  };

  const handleComment = () => {
    if (!commentText.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addComment(post.id, commentText);
    setCommentText('');
  };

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
          backButtonPadding={4}
          rightSpacerWidth={32}
        />

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <View style={[styles.postCard, { backgroundColor: theme.cardBg }]}>
            <View style={styles.postHeader}>
              <TouchableOpacity
                style={styles.postHeaderIdentity}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push(`/user/${post.userId}`);
                }}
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
              {post.userId !== currentUser?.id && (
                <TouchableOpacity
                  style={styles.reportPostButton}
                  onPress={handleReportPost}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  testID="report-post"
                >
                  <Flag color={theme.textSecondary} size={16} />
                </TouchableOpacity>
              )}
            </View>
            {post.content ? (
              <Text style={[styles.postContent, { color: theme.text }]}>{post.content}</Text>
            ) : null}
            {post.image && <Image source={{ uri: post.image }} style={styles.postImage} />}
            <View style={styles.postFooter}>
              <TouchableOpacity style={styles.footerButton} onPress={handleLike}>
                <Heart 
                  color={hasLiked ? theme.primary : theme.textSecondary} 
                  size={24} 
                  fill={hasLiked ? theme.primary : 'none'}
                />
                <Text style={[styles.footerButtonText, { color: hasLiked ? theme.primary : theme.textSecondary }]}>
                  {post.likes}
                </Text>
              </TouchableOpacity>
              <View style={styles.footerButton}>
                <MessageCircle color={theme.primary} size={24} />
                <Text style={[styles.footerButtonText, { color: theme.textSecondary }]}>
                  {(post.comments || []).length}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.commentsSection}>
            <Text style={[styles.commentsTitle, { color: theme.text }]}>
              Comments ({(post.comments || []).length})
            </Text>
            {(post.comments || []).length === 0 ? (
              <View style={[styles.emptyComments, { backgroundColor: theme.cardBg }]}>
                <MessageCircle color={theme.textSecondary} size={32} />
                <Text style={[styles.emptyCommentsText, { color: theme.textSecondary }]}>
                  No comments yet
                </Text>
                <Text style={[styles.emptyCommentsSubtext, { color: theme.textSecondary }]}>
                  Be the first to comment!
                </Text>
              </View>
            ) : (
              (post.comments || []).map((comment) => (
                <View key={comment.id} style={[styles.commentCard, { backgroundColor: theme.cardBg }]}>
                  <TouchableOpacity
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push(`/user/${comment.userId}`);
                    }}
                  >
                    <View style={[styles.commentAvatar, { backgroundColor: theme.secondary }]}>
                      {comment.profileImage ? (
                        <Image source={{ uri: comment.profileImage }} style={styles.commentAvatarImage} />
                      ) : (
                        <Text style={[styles.commentAvatarText, { color: theme.primary }]}>
                          {comment.username[0].toUpperCase()}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                  <View style={styles.commentContent}>
                    <View style={styles.commentHeader}>
                      <TouchableOpacity
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          router.push(`/user/${comment.userId}`);
                        }}
                      >
                        <Text style={[styles.commentUsername, { color: theme.text }]}>
                          {comment.username}
                        </Text>
                      </TouchableOpacity>
                      <Text style={[styles.commentTime, { color: theme.textSecondary }]}>
                        {formatTime(comment.timestamp)}
                      </Text>
                    </View>
                    <Text style={[styles.commentText, { color: theme.text }]}>
                      {comment.content}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>

        <View style={[styles.commentInput, { backgroundColor: theme.cardBg, borderTopColor: theme.border }]}>
          <View style={[styles.avatar, { backgroundColor: theme.secondary }]}>
            {currentUser?.profileImage ? (
              <Image source={{ uri: currentUser.profileImage }} style={styles.avatarImage} />
            ) : (
              <Text style={[styles.avatarText, { color: theme.primary }]}>
                {currentUser?.username[0].toUpperCase()}
              </Text>
            )}
          </View>
          <TextInput
            style={[styles.input, { color: theme.text, borderColor: theme.border }]}
            placeholder="Add a comment..."
            placeholderTextColor={theme.textSecondary}
            value={commentText}
            onChangeText={setCommentText}
            multiline
          />
          <TouchableOpacity
            onPress={handleComment}
            style={[styles.sendButton, { backgroundColor: commentText.trim() ? theme.primary : theme.border }]}
            disabled={!commentText.trim()}
          >
            <Send color="#FFFFFF" size={18} />
          </TouchableOpacity>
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
  postCard: {
    margin: 16,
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
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  postHeaderIdentity: {
    flexDirection: 'row',
    gap: 12,
    flex: 1,
  },
  reportPostButton: {
    padding: 6,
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
    fontSize: 16,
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
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footerButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  commentsSection: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  commentsTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 16,
  },
  emptyComments: {
    padding: 40,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  emptyCommentsText: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 12,
  },
  emptyCommentsSubtext: {
    fontSize: 14,
    marginTop: 4,
  },
  commentCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  commentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentAvatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  commentAvatarText: {
    fontSize: 14,
    fontWeight: '700',
  },
  commentContent: {
    flex: 1,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  commentUsername: {
    fontSize: 15,
    fontWeight: '700',
  },
  commentTime: {
    fontSize: 12,
  },
  commentText: {
    fontSize: 14,
    lineHeight: 20,
  },
  commentInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    maxHeight: 100,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 20,
  },
});
