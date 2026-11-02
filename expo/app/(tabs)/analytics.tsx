import React, { useEffect, useMemo, useState } from 'react';
import { Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useQueries } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Users, Gamepad2, CalendarDays, Clock, TrendingUp, Star, Layers, Share2 } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import ScreenHeader from '@/components/ScreenHeader';
import PastelBackdrop from '@/components/PastelBackdrop';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import SegmentedControl from '@/components/SegmentedControl';
import FadeInView from '@/components/motion/FadeInView';
import ActivityCard from '@/components/health/ActivityCard';
import HealthCard, { type HealthState } from '@/components/health/HealthCard';
import GoalsCard from '@/components/health/GoalsCard';
import TimeOfDayCard from '@/components/health/TimeOfDayCard';
import HighlightsCard, { type Highlight } from '@/components/health/HighlightsCard';
import BreakdownsCard from '@/components/health/BreakdownsCard';
import { healthStyles } from '@/components/health/shared';
import { semanticColors } from '@/constants/colors';
import { MULTIPLAYER_POSITIONS, SINGLE_PLAYER_POSITIONS, findPosition } from '@/constants/positions';
import { getSessionStats, isAppleHealthSupported, isHealthPreview, type SessionStats } from '@/lib/apple-health';
import {
  caloriesByBucket,
  countByBucket,
  countByTimeOfDay,
  getBuckets,
  getHighlights,
  getPeriod,
  heartRateByBucket,
  isLatestPeriod,
  pinsInPeriod,
  sessionsThisWeek,
  shiftAnchor,
  summariseHealth,
  weeklyStreak,
  type ActivityRange,
} from '@/lib/activity-stats';
import { DEFAULT_GOALS, loadGoals, saveGoals, type GoalMode, type HealthGoals } from '@/lib/health-goals';
import type { Pin } from '@/types';

const MODE_COLORS: Record<GoalMode, string> = {
  standard: semanticColors.pinStandard,
  single: semanticColors.pinSinglePlayer,
};

/**
 * The Analytics tab: an Apple Health-style chart of sessions over time,
 * heart rate and calories from Apple Health, weekly goals, and all-time
 * highlights with the Ratings / Positions / Duration breakdowns. Standard
 * and Single Player are kept completely separate.
 */
export default function AnalyticsScreen() {
  const { theme, currentUser, myPins, refetchPins, appleHealthEnabled } = useApp();
  const [mode, setMode] = useState<GoalMode>('standard');
  const [range, setRange] = useState<ActivityRange>('W');
  const [anchor, setAnchor] = useState(() => new Date());
  const [positionFilter, setPositionFilter] = useState('all');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [goals, setGoals] = useState<HealthGoals>(DEFAULT_GOALS.standard);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const tabBarInset = useTabBarInset();

  const healthState: HealthState = isHealthPreview
    ? 'preview'
    : !isAppleHealthSupported()
      ? 'unsupported'
      : appleHealthEnabled
        ? 'on'
        : 'off';
  const healthActive = healthState === 'on' || healthState === 'preview';

  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;
    void loadGoals(currentUser.id, mode).then((loaded) => {
      if (!cancelled) setGoals(loaded);
    });
    return () => { cancelled = true; };
  }, [currentUser, mode]);

  const modePins = useMemo(
    () => myPins.filter((pin) => (mode === 'single' ? pin.isSinglePlayer : !pin.isSinglePlayer)),
    [myPins, mode],
  );
  const positions = mode === 'single' ? SINGLE_PLAYER_POSITIONS : MULTIPLAYER_POSITIONS;
  const filteredPins = useMemo(
    () => (positionFilter === 'all' ? modePins : modePins.filter((pin) => findPosition(pin.position).id === positionFilter)),
    [modePins, positionFilter],
  );

  const period = useMemo(() => getPeriod(range, anchor), [range, anchor]);
  const buckets = useMemo(() => getBuckets(range, period), [range, period]);
  const periodPins = useMemo(() => pinsInPeriod(filteredPins, period), [filteredPins, period]);
  const counts = useMemo(() => countByBucket(periodPins, buckets), [periodPins, buckets]);
  const isLatest = isLatestPeriod(range, anchor);
  const chartKey = `${mode}-${range}-${period.start.getTime()}-${positionFilter}`;

  // Health stats for this period's sessions and this week's (for the
  // calorie goal). Same query key as each pin's own Session Stats, so they
  // share one cache.
  const thisWeekPins = useMemo(() => pinsInPeriod(modePins, getPeriod('W', new Date())), [modePins]);
  const statsPins = useMemo(() => {
    const byId = new Map<string, Pin>();
    for (const pin of [...periodPins, ...thisWeekPins]) byId.set(pin.id, pin);
    return [...byId.values()];
  }, [periodPins, thisWeekPins]);
  const statsQueries = useQueries({
    queries: statsPins.map((pin) => ({
      queryKey: ['sessionStats', pin.id],
      queryFn: () => getSessionStats(pin),
      enabled: healthActive,
      staleTime: 5 * 60_000,
    })),
  });
  const statsById = new Map<string, SessionStats | null>();
  statsPins.forEach((pin, index) => statsById.set(pin.id, statsQueries[index]?.data ?? null));
  const statsFor = (pin: Pin) => statsById.get(pin.id);
  const healthLoading = healthActive && statsQueries.some((q) => q.isPending);

  const healthSummary = summariseHealth(periodPins, statsFor);
  const caloriesThisWeek = summariseHealth(thisWeekPins, statsFor).totalCalories;
  const highlights = useMemo(() => getHighlights(modePins), [modePins]);
  const streak = useMemo(() => weeklyStreak(modePins, goals.weeklySessions), [modePins, goals.weeklySessions]);

  const highlightItems: Highlight[] = useMemo(() => {
    const rated = modePins.filter((p) => p.rating >= 1);
    const averageRating = rated.length ? rated.reduce((sum, p) => sum + p.rating, 0) / rated.length : null;
    const positionCounts = new Map<string, number>();
    for (const pin of modePins) {
      const id = findPosition(pin.position).id;
      positionCounts.set(id, (positionCounts.get(id) ?? 0) + 1);
    }
    const topPositionId = [...positionCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const weekly = highlights.weeklyAverage;
    return [
      { Icon: CalendarDays, tone: 'sky', label: 'Busiest day', value: highlights.busiestWeekday ?? '—' },
      { Icon: Clock, tone: 'lavender', label: 'Favourite time', value: highlights.favouriteTimeOfDay?.label ?? '—' },
      {
        Icon: TrendingUp,
        tone: 'mint',
        label: 'Weekly average',
        value: modePins.length ? `${weekly.toFixed(1).replace(/\.0$/, '')} ${weekly === 1 ? 'session' : 'sessions'}` : '—',
      },
      { Icon: Star, tone: 'butter', label: 'Average rating', value: averageRating === null ? '—' : `${averageRating.toFixed(1)} ★` },
      { Icon: Layers, tone: 'blush', label: 'Top position', value: topPositionId ? findPosition(topPositionId).label : '—' },
    ];
  }, [modePins, highlights]);

  const clearSelection = () => setSelectedIndex(null);

  const selectMode = (next: GoalMode) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMode(next);
    setPositionFilter('all');
    clearSelection();
  };

  const selectRange = (next: ActivityRange) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRange(next);
    // Back to the period containing today, like Apple Health.
    setAnchor(new Date());
    clearSelection();
  };

  const step = (direction: -1 | 1) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setAnchor((current) => shiftAnchor(range, current, direction));
    clearSelection();
  };

  const updateGoals = (next: HealthGoals) => {
    setGoals(next);
    if (currentUser) void saveGoals(currentUser.id, mode, next);
  };

  const handleRefresh = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsRefreshing(true);
    try {
      await Promise.all([refetchPins(), ...statsQueries.map((q) => q.refetch())]);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <PastelBackdrop />
      <ScreenHeader
        title="Analytics"
        actions={[{ Icon: Share2, onPress: () => router.push('/share-stats'), accessibilityLabel: 'Share your stats', testID: 'analytics-share' }]}
      />
      <ScrollView
        style={styles.content}
        contentContainerStyle={[styles.contentInner, { paddingBottom: tabBarInset + 8 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={theme.primary} colors={[theme.primary]} />
        }
      >
        <SegmentedControl
          segments={[
            { value: 'standard', label: 'Standard', Icon: Users },
            { value: 'single', label: 'Single Player', Icon: Gamepad2 },
          ]}
          value={mode}
          onChange={selectMode}
          style={styles.modeSwitch}
        />

        <FadeInView delay={40}>
          <Text style={healthStyles.sectionLabel}>Activity</Text>
          <ActivityCard
            range={range}
            onRangeChange={selectRange}
            period={period}
            buckets={buckets}
            counts={counts}
            selectedIndex={selectedIndex}
            onSelect={(index) => {
              if (index !== null) Haptics.selectionAsync();
              setSelectedIndex(index);
            }}
            onPrevious={() => step(-1)}
            onNext={() => step(1)}
            isLatest={isLatest}
            positions={positions}
            positionFilter={positionFilter}
            onPositionFilterChange={(id) => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setPositionFilter(id);
              clearSelection();
            }}
            color={MODE_COLORS[mode]}
          />
          <BreakdownsCard
            pins={modePins}
            positions={positions}
            modeLabel={mode === 'single' ? 'Single Player' : 'Standard'}
            theme={theme}
          />
        </FadeInView>

        <FadeInView delay={100}>
          <Text style={healthStyles.sectionLabel}>Apple Health</Text>
          <HealthCard
            state={healthState}
            isLoading={healthLoading}
            summary={healthSummary}
            sessionCount={periodPins.length}
            period={period}
            buckets={buckets}
            calories={caloriesByBucket(periodPins, buckets, statsFor)}
            heartRate={heartRateByBucket(periodPins, buckets, statsFor)}
            animationKey={chartKey}
          />
        </FadeInView>

        <FadeInView delay={160}>
          <Text style={healthStyles.sectionLabel}>Weekly Goals</Text>
          <GoalsCard
            goals={goals}
            onChange={updateGoals}
            sessionsThisWeek={sessionsThisWeek(modePins)}
            caloriesThisWeek={healthActive ? caloriesThisWeek : null}
            streak={streak}
          />
        </FadeInView>

        <Text style={healthStyles.sectionLabel}>Time of Day</Text>
        <TimeOfDayCard counts={countByTimeOfDay(periodPins)} periodLabel={period.label} />

        <Text style={healthStyles.sectionLabel}>Highlights · All Time</Text>
        <HighlightsCard items={highlightItems} />

        <Text style={[healthStyles.footnote, styles.privacy]}>
          Heart rate and calories are read from Apple Health on this phone and never uploaded. Goals are saved on this
          phone too.
        </Text>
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
  },
  modeSwitch: {
    marginTop: 4,
  },
  privacy: {
    marginTop: 16,
    marginHorizontal: 8,
  },
});
