import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Image, StyleSheet, LayoutAnimation, Platform, UIManager, Animated } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Star, Layers, Timer, ChevronDown } from 'lucide-react-native';
import type { Pin } from '@/types';
import type { pinkTheme } from '@/constants/colors';
import { pastel, type PastelName } from '@/constants/colors';
import { DURATIONS } from '@/constants/durations';
import PressableScale from '@/components/motion/PressableScale';
import GrowBar from '@/components/motion/GrowBar';
import { springs } from '@/components/motion/springs';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { OTHER_POSITION, type PositionOption } from '@/constants/positions';
import { type as typeScale, radius, elevation } from '@/constants/design';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type Theme = typeof pinkTheme;
export type Section = 'ratings' | 'positions' | 'duration';

interface BreakdownRow {
  key: string;
  label: string;
  icon?: string;
  count: number;
  percentage: number;
}

export interface ModeStats {
  pinCount: number;
  averageRating: number | null;
  ratingRows: BreakdownRow[];
  topPosition: BreakdownRow | null;
  positionRows: BreakdownRow[];
  timedCount: number;
  averageMinutes: number | null;
  durationRows: BreakdownRow[];
}

function toRows(items: { key: string; label: string; icon?: string; count: number }[], total: number): BreakdownRow[] {
  return items.map((item) => ({ ...item, percentage: total === 0 ? 0 : Math.round((item.count / total) * 100) }));
}

export function computeStats(pins: Pin[], positions: PositionOption[]): ModeStats {
  const ratingCounts = [0, 0, 0, 0, 0];
  const positionCounts: Record<string, number> = {};
  const durationCounts: Record<string, number> = {};
  let ratingSum = 0;
  let ratedCount = 0;
  let minutesSum = 0;
  let timedCount = 0;

  for (const pin of pins) {
    if (pin.rating >= 1 && pin.rating <= 5) {
      ratingCounts[pin.rating - 1] += 1;
      ratingSum += pin.rating;
      ratedCount += 1;
    }
    // Custom "Other" text and unknown ids all count as Other.
    const known = positions.find((p) => p.id === pin.position?.toLowerCase());
    const positionKey = known ? known.id : OTHER_POSITION.id;
    positionCounts[positionKey] = (positionCounts[positionKey] || 0) + 1;

    const duration = DURATIONS.find((d) => d.id === pin.duration);
    if (duration) {
      durationCounts[duration.id] = (durationCounts[duration.id] || 0) + 1;
      minutesSum += duration.minutes;
      timedCount += 1;
    }
  }

  // Show Other in the breakdown only when it was actually used, since
  // Single Player has no Other option of its own.
  const positionOptions = positions.some((p) => p.id === OTHER_POSITION.id) || !positionCounts[OTHER_POSITION.id]
    ? positions
    : [...positions, OTHER_POSITION];
  const positionRows = toRows(
    positionOptions.map((p) => ({ key: p.id, label: p.label, icon: p.icon, count: positionCounts[p.id] || 0 })),
    pins.length,
  );
  const topPosition = positionRows.reduce<BreakdownRow | null>(
    (best, row) => (row.count > (best?.count ?? 0) ? row : best),
    null,
  );

  return {
    pinCount: pins.length,
    averageRating: ratedCount ? ratingSum / ratedCount : null,
    ratingRows: toRows(
      [5, 4, 3, 2, 1].map((stars) => ({ key: String(stars), label: '★'.repeat(stars), count: ratingCounts[stars - 1] })),
      ratedCount,
    ),
    topPosition,
    positionRows,
    timedCount,
    averageMinutes: timedCount ? minutesSum / timedCount : null,
    durationRows: toRows(DURATIONS.map((d) => ({ key: d.id, label: d.label, count: durationCounts[d.id] || 0 })), timedCount),
  };
}

function formatMinutes(minutes: number): string {
  if (minutes < 1) return '< 1 min';
  if (minutes >= 60) return `${(minutes / 60).toFixed(1).replace(/\.0$/, '')} hr`;
  return `${Math.round(minutes)} min`;
}

export function summaryFor(section: Section, stats: ModeStats): string {
  if (stats.pinCount === 0) return 'No pins yet';
  if (section === 'ratings') return stats.averageRating === null ? '—' : `${stats.averageRating.toFixed(1)} ★ avg`;
  if (section === 'positions') return stats.topPosition ? `${stats.topPosition.label} (${stats.topPosition.percentage}%)` : '—';
  return stats.averageMinutes === null ? 'Not timed yet' : `≈ ${formatMinutes(stats.averageMinutes)} avg`;
}

/** The tile's chevron turns to point up when open, rather than swapping icons. */
export function AnimatedChevron({ open, color }: { open: boolean; color: string }) {
  const reducedMotion = useReducedMotion();
  const [rotation] = useState(() => new Animated.Value(open ? 1 : 0));
  useEffect(() => {
    if (reducedMotion) {
      rotation.setValue(open ? 1 : 0);
      return;
    }
    Animated.spring(rotation, { toValue: open ? 1 : 0, ...springs.slide, useNativeDriver: true }).start();
  }, [open, rotation, reducedMotion]);
  const rotate = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  return (
    <Animated.View style={{ transform: [{ rotate }] }}>
      <ChevronDown color={color} size={20} />
    </Animated.View>
  );
}

export const SECTIONS: { id: Section; title: string; Icon: typeof Star; tone: PastelName }[] = [
  { id: 'ratings', title: 'Ratings', Icon: Star, tone: 'butter' },
  { id: 'positions', title: 'Positions', Icon: Layers, tone: 'lavender' },
  { id: 'duration', title: 'Duration', Icon: Timer, tone: 'sky' },
];

/**
 * Ratings, Positions and Duration as expandable tiles, each opening into
 * percentage bars - for whichever mode the Analytics tab is showing.
 */
export default function BreakdownsCard({
  pins,
  positions,
  modeLabel,
  theme,
}: {
  /** Already filtered to the mode. */
  pins: Pin[];
  positions: PositionOption[];
  modeLabel: string;
  theme: Theme;
}) {
  const [openSection, setOpenSection] = useState<Section | null>(null);
  const stats = useMemo(() => computeStats(pins, positions), [pins, positions]);

  const toggleSection = (section: Section) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    LayoutAnimation.configureNext(LayoutAnimation.create(260, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
    setOpenSection((current) => (current === section ? null : section));
  };

  const renderBreakdown = (section: Section, tone: PastelName) => {
    const rows = section === 'ratings' ? stats.ratingRows : section === 'positions' ? stats.positionRows : stats.durationRows;
    const total = section === 'duration' ? stats.timedCount : stats.pinCount;

    return (
      <View style={styles.breakdown}>
        {total === 0 ? (
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            {section === 'duration' && stats.pinCount > 0
              ? `None of your ${modeLabel} pins have a duration yet.`
              : `No ${modeLabel} pins yet.`}
          </Text>
        ) : (
          <>
            <Text style={[styles.breakdownCaption, { color: theme.textSecondary }]}>
              {section === 'duration'
                ? `${stats.timedCount} of ${stats.pinCount} pins timed · ${summaryFor(section, stats)}`
                : `${total} ${total === 1 ? 'pin' : 'pins'} · ${summaryFor(section, stats)}`}
            </Text>
            {rows.map((row, rowIndex) => (
              <View key={row.key} style={styles.row}>
                <View style={styles.rowLabel}>
                  {row.icon ? <Image source={{ uri: row.icon }} style={styles.rowIcon} /> : null}
                  <Text
                    style={[
                      styles.rowLabelText,
                      { color: section === 'ratings' ? theme.starRating : theme.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {row.label}
                  </Text>
                </View>
                <GrowBar percentage={row.percentage} color={pastel[tone].fg} track={pastel[tone].bg} index={rowIndex} />
                <Text style={[styles.rowPercentage, { color: theme.textSecondary }]}>{row.percentage}%</Text>
              </View>
            ))}
          </>
        )}
      </View>
    );
  };

  return (
    <View style={styles.card}>
      {SECTIONS.map(({ id, title, Icon, tone }) => {
        const isOpen = openSection === id;
        return (
          <View
            key={id}
            style={[
              styles.section,
              { backgroundColor: theme.cardBg, borderColor: isOpen ? pastel[tone].bg : 'transparent' },
            ]}
          >
            <PressableScale
              style={styles.sectionHeader}
              activeScale={0.98}
              onPress={() => toggleSection(id)}
              testID={`analytics-${id}`}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
            >
              <View style={[styles.sectionIcon, { backgroundColor: pastel[tone].bg }]}>
                <Icon color={pastel[tone].fg} size={22} strokeWidth={2.2} />
              </View>
              <View style={styles.sectionText}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
                <Text style={[styles.sectionSummary, { color: theme.textSecondary }]}>{summaryFor(id, stats)}</Text>
              </View>
              <AnimatedChevron open={isOpen} color={isOpen ? pastel[tone].fg : theme.textTertiary} />
            </PressableScale>
            {isOpen && renderBreakdown(id, tone)}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    marginTop: 10,
  },
  section: {
    padding: 16,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    ...elevation.card,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  sectionIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionText: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    ...typeScale.headline,
    fontSize: 17,
    marginBottom: 2,
  },
  sectionSummary: {
    ...typeScale.footnote,
    fontWeight: '400',
  },
  breakdown: {
    marginTop: 16,
    gap: 12,
  },
  breakdownCaption: {
    ...typeScale.footnote,
  },
  emptyText: {
    ...typeScale.footnote,
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowLabel: {
    width: 104,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowIcon: {
    width: 24,
    height: 24,
    borderRadius: 6,
  },
  rowLabelText: {
    ...typeScale.footnote,
    fontWeight: '600',
    flexShrink: 1,
  },
  rowPercentage: {
    ...typeScale.footnote,
    fontWeight: '600',
    width: 40,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
