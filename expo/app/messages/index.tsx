import React, { useMemo } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { MessageCircle, SquarePen, Users } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import BackHeader from '@/components/BackHeader';
import Avatar from '@/components/Avatar';
import { type, radius, elevation } from '@/constants/design';
import { formatRelativeTime } from '@/lib/format';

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

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <BackHeader
        theme={theme}
        onBack={() => router.back()}
        title="Messages"
        rightElement={
          <TouchableOpacity
            style={[styles.headerButton, { backgroundColor: theme.cardBg }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/messages/new' as any);
            }}
            testID="new-message"
            accessibilityRole="button"
            accessibilityLabel="New message"
          >
            <SquarePen color={theme.text} size={18} strokeWidth={2.2} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentInner}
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
            <View style={[styles.emptyIcon, { backgroundColor: theme.secondary }]}>
              <MessageCircle color={theme.primary} size={28} />
            </View>
            <Text style={[styles.emptyText, { color: theme.text }]}>No messages yet</Text>
            <Text style={[styles.emptySubtext, { color: theme.textSecondary }]}>
              Start a conversation with a friend.
            </Text>
            <TouchableOpacity
              style={[styles.emptyButton, { backgroundColor: theme.primary }]}
              onPress={() => router.push('/messages/new' as any)}
            >
              <Text style={styles.emptyButtonText}>New Message</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[styles.list, { backgroundColor: theme.cardBg }]}>
            {items.map((item, index) => {
              const isGroup = item.kind === 'group';
              const title = isGroup ? item.title : item.username;
              const unread = item.unreadCount > 0;

              return (
                <TouchableOpacity
                  key={item.key}
                  style={[styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.hairline }]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    if (isGroup) {
                      router.push(`/messages/group/${item.conversationId}` as any);
                    } else {
                      router.push(`/messages/${item.userId}` as any);
                    }
                  }}
                >
                  {isGroup ? (
                    <View style={[styles.groupAvatar, { backgroundColor: theme.secondary }]}>
                      <Users color={theme.primary} size={22} strokeWidth={2.2} />
                    </View>
                  ) : (
                    <Avatar uri={item.profileImage} name={title} size={52} />
                  )}
                  <View style={styles.rowContent}>
                    <View style={styles.rowHeader}>
                      <Text style={[styles.username, { color: theme.text }, unread && styles.unreadText]} numberOfLines={1}>
                        {title}
                      </Text>
                      <Text style={[styles.timestamp, { color: unread ? theme.primary : theme.textTertiary }]}>
                        {formatRelativeTime(item.timestamp)}
                      </Text>
                    </View>
                    <View style={styles.lastMessageRow}>
                      <Text
                        style={[styles.lastMessage, { color: unread ? theme.text : theme.textSecondary }, unread && styles.unreadText]}
                        numberOfLines={1}
                      >
                        {item.lastMessage}
                      </Text>
                      {unread && (
                        <View style={[styles.unreadBadge, { backgroundColor: theme.primary }]}>
                          <Text style={styles.unreadCount}>{item.unreadCount}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 40,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.card,
  },
  list: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...elevation.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  groupAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowContent: {
    flex: 1,
    gap: 3,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  username: {
    ...type.headline,
    fontWeight: '600',
    flex: 1,
  },
  timestamp: {
    ...type.caption,
    fontWeight: '500',
  },
  lastMessageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  lastMessage: {
    ...type.subhead,
    fontWeight: '400',
    flex: 1,
  },
  unreadText: {
    fontWeight: '700',
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadCount: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 96,
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyText: {
    ...type.title3,
  },
  emptySubtext: {
    ...type.callout,
    fontWeight: '400',
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: 14,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: radius.pill,
    ...elevation.accent,
  },
  emptyButtonText: {
    ...type.callout,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
