import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Image, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { ChevronLeft, ArrowUp, Users } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { formatChatTimestamp } from '@/lib/format';
import { alertIfRateLimited } from '@/lib/errors';
import { fetchGroupMessages, sendGroupMessageDb, markGroupConversationAsReadDb } from '@/lib/supabase-data';

export default function GroupChatScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const { theme, currentUser, groupConversations, refetchGroupConversations } = useApp();
  const queryClient = useQueryClient();
  const [messageText, setMessageText] = useState('');
  const scrollViewRef = useRef<ScrollView>(null);

  const conversation = groupConversations.find(c => c.id === conversationId);

  const messagesQuery = useQuery({
    queryKey: ['groupMessages', conversationId],
    queryFn: () => fetchGroupMessages(conversationId ?? ''),
    enabled: !!conversationId,
    staleTime: 5_000,
    refetchInterval: 8_000,
  });
  const messages = messagesQuery.data ?? [];

  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      if (!currentUser || !conversationId) throw new Error('Not ready');
      return sendGroupMessageDb(conversationId, currentUser.id, content);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groupMessages', conversationId] });
      queryClient.invalidateQueries({ queryKey: ['groupConversations', currentUser?.id] });
    },
    onError: (err) => {
      console.error('Failed to send group message:', err);
      alertIfRateLimited(err);
    },
  });

  useEffect(() => {
    if (conversationId && currentUser) {
      markGroupConversationAsReadDb(conversationId, currentUser.id)
        .then(() => refetchGroupConversations())
        .catch((err) => console.error('Failed to mark group as read:', err));
    }
  }, [conversationId, currentUser, messages.length, refetchGroupConversations]);

  const handleSend = () => {
    if (!messageText.trim()) return;
    sendMutation.mutate(messageText.trim());
    setMessageText('');
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const others = (conversation?.participants ?? []).filter(p => p.id !== currentUser?.id);
  const title = conversation?.name && conversation.name.trim().length > 0
    ? conversation.name
    : others.map(p => p.username).join(', ') || 'Group chat';

  const participantById = new Map((conversation?.participants ?? []).map(p => [p.id, p]));

  if (messagesQuery.isLoading && !conversation) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <View style={[styles.header, { backgroundColor: theme.background, borderBottomColor: theme.hairline }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backButton, { backgroundColor: theme.cardBg }]}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <ChevronLeft color={theme.text} size={22} strokeWidth={2.4} style={{ marginLeft: -2 }} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={[styles.headerAvatar, { backgroundColor: theme.secondary }]}>
            <Users color={theme.primary} size={18} />
          </View>
          <View style={styles.headerTitleWrap}>
            <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>{title}</Text>
            <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]} numberOfLines={1}>
              {(conversation?.participants.length ?? 0)} people
            </Text>
          </View>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView
        style={styles.chatContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: false })}
        >
          {messages.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                Start the conversation with {others.map(p => p.username).join(', ') || 'the group'}
              </Text>
            </View>
          ) : (
            messages.map((msg, index) => {
              const isFromMe = msg.fromUserId === currentUser?.id;
              const sender = participantById.get(msg.fromUserId);
              const showTimestamp = index === 0 ||
                messages[index - 1].timestamp < msg.timestamp - 300000;

              return (
                <View key={msg.id}>
                  {showTimestamp && (
                    <Text style={[styles.timestampText, { color: theme.textTertiary }]}>
                      {formatChatTimestamp(msg.timestamp)}
                    </Text>
                  )}
                  <View style={[styles.messageRow, isFromMe && styles.messageRowMe]}>
                    <View
                      style={[
                        styles.messageBubble,
                        isFromMe
                          ? { backgroundColor: theme.primary }
                          : [styles.bubbleTheirs, { backgroundColor: theme.cardBg }],
                      ]}
                    >
                      {!isFromMe && (
                        <Text style={[styles.senderName, { color: theme.primary }]}>
                          {sender?.username ?? 'Unknown'}
                        </Text>
                      )}
                      <Text
                        style={[
                          styles.messageText,
                          { color: isFromMe ? '#FFFFFF' : theme.text },
                        ]}
                      >
                        {msg.content}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        <View style={[styles.inputContainer, { backgroundColor: theme.cardBg, borderTopColor: theme.hairline }]}>
          <TextInput
            style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceMuted }]}
            placeholder="Message…"
            placeholderTextColor={theme.textTertiary}
            value={messageText}
            onChangeText={setMessageText}
            multiline
            maxLength={500}
            keyboardAppearance="light"
          />
          <TouchableOpacity
            style={[styles.sendButton, { backgroundColor: messageText.trim() ? theme.primary : theme.border }]}
            onPress={handleSend}
            disabled={!messageText.trim()}
            accessibilityRole="button"
            accessibilityLabel="Send"
          >
            <ArrowUp color="#FFFFFF" size={18} strokeWidth={2.6} />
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#171215',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 2,
  },
  bubbleTheirs: {
    shadowColor: '#171215',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    justifyContent: 'center',
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleWrap: {
    maxWidth: '75%',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  chatContainer: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  emptyState: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 15,
    textAlign: 'center',
  },
  timestampText: {
    fontSize: 12,
    textAlign: 'center',
    marginVertical: 12,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: 4,
    justifyContent: 'flex-start',
  },
  messageRowMe: {
    justifyContent: 'flex-end',
  },
  messageBubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  senderName: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.1,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    maxHeight: 100,
    minHeight: 40,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    fontSize: 16,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
