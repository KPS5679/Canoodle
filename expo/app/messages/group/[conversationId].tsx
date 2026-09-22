import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Image, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, Plus, Send, Users } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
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
    onError: (err) => console.error('Failed to send group message:', err),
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

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const hours = date.getHours();
    const minutes = date.getMinutes();
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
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
      <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <ArrowLeft color={theme.primary} size={24} />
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
        <View style={{ width: 24 }} />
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
                    <Text style={[styles.timestampText, { color: theme.textSecondary }]}>
                      {formatTime(msg.timestamp)}
                    </Text>
                  )}
                  <View style={[styles.messageRow, isFromMe && styles.messageRowMe]}>
                    <View
                      style={[
                        styles.messageBubble,
                        isFromMe
                          ? { backgroundColor: theme.primary }
                          : { backgroundColor: theme.cardBg },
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

        <View style={[styles.inputContainer, { backgroundColor: theme.cardBg, borderTopColor: theme.border }]}>
          <TouchableOpacity
            style={[styles.plusButton, { backgroundColor: theme.primary }]}
            onPress={() => {
              if (Platform.OS !== 'web') {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }
            }}
          >
            <Plus color="#FFFFFF" size={20} />
          </TouchableOpacity>
          <TextInput
            style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
            placeholder="Type a message..."
            placeholderTextColor={theme.textSecondary}
            value={messageText}
            onChangeText={setMessageText}
            multiline
            maxLength={500}
            keyboardAppearance="light"
          />
          <TouchableOpacity
            style={[styles.sendButton, { backgroundColor: theme.primary }]}
            onPress={handleSend}
            disabled={!messageText.trim()}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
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
    marginBottom: 8,
    justifyContent: 'flex-start',
  },
  messageRowMe: {
    justifyContent: 'flex-end',
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  senderName: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
    borderTopWidth: 1,
  },
  plusButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    maxHeight: 100,
    minHeight: 40,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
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
