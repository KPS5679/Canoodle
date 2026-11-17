import React, { useCallback, useState } from 'react';
import { View, StyleSheet, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Crown, Globe, Users, ChevronRight, EyeOff } from 'lucide-react-native';
import { useQuery } from '@tanstack/react-query';
import { useApp } from '@/contexts/AppContext';
import { useRouter } from 'expo-router';
import ScreenHeader from '@/components/ScreenHeader';
import { pastel } from '@/constants/colors';
import PastelBackdrop from '@/components/PastelBackdrop';
import SegmentedControl from '@/components/SegmentedControl';
import Avatar from '@/components/Avatar';
import PressableScale from '@/components/motion/PressableScale';
import FadeInView from '@/components/motion/FadeInView';
import { type, radius, elevation } from '@/constants/design';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import {
  BOARDS,
  fetchLeaderboard,
  formatBoardValue,
  movement,
  type Board,
  type BoardPeriod,
  type BoardScope,
  type LeaderboardRow,
} from '@/lib/leaderboard';

/**
 * Rankings: several boards (verified, cities, streak, rating, solo), this
 * week or all time, global or friends - so new people can win something
 * and everyone sees movement. Only people above zero are listed; your own
 * position is pinned above the tab bar with how far you are from the next
 * person, or what to do to get on the board.
 */
export default function RankingsScreen() {
  const { theme, currentUser } = useApp();
  const tabBarInset = useTabBarInset();
  const router = useRouter();

  const [scope, setScope] = useState<BoardScope>('global');
  const [board, setBoard] = useState<Board>('verified');
  const [period, setPeriod] = useState<BoardPeriod>('week');
  // Streaks run across weeks, so they have no week/all-time split.
  const effectivePeriod: BoardPeriod = board === 'streak' ? 'all' : period;
  const boardInfo = BOARDS.find((b) => b.id === board)!;

  const query = useQuery({
    queryKey: ['leaderboard', board, effectivePeriod, scope],
    queryFn: () => fetchLeaderboard(board, effectivePeriod, scope),
    staleTime: 60_000,
  });
  const rows = query.data ?? [];
  const ranked = rows.filter((row) => row.rank !== null);
  const me = rows.find((row) => row.isMe) ?? null;

  const handleRefresh = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    void query.refetch();
  }, [query]);

  const openUser = useCallback((row: LeaderboardRow) => {
    if (row.isMe) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/user/${row.id}`);
  }, [router]);

  const pick = <T,>(setter: (value: T) => void) => (value: T) => {
    void Haptics.selectionAsync();
    setter(value);
  };

  // Badges show the real rank, so ties read the same on the podium and in
  // the list (two people level on 3 cities are both #2).
  const podium = [ranked[1], ranked[0], ranked[2]]
    .map((row) => (row ? { row, place: row.rank ?? 0 } : null))
    .filter((entry): entry is { row: LeaderboardRow; place: number } => entry !== null);
  const rest = ranked.slice(3);
  const medalColor = (place: number) => (place === 1 ? theme.medalGold : place === 2 ? theme.medalSilver : theme.medalBronze);
  const placeTone = (place: number) => (place === 1 ? pastel.butter : place === 2 ? pastel.lavender : pastel.peach);
  const periodWord = effectivePeriod === 'week' ? 'this week' : '';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <PastelBackdrop />
      <ScreenHeader title="Rankings" />

      <View style={styles.controls}>
        <SegmentedControl
          segments={[
            { value: 'global', label: 'Global', Icon: Globe },
            { value: 'friends', label: 'Friends', Icon: Users },
          ]}
          value={scope}
          onChange={pick(setScope)}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.boards} style={styles.boardsScroll}>
        {BOARDS.map((b) => {
          const selected = b.id === board;
          return (
            <PressableScale
              key={b.id}
              activeScale={0.95}
              onPress={() => pick(setBoard)(b.id)}
              style={[styles.boardChip, { backgroundColor: selected ? theme.primary : theme.cardBg }]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              testID={`board-${b.id}`}
            >
              <Text style={styles.boardEmoji}>{b.emoji}</Text>
              <Text style={[styles.boardLabel, { color: selected ? '#FFFFFF' : theme.text }]}>{b.label}</Text>
            </PressableScale>
          );
        })}
      </ScrollView>
      {board !== 'streak' && (
        <View style={styles.controls}>
          <SegmentedControl
            size="compact"
            segments={[
              { value: 'week', label: 'This Week' },
              { value: 'all', label: 'All Time' },
            ]}
            value={period}
            onChange={pick(setPeriod)}
          />
        </View>
      )}

      {query.isPending ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          contentContainerStyle={{ paddingBottom: tabBarInset + 96 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={query.isRefetching} onRefresh={handleRefresh} tintColor={theme.primary} colors={[theme.primary]} />
          }
        >
          {ranked.length === 0 ? (
            <FadeInView style={[styles.emptyCard, { backgroundColor: theme.cardBg }]}>
              <Text style={styles.emptyEmoji}>{boardInfo.emoji}</Text>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {query.isError ? "Couldn't load rankings" : `No one's on the board ${periodWord || 'yet'}`}
              </Text>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                {query.isError ? 'Pull down to try again.' : `Be the first. ${boardInfo.empty}`}
              </Text>
            </FadeInView>
          ) : (
            <View style={styles.podium}>
              {podium.map(({ row, place }, slot) => {
                const isFirst = row === ranked[0];
                const move = movement(row);
                return (
                  <FadeInView key={`podium-${board}-${row.id}`} delay={[90, 0, 160][slot] ?? 0} offset={16} style={styles.podiumCell}>
                    <PressableScale
                      activeScale={row.isMe ? 1 : 0.96}
                      style={[styles.podiumSlot, { backgroundColor: placeTone(place).bg }, isFirst && styles.podiumSlotFirst]}
                      onPress={() => openUser(row)}
                      accessibilityRole="button"
                      accessibilityLabel={`Number ${place}, ${row.username}, ${formatBoardValue(board, row.value)} ${boardInfo.unit(row.value)}`}
                    >
                      {isFirst && <Crown color={theme.medalGold} fill={theme.medalGold} size={26} style={styles.crown} />}
                      <View>
                        <Avatar uri={row.profileImage} name={row.username} size={isFirst ? 76 : 58} ring={isFirst} />
                        <View style={[styles.placeBadge, { backgroundColor: medalColor(place), borderColor: theme.background }]}>
                          <Text style={styles.placeBadgeText}>{place}</Text>
                        </View>
                      </View>
                      <Text style={[styles.podiumName, { color: theme.text }]} numberOfLines={1}>
                        {row.isMe ? 'You' : row.username}
                      </Text>
                      <Text style={[styles.podiumCount, { color: placeTone(place).fg }]}>{formatBoardValue(board, row.value)}</Text>
                      <Text style={[styles.podiumUnit, { color: theme.textTertiary }]}>{boardInfo.unit(row.value)}</Text>
                      {move && <MovementChip move={move} />}
                    </PressableScale>
                  </FadeInView>
                );
              })}
            </View>
          )}

          {rest.length > 0 && (
            <View style={[styles.list, { backgroundColor: theme.cardBg }]}>
              {rest.map((row, i) => {
                const move = movement(row);
                return (
                  <TouchableOpacity
                    key={`list-${board}-${row.id}`}
                    style={[
                      styles.row,
                      i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.hairline },
                      row.isMe && { backgroundColor: theme.secondary },
                    ]}
                    onPress={() => openUser(row)}
                    activeOpacity={row.isMe ? 1 : 0.7}
                  >
                    <Text style={[styles.rank, { color: theme.textTertiary }]}>{row.rank}</Text>
                    <Avatar uri={row.profileImage} name={row.username} size={40} />
                    <View style={styles.rowText}>
                      <Text style={[styles.rowName, { color: theme.text }]} numberOfLines={1}>
                        {row.isMe ? `${row.username} (you)` : row.username}
                      </Text>
                      {move && <MovementChip move={move} small />}
                    </View>
                    <Text style={[styles.rowCount, { color: theme.text }]}>{formatBoardValue(board, row.value)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {!query.isPending && (
        <YouBar
          me={me}
          ranked={ranked}
          board={board}
          isSecret={currentUser?.privacyMode === 'secret'}
          scope={scope}
          bottom={tabBarInset + 10}
        />
      )}
    </SafeAreaView>
  );
}

function MovementChip({ move, small = false }: { move: NonNullable<ReturnType<typeof movement>>; small?: boolean }) {
  const tone = move.direction === 'up' ? pastel.mint : move.direction === 'down' ? pastel.peach : pastel.butter;
  return (
    <View style={[styles.moveChip, small && styles.moveChipSmall, { backgroundColor: tone.bg }]}>
      <Text style={[styles.moveText, { color: tone.fg }]}>{move.label}</Text>
    </View>
  );
}

/** Your own position, pinned above the tab bar. */
function YouBar({
  me,
  ranked,
  board,
  isSecret,
  scope,
  bottom,
}: {
  me: LeaderboardRow | null;
  ranked: LeaderboardRow[];
  board: Board;
  isSecret: boolean;
  scope: BoardScope;
  bottom: number;
}) {
  const { theme, currentUser } = useApp();
  const router = useRouter();
  const boardInfo = BOARDS.find((b) => b.id === board)!;

  let headline: string;
  let detail: string;
  let action: (() => void) | null = null;

  if (isSecret || (!me && scope === 'global')) {
    headline = 'You’re not on the board';
    detail = isSecret ? 'Rankings are hidden in Secret Diary.' : 'Only Public profiles appear in Global.';
    action = () => router.push('/settings');
  } else if (!me || me.rank === null) {
    headline = 'Join the board';
    detail = boardInfo.empty;
    action = board === 'verified' ? () => router.push('/invite') : null;
  } else if (me.rank === 1) {
    headline = `#1 · ${formatBoardValue(board, me.value)} ${boardInfo.unit(me.value)}`;
    detail = 'You’re top of the board 👑';
  } else {
    const above = ranked.filter((row) => (row.rank ?? 0) < me.rank!).at(-1);
    const gap = above ? above.value - me.value : 0;
    headline = `#${me.rank} · ${formatBoardValue(board, me.value)} ${boardInfo.unit(me.value)}`;
    detail = above
      ? gap > 0
        ? `${board === 'rating' ? `+${gap.toFixed(1)}★` : `${gap} more`} to pass ${above.username}`
        : `Level with ${above.username}`
      : '';
  }
  const move = me ? movement(me) : null;

  return (
    <PressableScale
      activeScale={action ? 0.98 : 1}
      onPress={() => {
        if (!action) return;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        action();
      }}
      style={[styles.youBar, { bottom, backgroundColor: theme.cardBg }]}
      accessibilityRole={action ? 'button' : 'summary'}
      testID="rankings-you-bar"
    >
      {isSecret ? (
        <View style={[styles.youIcon, { backgroundColor: pastel.lavender.bg }]}>
          <EyeOff color={pastel.lavender.fg} size={18} />
        </View>
      ) : (
        <Avatar uri={currentUser?.profileImage} name={currentUser?.username} size={40} />
      )}
      <View style={styles.youText}>
        <Text style={[styles.youHeadline, { color: theme.text }]} numberOfLines={1}>{headline}</Text>
        {detail ? <Text style={[styles.youDetail, { color: theme.textSecondary }]} numberOfLines={2}>{detail}</Text> : null}
      </View>
      {move && <MovementChip move={move} />}
      {action && <ChevronRight color={theme.textTertiary} size={20} />}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  controls: {
    marginHorizontal: 16,
    marginBottom: 10,
  },
  boardsScroll: {
    flexGrow: 0,
    marginBottom: 10,
  },
  boards: {
    paddingHorizontal: 16,
    gap: 8,
  },
  boardChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    ...elevation.card,
  },
  boardEmoji: {
    fontSize: 14,
  },
  boardLabel: {
    ...type.subhead,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  emptyCard: {
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 28,
    borderRadius: radius.xl,
    gap: 8,
    ...elevation.card,
  },
  emptyEmoji: {
    fontSize: 40,
    marginBottom: 4,
  },
  emptyTitle: {
    ...type.title3,
    textAlign: 'center',
  },
  emptyText: {
    ...type.callout,
    fontWeight: '400',
    textAlign: 'center',
  },
  podium: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 20,
    gap: 8,
  },
  podiumCell: {
    flex: 1,
  },
  podiumSlot: {
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 14,
    paddingHorizontal: 6,
    borderRadius: radius.xl,
  },
  podiumSlotFirst: {
    paddingTop: 28,
    paddingBottom: 20,
  },
  crown: {
    position: 'absolute',
    top: -14,
  },
  placeBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  podiumName: {
    ...type.subhead,
    fontWeight: '600',
    marginTop: 12,
    maxWidth: '100%',
  },
  podiumCount: {
    ...type.title2,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  podiumUnit: {
    ...type.caption,
    fontWeight: '500',
  },
  moveChip: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  moveChipSmall: {
    marginTop: 0,
    alignSelf: 'flex-start',
  },
  moveText: {
    ...type.caption,
    fontSize: 11,
    fontWeight: '800',
  },
  list: {
    marginHorizontal: 16,
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...elevation.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rank: {
    ...type.subhead,
    fontWeight: '700',
    width: 22,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  rowText: {
    flex: 1,
    gap: 3,
  },
  rowName: {
    ...type.headline,
    fontWeight: '500',
  },
  rowCount: {
    ...type.headline,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  youBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.xl,
    ...elevation.raised,
  },
  youIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  youText: {
    flex: 1,
    gap: 2,
  },
  youHeadline: {
    ...type.headline,
  },
  youDetail: {
    ...type.footnote,
    fontWeight: '400',
  },
});
