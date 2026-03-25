import React, { useState } from 'react';
import { View, StyleSheet, Text, TextInput, TouchableOpacity, ScrollView, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Search, UserPlus, Check, X, Trash2, ArrowLeft } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';

export default function FriendsScreen() {
  const { theme, friends, friendRequests, acceptFriendRequest, rejectFriendRequest, removeFriend, sendFriendRequest, currentUser } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'friends' | 'requests'>('friends');

  const mockUsers = [
    { id: 'user-1', username: 'sarah_jones', profileImage: null },
    { id: 'user-2', username: 'mike_wilson', profileImage: null },
    { id: 'user-3', username: 'emma_davis', profileImage: null },
    { id: 'user-4', username: 'alex_brown', profileImage: null },
  ];

  const searchResults = mockUsers.filter(
    user => 
      user.username?.toLowerCase().includes(searchQuery.toLowerCase()) &&
      user.id !== currentUser?.id &&
      !friends.some(f => f.id === user.id)
  );

  const handleSendRequest = (userId: string, username: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    sendFriendRequest(userId, username);
    Alert.alert('Success', `Friend request sent to ${username}`);
    setSearchQuery('');
  };

  const handleAccept = (requestId: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    acceptFriendRequest(requestId);
    Alert.alert('Success', 'Friend request accepted');
  };

  const handleReject = (requestId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    rejectFriendRequest(requestId);
  };

  const handleRemove = (friendId: string, username: string) => {
    Alert.alert(
      'Remove Friend',
      `Are you sure you want to remove ${username}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => removeFriend(friendId) },
      ]
    );
  };

  const pendingRequests = friendRequests.filter(r => r.status === 'pending');

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.cardBg, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.back();
        }}>
          <ArrowLeft color={theme.primary} size={24} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.primary }]}>Friends</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={[styles.searchContainer, { backgroundColor: theme.cardBg }]}>
        <View style={[styles.searchBox, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <Search color={theme.textSecondary} size={20} />
          <TextInput
            style={[styles.searchInput, { color: theme.text }]}
            placeholder="Search username..."
            placeholderTextColor={theme.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        {searchQuery.length > 0 && searchResults.length > 0 && (
          <ScrollView style={styles.searchResults} showsVerticalScrollIndicator={false}>
            {searchResults.map(user => (
              <View key={user.id} style={[styles.searchResultItem, { borderBottomColor: theme.border }]}>
                <View style={styles.searchResultLeft}>
                  <View style={[styles.avatar, { backgroundColor: theme.secondary }]}>
                    {user.profileImage ? (
                      <Image source={{ uri: user.profileImage }} style={styles.avatarImage} />
                    ) : (
                      <Text style={[styles.avatarText, { color: theme.primary }]}>
                        {user.username[0].toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.username, { color: theme.text }]}>{user.username}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.addButton, { backgroundColor: theme.primary }]}
                  onPress={() => handleSendRequest(user.id, user.username)}
                >
                  <UserPlus color="#FFFFFF" size={18} />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'friends' && { borderBottomColor: theme.primary, borderBottomWidth: 3 }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setActiveTab('friends');
          }}
        >
          <Text style={[styles.tabText, { color: activeTab === 'friends' ? theme.primary : theme.textSecondary }]}>
            Friends ({friends.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'requests' && { borderBottomColor: theme.primary, borderBottomWidth: 3 }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setActiveTab('requests');
          }}
        >
          <Text style={[styles.tabText, { color: activeTab === 'requests' ? theme.primary : theme.textSecondary }]}>
            Requests ({pendingRequests.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === 'friends' ? (
          friends.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                No friends yet. Search above to find people!
              </Text>
            </View>
          ) : (
            friends.map(friend => (
              <View key={friend.id} style={[styles.listItem, { backgroundColor: theme.cardBg }]}>
                <TouchableOpacity
                  style={styles.listLeft}
                  onPress={() => router.push(`/user/${friend.id}` as any)}
                >
                  <View style={[styles.listAvatar, { backgroundColor: theme.secondary }]}>
                    {friend.profileImage ? (
                      <Image source={{ uri: friend.profileImage }} style={styles.listAvatarImage} />
                    ) : (
                      <Text style={[styles.listAvatarText, { color: theme.primary }]}>
                        {friend.username[0].toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.listUsername, { color: theme.text }]}>{friend.username}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.removeButton, { backgroundColor: theme.background }]}
                  onPress={() => handleRemove(friend.id, friend.username)}
                >
                  <Trash2 color={theme.textSecondary} size={18} />
                </TouchableOpacity>
              </View>
            ))
          )
        ) : (
          pendingRequests.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                No pending friend requests
              </Text>
            </View>
          ) : (
            pendingRequests.map(request => (
              <View key={request.id} style={[styles.requestItem, { backgroundColor: theme.cardBg }]}>
                <View style={styles.requestLeft}>
                  <View style={[styles.listAvatar, { backgroundColor: theme.secondary }]}>
                    {request.fromProfileImage ? (
                      <Image source={{ uri: request.fromProfileImage }} style={styles.listAvatarImage} />
                    ) : (
                      <Text style={[styles.listAvatarText, { color: theme.primary }]}>
                        {request.fromUsername[0].toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.listUsername, { color: theme.text }]}>{request.fromUsername}</Text>
                </View>
                <View style={styles.requestActions}>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: theme.primary }]}
                    onPress={() => handleAccept(request.id)}
                  >
                    <Check color="#FFFFFF" size={18} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: theme.background }]}
                    onPress={() => handleReject(request.id)}
                  >
                    <X color={theme.textSecondary} size={18} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )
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
  searchContainer: {
    padding: 16,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  searchResults: {
    maxHeight: 200,
    marginTop: 8,
  },
  searchResultItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  searchResultLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
  },
  username: {
    fontSize: 16,
    fontWeight: '600',
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
  },
  tabText: {
    fontSize: 15,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  emptyState: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    marginTop: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  listLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  listAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listAvatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  listAvatarText: {
    fontSize: 20,
    fontWeight: '700',
  },
  listUsername: {
    fontSize: 17,
    fontWeight: '600',
  },
  removeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  requestItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    marginTop: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  requestLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
