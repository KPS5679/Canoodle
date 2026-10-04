import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ArrowUp } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { formatChatTimestamp } from '@/lib/format';
import BackHeader from '@/components/BackHeader';
import Avatar from '@/components/Avatar';

export default function ChatScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { theme, friends, getMessagesWithUser, sendMessage, markMessagesAsRead, currentUser } = useApp();
  const [messageText, setMessageText] = useState('');
  const scrollViewRef = useRef<ScrollView>(null);

  const friend = friends.find(f => f.id === userId);
  const messages = getMessagesWithUser(userId || '');

  useEffect(() => {
    if (userId) {
      markMessagesAsRead(userId);
    }
  }, [userId, messages.length, markMessagesAsRead]);

  const handleSend = () => {
    if (!messageText.trim() || !userId) return;
    sendMessage(userId, messageText.trim());
    setMessageText('');
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  if (!friend) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
        <BackHeader theme={theme} onBack={() => router.back()} paddingVertical={12} />
        <View style={styles.errorContainer}>
          <Text style={[styles.errorText, { color: theme.textSecondary }]}>User not found</Text>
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
        <TouchableOpacity 
          style={styles.headerCenter}
          onPress={() => router.push(`/user/${userId}` as any)}
        >
          <Avatar uri={friend.profileImage} name={friend.username} size={34} />
          <Text style={[styles.headerTitle, { color: theme.text }]}>{friend.username}</Text>
        </TouchableOpacity>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView 
        style={styles.chatContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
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
                Start your conversation with {friend.username}
              </Text>
            </View>
          ) : (
            messages.map((msg, index) => {
              const isFromMe = msg.fromUserId === currentUser?.id;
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
  headerAvatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  headerAvatarText: {
    fontSize: 16,
    fontWeight: '700',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    fontWeight: '600',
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
  messageText: {
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.1,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    maxHeight: 100,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    fontSize: 15,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
