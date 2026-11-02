import React, { useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Text, ScrollView, Alert, ActivityIndicator, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { captureRef } from 'react-native-view-shot';
import QRCode from 'react-native-qrcode-svg';
import { Share2 } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import BackHeader from '@/components/BackHeader';
import PressableScale from '@/components/motion/PressableScale';
import SegmentedControl from '@/components/SegmentedControl';
import { elevation, radius, type } from '@/constants/design';
import { APP_STORE_URL } from '@/lib/partner-invites';
import { getShareStats } from '@/lib/share-stats';

type Scope = 'year' | 'all';

/**
 * Analytics > Share: a non-explicit stats card (counts, cities, top-rated
 * city - never positions, partners or descriptions) to post to Stories,
 * with a QR code to the App Store. Secret Diary users can still make one;
 * it only ever shows what they choose to share.
 */
export default function ShareStatsScreen() {
  const { theme, currentUser, myPins } = useApp();
  const [scope, setScope] = useState<Scope>('year');
  const [isSharing, setIsSharing] = useState(false);
  const cardRef = useRef<View>(null);
  const year = new Date().getFullYear();

  const stats = useMemo(() => {
    const since = scope === 'year' ? new Date(year, 0, 1).getTime() : 0;
    return getShareStats(myPins.filter((pin) => pin.timestamp >= since));
  }, [myPins, scope, year]);

  const share = async () => {
    setIsSharing(true);
    try {
      const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile' });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await Share.share({ url: uri });
    } catch (err) {
      console.error('Failed to share stats card:', err);
      Alert.alert("Couldn't share", 'Please try again.');
    } finally {
      setIsSharing(false);
    }
  };

  const tiles = [
    { value: String(stats.pins), label: stats.pins === 1 ? 'pin' : 'pins' },
    { value: String(stats.cities), label: stats.cities === 1 ? 'city' : 'cities' },
    { value: String(stats.places), label: stats.places === 1 ? 'place' : 'places' },
    { value: stats.averageRating ? `${stats.averageRating.toFixed(1)}★` : '–', label: 'avg rating' },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <BackHeader theme={theme} onBack={() => router.back()} title="Share Your Stats" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SegmentedControl<Scope>
          segments={[
            { value: 'year', label: String(year) },
            { value: 'all', label: 'All Time' },
          ]}
          value={scope}
          onChange={setScope}
        />

        <View ref={cardRef} collapsable={false} style={styles.cardShadow}>
          <LinearGradient
            colors={['#FF8AB4', '#E0356E', '#B8235A']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.card}
          >
            <Text style={styles.wordmark}>Canoodle</Text>
            <Text style={styles.heading}>
              {currentUser?.username ? `${currentUser.username}'s ` : 'My '}
              {scope === 'year' ? year : 'story'}
            </Text>

            <View style={styles.grid}>
              {tiles.map((tile) => (
                <View key={tile.label} style={styles.tile}>
                  <Text style={styles.tileValue}>{tile.value}</Text>
                  <Text style={styles.tileLabel}>{tile.label}</Text>
                </View>
              ))}
            </View>

            <View style={styles.facts}>
              {stats.topCity && <Fact label="Top-rated city" value={stats.topCity} />}
              {stats.busiestWeekday && <Fact label="Favourite day" value={stats.busiestWeekday} />}
              {stats.favouriteTimeOfDay && <Fact label="Favourite time" value={stats.favouriteTimeOfDay} />}
            </View>

            <View style={styles.footer}>
              <View style={styles.qr}>
                <QRCode value={APP_STORE_URL} size={64} color="#B8235A" backgroundColor="#FFFFFF" />
              </View>
              <View style={styles.footerText}>
                <Text style={styles.footerTitle}>Map your story</Text>
                <Text style={styles.footerSubtitle}>Canoodle on the App Store</Text>
              </View>
            </View>
          </LinearGradient>
        </View>

        <Text style={[styles.note, { color: theme.textSecondary }]}>
          Only these totals are shared - never your pins, positions or partners.
        </Text>
      </ScrollView>

      <View style={styles.bottom}>
        <PressableScale
          activeScale={0.97}
          style={[styles.button, { backgroundColor: theme.primary }]}
          onPress={share}
          disabled={isSharing || stats.pins === 0}
          testID="share-stats-button"
        >
          {isSharing ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Share2 color="#FFFFFF" size={18} strokeWidth={2.4} />
              <Text style={styles.buttonText}>{stats.pins === 0 ? 'No pins yet' : 'Share'}</Text>
            </>
          )}
        </PressableScale>
      </View>
    </SafeAreaView>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 16,
  },
  cardShadow: {
    borderRadius: radius.xl,
    ...elevation.raised,
  },
  card: {
    borderRadius: radius.xl,
    padding: 24,
    gap: 18,
    overflow: 'hidden',
  },
  wordmark: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
    opacity: 0.9,
  },
  heading: {
    ...type.title1,
    color: '#FFFFFF',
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
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  tileValue: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  tileLabel: {
    ...type.footnote,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  facts: {
    gap: 8,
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
  note: {
    ...type.footnote,
    fontWeight: '400',
    textAlign: 'center',
  },
  bottom: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 56,
    borderRadius: 14,
    ...elevation.accent,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
});
