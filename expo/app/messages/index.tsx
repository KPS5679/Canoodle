import React, { useMemo } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Image, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { MessageCircle, ArrowLeft, SquarePen, Users } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';

type InboxItem =
  | { kind: 'direct'; key: string; userId: string; username: string; profileImage: string | null; lastMessage: string; timestamp: number; unreadCount: number }
  | { kind: 'group'; key: string; conversationId: string; title: string; lastMessage: string; timestamp: number; unreadCount: number };

export default function MessagesListScreen() {
  const {
    theme,
    getConversations,
    isFetchingMessages,
    refetchMessages,
    groupConversations,
    isFetchingGroupConversations,
    refetchGroupConversations,
    currentUser,
  } = useApp();
  const conversations = getConversations();

  const items = useMemo<InboxItem[]>(() => {
    const direct: InboxItem[] = conversations.map(c => ({
      kind: 'direct',
      key: `d-${c.userId}`,
      userId: c.userId,
      username: c.username,
      profileImage: c.profileImage,
      lastMessage: c.lastMessage,
      timestamp: c.timestamp,
      unreadCount: c.unreadCount,
    }));

    const groups: InboxItem[] = groupConversations.map(g => {
      const others = g.participants.filter(p => p.id !== currentUser?.id);
      const title = g.name && g.name.trim().length > 0
        ? g.name
        : others.map(p => p.username).join(', ') || 'Group chat';
      return {
        kind: 'group',
        key: `g-${g.id}`,
        conversationId: g.id,
        title,
        lastMessage: g.lastMessage,
        timestamp: g.timestamp,
        unreadCount: g.unreadCount,
      };
    });

    return [...direct, ...groups].sort((a, b) => b.timestamp - a.timestamp);
  }, [conversations, groupConversations, currentUser?.id]);

  const isFetching = isFetchingMessages || isFetchingGroupConversations;
  const onRefresh = () => {
    refetchMessages();
    refetchGroupConversations();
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
      <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <ArrowLeft color={theme.primary} size={24} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.primary }]}>Messages</Text>
        <View style={{ width: 24 }} />
      </View>

      <TouchableOpacity
        style={[styles.newMessageBar, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push('/messages/new' as any);
        }}
        testID="new-message"
      >
        <SquarePen color={theme.primary} size={20} />
        <Text style={[styles.newMessageText, { color: theme.primary }]}>Send New Message</Text>
      </TouchableOpacity>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {items.length === 0 ? (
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
          items.map(item => {
            const isGroup = item.kind === 'group';
            const title = isGroup ? item.title : item.username;
            const avatarUri = isGroup ? null : item.profileImage;

            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.conversationItem, { backgroundColor: theme.cardBg }]}
                onPress={() => {
                  if (isGroup) {
                    router.push(`/messages/group/${item.conversationId}` as any);
                  } else {
                    router.push(`/messages/${item.userId}` as any);
                  }
                }}
              >
                <View style={[styles.avatar, { backgroundColor: theme.secondary }]}>
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
                  ) : isGroup ? (
                    <Users color={theme.primary} size={24} />
                  ) : (
                    <Text style={[styles.avatarText, { color: theme.primary }]}>
                      {title[0]?.toUpperCase() ?? '?'}
                    </Text>
                  )}
                </View>
                <View style={styles.conversationContent}>
                  <View style={styles.conversationHeader}>
                    <Text style={[styles.username, { color: theme.text }]} numberOfLines={1}>{title}</Text>
                    <Text style={[styles.timestamp, { color: theme.textSecondary }]}>
                      {formatTime(item.timestamp)}
                    </Text>
                  </View>
                  <View style={styles.lastMessageRow}>
                    <Text
                      style={[
                        styles.lastMessage,
                        { color: item.unreadCount > 0 ? theme.text : theme.textSecondary },
                        item.unreadCount > 0 && styles.unreadMessage
                      ]}
                      numberOfLines={1}
                    >
                      {item.lastMessage}
                    </Text>
                    {item.unreadCount > 0 && (
                      <View style={[styles.unreadBadge, { backgroundColor: theme.primary }]}>
                        <Text style={styles.unreadCount}>{item.unreadCount}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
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
  newMessageBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    minHeight: 44,
  },
  newMessageText: {
    fontSize: 15,
    fontWeight: '700',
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
