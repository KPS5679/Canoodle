import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { HeartPulse, Flame } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { pastel } from '@/constants/colors';
import { type, radius } from '@/constants/design';
import { getSessionStats, getStatsWindow } from '@/lib/apple-health';
import type { Pin } from '@/types';

/**
 * Heart rate and active calories from Apple Health for the pin's session
 * (see getSessionStats). Only for your own pins with Apple Health sync on.
 * When Health has nothing for the window (the usual case when no tracker was
 * worn) or the read fails, it says so, so "no data" never looks like "broken".
 */
export default function SessionStats({ pin }: { pin: Pin }) {
  const { theme, currentUser, appleHealthEnabled } = useApp();
  const isOwnPin = !!currentUser && pin.userId === currentUser.id;

  const { data: stats, isPending, isError, error } = useQuery({
    queryKey: ['sessionStats', pin.id],
    queryFn: () => getSessionStats(pin),
    enabled: isOwnPin && appleHealthEnabled,
    // Trackers often sync to Health some time after the fact, so don't
    // hold on to an empty answer for long.
    staleTime: 5 * 60_000,
  });

  if (!isOwnPin || !appleHealthEnabled || isPending) return null;

  if (isError || !stats) {
    const { start, end } = getStatsWindow(pin);
    const time = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const message = isError
      ? `Couldn't read Apple Health: ${error instanceof Error ? error.message : String(error)}`
      : `No heart rate or calories in Apple Health for ${time(start)}–${time(end)}`;
    return (
      <View style={styles.row}>
        <Text style={[styles.note, { color: theme.textSecondary }]}>{message}</Text>
      </View>
    );
  }

  const heartRate =
    stats.avgHeartRate !== null && stats.maxHeartRate !== null
      ? `${stats.avgHeartRate} avg · ${stats.maxHeartRate} peak bpm`
      : stats.avgHeartRate !== null
        ? `${stats.avgHeartRate} avg bpm`
        : null;

  return (
    <View style={styles.row} accessibilityLabel="Session stats from Apple Health">
      {heartRate && (
        <View style={[styles.chip, { backgroundColor: pastel.blush.bg }]}>
          <HeartPulse color={pastel.blush.fg} size={13} />
          <Text style={[styles.chipText, { color: pastel.blush.fg }]}>{heartRate}</Text>
        </View>
      )}
      {stats.activeCalories !== null && (
        <View style={[styles.chip, { backgroundColor: pastel.peach.bg }]}>
          <Flame color={pastel.peach.fg} size={13} />
          <Text style={[styles.chipText, { color: pastel.peach.fg }]}>{stats.activeCalories} kcal</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  chipText: {
    ...type.caption,
  },
  note: {
    ...type.caption,
    fontWeight: '400',
  },
});
