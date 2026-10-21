import React from 'react';
import { View, Text, Image, ScrollView, StyleSheet } from 'react-native';
import SegmentedControl from '@/components/SegmentedControl';
import PressableScale from '@/components/motion/PressableScale';
import BarChart from '@/components/health/BarChart';
import { ChartHeader, healthStyles } from '@/components/health/shared';
import { pinkTheme } from '@/constants/colors';
import { type, radius } from '@/constants/design';
import { ACTIVITY_RANGES, type ActivityRange, type Bucket, type Period } from '@/lib/activity-stats';
import type { PositionOption } from '@/constants/positions';

type ActivityCardProps = {
  range: ActivityRange;
  onRangeChange: (range: ActivityRange) => void;
  period: Period;
  buckets: Bucket[];
  counts: number[];
  selectedIndex: number | null;
  onSelect: (index: number | null) => void;
  onPrevious: () => void;
  onNext: () => void;
  isLatest: boolean;
  positions: PositionOption[];
  positionFilter: string;
  onPositionFilterChange: (id: string) => void;
  color: string;
};

const times = (n: number) => (n === 1 ? 'time' : 'times');

/**
 * Sessions over time, like the Sexual Activity chart in Apple Health: a
 * D / W / M / 6M / Y range, arrows to step through periods, tap a bar for
 * its count, and a position filter underneath.
 */
export default function ActivityCard({
  range,
  onRangeChange,
  period,
  buckets,
  counts,
  selectedIndex,
  onSelect,
  onPrevious,
  onNext,
  isLatest,
  positions,
  positionFilter,
  onPositionFilterChange,
  color,
}: ActivityCardProps) {
  const total = counts.reduce((sum, n) => sum + n, 0);
  const selected = selectedIndex !== null ? buckets[selectedIndex] : null;
  const value = selected ? counts[selectedIndex!] : total;

  return (
    <View style={healthStyles.card}>
      <SegmentedControl size="compact" segments={ACTIVITY_RANGES} value={range} onChange={onRangeChange} />

      <ChartHeader
        overline={selected ? selected.title : 'Total'}
        value={String(value)}
        unit={times(value)}
        subtitle={period.label}
        onPrevious={onPrevious}
        onNext={onNext}
        nextDisabled={isLatest}
      />

      <BarChart
        values={counts}
        labels={buckets.map((b) => b.axisLabel)}
        color={color}
        selectedIndex={selectedIndex}
        onSelect={onSelect}
        animationKey={`${range}-${period.start.getTime()}-${positionFilter}`}
        emptyText="No sessions"
        accessibilityLabel={`${total} ${times(total)}, ${period.label}`}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {[{ id: 'all', label: 'All', icon: undefined as string | undefined }, ...positions].map((option) => {
          const selectedFilter = positionFilter === option.id;
          return (
            <PressableScale
              key={option.id}
              activeScale={0.94}
              style={[styles.chip, selectedFilter && styles.chipSelected]}
              onPress={() => onPositionFilterChange(option.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedFilter }}
              accessibilityLabel={`Show ${option.label}`}
            >
              {option.icon ? <Image source={{ uri: option.icon }} style={styles.chipIcon} /> : null}
              <Text style={[styles.chipText, { color: selectedFilter ? '#FFFFFF' : pinkTheme.textSecondary }]}>
                {option.label}
              </Text>
            </PressableScale>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  filterScroll: {
    marginTop: 12,
    marginHorizontal: -16,
  },
  filterRow: {
    gap: 8,
    paddingHorizontal: 16,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: pinkTheme.surfaceMuted,
  },
  chipSelected: {
    backgroundColor: pinkTheme.text,
  },
  chipIcon: {
    width: 20,
    height: 20,
    borderRadius: 5,
  },
  chipText: {
    ...type.footnote,
    fontWeight: '600',
  },
});
