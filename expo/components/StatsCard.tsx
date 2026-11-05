import React, { useMemo, useState } from 'react';
import { View, StyleSheet, Text, Animated, Pressable, type ViewStyle, type StyleProp } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useQueries } from '@tanstack/react-query';
import QRCode from 'react-native-qrcode-svg';
import { RefreshCw } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { radius, type } from '@/constants/design';
import { getSessionStats, isAppleHealthSupported, isHealthPreview } from '@/lib/apple-health';
import { APP_STORE_URL } from '@/lib/partner-invites';
import { getShareStats, type ShareStats } from '@/lib/share-stats';
import type { Pin } from '@/types';

export type StatsSide = 'together' | 'solo';

const SIDES: Record<StatsSide, { label: string; colors: readonly [string, string, string]; qr: string }> = {
  together: { label: 'Together', colors: ['#FF8AB4', '#E0356E', '#B8235A'], qr: '#B8235A' },
  solo: { label: 'Solo', colors: ['#B9A2F5', '#7655C9', '#553A9E'], qr: '#553A9E' },
};

/**
 * The stats card on the Personal tab and the share screen: Together (pink)
 * on the front, Solo (purple) on the back. Tapping flips it with a 3D turn.
 * Only aggregates - never positions, partners or descriptions - so either
 * side is safe to post. Calories come from Apple Health on the phone and
 * only leave it if the user shares the card. `faceRefs` lets the share screen capture the side
 * that's showing; `showFooter` adds the App Store QR code for sharing.
 */
export default function StatsCard({
  pins,
  username,
  scopeLabel,
  showFooter = false,
  faceRefs,
  onSideChange,
  style,
}: {
  pins: Pin[];
  username: string;
  scopeLabel: string;
  showFooter?: boolean;
  faceRefs?: Record<StatsSide, React.RefObject<View | null>>;
  onSideChange?: (side: StatsSide) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [side, setSide] = useState<StatsSide>('together');
  const [flip] = useState(() => new Animated.Value(0));

  const { appleHealthEnabled } = useApp();
  const togetherPins = useMemo(() => pins.filter((pin) => !pin.isSinglePlayer), [pins]);
  const stats = useMemo(() => ({
    together: getShareStats(togetherPins),
    solo: getShareStats(pins.filter((pin) => pin.isSinglePlayer)),
  }), [pins, togetherPins]);

  // Active calories from Apple Health, read on the phone (same cache as each
  // pin's Session Stats). Null when Health is off or has no data.
  const healthOn = isHealthPreview || (isAppleHealthSupported() && appleHealthEnabled);
  const calorieQueries = useQueries({
    queries: togetherPins.map((pin) => ({
      queryKey: ['sessionStats', pin.id],
      queryFn: () => getSessionStats(pin),
      enabled: healthOn,
      staleTime: 5 * 60_000,
    })),
  });
  const calorieValues = calorieQueries
    .map((query) => query.data?.activeCalories)
    .filter((kcal): kcal is number => typeof kcal === 'number');
  const calories = healthOn && calorieValues.length > 0
    ? Math.round(calorieValues.reduce((sum, kcal) => sum + kcal, 0))
    : null;

  const toggle = () => {
    const next: StatsSide = side === 'together' ? 'solo' : 'together';
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSide(next);
    onSideChange?.(next);
    Animated.spring(flip, {
      toValue: next === 'solo' ? 1 : 0,
      friction: 8,
      tension: 10,
      useNativeDriver: true,
    }).start();
  };

  const frontRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  // A slight lift at the halfway point makes the turn read as physical.
  const scale = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.94, 1] });

  return (
    <Pressable
      onPress={toggle}
      style={style}
      accessibilityRole="button"
      accessibilityLabel={`${SIDES[side].label} stats card. Double tap to show ${side === 'together' ? 'solo' : 'together'} stats.`}
      testID="stats-card"
    >
      <Animated.View style={[styles.face, { transform: [{ perspective: 1200 }, { rotateY: frontRotate }, { scale }] }]}>
        <Face side="together" stats={stats.together} calories={calories} username={username} scopeLabel={scopeLabel} showFooter={showFooter} faceRef={faceRefs?.together} />
      </Animated.View>
      <Animated.View style={[styles.face, styles.back, { transform: [{ perspective: 1200 }, { rotateY: backRotate }, { scale }] }]}>
        <Face side="solo" stats={stats.solo} username={username} scopeLabel={scopeLabel} showFooter={showFooter} faceRef={faceRefs?.solo} />
      </Animated.View>
    </Pressable>
  );
}

function Face({
  side,
  stats,
  calories = null,
  username,
  scopeLabel,
  showFooter,
  faceRef,
}: {
  side: StatsSide;
  stats: ShareStats;
  calories?: number | null;
  username: string;
  scopeLabel: string;
  showFooter: boolean;
  faceRef?: React.RefObject<View | null>;
}) {
  const { label, colors, qr } = SIDES[side];
  const tiles = [
    { value: String(stats.pins), label: side === 'together' ? (stats.pins === 1 ? 'shag' : 'shags') : (stats.pins === 1 ? 'session' : 'sessions') },
    side === 'together'
      ? { value: calories === null ? '–' : calories.toLocaleString(), label: 'calories burned' }
      : { value: String(stats.places), label: stats.places === 1 ? 'place' : 'places' },
    { value: String(stats.cities), label: stats.cities === 1 ? 'city' : 'cities' },
    { value: stats.averageRating ? `${stats.averageRating.toFixed(1)}★` : '–', label: 'avg rating' },
  ];
  // Always three rows so both sides are the same height.
  const facts = [
    { label: 'Top-rated city', value: stats.topCity },
    { label: 'Favourite day', value: stats.busiestWeekday },
    { label: 'Favourite time', value: stats.favouriteTimeOfDay },
  ];

  return (
    <View ref={faceRef} collapsable={false} style={styles.capture}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        <View style={styles.topRow}>
          <Text style={styles.wordmark}>Canoodle · {label}</Text>
          {!showFooter && (
            <View style={styles.flipHint}>
              <RefreshCw color="rgba(255, 255, 255, 0.9)" size={12} strokeWidth={2.6} />
              <Text style={styles.flipHintText}>{side === 'together' ? 'Solo' : 'Together'}</Text>
            </View>
          )}
        </View>
        <Text style={styles.heading} numberOfLines={1}>{username}</Text>
        <Text style={styles.scope}>{scopeLabel}</Text>

        <View style={styles.grid}>
          {tiles.map((tile) => (
            <View key={tile.label} style={styles.tile}>
              <Text style={styles.tileValue}>{tile.value}</Text>
              <Text style={styles.tileLabel}>{tile.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.facts}>
          {facts.map((fact) => (
            <View key={fact.label} style={styles.fact}>
              <Text style={styles.factLabel}>{fact.label}</Text>
              <Text style={styles.factValue} numberOfLines={1}>{fact.value ?? '–'}</Text>
            </View>
          ))}
        </View>

        {showFooter && (
          <View style={styles.footer}>
            <View style={styles.qr}>
              <QRCode value={APP_STORE_URL} size={64} color={qr} backgroundColor="#FFFFFF" />
            </View>
            <View style={styles.footerText}>
              <Text style={styles.footerTitle}>Map your story</Text>
              <Text style={styles.footerSubtitle}>Canoodle on the App Store</Text>
            </View>
          </View>
        )}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    backfaceVisibility: 'hidden',
  },
  back: {
    ...StyleSheet.absoluteFill,
  },
  capture: {
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  card: {
    padding: 22,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wordmark: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    opacity: 0.9,
  },
  flipHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  flipHintText: {
    ...type.caption,
    color: '#FFFFFF',
  },
  heading: {
    ...type.title1,
    color: '#FFFFFF',
  },
  scope: {
    ...type.subhead,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: -10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  tileValue: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  tileLabel: {
    ...type.footnote,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  facts: {
    gap: 6,
  },
  fact: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  factLabel: {
    ...type.subhead,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  factValue: {
    ...type.headline,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 4,
  },
  qr: {
    padding: 6,
    borderRadius: radius.sm,
    backgroundColor: '#FFFFFF',
  },
  footerText: {
    flex: 1,
    gap: 2,
  },
  footerTitle: {
    ...type.headline,
    color: '#FFFFFF',
  },
  footerSubtitle: {
    ...type.footnote,
    color: 'rgba(255, 255, 255, 0.85)',
  },
});
