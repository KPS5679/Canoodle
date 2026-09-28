import React, { useMemo, useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, FlatList, Image, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Calendar, Heart, MapPin, MessageCircle, MessageSquare, Tag, Timer, Trash2 } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import BackHeader from '@/components/BackHeader';
import { fetchPostsForUser, myPostsQueryKey } from '@/lib/supabase-data';
import { findPosition } from '@/constants/positions';
import { getDurationLabel } from '@/constants/durations';
import { usePinActions } from '@/hooks/usePinActions';
import type { Pin, Post } from '@/types';

type HistoryKind = 'pins' | 'posts';
type PinFilter = 'all' | 'standard' | 'single';

const PIN_FILTERS: { id: PinFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'standard', label: 'Standard' },
  { id: 'single', label: 'Single Player' },
];

function formatDate(timestamp: number) {
  return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Known ids get their label ("position1" -> "Position 1"); custom Other
// text is shown as the user typed it.
function getPositionLabel(position: string) {
  if (!position) return 'Other';
  const known = findPosition(position);
  return known.id === position.toLowerCase() ? known.label : position;
}

/**
 * Everything the user has logged, newest first: their pins (filterable by
 * Standard / Single Player) or their social posts. Opened from the
 * Experience History row on the Personal tab.
 */
export default function HistoryScreen() {
  const { theme, currentUser, myPins, refetchPins, sentShagAuthenticationPinIds } = useApp();
  const { canTag, openTag, confirmDelete } = usePinActions();
  const [kind, setKind] = useState<HistoryKind>('pins');
  const [pinFilter, setPinFilter] = useState<PinFilter>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const postsQuery = useQuery({
    queryKey: myPostsQueryKey(currentUser?.id),
    queryFn: () => fetchPostsForUser(currentUser!.id),
    enabled: !!currentUser,
  });
  const myPosts = postsQuery.data ?? [];

  const sortedPins = useMemo(() => [...myPins].sort((a, b) => b.timestamp - a.timestamp), [myPins]);
  const filteredPins = useMemo(() => {
    if (pinFilter === 'standard') return sortedPins.filter((p) => !p.isSinglePlayer);
    if (pinFilter === 'single') return sortedPins.filter((p) => p.isSinglePlayer);
    return sortedPins;
  }, [sortedPins, pinFilter]);

  const pinFilterCounts: Record<PinFilter, number> = {
    all: sortedPins.length,
    standard: sortedPins.filter((p) => !p.isSinglePlayer).length,
    single: sortedPins.filter((p) => p.isSinglePlayer).length,
  };

  const selectKind = (next: HistoryKind) => {
    if (next === kind) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setKind(next);
  };

  const selectPinFilter = (next: PinFilter) => {
    if (next === pinFilter) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPinFilter(next);
  };

  const handleRefresh = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsRefreshing(true);
    try {
      await Promise.all([refetchPins(), postsQuery.refetch()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const renderPin = ({ item: pin }: { item: Pin }) => {
    const durationLabel = getDurationLabel(pin.duration);
    const tagPending = !pin.isSinglePlayer && !pin.isAuthenticated && sentShagAuthenticationPinIds.has(pin.id);
    return (
      <View style={[styles.itemCard, { backgroundColor: theme.cardBg }]}>
        <View style={styles.pinRow}>
          <Image source={{ uri: findPosition(pin.position).icon }} style={styles.pinIcon} />
          <View style={styles.pinInfo}>
            <View style={styles.pinHeader}>
              <Text style={[styles.pinPosition, { color: theme.text }]} numberOfLines={1}>
                {getPositionLabel(pin.position)}
              </Text>
              <Text style={styles.pinStars}>{'⭐'.repeat(pin.rating)}</Text>
            </View>
            <View style={styles.metaRow}>
              <Calendar color={theme.textSecondary} size={12} />
              <Text style={[styles.metaText, { color: theme.textSecondary }]}>{formatDate(pin.timestamp)}</Text>
            </View>
            <Text style={[styles.pinLocation, { color: theme.textSecondary }]} numberOfLines={1}>
              {pin.locationName}
            </Text>
            {pin.description ? (
              <Text style={[styles.pinDescription, { color: theme.text }]} numberOfLines={2}>
                {pin.description}
              </Text>
            ) : null}
            {(pin.isSinglePlayer || durationLabel || pin.isAuthenticated || tagPending) && (
              <View style={styles.badgeRow}>
                {pin.isAuthenticated && (
                  <View style={[styles.badge, { backgroundColor: theme.background }]}>
                    <BadgeCheck color={theme.medalGold} size={11} />
                    <Text style={[styles.badgeText, { color: theme.medalGold }]}>Authenticated</Text>
                  </View>
                )}
                {tagPending && (
                  <View style={[styles.badge, { backgroundColor: theme.background }]}>
                    <Tag color={theme.textSecondary} size={11} />
                    <Text style={[styles.badgeText, { color: theme.textSecondary }]}>Tag pending</Text>
                  </View>
                )}
                {pin.isSinglePlayer && (
                  <View style={[styles.badge, { backgroundColor: theme.secondary }]}>
                    <Text style={[styles.badgeText, { color: theme.primary }]}>Single Player</Text>
                  </View>
                )}
                {durationLabel && (
                  <View style={[styles.badge, { backgroundColor: theme.background }]}>
                    <Timer color={theme.textSecondary} size={11} />
                    <Text style={[styles.badgeText, { color: theme.textSecondary }]}>{durationLabel}</Text>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>
        <View style={[styles.pinActions, { borderTopColor: theme.border }]}>
          {canTag(pin) && (
            <TouchableOpacity style={styles.pinAction} onPress={() => openTag(pin)} testID={`history-tag-${pin.id}`}>
              <Tag color={theme.primary} size={15} />
              <Text style={[styles.pinActionText, { color: theme.primary }]}>Tag Partner</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.pinAction} onPress={() => confirmDelete(pin)} testID={`history-delete-${pin.id}`}>
            <Trash2 color={theme.danger} size={15} />
            <Text style={[styles.pinActionText, { color: theme.danger }]}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderPost = ({ item: post }: { item: Post }) => (
    <TouchableOpacity
      style={[styles.itemCard, { backgroundColor: theme.cardBg }]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        router.push(`/post/${post.id}`);
      }}
      activeOpacity={0.7}
    >
      <View style={styles.metaRow}>
        <Calendar color={theme.textSecondary} size={12} />
        <Text style={[styles.metaText, { color: theme.textSecondary }]}>{formatDate(post.timestamp)}</Text>
      </View>
      {post.content ? (
        <Text style={[styles.postContent, { color: theme.text }]} numberOfLines={4}>
          {post.content}
        </Text>
      ) : null}
      {post.image ? <Image source={{ uri: post.image }} style={styles.postImage} /> : null}
      <View style={styles.postFooter}>
        <View style={styles.postStat}>
          <Heart color={theme.textSecondary} size={16} />
          <Text style={[styles.postStatText, { color: theme.textSecondary }]}>{post.likes}</Text>
        </View>
        <View style={styles.postStat}>
          <MessageCircle color={theme.textSecondary} size={16} />
          <Text style={[styles.postStatText, { color: theme.textSecondary }]}>{(post.comments || []).length}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const emptyText = kind === 'posts'
    ? "You haven't posted anything yet."
    : pinFilter === 'all'
      ? "You haven't dropped any pins yet."
      : `No ${pinFilter === 'standard' ? 'Standard' : 'Single Player'} pins yet.`;

  const listHeader = (
    <View style={styles.controls}>
      <View style={[styles.kindToggle, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        {([
          { id: 'pins', label: `Pins (${sortedPins.length})`, Icon: MapPin },
          { id: 'posts', label: `Posts (${myPosts.length})`, Icon: MessageSquare },
        ] as const).map(({ id, label, Icon }) => {
          const selected = kind === id;
          return (
            <TouchableOpacity
              key={id}
              style={[styles.kindOption, selected && { backgroundColor: theme.primary }]}
              onPress={() => selectKind(id)}
              testID={`history-kind-${id}`}
            >
              <Icon color={selected ? '#FFFFFF' : theme.textSecondary} size={18} />
              <Text style={[styles.kindLabel, { color: selected ? '#FFFFFF' : theme.textSecondary }]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {kind === 'pins' && (
        <View style={styles.filterRow}>
          {PIN_FILTERS.map(({ id, label }) => {
            const selected = pinFilter === id;
            return (
              <TouchableOpacity
                key={id}
                style={[
                  styles.filterChip,
                  { backgroundColor: theme.cardBg, borderColor: theme.border },
                  selected && { backgroundColor: theme.secondary, borderColor: theme.primary },
                ]}
                onPress={() => selectPinFilter(id)}
                testID={`history-filter-${id}`}
              >
                <Text style={[styles.filterChipText, { color: selected ? theme.primary : theme.textSecondary }]}>
                  {label} · {pinFilterCounts[id]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );

  const listProps = {
    ListHeaderComponent: listHeader,
    ListEmptyComponent:
      kind === 'posts' && postsQuery.isLoading ? (
        <ActivityIndicator color={theme.primary} style={styles.loading} />
      ) : (
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>{emptyText}</Text>
      ),
    contentContainerStyle: styles.listContent,
    showsVerticalScrollIndicator: false,
    refreshControl: (
      <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={theme.primary} colors={[theme.primary]} />
    ),
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <BackHeader theme={theme} onBack={() => router.back()} title="Experience History" />
      {kind === 'pins' ? (
        <FlatList data={filteredPins} keyExtractor={(pin) => pin.id} renderItem={renderPin} {...listProps} />
      ) : (
        <FlatList data={myPosts} keyExtractor={(post) => post.id} renderItem={renderPost} {...listProps} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 40,
  },
  controls: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    gap: 12,
  },
  kindToggle: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
  },
  kindOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  kindLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  itemCard: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  pinRow: {
    flexDirection: 'row',
    gap: 12,
  },
  pinIcon: {
    width: 60,
    height: 60,
    borderRadius: 12,
  },
  pinInfo: {
    flex: 1,
    gap: 4,
  },
  pinHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pinPosition: {
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
  },
  pinStars: {
    fontSize: 12,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  pinLocation: {
    fontSize: 13,
    fontWeight: '600',
  },
  pinDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pinActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 20,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  pinAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
  },
  pinActionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  postContent: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
  },
  postImage: {
    width: '100%',
    height: 200,
    borderRadius: 14,
    marginTop: 10,
  },
  postFooter: {
    flexDirection: 'row',
    gap: 20,
    marginTop: 10,
  },
  postStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  postStatText: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 40,
    marginHorizontal: 32,
  },
  loading: {
    marginTop: 40,
  },
});
