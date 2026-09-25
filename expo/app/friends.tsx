import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { View, StyleSheet, Text, TextInput, TouchableOpacity, ScrollView, Image, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Search, UserPlus, Check, X, Trash2, UserCheck, Tag } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import BackHeader from '@/components/BackHeader';
import { searchUsers } from '@/lib/supabase-users';

interface SearchUser {
  id: string;
  username: string;
  profileImage: string | null;
  bio: string;
}

export default function FriendsScreen() {
  const { theme, friends, friendRequests, sentFriendRequestIds, acceptFriendRequest, rejectFriendRequest, removeFriend, sendFriendRequest, currentUser, pendingShagAuthentications, acceptShagAuthentication, rejectShagAuthentication } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'friends' | 'requests' | 'shagTags'>('friends');
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    if (searchQuery.trim().length === 0) {
      setDebouncedQuery('');
      return;
    }
    debounceTimerRef.current = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 400);
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [searchQuery]);

  const excludeIds = useMemo(() => [
    currentUser?.id ?? '',
    ...friends.map(f => f.id),
  ].filter(Boolean), [currentUser?.id, friends]);

  const [searchResultsData, setSearchResultsData] = useState<SearchUser[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    if (debouncedQuery.length < 1) {
      setSearchResultsData([]);
      return;
    }
    let cancelled = false;
    setSearchLoading(true);
    searchUsers(debouncedQuery, excludeIds)
      .then((results) => {
        if (!cancelled) {
          setSearchResultsData(results);
        }
      })
      .catch((err) => {
        console.error('Firestore user search error:', err);
        if (!cancelled) {
          setSearchResultsData([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSearchLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [debouncedQuery, excludeIds]);

  const isSearching = debouncedQuery.length >= 1 && searchLoading;
  const results: SearchUser[] = searchResultsData;
  const showResults = debouncedQuery.length >= 1;

  const handleSendRequest = useCallback((userId: string, username: string) => {
    if (sentFriendRequestIds.has(userId)) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    sendFriendRequest(userId, username);
    Alert.alert('Request Sent', `Friend request sent to ${username}`);
  }, [sendFriendRequest, sentFriendRequestIds]);

  const handleAccept = useCallback((requestId: string) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    acceptFriendRequest(requestId);
    Alert.alert('Success', 'Friend request accepted');
  }, [acceptFriendRequest]);

  const handleReject = useCallback((requestId: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    rejectFriendRequest(requestId);
  }, [rejectFriendRequest]);

  const handleAcceptShagTag = useCallback((requestId: string, fromUsername: string) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    acceptShagAuthentication(requestId, fromUsername);
  }, [acceptShagAuthentication]);

  const handleRejectShagTag = useCallback((requestId: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    rejectShagAuthentication(requestId);
  }, [rejectShagAuthentication]);

  const handleRemove = useCallback((friendId: string, username: string) => {
    Alert.alert(
      'Remove Friend',
      `Are you sure you want to remove ${username}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => removeFriend(friendId) },
      ]
    );
  }, [removeFriend]);

  const pendingRequests = friendRequests.filter(r => r.status === 'pending');

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    setDebouncedQuery('');
  }, []);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <BackHeader
        theme={theme}
        onBack={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.back();
        }}
        title="Friends"
      />

      <View style={[styles.searchContainer, { backgroundColor: theme.cardBg }]}>
        <View style={[styles.searchBox, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <Search color={theme.textSecondary} size={20} />
          <TextInput
            style={[styles.searchInput, { color: theme.text }]}
            placeholder="Search for users..."
            placeholderTextColor={theme.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            testID="user-search-input"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={handleClearSearch} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X color={theme.textSecondary} size={18} />
            </TouchableOpacity>
          )}
        </View>

        {showResults && (
          <View style={styles.searchResultsContainer}>
            {isSearching ? (
              <View style={styles.searchLoadingContainer}>
                <ActivityIndicator size="small" color={theme.primary} />
                <Text style={[styles.searchLoadingText, { color: theme.textSecondary }]}>
                  Searching users...
                </Text>
              </View>
            ) : results.length > 0 ? (
              <ScrollView style={styles.searchResults} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {results.map(user => {
                  const alreadySent = sentFriendRequestIds.has(user.id);
                  return (
                    <TouchableOpacity
                      key={user.id}
                      style={[styles.searchResultItem, { borderBottomColor: theme.border }]}
                      onPress={() => {
                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        router.push(`/user/${user.id}` as any);
                      }}
                      activeOpacity={0.7}
                    >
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
                        <View style={styles.searchResultInfo}>
                          <Text style={[styles.username, { color: theme.text }]}>{user.username}</Text>
                          {user.bio ? (
                            <Text style={[styles.userBio, { color: theme.textSecondary }]} numberOfLines={1}>
                              {user.bio}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                      {alreadySent ? (
                        <View style={[styles.sentButton, { backgroundColor: theme.background }]}>
                          <UserCheck color={theme.textSecondary} size={18} />
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={[styles.addButton, { backgroundColor: theme.primary }]}
                          onPress={(e) => {
                            e.stopPropagation();
                            handleSendRequest(user.id, user.username);
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <UserPlus color="#FFFFFF" size={18} />
                        </TouchableOpacity>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={styles.noResultsContainer}>
                <Text style={[styles.noResultsText, { color: theme.textSecondary }]}>
                  No users found matching "{debouncedQuery}"
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'friends' && { borderBottomColor: theme.primary, borderBottomWidth: 3 }]}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setActiveTab('requests');
          }}
        >
          <Text style={[styles.tabText, { color: activeTab === 'requests' ? theme.primary : theme.textSecondary }]}>
            Requests ({pendingRequests.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'shagTags' && { borderBottomColor: theme.primary, borderBottomWidth: 3 }]}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setActiveTab('shagTags');
          }}
        >
          <Text style={[styles.tabText, { color: activeTab === 'shagTags' ? theme.primary : theme.textSecondary }]}>
            Shag Tags ({pendingShagAuthentications.length})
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
        ) : activeTab === 'requests' ? (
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
        ) : (
          pendingShagAuthentications.length === 0 ? (
            <View style={styles.emptyState}>
              <Tag color={theme.textSecondary} size={28} />
              <Text style={[styles.emptyText, { color: theme.textSecondary, marginTop: 12 }]}>
                No pending shag tags
              </Text>
            </View>
          ) : (
            pendingShagAuthentications.map(request => (
              <View key={request.id} style={[styles.requestItem, styles.shagTagItem, { backgroundColor: theme.cardBg }]}>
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
                  <View style={styles.shagTagInfo}>
                    <Text style={[styles.listUsername, { color: theme.text }]}>
                      {request.fromUsername} tagged you
                    </Text>
                    <Text style={[styles.shagTagContext, { color: theme.textSecondary }]} numberOfLines={1}>
                      {request.pinLocationName}
                    </Text>
                  </View>
                </View>
                <View style={styles.requestActions}>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: theme.primary }]}
                    onPress={() => handleAcceptShagTag(request.id, request.fromUsername)}
                  >
                    <Check color="#FFFFFF" size={18} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: theme.background }]}
                    onPress={() => handleRejectShagTag(request.id)}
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
  searchResultsContainer: {
    marginTop: 8,
  },
  searchLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 20,
  },
  searchLoadingText: {
    fontSize: 14,
    fontWeight: '500' as const,
  },
  searchResults: {
    maxHeight: 280,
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
  searchResultInfo: {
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
    fontWeight: '700' as const,
  },
  username: {
    fontSize: 16,
    fontWeight: '600' as const,
  },
  userBio: {
    fontSize: 13,
    marginTop: 2,
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sentButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noResultsContainer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  noResultsText: {
    fontSize: 14,
    fontWeight: '500' as const,
    textAlign: 'center',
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
    fontWeight: '700' as const,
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
    fontWeight: '600' as const,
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
    fontWeight: '700' as const,
  },
  listUsername: {
    fontSize: 17,
    fontWeight: '600' as const,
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
  shagTagItem: {
    alignItems: 'center',
  },
  shagTagInfo: {
    flex: 1,
  },
  shagTagContext: {
    fontSize: 13,
    marginTop: 2,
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
