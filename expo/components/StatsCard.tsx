import React, { useMemo, useState } from 'react';
import { View, StyleSheet, Text, Animated, Pressable, type ViewStyle, type StyleProp } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useQueries } from '@tanstack/react-query';
import QRCode from 'react-native-qrcode-svg';
import { RefreshCw } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { radius, type } from '@/constants/design';
import { DEFAULT_CARD_THEME, findCardTheme, type CardFace, type CardTheme } from '@/constants/card-themes';
import { getSessionStats, isAppleHealthSupported, isHealthPreview } from '@/lib/apple-health';
import { APP_STORE_URL } from '@/lib/partner-invites';
import { getShareStats, type ShareStats } from '@/lib/share-stats';
import type { Pin } from '@/types';

export type StatsSide = 'together' | 'solo';

const SIDE_LABELS: Record<StatsSide, string> = { together: 'Together', solo: 'Solo' };

/**
 * The stats card on the Personal tab and the share screen: Together on the
 * front, Solo on the back, in the user's card theme (constants/card-themes.ts).
 * Tapping flips it with a 3D turn.
 * Only aggregates - never positions, partners or descriptions - so either
 * side is safe to post. Calories come from Apple Health on the phone and
 * only leave it if the user shares the card. `faceRefs` lets the share
 * screen capture the side that's showing; `showFooter` adds the App Store QR code for sharing.
 */
export default function StatsCard({
  pins,
  username,
  scopeLabel,
  theme = DEFAULT_CARD_THEME,
  showFooter = false,
  faceRefs,
  onSideChange,
  style,
}: {
  pins: Pin[];
  username: string;
  scopeLabel: string;
  theme?: CardTheme;
  showFooter?: boolean;
  faceRefs?: Record<StatsSide, React.RefObject<View | null>>;
  onSideChange?: (side: StatsSide) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [side, setSide] = useState<StatsSide>('together');
  const [flip] = useState(() => new Animated.Value(0));

  const togetherPins = useMemo(() => pins.filter((pin) => !pin.isSinglePlayer), [pins]);
  const stats = useMemo(() => ({
    together: getShareStats(togetherPins),
    solo: getShareStats(pins.filter((pin) => pin.isSinglePlayer)),
  }), [pins, togetherPins]);

  const calories = useTogetherCalories(togetherPins);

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
      accessibilityLabel={`${SIDE_LABELS[side]} stats card. Double tap to show ${side === 'together' ? 'solo' : 'together'} stats.`}
      testID="stats-card"
    >
      <Animated.View style={[styles.face, { transform: [{ perspective: 1200 }, { rotateY: frontRotate }, { scale }] }]}>
        <Face side="together" face={theme.together} stats={stats.together} calories={calories} username={username} scopeLabel={scopeLabel} showFooter={showFooter} faceRef={faceRefs?.together} />
      </Animated.View>
      <Animated.View style={[styles.face, styles.back, { transform: [{ perspective: 1200 }, { rotateY: backRotate }, { scale }] }]}>
        <Face side="solo" face={theme.solo} stats={stats.solo} username={username} scopeLabel={scopeLabel} showFooter={showFooter} faceRef={faceRefs?.solo} />
      </Animated.View>
    </Pressable>
  );
}

/**
 * Total active calories from Apple Health across these (Together) pins, read
 * on the phone with the same cache as each pin's Session Stats. Null when
 * Health is off or has no data.
 */
export function useTogetherCalories(togetherPins: Pin[]): number | null {
  const { appleHealthEnabled } = useApp();
  const healthOn = isHealthPreview || (isAppleHealthSupported() && appleHealthEnabled);
  const queries = useQueries({
    queries: togetherPins.map((pin) => ({
      queryKey: ['sessionStats', pin.id],
      queryFn: () => getSessionStats(pin),
      enabled: healthOn,
      staleTime: 5 * 60_000,
    })),
  });
  const values = queries
    .map((query) => query.data?.activeCalories)
    .filter((kcal): kcal is number => typeof kcal === 'number');
  return healthOn && values.length > 0 ? Math.round(values.reduce((sum, kcal) => sum + kcal, 0)) : null;
}

/** What a stats card post saves, so the feed can draw the card itself. */
export interface CardSnapshot {
  side: StatsSide;
  themeId: string;
  scopeLabel: string;
  username: string;
  stats: ShareStats;
  calories: number | null;
}

/** One side of the card, fixed - for card posts in the feed and the composer. */
export function StatsCardFace({ snapshot }: { snapshot: CardSnapshot }) {
  const theme = findCardTheme(snapshot.themeId);
  return (
    <Face
      side={snapshot.side}
      face={theme[snapshot.side]}
      stats={snapshot.stats}
      calories={snapshot.side === 'together' ? snapshot.calories : null}
      username={snapshot.username}
      scopeLabel={snapshot.scopeLabel}
      showFooter={false}
      flipHint={false}
    />
  );
}

function Face({
  side,
  face,
  stats,
  calories = null,
  username,
  scopeLabel,
  showFooter,
  flipHint = !showFooter,
  faceRef,
}: {
  side: StatsSide;
  face: CardFace;
  stats: ShareStats;
  calories?: number | null;
  username: string;
  scopeLabel: string;
  showFooter: boolean;
  flipHint?: boolean;
  faceRef?: React.RefObject<View | null>;
}) {
  const label = SIDE_LABELS[side];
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
      <LinearGradient colors={face.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        <View style={styles.topRow}>
          <Text style={[styles.wordmark, { color: face.accent }]}>Canoodle · {label}</Text>
          {flipHint && (
            <View style={[styles.flipHint, { backgroundColor: face.tile }]}>
              <RefreshCw color={face.accent} size={12} strokeWidth={2.6} />
              <Text style={[styles.flipHintText, { color: face.accent }]}>{side === 'together' ? 'Solo' : 'Together'}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.heading, { color: face.ink }]} numberOfLines={1}>{username}</Text>
        <Text style={[styles.scope, { color: face.muted }]}>{scopeLabel}</Text>

        <View style={styles.grid}>
          {tiles.map((tile) => (
            <View key={tile.label} style={[styles.tile, { backgroundColor: face.tile }]}>
              <Text style={[styles.tileValue, { color: face.accent }]}>{tile.value}</Text>
              <Text style={[styles.tileLabel, { color: face.muted }]}>{tile.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.facts}>
          {facts.map((fact) => (
            <View key={fact.label} style={styles.fact}>
              <Text style={[styles.factLabel, { color: face.muted }]}>{fact.label}</Text>
              <Text style={[styles.factValue, { color: face.ink }]} numberOfLines={1}>{fact.value ?? '–'}</Text>
            </View>
          ))}
        </View>

        {showFooter && (
          <View style={styles.footer}>
            <View style={styles.qr}>
              <QRCode value={APP_STORE_URL} size={64} color={face.accent} backgroundColor="#FFFFFF" />
            </View>
            <View style={styles.footerText}>
              <Text style={[styles.footerTitle, { color: face.ink }]}>Map your story</Text>
              <Text style={[styles.footerSubtitle, { color: face.muted }]}>Canoodle on the App Store</Text>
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
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  flipHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  flipHintText: {
    ...type.caption,
  },
  heading: {
    ...type.title1,
  },
  scope: {
    ...type.subhead,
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
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  tileValue: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  tileLabel: {
    ...type.footnote,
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
  },
  factValue: {
    ...type.headline,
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
  },
  footerSubtitle: {
    ...type.footnote,
  },
});
