import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import GrowBar from '@/components/motion/GrowBar';
import { healthStyles } from '@/components/health/shared';
import { pastel, pinkTheme, type PastelName } from '@/constants/colors';
import { type } from '@/constants/design';
import { TIMES_OF_DAY, type TimeOfDay } from '@/lib/activity-stats';

const TONES: Record<TimeOfDay, PastelName> = {
  morning: 'butter',
  afternoon: 'peach',
  evening: 'blush',
  night: 'lavender',
};

/** When in the day sessions happen, for the selected period - the same
 * bar rows as the Analytics card on the Personal tab. */
export default function TimeOfDayCard({ counts, periodLabel }: { counts: Record<TimeOfDay, number>; periodLabel: string }) {
  const total = TIMES_OF_DAY.reduce((sum, t) => sum + counts[t.id], 0);
  return (
    <View style={healthStyles.card}>
      <Text style={styles.caption}>{total === 0 ? `No sessions · ${periodLabel}` : periodLabel}</Text>
      {TIMES_OF_DAY.map((time, index) => {
        const percentage = total === 0 ? 0 : Math.round((counts[time.id] / total) * 100);
        const tone = pastel[TONES[time.id]];
        return (
          <View key={time.id} style={styles.row}>
            <View style={styles.label}>
              <Text style={styles.labelText}>{time.label}</Text>
              <Text style={styles.hours}>{time.hours}</Text>
            </View>
            <GrowBar percentage={percentage} color={tone.fg} track={tone.bg} index={index} />
            <Text style={styles.count}>{counts[time.id]}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  caption: {
    ...type.footnote,
    color: pinkTheme.textSecondary,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  label: {
    width: 104,
  },
  labelText: {
    ...type.footnote,
    fontWeight: '600',
    color: pinkTheme.text,
  },
  hours: {
    ...type.caption,
    fontWeight: '500',
    color: pinkTheme.textTertiary,
  },
  count: {
    ...type.footnote,
    fontWeight: '600',
    color: pinkTheme.textSecondary,
    width: 28,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
