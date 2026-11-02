import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Text, TextInput, TouchableOpacity, FlatList, Image, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Search, X, Tag, MapPin, Send } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import Avatar from '@/components/Avatar';
import BackHeader from '@/components/BackHeader';
import { searchUsers } from '@/lib/supabase-users';
import { rateLimitMessage } from '@/lib/errors';
import { createPartnerInvite, shareInvite } from '@/lib/partner-invites';

interface TagCandidate {
  id: string;
  username: string;
  profileImage: string | null;
}

/**
 * Tag a partner on an existing pin (the same request add-pin.tsx can send
 * at creation time). Opened from the map's pin card or Experience History
 * via usePinActions().openTag. Search mirrors add-pin: debounced
 * searchUsers(), not limited to existing friends.
 */
export default function TagPartnerScreen() {
  const { pinId } = useLocalSearchParams<{ pinId: string }>();
  const { theme, currentUser, myPins, createShagAuthentication } = useApp();
  const pin = myPins.find((p) => p.id === pinId);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [results, setResults] = useState<TagCandidate[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleQueryChange = (text: string) => {
    setQuery(text);
    // Clearing the box hides results right away; typing waits for the debounce.
    if (text.trim().length === 0) setDebouncedQuery('');
  };

  useEffect(() => {
    if (query.trim().length === 0) return;
    debounceRef.current = setTimeout(() => {
      const next = query.trim();
      // Same text as the last search: its results are already showing.
      if (next === debouncedQuery) return;
      setIsSearching(true);
      setDebouncedQuery(next);
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, debouncedQuery]);

  useEffect(() => {
    if (debouncedQuery.length < 1) return;
    let cancelled = false;
    searchUsers(debouncedQuery, currentUser ? [currentUser.id] : [])
      .then((found) => {
        if (!cancelled) setResults(found);
      })
      .catch((err) => {
        console.error('Failed to search users to tag:', err);
        if (!cancelled) setResults([]);
      })
      .finally(() => {
        if (!cancelled) setIsSearching(false);
      });
    return () => { cancelled = true; };
  }, [debouncedQuery, currentUser]);

  const sendTag = async (user: TagCandidate) => {
    if (!pin) return;
    setIsSending(true);
    try {
      await createShagAuthentication(pin.id, user.id, user.username, pin.locationName, pin.description);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
      Alert.alert('Tag sent', `${user.username} will be asked to confirm this pin.`);
    } catch (err) {
      console.error('Failed to send tag:', err);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Couldn\'t send tag', rateLimitMessage(err) ?? 'This pin may already have a tag waiting, or you can\'t tag this person. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  // Partner isn't on Canoodle yet: an invite that tags them on this pin
  // once they sign up and use it.
  const sendInvite = async () => {
    if (!pin || !currentUser) return;
    setIsSending(true);
    try {
      const code = await createPartnerInvite(currentUser.id, pin.id);
      const shared = await shareInvite(code, currentUser.username, true);
      if (shared) router.back();
    } catch (err) {
      console.error('Failed to create pin invite:', err);
      Alert.alert('Couldn\'t create an invite', rateLimitMessage(err) ?? 'This pin may already have a tag waiting. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const handleSelect = (user: TagCandidate) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert('Tag Partner', `Ask ${user.username} to confirm this pin?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send Tag', onPress: () => sendTag(user) },
    ]);
  };

  const renderAvatar = (user: TagCandidate) => (
    <Avatar uri={user.profileImage} name={user.username} size={40} />
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <BackHeader theme={theme} onBack={() => router.back()} title="Tag Partner" />

      {!pin ? (
        <Text style={[styles.message, { color: theme.textSecondary }]}>This pin couldn&apos;t be found.</Text>
      ) : (
        <View style={styles.body}>
          <View style={[styles.pinSummary, { backgroundColor: theme.cardBg }]}>
            <View style={[styles.pinSummaryIcon, { backgroundColor: theme.background }]}>
              <Tag color={theme.primary} size={22} />
            </View>
            <View style={styles.pinSummaryText}>
              <Text style={[styles.pinSummaryTitle, { color: theme.text }]}>Authenticate this shag</Text>
              <View style={styles.pinSummaryMeta}>
                <MapPin color={theme.textSecondary} size={12} />
                <Text style={[styles.pinSummaryLocation, { color: theme.textSecondary }]} numberOfLines={1}>
                  {pin.locationName}
                </Text>
              </View>
            </View>
          </View>
          <Text style={[styles.hint, { color: theme.textSecondary }]}>
            The person you tag is asked to confirm. Once they do, the pin gets the Authenticated badge.
          </Text>

          <TouchableOpacity
            style={[styles.inviteRow, { backgroundColor: theme.cardBg }]}
            onPress={sendInvite}
            disabled={isSending}
            testID="tag-invite-partner"
          >
            <Send color={theme.primary} size={18} />
            <Text style={[styles.inviteRowText, { color: theme.text }]}>Partner not on Canoodle? Invite them</Text>
          </TouchableOpacity>

          <View style={[styles.searchBox, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
            <Search color={theme.textSecondary} size={18} />
            <TextInput
              style={[styles.searchInput, { color: theme.text }]}
              placeholder="Search by username..."
              placeholderTextColor={theme.textSecondary}
              value={query}
              onChangeText={handleQueryChange}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              testID="tag-search-input"
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => handleQueryChange('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel="Clear search">
                <X color={theme.textSecondary} size={18} />
              </TouchableOpacity>
            )}
          </View>

          {isSending || (debouncedQuery.length >= 1 && isSearching) ? (
            <ActivityIndicator color={theme.primary} style={styles.loading} />
          ) : debouncedQuery.length >= 1 ? (
            <FlatList
              data={results}
              keyExtractor={(user) => user.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.resultsContent}
              renderItem={({ item: user }) => (
                <TouchableOpacity
                  style={[styles.resultRow, { backgroundColor: theme.cardBg }]}
                  onPress={() => handleSelect(user)}
                  testID={`tag-candidate-${user.id}`}
                >
                  {renderAvatar(user)}
                  <Text style={[styles.resultName, { color: theme.text }]}>{user.username}</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <Text style={[styles.message, { color: theme.textSecondary }]}>
                  No users found matching &quot;{debouncedQuery}&quot;
                </Text>
              }
            />
          ) : null}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
  },
  inviteRowText: {
    fontSize: 15,
    fontWeight: '600',
  },
  body: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
  },
  pinSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  pinSummaryIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinSummaryText: {
    flex: 1,
    gap: 4,
  },
  pinSummaryTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  pinSummaryMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pinSummaryLocation: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
    paddingHorizontal: 4,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    height: '100%',
  },
  loading: {
    marginTop: 24,
  },
  resultsContent: {
    gap: 8,
    paddingBottom: 40,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 40,
    height: 40,
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '700',
  },
  resultName: {
    fontSize: 16,
    fontWeight: '700',
  },
  message: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 24,
    marginHorizontal: 24,
  },
});
