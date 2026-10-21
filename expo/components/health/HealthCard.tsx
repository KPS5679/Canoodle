import React, { useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { HeartPulse, Activity, Flame, Zap, Pizza, Footprints, FlaskConical } from 'lucide-react-native';
import SegmentedControl from '@/components/SegmentedControl';
import PressableScale from '@/components/motion/PressableScale';
import BarChart from '@/components/health/BarChart';
import { ChartHeader, healthStyles } from '@/components/health/shared';
import { pastel, pinkTheme, type PastelName } from '@/constants/colors';
import { type, radius, elevation } from '@/constants/design';
import { calorieEquivalents, type Bucket, type HealthSummary, type Period } from '@/lib/activity-stats';

export type HealthState = 'on' | 'preview' | 'off' | 'unsupported';
type Metric = 'calories' | 'heartRate';

type HealthCardProps = {
  state: HealthState;
  isLoading: boolean;
  summary: HealthSummary;
  sessionCount: number;
  period: Period;
  buckets: Bucket[];
  calories: number[];
  heartRate: ({ low: number; high: number } | null)[];
  animationKey: string;
};

function Tile({ tone, Icon, value, unit, label }: { tone: PastelName; Icon: typeof HeartPulse; value: string; unit: string; label: string }) {
  return (
    <View style={[styles.tile, { backgroundColor: pastel[tone].bg }]}>
      <Icon color={pastel[tone].fg} size={18} strokeWidth={2.3} />
      <Text style={[styles.tileValue, { color: pastel[tone].fg }]} numberOfLines={1}>
        {value}
        {value !== '—' ? <Text style={styles.tileUnit}> {unit}</Text> : null}
      </Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

/**
 * Heart rate and calories from Apple Health across the selected period:
 * four summary tiles, a calories / heart rate chart sharing the Activity
 * chart's range, and a rough "that's about..." for the calories. When
 * Health isn't connected it explains how, instead.
 */
export default function HealthCard({
  state,
  isLoading,
  summary,
  sessionCount,
  period,
  buckets,
  calories,
  heartRate,
  animationKey,
}: HealthCardProps) {
  const [metric, setMetric] = useState<Metric>('calories');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [selectionKey, setSelectionKey] = useState(animationKey);
  // A new range or period clears the selected bar.
  if (selectionKey !== animationKey) {
    setSelectionKey(animationKey);
    setSelectedIndex(null);
  }

  if (state === 'unsupported' || state === 'off') {
    return (
      <View style={[healthStyles.card, styles.connect]}>
        <View style={[styles.connectIcon, { backgroundColor: pastel.blush.bg }]}>
          <HeartPulse color={pastel.blush.fg} size={24} strokeWidth={2.2} />
        </View>
        <Text style={styles.connectTitle}>{state === 'off' ? 'Connect Apple Health' : 'Apple Health on iPhone'}</Text>
        <Text style={styles.connectBody}>
          {state === 'off'
            ? 'See your heart rate and calories for every session, from your Apple Watch, Oura or other tracker. Read privately on this phone.'
            : 'Heart rate and calories for your sessions come from Apple Health in the iPhone app.'}
        </Text>
        {state === 'off' && (
          <PressableScale
            activeScale={0.96}
            style={styles.connectButton}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/settings');
            }}
            accessibilityRole="button"
          >
            <Text style={styles.connectButtonText}>Turn On in Settings</Text>
          </PressableScale>
        )}
      </View>
    );
  }

  const hasData = summary.sessionsWithData > 0;
  const bpm = (n: number | null) => (n === null ? '—' : String(n));
  const selected = selectedIndex !== null ? buckets[selectedIndex] : null;

  let chartValue: string;
  let chartUnit: string;
  if (metric === 'calories') {
    const total = selectedIndex !== null ? calories[selectedIndex] : summary.totalCalories;
    chartValue = String(total);
    chartUnit = 'kcal';
  } else {
    const ranges = selectedIndex !== null ? [heartRate[selectedIndex]] : heartRate;
    const present = ranges.filter((r): r is { low: number; high: number } => r !== null);
    chartValue = present.length
      ? `${Math.min(...present.map((r) => r.low))}–${Math.max(...present.map((r) => r.high))}`
      : '—';
    chartUnit = 'bpm';
  }

  return (
    <View style={healthStyles.card}>
      {state === 'preview' && (
        <View style={styles.previewBanner}>
          <FlaskConical color={pastel.butter.fg} size={14} strokeWidth={2.3} />
          <Text style={styles.previewText}>{"Sample data — Expo Go can't read Apple Health"}</Text>
        </View>
      )}

      <View style={styles.tiles}>
        <Tile tone="blush" Icon={HeartPulse} value={bpm(summary.avgHeartRate)} unit="bpm" label="Avg heart rate" />
        <Tile tone="lavender" Icon={Activity} value={bpm(summary.peakHeartRate)} unit="bpm" label="Peak heart rate" />
        <Tile tone="peach" Icon={Flame} value={hasData ? String(summary.totalCalories) : '—'} unit="kcal" label="Calories burned" />
        <Tile
          tone="butter"
          Icon={Zap}
          value={summary.avgCaloriesPerSession === null ? '—' : String(summary.avgCaloriesPerSession)}
          unit="kcal"
          label="Per session"
        />
      </View>

      <Text style={[healthStyles.footnote, styles.coverage]}>
        {isLoading
          ? 'Reading Apple Health…'
          : sessionCount === 0
            ? `No sessions · ${period.label}`
            : `Health data for ${summary.sessionsWithData} of ${sessionCount} ${sessionCount === 1 ? 'session' : 'sessions'} · ${period.label}`}
      </Text>

      <View style={styles.divider} />

      <SegmentedControl
        size="compact"
        segments={[
          { value: 'calories', label: 'Calories', Icon: Flame },
          { value: 'heartRate', label: 'Heart Rate', Icon: HeartPulse },
        ]}
        value={metric}
        onChange={(next) => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setMetric(next);
          setSelectedIndex(null);
        }}
      />

      <ChartHeader
        overline={selected ? selected.title : metric === 'calories' ? 'Total' : 'Range'}
        value={chartValue}
        unit={chartUnit}
        subtitle={period.label}
      />

      {isLoading ? (
        <ActivityIndicator color={pinkTheme.primary} style={styles.loading} />
      ) : (
        <BarChart
          values={metric === 'calories' ? calories : heartRate}
          labels={buckets.map((b) => b.axisLabel)}
          color={metric === 'calories' ? pastel.peach.fg : pastel.blush.fg}
          selectedIndex={selectedIndex}
          onSelect={(index) => {
            if (index !== null) Haptics.selectionAsync();
            setSelectedIndex(index);
          }}
          animationKey={`${animationKey}-${metric}`}
          minScale={metric === 'calories' ? 100 : 2}
          emptyText="No Health data"
          accessibilityLabel={`${metric === 'calories' ? 'Calories' : 'Heart rate'}: ${chartValue} ${chartUnit}, ${period.label}`}
        />
      )}

      {metric === 'calories' && hasData && summary.totalCalories > 0 && (
        <View style={styles.equivalents}>
          <Text style={styles.equivalentsTitle}>{"That's about"}</Text>
          <View style={styles.equivalentsRow}>
            {calorieEquivalents(summary.totalCalories).map((item, index) => {
              const Icon = index === 0 ? Pizza : Footprints;
              return (
                <View key={item.label} style={styles.equivalent}>
                  <Icon color={pastel.peach.fg} size={16} strokeWidth={2.2} />
                  <Text style={styles.equivalentText} numberOfLines={2}>
                    <Text style={styles.equivalentValue}>{item.value}</Text> {item.label}
                  </Text>
                </View>
              );
            })}
          </View>
          <Text style={healthStyles.footnote}>Rough estimates, just for fun.</Text>
        </View>
      )}

      {!isLoading && !hasData && sessionCount > 0 && (
        <Text style={[healthStyles.footnote, styles.noData]}>
          Wear your Apple Watch, Oura or other tracker during a session, and make sure Canoodle can read Heart Rate and
          Active Energy in the Health app.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: pastel.butter.bg,
    marginBottom: 12,
  },
  previewText: {
    ...type.caption,
    color: pastel.butter.fg,
  },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    padding: 12,
    borderRadius: radius.lg,
    gap: 6,
  },
  tileValue: {
    ...type.title2,
    fontVariant: ['tabular-nums'],
  },
  tileUnit: {
    ...type.footnote,
    fontWeight: '600',
  },
  tileLabel: {
    ...type.caption,
    fontWeight: '500',
    color: pinkTheme.textSecondary,
    marginTop: -4,
  },
  coverage: {
    marginTop: 12,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: pinkTheme.hairline,
    marginVertical: 16,
  },
  loading: {
    height: 190,
  },
  equivalents: {
    marginTop: 14,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: pastel.peach.bg,
    gap: 8,
  },
  equivalentsTitle: {
    ...type.caption,
    color: pastel.peach.fg,
  },
  equivalentsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  equivalent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: pinkTheme.cardBg,
  },
  equivalentText: {
    ...type.footnote,
    color: pinkTheme.textSecondary,
    flex: 1,
  },
  equivalentValue: {
    ...type.headline,
    color: pinkTheme.text,
  },
  noData: {
    marginTop: 12,
  },
  connect: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
    gap: 8,
  },
  connectIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  connectTitle: {
    ...type.title3,
    color: pinkTheme.text,
    textAlign: 'center',
  },
  connectBody: {
    ...type.subhead,
    fontWeight: '400',
    color: pinkTheme.textSecondary,
    textAlign: 'center',
  },
  connectButton: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: pinkTheme.primary,
    ...elevation.accent,
  },
  connectButtonText: {
    ...type.headline,
    color: '#FFFFFF',
  },
});
