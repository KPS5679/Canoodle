import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { ArrowRight, ChevronLeft, Check, ShieldCheck, HeartPulse, ChartColumn, Lock, CalendarHeart, type LucideIcon } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import PastelBackdrop from '@/components/PastelBackdrop';
import PressableScale from '@/components/motion/PressableScale';
import PopOnSelect from '@/components/motion/PopOnSelect';
import FadeInView from '@/components/motion/FadeInView';
import { pastel, pinkTheme, type PastelName } from '@/constants/colors';
import { type, radius, elevation } from '@/constants/design';
import { PRIVACY_OPTIONS } from '@/constants/privacy';
import { isAppleHealthSupported, requestAppleHealthAccess } from '@/lib/apple-health';
import { useOnboarding } from '@/lib/onboarding';
import type { PrivacyMode } from '@/types';

type Step = 'privacy' | 'health';

const PRIVACY_TONES: Record<PrivacyMode, PastelName> = {
  public: 'sky',
  friends: 'mint',
  secret: 'lavender',
};

const HEALTH_FEATURES: { Icon: LucideIcon; tone: PastelName; title: string; detail: string }[] = [
  { Icon: HeartPulse, tone: 'blush', title: 'Heart rate & calories', detail: 'For every session, from Apple Watch, Oura, Whoop and more' },
  { Icon: ChartColumn, tone: 'lavender', title: 'Charts & weekly goals', detail: 'See it all in the Analytics tab' },
  { Icon: CalendarHeart, tone: 'peach', title: 'Logged to Sexual Activity', detail: 'Only the date and time of your pins' },
  { Icon: Lock, tone: 'mint', title: 'Private to this phone', detail: 'Health data is read on your phone and never uploaded' },
];

/**
 * First-run setup, straight after creating an account: choose a privacy
 * mode, then (on iPhone builds) connect Apple Health. Both can be changed
 * later in Settings. See lib/onboarding.ts for when it's shown.
 */
export default function OnboardingScreen() {
  const { currentUser, updateProfile, setAppleHealthEnabled } = useApp();
  // The auth user's id, not currentUser's: it's there even while the
  // profile is still loading, and it's what the root layout checks.
  const { supabaseUser } = useAuth();
  const completeOnboarding = useOnboarding((s) => s.complete);
  const steps: Step[] = isAppleHealthSupported() ? ['privacy', 'health'] : ['privacy'];
  const [stepIndex, setStepIndex] = useState(0);
  // Null until the user picks one, so an existing account's current mode
  // shows as selected even if their profile arrives after this mounts.
  const [chosenPrivacyMode, setPrivacyMode] = useState<PrivacyMode | null>(null);
  const privacyMode = chosenPrivacyMode ?? currentUser?.privacyMode ?? 'public';
  const [isConnecting, setIsConnecting] = useState(false);
  const step = steps[stepIndex];
  const isLastStep = stepIndex === steps.length - 1;

  const finish = async () => {
    if (supabaseUser) await completeOnboarding(supabaseUser.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace('/');
  };

  const continueFromPrivacy = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (privacyMode !== currentUser?.privacyMode) updateProfile({ privacyMode });
    if (isLastStep) {
      await finish();
    } else {
      setStepIndex(stepIndex + 1);
    }
  };

  const connectHealth = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsConnecting(true);
    try {
      await requestAppleHealthAccess();
      await setAppleHealthEnabled(true);
      await finish();
    } catch (error) {
      console.error('Apple Health authorization failed:', error);
      Alert.alert("Couldn't connect to Apple Health", 'You can try again any time in Settings.');
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: pinkTheme.background }]}>
      <PastelBackdrop />
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          {stepIndex > 0 ? (
            <PressableScale
              activeScale={0.9}
              style={styles.backButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setStepIndex(stepIndex - 1);
              }}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <ChevronLeft color={pinkTheme.text} size={22} strokeWidth={2.4} style={styles.backIcon} />
            </PressableScale>
          ) : (
            <View style={styles.backButtonSpacer} />
          )}
          {steps.length > 1 && (
            <View style={styles.dots} accessibilityLabel={`Step ${stepIndex + 1} of ${steps.length}`}>
              {steps.map((s, index) => (
                <View
                  key={s}
                  style={[styles.dot, { backgroundColor: index === stepIndex ? pinkTheme.primary : pinkTheme.border }, index === stepIndex && styles.dotActive]}
                />
              ))}
            </View>
          )}
          <View style={styles.backButtonSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <FadeInView key={step} style={styles.header}>
            <LinearGradient
              colors={['#F25C8B', '#E0356E', '#C21E57']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconCircle}
            >
              {step === 'privacy' ? (
                <ShieldCheck color="#FFFFFF" size={36} strokeWidth={2.2} />
              ) : (
                <HeartPulse color="#FFFFFF" size={36} strokeWidth={2.2} />
              )}
            </LinearGradient>
            <Text style={styles.title}>{step === 'privacy' ? 'Choose Your Privacy' : 'Connect Apple Health'}</Text>
            <Text style={styles.subtitle}>
              {step === 'privacy'
                ? 'Decide who can see your pins, insights and rankings. You can change this any time in Settings.'
                : 'See how every session moves you. Optional, and you can turn it off any time in Settings.'}
            </Text>
          </FadeInView>

          {step === 'privacy' ? (
            <FadeInView key="privacy-options" delay={80} style={styles.options}>
              {PRIVACY_OPTIONS.map(({ mode, label, description, icon: Icon }) => {
                const selected = privacyMode === mode;
                const tone = pastel[PRIVACY_TONES[mode]];
                return (
                  <PressableScale
                    key={mode}
                    activeScale={0.98}
                    style={[styles.option, selected && styles.optionSelected]}
                    onPress={() => {
                      if (selected) return;
                      Haptics.selectionAsync();
                      setPrivacyMode(mode);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${label}. ${description}`}
                  >
                    <View style={[styles.optionIcon, { backgroundColor: tone.bg }]}>
                      <Icon color={tone.fg} size={22} strokeWidth={2.2} />
                    </View>
                    <View style={styles.optionText}>
                      <Text style={styles.optionLabel}>{label}</Text>
                      <Text style={styles.optionDescription}>{description}</Text>
                    </View>
                    <View style={[styles.radio, selected && styles.radioSelected]}>
                      <PopOnSelect selected={selected}>
                        {selected ? <Check color="#FFFFFF" size={14} strokeWidth={3} /> : null}
                      </PopOnSelect>
                    </View>
                  </PressableScale>
                );
              })}
            </FadeInView>
          ) : (
            <FadeInView key="health-features" delay={80} style={styles.featuresCard}>
              {HEALTH_FEATURES.map(({ Icon, tone, title, detail }, index) => (
                <View key={title} style={[styles.feature, index > 0 && styles.featureDivider]}>
                  <View style={[styles.featureIcon, { backgroundColor: pastel[tone].bg }]}>
                    <Icon color={pastel[tone].fg} size={18} strokeWidth={2.3} />
                  </View>
                  <View style={styles.featureText}>
                    <Text style={styles.featureTitle}>{title}</Text>
                    <Text style={styles.featureDetail}>{detail}</Text>
                  </View>
                </View>
              ))}
            </FadeInView>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <PressableScale
            activeScale={0.97}
            style={styles.primaryButton}
            onPress={step === 'privacy' ? continueFromPrivacy : connectHealth}
            // Saving the privacy mode and the Health setting both need the
            // profile, which can still be loading right after sign-up.
            disabled={isConnecting || !currentUser}
            testID="onboarding-continue"
          >
            {isConnecting || !currentUser ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.primaryButtonText}>
                  {step === 'health' ? 'Connect Apple Health' : isLastStep ? 'Get Started' : 'Continue'}
                </Text>
                {step === 'privacy' && <ArrowRight color="#FFFFFF" size={20} />}
              </>
            )}
          </PressableScale>
          {step === 'health' && (
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                void finish();
              }}
              disabled={isConnecting}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryButtonText}>Not Now</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: pinkTheme.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.card,
  },
  backIcon: {
    marginLeft: -2,
  },
  backButtonSpacer: {
    width: 40,
    height: 40,
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 22,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  iconCircle: {
    width: 84,
    height: 84,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    ...elevation.accent,
  },
  title: {
    ...type.largeTitle,
    color: pinkTheme.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: pinkTheme.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  options: {
    gap: 12,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: pinkTheme.cardBg,
    ...elevation.card,
  },
  optionSelected: {
    borderColor: pinkTheme.primary,
  },
  optionIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    gap: 3,
  },
  optionLabel: {
    ...type.headline,
    fontSize: 17,
    color: pinkTheme.text,
  },
  optionDescription: {
    ...type.footnote,
    fontWeight: '400',
    color: pinkTheme.textSecondary,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: pinkTheme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: pinkTheme.primary,
    backgroundColor: pinkTheme.primary,
  },
  featuresCard: {
    borderRadius: radius.xl,
    backgroundColor: pinkTheme.cardBg,
    ...elevation.card,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  featureDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: pinkTheme.hairline,
  },
  featureIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
    gap: 2,
  },
  featureTitle: {
    ...type.headline,
    color: pinkTheme.text,
  },
  featureDetail: {
    ...type.footnote,
    fontWeight: '400',
    color: pinkTheme.textSecondary,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 4,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 14,
    gap: 8,
    backgroundColor: pinkTheme.primary,
    ...elevation.accent,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
  },
  secondaryButtonText: {
    ...type.headline,
    color: pinkTheme.textSecondary,
  },
});
