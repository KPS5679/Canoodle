import React, { useState, useMemo } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Image, TextInput, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, Check, Search, Users } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';

export default function NewMessageScreen() {
  const { theme, friends, createGroupChat } = useApp();
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isCreating, setIsCreating] = useState(false);

  const filteredFriends = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter(f => f.username.toLowerCase().includes(q));
  }, [friends, query]);

  const toggleFriend = (friendId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedIds(prev =>
      prev.includes(friendId) ? prev.filter(id => id !== friendId) : [...prev, friendId]
    );
  };

  const handleStartChat = async () => {
    if (selectedIds.length === 0 || isCreating) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (selectedIds.length === 1) {
      router.replace(`/messages/${selectedIds[0]}` as any);
      return;
    }

    setIsCreating(true);
    try {
      const conversationId = await createGroupChat(selectedIds);
      router.replace(`/messages/group/${conversationId}` as any);
    } catch (err) {
      console.error('Failed to start group chat:', err);
      setIsCreating(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <ArrowLeft color={theme.primary} size={24} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.primary }]}>New Message</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={[styles.searchBox, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <Search color={theme.textSecondary} size={18} />
        <TextInput
          style={[styles.searchInput, { color: theme.text }]}
          placeholder="Search friends..."
          placeholderTextColor={theme.textSecondary}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      {selectedIds.length > 1 && (
        <View style={[styles.groupHint, { backgroundColor: theme.secondary }]}>
          <Users color={theme.primary} size={16} />
          <Text style={[styles.groupHintText, { color: theme.primary }]}>
            {selectedIds.length} people selected — this will start a group chat
          </Text>
        </View>
      )}

      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {filteredFriends.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {friends.length === 0 ? 'Add some friends to start messaging' : 'No friends match your search'}
            </Text>
          </View>
        ) : (
          filteredFriends.map(friend => {
            const isSelected = selectedIds.includes(friend.id);
            return (
              <TouchableOpacity
                key={friend.id}
                style={[styles.friendRow, { backgroundColor: theme.cardBg }]}
                onPress={() => toggleFriend(friend.id)}
              >
                <View style={[styles.avatar, { backgroundColor: theme.secondary }]}>
                  {friend.profileImage ? (
                    <Image source={{ uri: friend.profileImage }} style={styles.avatarImage} />
                  ) : (
                    <Text style={[styles.avatarText, { color: theme.primary }]}>
                      {friend.username[0]?.toUpperCase() ?? '?'}
                    </Text>
                  )}
                </View>
                <Text style={[styles.friendName, { color: theme.text }]}>{friend.username}</Text>
                <View
                  style={[
                    styles.checkbox,
                    { borderColor: theme.border },
                    isSelected && { backgroundColor: theme.primary, borderColor: theme.primary },
                  ]}
                >
                  {isSelected && <Check color="#FFFFFF" size={16} />}
                </View>
              </TouchableOpacity>
            );
          })
        )}
        <View style={styles.listBottomSpacer} />
      </ScrollView>

      {selectedIds.length > 0 && (
        <View style={[styles.footer, { backgroundColor: theme.cardBg, borderTopColor: theme.border }]}>
          <TouchableOpacity
            style={[styles.startButton, { backgroundColor: theme.primary }]}
            onPress={handleStartChat}
            disabled={isCreating}
          >
            {isCreating ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.startButtonText}>
                {selectedIds.length > 1 ? `Start Group Chat (${selectedIds.length})` : 'Start Chat'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      )}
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 16,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  groupHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
  },
  groupHintText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  list: {
    flex: 1,
    marginTop: 12,
  },
  emptyState: {
    paddingVertical: 80,
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 15,
    textAlign: 'center',
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
  },
  friendName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listBottomSpacer: {
    height: 20,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  startButton: {
    minHeight: 50,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
