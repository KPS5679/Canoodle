import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { ArrowRight, ChevronLeft, Check, ShieldCheck, HeartPulse, ChartColumn, Lock, CalendarHeart, UserRound, type LucideIcon } from 'lucide-react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getLocales } from 'expo-localization';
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
import { fetchProfileDetails, profileDetailsQueryKey, saveProfileDetails } from '@/lib/profile-details';
import ProfileDetailsForm, { validateProfileForm, type ProfileFormValues } from '@/components/ProfileDetailsForm';
import { COUNTRIES } from '@/constants/profile-options';
import type { PrivacyMode } from '@/types';

type Step = 'profile' | 'privacy' | 'health';

const STEP_HEADERS: Record<Step, { Icon: LucideIcon; title: string; subtitle: string }> = {
  profile: {
    Icon: UserRound,
    title: 'Create Your Profile',
    subtitle: 'A few details to set up your account. Only your relationship status can appear on your profile.',
  },
  privacy: {
    Icon: ShieldCheck,
    title: 'Choose Your Privacy',
    subtitle: 'Decide who can see your pins, insights and rankings. You can change this any time in Settings.',
  },
  health: {
    Icon: HeartPulse,
    title: 'Connect Apple Health',
    subtitle: 'See how every session moves you. Optional, and you can turn it off any time in Settings.',
  },
};

/** The phone's region, if it's one we list - a sensible starting country. */
function deviceCountry(): string | null {
  const region = getLocales()[0]?.regionCode ?? null;
  return COUNTRIES.some((c) => c.code === region) ? region : null;
}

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
 * First-run setup, straight after creating an account: profile details
 * (date of birth, country, relationship status...), a privacy mode, then
 * (on iPhone builds) Apple Health. All can be changed later in Settings.
 * Accounts that finished the older onboarding only get the profile step.
 * See lib/onboarding.ts and the root layout for when it's shown.
 */
export default function OnboardingScreen() {
  const { currentUser, updateProfile, setAppleHealthEnabled } = useApp();
  // The auth user's id, not currentUser's: it's there even while the
  // profile is still loading, and it's what the root layout checks.
  const { supabaseUser, refetchUser } = useAuth();
  const completeOnboarding = useOnboarding((s) => s.complete);
  const onboardingDone = useOnboarding((s) => (supabaseUser ? s.status[supabaseUser.id] : undefined));
  const queryClient = useQueryClient();
  // Same query as the root layout, so it's already loaded by now.
  const detailsQuery = useQuery({
    queryKey: profileDetailsQueryKey(supabaseUser?.id),
    queryFn: () => fetchProfileDetails(supabaseUser!.id),
    enabled: !!supabaseUser,
  });
  // Fixed for the whole flow once worked out, so saving the profile step
  // doesn't make it vanish from under the user.
  const [steps] = useState<Step[]>(() => {
    const needsProfile = detailsQuery.data === null;
    const rest: Step[] = onboardingDone ? [] : isAppleHealthSupported() ? ['privacy', 'health'] : ['privacy'];
    return needsProfile || rest.length === 0 ? ['profile', ...rest] : rest;
  });
  const [stepIndex, setStepIndex] = useState(0);
  const [profileDetails, setProfileDetails] = useState<Omit<ProfileFormValues, 'username'>>(() => ({
    birthDate: detailsQuery.data?.birthDate ?? null,
    country: detailsQuery.data?.country ?? deviceCountry(),
    gender: detailsQuery.data?.gender ?? null,
    relationshipStatus: detailsQuery.data?.relationshipStatus ?? null,
    showRelationshipStatus: detailsQuery.data?.showRelationshipStatus ?? true,
  }));
  // Null until edited, like the privacy mode below: right after sign-up the
  // profile (and its username) can arrive after this mounts.
  const [chosenUsername, setChosenUsername] = useState<string | null>(null);
  const profileValues: ProfileFormValues = { ...profileDetails, username: chosenUsername ?? currentUser?.username ?? '' };
  const setProfileValues = ({ username, ...details }: ProfileFormValues) => {
    setProfileDetails(details);
    if (username !== profileValues.username) setChosenUsername(username ?? '');
  };
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  // Null until the user picks one, so an existing account's current mode
  // shows as selected even if their profile arrives after this mounts.
  const [chosenPrivacyMode, setPrivacyMode] = useState<PrivacyMode | null>(null);
  const privacyMode = chosenPrivacyMode ?? currentUser?.privacyMode ?? 'public';
  const [isConnecting, setIsConnecting] = useState(false);
  const step = steps[stepIndex];
  const isLastStep = stepIndex === steps.length - 1;
  const header = STEP_HEADERS[step];

  const finish = async () => {
    if (supabaseUser) await completeOnboarding(supabaseUser.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace('/');
  };

  const goNext = async () => {
    if (isLastStep) {
      await finish();
    } else {
      setStepIndex(stepIndex + 1);
    }
  };

  const continueFromProfile = async () => {
    const problem = validateProfileForm(profileValues);
    if (problem) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Almost there', problem);
      return;
    }
    if (!supabaseUser) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsSavingProfile(true);
    try {
      const details = {
        birthDate: profileValues.birthDate!,
        country: profileValues.country!,
        gender: profileValues.gender,
        relationshipStatus: profileValues.relationshipStatus,
        showRelationshipStatus: profileValues.showRelationshipStatus,
      };
      await saveProfileDetails(supabaseUser.id, details);
      queryClient.setQueryData(profileDetailsQueryKey(supabaseUser.id), details);
      const username = profileValues.username?.trim();
      if (username && username !== currentUser?.username) updateProfile({ username });
      // The public relationship status was set by a database trigger.
      void refetchUser();
      await goNext();
    } catch (error) {
      console.error('Failed to save profile details:', error);
      const message = (error as { message?: string }).message ?? '';
      Alert.alert(
        "Couldn't save your profile",
        message.startsWith('under_18') ? 'Canoodle is only for adults 18 and over.' : 'Please check your connection and try again.',
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const continueFromPrivacy = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (privacyMode !== currentUser?.privacyMode) updateProfile({ privacyMode });
    await goNext();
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

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <FadeInView key={step} style={styles.header}>
            <LinearGradient
              colors={['#F25C8B', '#E0356E', '#C21E57']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconCircle}
            >
              <header.Icon color="#FFFFFF" size={36} strokeWidth={2.2} />
            </LinearGradient>
            <Text style={styles.title}>{header.title}</Text>
            <Text style={styles.subtitle}>{header.subtitle}</Text>
          </FadeInView>

          {step === 'profile' ? (
            <FadeInView key="profile-form" delay={80}>
              <ProfileDetailsForm values={profileValues} onChange={setProfileValues} />
            </FadeInView>
          ) : step === 'privacy' ? (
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
            onPress={step === 'profile' ? continueFromProfile : step === 'privacy' ? continueFromPrivacy : connectHealth}
            // Every step saves to the profile, which can still be loading
            // right after sign-up.
            disabled={isConnecting || isSavingProfile || !currentUser}
            testID="onboarding-continue"
          >
            {isConnecting || isSavingProfile || !currentUser ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.primaryButtonText}>
                  {step === 'health' ? 'Connect Apple Health' : isLastStep ? 'Get Started' : 'Continue'}
                </Text>
                {step !== 'health' && <ArrowRight color="#FFFFFF" size={20} />}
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
