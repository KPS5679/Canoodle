import React from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, Image, Alert, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Globe, Users, EyeOff, ShieldOff, LogOut, FileText, ScrollText, Mail, Trash2 } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { semanticColors } from '@/constants/colors';
import BackHeader from '@/components/BackHeader';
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

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Privacy</Text>
          <View style={styles.privacyOptionsRow}>
            {PRIVACY_OPTIONS.map(({ mode, label, icon: Icon }) => {
              const isActive = currentUser?.privacyMode === mode;
              return (
                <TouchableOpacity
                  key={mode}
                  style={[
                    styles.privacyOption,
                    { borderColor: theme.border, backgroundColor: theme.background },
                    isActive && { borderColor: theme.primary, backgroundColor: theme.secondary },
                  ]}
                  onPress={() => setPrivacyMode(mode)}
                  activeOpacity={0.8}
                >
                  <Icon color={isActive ? theme.primary : theme.textSecondary} size={22} />
                  <Text
                    style={[
                      styles.privacyOptionLabel,
                      { color: isActive ? theme.primary : theme.textSecondary },
                    ]}
                  >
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

        <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Blocked Users</Text>
          {blockedUsers.length === 0 ? (
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              You haven't blocked anyone.
            </Text>
          ) : (
            blockedUsers.map((blocked) => (
              <View key={blocked.id} style={[styles.blockedRow, { borderColor: theme.border }]}>
                <View style={styles.blockedLeft}>
                  <View style={[styles.blockedAvatar, { backgroundColor: theme.secondary }]}>
                    {blocked.profileImage ? (
                      <Image source={{ uri: blocked.profileImage }} style={styles.blockedAvatarImage} />
                    ) : (
                      <Text style={[styles.blockedAvatarText, { color: theme.primary }]}>
                        {blocked.username[0]?.toUpperCase() ?? '?'}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.blockedUsername, { color: theme.text }]} numberOfLines={1}>
                    {blocked.username}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.unblockButton, { borderColor: theme.primary }]}
                  onPress={() => handleUnblock(blocked.id, blocked.username)}
                >
                  <ShieldOff color={theme.primary} size={16} />
                  <Text style={[styles.unblockButtonText, { color: theme.primary }]}>Unblock</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Legal & Support</Text>
          <TouchableOpacity
            style={[styles.legalRow, { borderColor: theme.border }]}
            onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}
          >
            <FileText color={theme.textSecondary} size={18} />
            <Text style={[styles.legalRowText, { color: theme.text }]}>Privacy Policy</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.legalRow, { borderColor: theme.border }]}
            onPress={() => Linking.openURL(TERMS_OF_SERVICE_URL)}
          >
            <ScrollText color={theme.textSecondary} size={18} />
            <Text style={[styles.legalRowText, { color: theme.text }]}>Terms of Service</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.legalRow, styles.legalRowLast, { borderColor: theme.border }]}
            onPress={handleContactSupport}
          >
            <Mail color={theme.textSecondary} size={18} />
            <Text style={[styles.legalRowText, { color: theme.text }]}>Contact Support</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.signOutButton}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Sign Out', style: 'destructive', onPress: signOut },
            ]);
          }}
        >
          <LogOut color={theme.danger} size={20} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deleteAccountButton}
          onPress={handleDeleteAccount}
          disabled={isDeletingAccount}
        >
          <Trash2 color={theme.textSecondary} size={16} />
          <Text style={[styles.deleteAccountText, { color: theme.textSecondary }]}>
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
  card: {
    margin: 16,
    marginBottom: 0,
    marginTop: 16,
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 16,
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
    borderRadius: 14,
    borderWidth: 1.5,
  },
  privacyOptionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  privacyDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 14,
  },
  emptyText: {
    fontSize: 14,
  },
  blockedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  blockedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  blockedAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  blockedAvatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  blockedAvatarText: {
    fontSize: 15,
    fontWeight: '700',
  },
  blockedUsername: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  unblockButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  unblockButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  legalRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  legalRowText: {
    fontSize: 14,
    fontWeight: '600',
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 24,
    marginBottom: 12,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: semanticColors.danger,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '700',
    color: semanticColors.danger,
  },
  deleteAccountButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 40,
    paddingVertical: 12,
  },
  deleteAccountText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
