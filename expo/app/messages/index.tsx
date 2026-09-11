import React from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Image, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MessageCircle, ArrowLeft } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';

export default function MessagesListScreen() {
  const { theme, getConversations, isFetchingMessages, refetchMessages } = useApp();
  const conversations = getConversations();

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
        <TouchableOpacity onPress={() => router.back()}>
          <ArrowLeft color={theme.primary} size={24} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.primary }]}>Messages</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isFetchingMessages}
            onRefresh={refetchMessages}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {conversations.length === 0 ? (
          <View style={styles.emptyState}>
            <MessageCircle color={theme.textSecondary} size={64} />
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              No messages yet
            </Text>
            <Text style={[styles.emptySubtext, { color: theme.textSecondary }]}>
              Start a conversation with your friends!
            </Text>
          </View>
        ) : (
          conversations.map(conv => (
            <TouchableOpacity
              key={conv.userId}
              style={[styles.conversationItem, { backgroundColor: theme.cardBg }]}
              onPress={() => router.push(`/messages/${conv.userId}` as any)}
            >
              <View style={[styles.avatar, { backgroundColor: theme.secondary }]}>
                {conv.profileImage ? (
                  <Image source={{ uri: conv.profileImage }} style={styles.avatarImage} />
                ) : (
                  <Text style={[styles.avatarText, { color: theme.primary }]}>
                    {conv.username[0].toUpperCase()}
                  </Text>
                )}
              </View>
              <View style={styles.conversationContent}>
                <View style={styles.conversationHeader}>
                  <Text style={[styles.username, { color: theme.text }]}>{conv.username}</Text>
                  <Text style={[styles.timestamp, { color: theme.textSecondary }]}>
                    {formatTime(conv.timestamp)}
                  </Text>
                </View>
                <View style={styles.lastMessageRow}>
                  <Text 
                    style={[
                      styles.lastMessage, 
                      { color: conv.unreadCount > 0 ? theme.text : theme.textSecondary },
                      conv.unreadCount > 0 && styles.unreadMessage
                    ]}
                    numberOfLines={1}
                  >
                    {conv.lastMessage}
                  </Text>
                  {conv.unreadCount > 0 && (
                    <View style={[styles.unreadBadge, { backgroundColor: theme.primary }]}>
                      <Text style={styles.unreadCount}>{conv.unreadCount}</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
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
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  content: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    paddingVertical: 120,
    alignItems: 'center',
    gap: 16,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 15,
  },
  conversationItem: {
    flexDirection: 'row',
    padding: 16,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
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
  conversationContent: {
    flex: 1,
    justifyContent: 'center',
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  username: {
    fontSize: 17,
    fontWeight: '700',
  },
  timestamp: {
    fontSize: 13,
  },
  lastMessageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastMessage: {
    fontSize: 15,
    flex: 1,
  },
  unreadMessage: {
    fontWeight: '600',
  },
  unreadBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  unreadCount: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
});
