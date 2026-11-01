import React from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Alert, Linking, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { ShieldOff, LogOut, FileText, ScrollText, Mail, Trash2, ChevronRight, HeartPulse, History, UserRound, Heart } from 'lucide-react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import BackHeader from '@/components/BackHeader';
import { pastel } from '@/constants/colors';
import Avatar from '@/components/Avatar';
import PopOnSelect from '@/components/motion/PopOnSelect';
import { type, radius, elevation } from '@/constants/design';
import type { PrivacyMode } from '@/types';
import { PRIVACY_OPTIONS } from '@/constants/privacy';
import { isAppleHealthSupported, requestAppleHealthAccess, backfillSexualActivity } from '@/lib/apple-health';
import { fetchProfileDetails, profileDetailsQueryKey, saveProfileDetails } from '@/lib/profile-details';
import { relationshipStatusLabel } from '@/constants/profile-options';

const PRIVACY_POLICY_URL = 'https://claude.ai/artifact/5NsqYXNSNW7kfQUjYStHuW';
const TERMS_OF_SERVICE_URL = 'https://claude.ai/artifact/2jPwJZPjnKCmJARvhzEWQ8';
const SUPPORT_EMAIL = 'shagg.app.support@gmail.com';

/**
 * Account-level settings, pulled out of the main Profile screen so that
 * screen can stay focused on stats/history (what people actually open it
 * for) while this one holds privacy mode, blocked users, legal/support
 * links, account deletion, and sign out - the stuff you set once and
 * rarely touch, not the stuff you check often.
 */
export default function SettingsScreen() {
  const { theme, currentUser, updateProfile, blockedUsers, unblockUser, myPins, appleHealthEnabled, setAppleHealthEnabled } = useApp();
  const [isBackfilling, setIsBackfilling] = React.useState(false);
  const { signOut, deleteAccount, isDeletingAccount, supabaseUser, refetchUser } = useAuth();
  const queryClient = useQueryClient();
  const detailsQuery = useQuery({
    queryKey: profileDetailsQueryKey(supabaseUser?.id),
    queryFn: () => fetchProfileDetails(supabaseUser!.id),
    enabled: !!supabaseUser,
  });
  const details = detailsQuery.data ?? null;
  const status = relationshipStatusLabel(details?.relationshipStatus);

  const toggleShowRelationshipStatus = async (show: boolean) => {
    if (!details || !supabaseUser) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const key = profileDetailsQueryKey(supabaseUser.id);
    queryClient.setQueryData(key, { ...details, showRelationshipStatus: show });
    try {
      await saveProfileDetails(supabaseUser.id, { ...details, showRelationshipStatus: show });
      void refetchUser();
    } catch (error) {
      console.error('Failed to update relationship status visibility:', error);
      queryClient.setQueryData(key, details);
      Alert.alert("Couldn't update", 'Please check your connection and try again.');
    }
  };

  const setPrivacyMode = (mode: PrivacyMode) => {
    if (mode === currentUser?.privacyMode) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    updateProfile({ privacyMode: mode });
  };

  const handleUnblock = (userId: string, username: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert('Unblock User', `Unblock ${username}? They will be able to see your profile and interact with you again, subject to your privacy settings.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Unblock', onPress: () => unblockUser(userId) },
    ]);
  };

  const handleBackfill = async () => {
    setIsBackfilling(true);
    try {
      const saved = await backfillSexualActivity(myPins);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Added to Apple Health', `${saved} ${saved === 1 ? 'pin was' : 'pins were'} added to Sexual Activity.`);
    } finally {
      setIsBackfilling(false);
    }
  };

  const offerBackfill = () => {
    if (myPins.length === 0) return;
    Alert.alert(
      'Add Existing Pins?',
      `Also add your ${myPins.length} existing ${myPins.length === 1 ? 'pin' : 'pins'} to Apple Health?`,
      [
        { text: 'Not Now', style: 'cancel' },
        { text: 'Add', onPress: handleBackfill },
      ],
    );
  };

  const toggleAppleHealth = async (enabled: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!enabled) {
      await setAppleHealthEnabled(false);
      return;
    }
    try {
      await requestAppleHealthAccess();
    } catch (error) {
      console.error('Apple Health authorization failed:', error);
      Alert.alert('Couldn\'t connect to Apple Health', 'Please try again.');
      return;
    }
    await setAppleHealthEnabled(true);
    offerBackfill();
  };

  const handleContactSupport = async () => {
    try {
      await Linking.openURL(`mailto:${SUPPORT_EMAIL}`);
    } catch {
      // No mail app to handle mailto: (the iOS Simulator, or a phone with
      // Mail deleted) - show the address so it can still be used.
      Alert.alert('Contact Support', `Email us at ${SUPPORT_EMAIL}`);
    }
  };

  const handleDeleteAccount = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Alert.alert(
      'Delete Account',
      'This permanently deletes your profile, pins, posts, messages, and friendships. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Are you absolutely sure?',
              'Your account and its data will be gone immediately and permanently. There is no way to recover it afterward.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete My Account',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await deleteAccount();
                    } catch (error) {
                      // Dismissing the Apple re-authentication sheet just cancels the deletion.
                      const code = (error as { code?: string }).code;
                      if (code === 'ERR_REQUEST_CANCELED' || code === 'ERR_CANCELED') return;
                      console.error('Failed to delete account:', error);
                      Alert.alert('Something went wrong', 'We couldn\'t delete your account. Please try again.');
                    }
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <BackHeader theme={theme} onBack={() => router.back()} title="Settings" />

      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner} showsVerticalScrollIndicator={false}>
        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Privacy</Text>
        <View style={[styles.card, styles.cardPadded, { backgroundColor: theme.cardBg }]}>
          <View style={styles.privacyOptionsRow}>
            {PRIVACY_OPTIONS.map(({ mode, label, icon: Icon }) => {
              const isActive = currentUser?.privacyMode === mode;
              return (
                <TouchableOpacity
                  key={mode}
                  style={[
                    styles.privacyOption,
                    { borderColor: 'transparent', backgroundColor: theme.surfaceMuted },
                    isActive && { borderColor: theme.primary, backgroundColor: theme.secondary },
                  ]}
                  onPress={() => setPrivacyMode(mode)}
                  activeOpacity={0.8}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isActive }}
                >
                  <PopOnSelect selected={isActive}>
                    <Icon color={isActive ? theme.primary : theme.textSecondary} size={22} strokeWidth={2.1} />
                  </PopOnSelect>
                  <Text style={[styles.privacyOptionLabel, { color: isActive ? theme.primary : theme.textSecondary }]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={[styles.privacyDescription, { color: theme.textSecondary }]}>
            {PRIVACY_OPTIONS.find((o) => o.mode === currentUser?.privacyMode)?.description
              ?? PRIVACY_OPTIONS[0].description}
          </Text>
        </View>

        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Profile</Text>
        <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/profile-details' as never)}
            accessibilityRole="button"
            testID="open-profile-details"
          >
            <View style={[styles.rowIcon, { backgroundColor: pastel.peach.bg }]}>
              <UserRound color={pastel.peach.fg} size={16} strokeWidth={2.3} />
            </View>
            <Text style={[styles.rowText, { color: theme.text }]}>Profile Details</Text>
            <ChevronRight color={theme.textTertiary} size={18} />
          </TouchableOpacity>
          {status && (
            <View style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.hairline }]}>
              <View style={[styles.rowIcon, { backgroundColor: pastel.blush.bg }]}>
                <Heart color={pastel.blush.fg} size={16} strokeWidth={2.3} />
              </View>
              <Text style={[styles.rowText, { color: theme.text }]}>Show Relationship Status</Text>
              <Switch
                value={details?.showRelationshipStatus ?? true}
                onValueChange={toggleShowRelationshipStatus}
                trackColor={{ true: theme.primary }}
                accessibilityLabel="Show relationship status on my profile"
              />
            </View>
          )}
        </View>
        <Text style={[styles.cardFootnote, { color: theme.textSecondary }]}>
          {status
            ? `"${status.emoji} ${status.label}" ${details?.showRelationshipStatus ? 'shows' : "doesn't show"} on your profile. Your date of birth, country and gender are only visible to you.`
            : 'Your date of birth, country and gender are only visible to you.'}
        </Text>

        {isAppleHealthSupported() && (
          <>
            <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Apple Health</Text>
            <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
              <View style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: pastel.blush.bg }]}>
                  <HeartPulse color={pastel.blush.fg} size={16} strokeWidth={2.3} />
                </View>
                <Text style={[styles.rowText, { color: theme.text }]}>Sync with Apple Health</Text>
                <Switch
                  value={appleHealthEnabled}
                  onValueChange={toggleAppleHealth}
                  trackColor={{ true: theme.primary }}
                  accessibilityLabel="Sync with Apple Health"
                  testID="apple-health-switch"
                />
              </View>
              {appleHealthEnabled && myPins.length > 0 && (
                <TouchableOpacity
                  style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.hairline }]}
                  onPress={handleBackfill}
                  disabled={isBackfilling}
                  accessibilityRole="button"
                >
                  <View style={[styles.rowIcon, { backgroundColor: pastel.sky.bg }]}>
                    <History color={pastel.sky.fg} size={16} strokeWidth={2.3} />
                  </View>
                  <Text style={[styles.rowText, { color: theme.text }]}>
                    {isBackfilling ? 'Adding…' : 'Add Existing Pins'}
                  </Text>
                  <ChevronRight color={theme.textTertiary} size={18} />
                </TouchableOpacity>
              )}
            </View>
            <Text style={[styles.cardFootnote, { color: theme.textSecondary }]}>
              Saves the date and time of your pins to Sexual Activity in the Health app — never the location, partner or
              details. Anyone who can open Health on this phone will see them. Also shows heart rate and calories from your
              Apple Watch, Whoop, Oura or other tracker on your own pins; those stay on this phone.
            </Text>
          </>
        )}

        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Blocked Users</Text>
        <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
          {blockedUsers.length === 0 ? (
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>You haven&apos;t blocked anyone.</Text>
          ) : (
            blockedUsers.map((blocked, index) => (
              <View
                key={blocked.id}
                style={[styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.hairline }]}
              >
                <Avatar uri={blocked.profileImage} name={blocked.username} size={36} />
                <Text style={[styles.rowText, { color: theme.text }]} numberOfLines={1}>{blocked.username}</Text>
                <TouchableOpacity
                  style={[styles.unblockButton, { backgroundColor: theme.surfaceMuted }]}
                  onPress={() => handleUnblock(blocked.id, blocked.username)}
                >
                  <ShieldOff color={theme.text} size={14} />
                  <Text style={[styles.unblockButtonText, { color: theme.text }]}>Unblock</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Legal & Support</Text>
        <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
          {[
            { label: 'Privacy Policy', Icon: FileText, tone: pastel.sky, onPress: () => Linking.openURL(PRIVACY_POLICY_URL) },
            { label: 'Terms of Service', Icon: ScrollText, tone: pastel.lavender, onPress: () => Linking.openURL(TERMS_OF_SERVICE_URL) },
            { label: 'Contact Support', Icon: Mail, tone: pastel.mint, onPress: handleContactSupport },
          ].map(({ label, Icon, tone, onPress }, index) => (
            <TouchableOpacity
              key={label}
              style={[styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.hairline }]}
              onPress={onPress}
              accessibilityRole="button"
            >
              <View style={[styles.rowIcon, { backgroundColor: tone.bg }]}>
                <Icon color={tone.fg} size={16} strokeWidth={2.3} />
              </View>
              <Text style={[styles.rowText, { color: theme.text }]}>{label}</Text>
              <ChevronRight color={theme.textTertiary} size={18} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={[styles.card, styles.signOutCard, { backgroundColor: theme.cardBg }]}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Sign Out', style: 'destructive', onPress: signOut },
              ]);
            }}
            accessibilityRole="button"
          >
            <View style={[styles.rowIcon, { backgroundColor: pastel.blush.bg }]}>
              <LogOut color={theme.danger} size={16} strokeWidth={2.3} />
            </View>
            <Text style={[styles.rowText, { color: theme.danger }]}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.deleteAccountButton}
          onPress={handleDeleteAccount}
          disabled={isDeletingAccount}
          accessibilityRole="button"
        >
          <Trash2 color={theme.textTertiary} size={15} />
          <Text style={[styles.deleteAccountText, { color: theme.textTertiary }]}>
            {isDeletingAccount ? 'Deleting Account…' : 'Delete Account'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  sectionLabel: {
    ...type.overline,
    marginTop: 22,
    marginBottom: 8,
    marginLeft: 6,
  },
  card: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...elevation.card,
  },
  cardPadded: {
    padding: 14,
  },
  signOutCard: {
    marginTop: 28,
  },
  privacyOptionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  privacyOption: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  privacyOptionLabel: {
    ...type.caption,
    textAlign: 'center',
  },
  privacyDescription: {
    ...type.footnote,
    fontWeight: '400',
    marginTop: 12,
    marginHorizontal: 2,
  },
  cardFootnote: {
    ...type.footnote,
    fontWeight: '400',
    marginTop: 8,
    marginHorizontal: 8,
  },
  emptyText: {
    ...type.subhead,
    fontWeight: '400',
    padding: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    ...type.headline,
    fontWeight: '500',
    flex: 1,
  },
  unblockButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  unblockButtonText: {
    ...type.caption,
  },
  deleteAccountButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
    paddingVertical: 10,
  },
  deleteAccountText: {
    ...type.footnote,
    fontWeight: '600',
  },
});
