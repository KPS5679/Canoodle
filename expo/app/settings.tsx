import React from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Alert, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Globe, Users, EyeOff, ShieldOff, LogOut, FileText, ScrollText, Mail, Trash2, ChevronRight } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import BackHeader from '@/components/BackHeader';
import { pastel } from '@/constants/colors';
import Avatar from '@/components/Avatar';
import PopOnSelect from '@/components/motion/PopOnSelect';
import { type, radius, elevation } from '@/constants/design';
import type { PrivacyMode } from '@/types';

const PRIVACY_POLICY_URL = 'https://claude.ai/artifact/5NsqYXNSNW7kfQUjYStHuW';
const TERMS_OF_SERVICE_URL = 'https://claude.ai/artifact/2jPwJZPjnKCmJARvhzEWQ8';
const SUPPORT_EMAIL = 'shagg.app.support@gmail.com';

const PRIVACY_OPTIONS: { mode: PrivacyMode; label: string; description: string; icon: typeof Globe }[] = [
  {
    mode: 'public',
    label: 'Public',
    description: 'Anyone can see your pins, profile insights, and global ranking.',
    icon: Globe,
  },
  {
    mode: 'friends',
    label: 'Friends',
    description: 'Only friends can see your pins and profile insights. You only appear in friends’ rankings, never global.',
    icon: Users,
  },
  {
    mode: 'secret',
    label: 'Secret Diary',
    description: 'Only you can see your pins and profile insights — not even friends. You’re excluded from all rankings.',
    icon: EyeOff,
  },
];

/**
 * Account-level settings, pulled out of the main Profile screen so that
 * screen can stay focused on stats/history (what people actually open it
 * for) while this one holds privacy mode, blocked users, legal/support
 * links, account deletion, and sign out - the stuff you set once and
 * rarely touch, not the stuff you check often.
 */
export default function SettingsScreen() {
  const { theme, currentUser, updateProfile, blockedUsers, unblockUser } = useApp();
  const { signOut, deleteAccount, isDeletingAccount } = useAuth();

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
