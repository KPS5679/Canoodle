import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Image, StyleSheet, LayoutAnimation, Platform, UIManager, Animated, Easing } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Star, Layers, Timer, ChevronDown } from 'lucide-react-native';
import type { Pin } from '@/types';
import type { pinkTheme } from '@/constants/colors';
import { pastel, type PastelName } from '@/constants/colors';
import { DURATIONS } from '@/constants/durations';
import PressableScale from '@/components/motion/PressableScale';
import SegmentedControl from '@/components/SegmentedControl';
import { springs } from '@/components/motion/springs';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { MULTIPLAYER_POSITIONS, SINGLE_PLAYER_POSITIONS, OTHER_POSITION, type PositionOption } from '@/constants/positions';
import { type as typeScale, radius, elevation } from '@/constants/design';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type Theme = typeof pinkTheme;
type Mode = 'standard' | 'single';
type Section = 'ratings' | 'positions' | 'duration';

const MODE_LABELS: Record<Mode, string> = { standard: 'Standard', single: 'Single Player' };

interface BreakdownRow {
  key: string;
  label: string;
  icon?: string;
  count: number;
  percentage: number;
}

interface ModeStats {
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

function computeStats(pins: Pin[], positions: PositionOption[]): ModeStats {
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

function summaryFor(section: Section, stats: ModeStats): string {
  if (stats.pinCount === 0) return 'No pins yet';
  if (section === 'ratings') return stats.averageRating === null ? '—' : `${stats.averageRating.toFixed(1)} ★ avg`;
  if (section === 'positions') return stats.topPosition ? `${stats.topPosition.label} (${stats.topPosition.percentage}%)` : '—';
  return stats.averageMinutes === null ? 'Not timed yet' : `≈ ${formatMinutes(stats.averageMinutes)} avg`;
}

/** The tile's chevron turns to point up when open, rather than swapping icons. */
function AnimatedChevron({ open, color }: { open: boolean; color: string }) {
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

/** A breakdown bar that grows from the left when it appears or changes,
 * slightly staggered down the list. */
function GrowBar({ percentage, color, track, index }: { percentage: number; color: string; track: string; index: number }) {
  const reducedMotion = useReducedMotion();
  const [grow] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    if (reducedMotion) {
      grow.setValue(1);
      return;
    }
    grow.setValue(0);
    Animated.timing(grow, {
      toValue: 1,
      duration: 520,
      delay: 60 + index * 35,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [percentage, grow, index, reducedMotion]);
  return (
    <View style={[styles.bar, { backgroundColor: track }]}>
      <Animated.View
        style={[
          styles.barFill,
          { backgroundColor: color, width: `${percentage}%`, transformOrigin: 'left center', transform: [{ scaleX: grow }] },
        ]}
      />
    </View>
  );
}

const SECTIONS: { id: Section; title: string; Icon: typeof Star; tone: PastelName }[] = [
  { id: 'ratings', title: 'Ratings', Icon: Star, tone: 'butter' },
  { id: 'positions', title: 'Positions', Icon: Layers, tone: 'lavender' },
  { id: 'duration', title: 'Duration', Icon: Timer, tone: 'sky' },
];

export default function ProfileAnalytics({ pins, theme }: { pins: Pin[]; theme: Theme }) {
  const [openSection, setOpenSection] = useState<Section | null>(null);
  const [mode, setMode] = useState<Mode>('standard');

  const stats = useMemo<Record<Mode, ModeStats>>(() => ({
    standard: computeStats(pins.filter((p) => !p.isSinglePlayer), MULTIPLAYER_POSITIONS),
    single: computeStats(pins.filter((p) => p.isSinglePlayer), SINGLE_PLAYER_POSITIONS),
  }), [pins]);

  const toggleSection = (section: Section) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    LayoutAnimation.configureNext(LayoutAnimation.create(260, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
    setOpenSection((current) => (current === section ? null : section));
  };

  const selectMode = (next: Mode) => {
    if (next === mode) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMode(next);
  };

  const renderBreakdown = (section: Section, tone: PastelName) => {
    const modeStats = stats[mode];
    const rows = section === 'ratings' ? modeStats.ratingRows : section === 'positions' ? modeStats.positionRows : modeStats.durationRows;
    const total = section === 'duration' ? modeStats.timedCount : modeStats.pinCount;

    return (
      <View style={styles.breakdown}>
        <SegmentedControl
          size="compact"
          segments={[
            { value: 'standard', label: MODE_LABELS.standard },
            { value: 'single', label: MODE_LABELS.single },
          ]}
          value={mode}
          onChange={selectMode}
        />

        {total === 0 ? (
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            {section === 'duration' && modeStats.pinCount > 0
              ? `None of your ${MODE_LABELS[mode]} pins have a duration yet.`
              : `No ${MODE_LABELS[mode]} pins yet.`}
          </Text>
        ) : (
          <>
            <Text style={[styles.breakdownCaption, { color: theme.textSecondary }]}>
              {section === 'duration'
                ? `${modeStats.timedCount} of ${modeStats.pinCount} pins timed · ${summaryFor(section, modeStats)}`
                : `${total} ${total === 1 ? 'pin' : 'pins'} · ${summaryFor(section, modeStats)}`}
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
      <Text style={[styles.title, { color: theme.textSecondary }]}>Analytics</Text>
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
                {(['standard', 'single'] as const).map((m) => (
                  <Text key={m} style={[styles.sectionSummary, { color: theme.textSecondary }]}>
                    <Text style={styles.sectionSummaryMode}>{MODE_LABELS[m]}: </Text>
                    {summaryFor(id, stats[m])}
                  </Text>
                ))}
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
    marginHorizontal: 16,
    gap: 10,
  },
  title: {
    ...typeScale.overline,
    marginLeft: 6,
    marginBottom: 2,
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
  sectionSummaryMode: {
    fontWeight: '600',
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
  bar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
  rowPercentage: {
    ...typeScale.footnote,
    fontWeight: '600',
    width: 40,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
