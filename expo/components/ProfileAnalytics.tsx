import React, { useMemo, useState } from 'react';
import { View, Text, Image, StyleSheet, LayoutAnimation } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { Pin } from '@/types';
import type { pinkTheme } from '@/constants/colors';
import { pastel, type PastelName } from '@/constants/colors';
import PressableScale from '@/components/motion/PressableScale';
import SegmentedControl from '@/components/SegmentedControl';
import GrowBar from '@/components/motion/GrowBar';
import { AnimatedChevron, SECTIONS, computeStats, summaryFor, type ModeStats, type Section } from '@/components/health/BreakdownsCard';
import { MULTIPLAYER_POSITIONS, SINGLE_PLAYER_POSITIONS } from '@/constants/positions';
import { type as typeScale, radius, elevation } from '@/constants/design';

type Theme = typeof pinkTheme;
type Mode = 'standard' | 'single';

const MODE_LABELS: Record<Mode, string> = { standard: 'Standard', single: 'Single Player' };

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
  rowPercentage: {
    ...typeScale.footnote,
    fontWeight: '600',
    width: 40,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
