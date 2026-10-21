import React, { useMemo, useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, FlatList, Image, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Heart, MapPin, MessageCircle, MessageSquare, Star, Tag, Timer, Trash2, Gamepad2 } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import PressableScale from '@/components/motion/PressableScale';
import BackHeader from '@/components/BackHeader';
import { fetchPostsForUser, myPostsQueryKey } from '@/lib/supabase-data';
import { findPosition } from '@/constants/positions';
import { getDurationLabel } from '@/constants/durations';
import SessionStats from '@/components/SessionStats';
import { usePinActions } from '@/hooks/usePinActions';
import SegmentedControl from '@/components/SegmentedControl';
import { pastel } from '@/constants/colors';
import { type, radius, elevation } from '@/constants/design';
import { formatFullDate } from '@/lib/format';
import type { Pin, Post } from '@/types';

type HistoryKind = 'pins' | 'posts';
type PinFilter = 'all' | 'standard' | 'single';

const PIN_FILTERS: { id: PinFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'standard', label: 'Standard' },
  { id: 'single', label: 'Single Player' },
];


// Known ids get their label ("position1" -> "Male"); custom Other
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
              <Text style={[styles.metaText, { color: theme.textTertiary }]}>{formatFullDate(pin.timestamp)}</Text>
            </View>
            <View style={styles.starRow} accessibilityLabel={`${pin.rating} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  size={13}
                  color={n <= pin.rating ? theme.starRating : theme.border}
                  fill={n <= pin.rating ? theme.starRating : theme.border}
                />
              ))}
            </View>
            <View style={styles.metaRow}>
              <MapPin color={theme.textTertiary} size={12} />
              <Text style={[styles.pinLocation, { color: theme.textSecondary }]} numberOfLines={1}>
                {pin.locationName}
              </Text>
            </View>
            {pin.description ? (
              <Text style={[styles.pinDescription, { color: theme.text }]} numberOfLines={2}>
                {pin.description}
              </Text>
            ) : null}
            {(pin.isSinglePlayer || durationLabel || pin.isAuthenticated || tagPending) && (
              <View style={styles.badgeRow}>
                {pin.isAuthenticated && (
                  <View style={[styles.badge, { backgroundColor: pastel.butter.bg }]}>
                    <BadgeCheck color={pastel.butter.fg} size={11} />
                    <Text style={[styles.badgeText, { color: pastel.butter.fg }]}>Authenticated</Text>
                  </View>
                )}
                {tagPending && (
                  <View style={[styles.badge, { backgroundColor: pastel.peach.bg }]}>
                    <Tag color={pastel.peach.fg} size={11} />
                    <Text style={[styles.badgeText, { color: pastel.peach.fg }]}>Tag pending</Text>
                  </View>
                )}
                {pin.isSinglePlayer && (
                  <View style={[styles.badge, { backgroundColor: pastel.lavender.bg }]}>
                    <Gamepad2 color={pastel.lavender.fg} size={11} />
                    <Text style={[styles.badgeText, { color: pastel.lavender.fg }]}>Single Player</Text>
                  </View>
                )}
                {durationLabel && (
                  <View style={[styles.badge, { backgroundColor: pastel.sky.bg }]}>
                    <Timer color={pastel.sky.fg} size={11} />
                    <Text style={[styles.badgeText, { color: pastel.sky.fg }]}>{durationLabel}</Text>
                  </View>
                )}
              </View>
            )}
            <SessionStats pin={pin} />
          </View>
        </View>
        <View style={[styles.pinActions, { borderTopColor: theme.hairline }]}>
          {canTag(pin) && (
            <PressableScale
              activeScale={0.94}
              style={[styles.pinAction, { backgroundColor: theme.secondary }]}
              onPress={() => openTag(pin)}
              testID={`history-tag-${pin.id}`}
            >
              <Tag color={theme.primary} size={14} strokeWidth={2.3} />
              <Text style={[styles.pinActionText, { color: theme.primary }]}>Tag Partner</Text>
            </PressableScale>
          )}
          <PressableScale
            activeScale={0.94}
            style={[styles.pinAction, { backgroundColor: theme.surfaceMuted }]}
            onPress={() => confirmDelete(pin)}
            testID={`history-delete-${pin.id}`}
          >
            <Trash2 color={theme.danger} size={14} strokeWidth={2.3} />
            <Text style={[styles.pinActionText, { color: theme.danger }]}>Delete</Text>
          </PressableScale>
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
      <Text style={[styles.metaText, { color: theme.textTertiary }]}>{formatFullDate(post.timestamp)}</Text>
      {post.content ? (
        <Text style={[styles.postContent, { color: theme.text }]} numberOfLines={4}>
          {post.content}
        </Text>
      ) : null}
      {post.image ? <Image source={{ uri: post.image }} style={styles.postImage} /> : null}
      <View style={styles.postFooter}>
        <View style={styles.postStat}>
          <Heart color={theme.text} size={17} strokeWidth={1.9} />
          <Text style={[styles.postStatText, { color: theme.text }]}>{post.likes}</Text>
        </View>
        <View style={styles.postStat}>
          <MessageCircle color={theme.text} size={17} strokeWidth={1.9} />
          <Text style={[styles.postStatText, { color: theme.text }]}>{(post.comments || []).length}</Text>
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
      <SegmentedControl
        segments={[
          { value: 'pins', label: `Pins · ${sortedPins.length}`, Icon: MapPin },
          { value: 'posts', label: `Posts · ${myPosts.length}`, Icon: MessageSquare },
        ]}
        value={kind}
        onChange={selectKind}
      />

      {kind === 'pins' && (
        <View style={styles.filterRow}>
          {PIN_FILTERS.map(({ id, label }) => {
            const selected = pinFilter === id;
            return (
              <PressableScale
                activeScale={0.94}
                key={id}
                style={[
                  styles.filterChip,
                  { backgroundColor: theme.cardBg },
                  selected && { backgroundColor: theme.text },
                ]}
                onPress={() => selectPinFilter(id)}
                testID={`history-filter-${id}`}
              >
                <Text style={[styles.filterChipText, { color: selected ? '#FFFFFF' : theme.textSecondary }]}>
                  {label} · {pinFilterCounts[id]}
                </Text>
              </PressableScale>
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
    marginTop: 4,
    marginBottom: 4,
    gap: 12,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    ...elevation.card,
  },
  filterChipText: {
    ...type.footnote,
    fontWeight: '600',
  },
  itemCard: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    borderRadius: radius.xl,
    ...elevation.card,
  },
  pinRow: {
    flexDirection: 'row',
    gap: 14,
  },
  pinIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
  },
  pinInfo: {
    flex: 1,
    gap: 5,
  },
  pinHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  pinPosition: {
    ...type.headline,
    fontSize: 17,
    flex: 1,
  },
  starRow: {
    flexDirection: 'row',
    gap: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    ...type.caption,
    fontWeight: '500',
  },
  pinLocation: {
    ...type.footnote,
    flex: 1,
  },
  pinDescription: {
    ...type.subhead,
    fontWeight: '400',
    marginTop: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 3,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  badgeText: {
    ...type.caption,
  },
  pinActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pinAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  pinActionText: {
    ...type.footnote,
    fontWeight: '600',
  },
  postContent: {
    ...type.body,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 6,
  },
  postImage: {
    width: '100%',
    height: 200,
    borderRadius: radius.md,
    marginTop: 10,
  },
  postFooter: {
    flexDirection: 'row',
    gap: 18,
    marginTop: 12,
  },
  postStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  postStatText: {
    ...type.subhead,
    fontWeight: '600',
  },
  emptyText: {
    ...type.subhead,
    fontWeight: '400',
    textAlign: 'center',
    marginTop: 40,
    marginHorizontal: 32,
  },
  loading: {
    marginTop: 40,
  },
});
