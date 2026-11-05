import React, { useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Text, ScrollView, Alert, ActivityIndicator, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { captureRef } from 'react-native-view-shot';
import { Share2, Send } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import BackHeader from '@/components/BackHeader';
import PressableScale from '@/components/motion/PressableScale';
import SegmentedControl from '@/components/SegmentedControl';
import StatsCard, { type StatsSide } from '@/components/StatsCard';
import CardThemePicker from '@/components/CardThemePicker';
import { useCardTheme } from '@/lib/card-theme';
import { elevation, type } from '@/constants/design';

type Scope = 'year' | 'all';

/**
 * Your Card (Personal > Customise, and the Analytics share icon): pick the
 * card colour and share the card, with an App Store QR code, to Stories.
 * Tap the card to flip between Together and Solo; Share sends whichever
 * side is showing.
 */
export default function ShareStatsScreen() {
  const { theme, currentUser, myPins } = useApp();
  const [scope, setScope] = useState<Scope>('all');
  const [side, setSide] = useState<StatsSide>('together');
  const [isSharing, setIsSharing] = useState(false);
  const [cardTheme, setCardTheme] = useCardTheme(currentUser?.id);
  const togetherRef = useRef<View>(null);
  const soloRef = useRef<View>(null);
  const year = new Date().getFullYear();

  const pins = useMemo(() => {
    const since = scope === 'year' ? new Date(year, 0, 1).getTime() : 0;
    return myPins.filter((pin) => pin.timestamp >= since);
  }, [myPins, scope, year]);
  const sidePins = pins.filter((pin) => pin.isSinglePlayer === (side === 'solo')).length;

  const share = async () => {
    setIsSharing(true);
    try {
      const uri = await captureRef(side === 'together' ? togetherRef : soloRef, { format: 'png', quality: 1, result: 'tmpfile' });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await Share.share({ url: uri });
    } catch (err) {
      console.error('Failed to share stats card:', err);
      Alert.alert("Couldn't share", 'Please try again.');
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <BackHeader theme={theme} onBack={() => router.back()} title="Your Card" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SegmentedControl<Scope>
          segments={[
            { value: 'all', label: 'All Time' },
            { value: 'year', label: String(year) },
          ]}
          value={scope}
          onChange={setScope}
        />

        <StatsCard
          pins={pins}
          username={currentUser?.username ?? ''}
          scopeLabel={scope === 'year' ? String(year) : 'All time'}
          theme={cardTheme}
          showFooter
          faceRefs={{ together: togetherRef, solo: soloRef }}
          onSideChange={setSide}
          style={styles.cardShadow}
        />

        <CardThemePicker
          selectedId={cardTheme.id}
          onSelect={setCardTheme}
          textColor={theme.text}
          mutedColor={theme.textSecondary}
        />

        <Text style={[styles.note, { color: theme.textSecondary }]}>
          Tap the card to flip between Together and Solo. Only these totals are shared - never your pins, positions or partners.
        </Text>
      </ScrollView>

      <View style={styles.bottom}>
        <PressableScale
          activeScale={0.97}
          style={[styles.button, styles.secondaryButton, { backgroundColor: theme.cardBg }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push(`/create-post?attach=card&side=${side}`);
          }}
          disabled={sidePins === 0}
          testID="post-card-to-feed"
        >
          <Send color={theme.primary} size={18} strokeWidth={2.4} />
          <Text style={[styles.buttonText, { color: theme.primary }]}>Post to Feed</Text>
        </PressableScale>
        <PressableScale
          activeScale={0.97}
          style={[styles.button, { backgroundColor: theme.primary }]}
          onPress={share}
          disabled={isSharing || sidePins === 0}
          testID="share-stats-button"
        >
          {isSharing ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Share2 color="#FFFFFF" size={18} strokeWidth={2.4} />
              <Text style={styles.buttonText}>{sidePins === 0 ? 'Nothing yet' : 'Share'}</Text>
            </>
          )}
        </PressableScale>
      </View>
    </SafeAreaView>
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
    ...elevation.raised,
  },
  note: {
    ...type.footnote,
    fontWeight: '400',
    textAlign: 'center',
  },
  bottom: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  secondaryButton: {
    ...elevation.card,
  },
  button: {
    flex: 1,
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
