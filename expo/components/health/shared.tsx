import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import PressableScale from '@/components/motion/PressableScale';
import { pinkTheme } from '@/constants/colors';
import { type, radius, elevation } from '@/constants/design';

/** Card and label styles shared by the Health & Activity cards - the same
 * white, softly shadowed card and overline label as Settings. */
export const healthStyles = StyleSheet.create({
  sectionLabel: {
    ...type.overline,
    color: pinkTheme.textSecondary,
    marginTop: 22,
    marginBottom: 8,
    marginLeft: 6,
  },
  card: {
    backgroundColor: pinkTheme.cardBg,
    borderRadius: radius.xl,
    padding: 16,
    ...elevation.card,
  },
  footnote: {
    ...type.footnote,
    fontWeight: '400',
    color: pinkTheme.textSecondary,
  },
});

/** "TOTAL / 12 times / Oct 18–24, 2026" above a chart, with the period
 * arrows on the right - Apple Health's chart header. */
export function ChartHeader({
  overline,
  value,
  unit,
  subtitle,
  onPrevious,
  onNext,
  nextDisabled,
}: {
  overline: string;
  value: string;
  unit: string;
  subtitle: string;
  onPrevious?: () => void;
  onNext?: () => void;
  nextDisabled?: boolean;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <Text style={styles.overline} numberOfLines={1}>{overline}</Text>
        <Text style={styles.value} numberOfLines={1}>
          {value}
          <Text style={styles.unit}> {unit}</Text>
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
      </View>
      {onPrevious && onNext ? (
        <View style={styles.arrows}>
          <PressableScale activeScale={0.9} style={styles.arrow} onPress={onPrevious} accessibilityRole="button" accessibilityLabel="Previous period">
            <ChevronLeft color={pinkTheme.text} size={18} strokeWidth={2.4} />
          </PressableScale>
          <PressableScale
            activeScale={0.9}
            style={[styles.arrow, nextDisabled && styles.arrowDisabled]}
            onPress={onNext}
            disabled={nextDisabled}
            accessibilityRole="button"
            accessibilityLabel="Next period"
            accessibilityState={{ disabled: nextDisabled }}
          >
            <ChevronRight color={pinkTheme.text} size={18} strokeWidth={2.4} />
          </PressableScale>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 16,
    marginBottom: 14,
  },
  headerText: {
    flex: 1,
  },
  overline: {
    ...type.overline,
    color: pinkTheme.textTertiary,
  },
  value: {
    ...type.title1,
    color: pinkTheme.text,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  unit: {
    ...type.headline,
    color: pinkTheme.textSecondary,
  },
  subtitle: {
    ...type.footnote,
    color: pinkTheme.textSecondary,
  },
  arrows: {
    flexDirection: 'row',
    gap: 8,
  },
  arrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: pinkTheme.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowDisabled: {
    opacity: 0.35,
  },
});
