import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Text, TextInput, ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Heart, Send, Ticket } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import BackHeader from '@/components/BackHeader';
import PressableScale from '@/components/motion/PressableScale';
import { pastel } from '@/constants/colors';
import { elevation, radius, type } from '@/constants/design';
import { rateLimitMessage } from '@/lib/errors';
import {
  acceptPartnerInvite,
  createPartnerInvite,
  inviteErrorMessage,
  normalizeInviteCode,
  shareInvite,
  takePendingInviteCode,
} from '@/lib/partner-invites';

/**
 * Friends > Invite Partner, and where canoodle://invite/CODE links land.
 * Send an invite to a partner who isn't on Canoodle yet, or enter the code
 * someone sent you.
 */
export default function InviteScreen() {
  const { code: linkCode } = useLocalSearchParams<{ code?: string }>();
  const { theme, currentUser } = useApp();
  const queryClient = useQueryClient();
  const [code, setCode] = useState(normalizeInviteCode(linkCode ?? ''));
  const [isJoining, setIsJoining] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Arriving here (by link or from the layout) uses up the saved code.
  useEffect(() => {
    void takePendingInviteCode();
  }, []);

  const join = async () => {
    if (code.length !== 8) {
      Alert.alert('Check the code', 'Invite codes are 8 letters and numbers.');
      return;
    }
    setIsJoining(true);
    try {
      const accepted = await acceptPartnerInvite(code);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ['friendRequests', currentUser?.id] });
      queryClient.invalidateQueries({ queryKey: ['shagAuthentications', currentUser?.id] });
      router.replace('/friends');
      Alert.alert(
        `You're connected with ${accepted.fromUsername}`,
        accepted.taggedPin
          ? 'Accept their friend request, then confirm the pin they tagged you on under Tags.'
          : 'Accept their friend request under Requests.',
      );
    } catch (err) {
      console.error('Failed to accept invite:', err);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Couldn't use this code", inviteErrorMessage(err) ?? 'Please check your connection and try again.');
    } finally {
      setIsJoining(false);
    }
  };

  const sendInvite = async () => {
    if (!currentUser) return;
    setIsSending(true);
    try {
      const newCode = await createPartnerInvite(currentUser.id, null);
      await shareInvite(newCode, currentUser.username, false);
    } catch (err) {
      console.error('Failed to create invite:', err);
      Alert.alert("Couldn't create an invite", rateLimitMessage(err) ?? 'Please check your connection and try again.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <BackHeader theme={theme} onBack={() => router.back()} title="Invite Partner" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
            <View style={[styles.icon, { backgroundColor: pastel.blush.bg }]}>
              <Heart color={pastel.blush.fg} size={22} strokeWidth={2.3} />
            </View>
            <Text style={[styles.title, { color: theme.text }]}>Partner not on Canoodle yet?</Text>
            <Text style={[styles.body, { color: theme.textSecondary }]}>
              Send them an invite. When they sign up and use it, you&apos;ll be friends and can confirm pins together.
            </Text>
            <PressableScale
              activeScale={0.97}
              style={[styles.button, { backgroundColor: theme.primary }]}
              onPress={sendInvite}
              disabled={isSending}
              testID="invite-send"
            >
              {isSending ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Send color="#FFFFFF" size={18} strokeWidth={2.4} />
                  <Text style={styles.buttonText}>Send Invite</Text>
                </>
              )}
            </PressableScale>
          </View>

          <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
            <View style={[styles.icon, { backgroundColor: pastel.lavender.bg }]}>
              <Ticket color={pastel.lavender.fg} size={22} strokeWidth={2.3} />
            </View>
            <Text style={[styles.title, { color: theme.text }]}>Got an invite code?</Text>
            <TextInput
              style={[styles.codeInput, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
              value={code}
              onChangeText={(text) => setCode(normalizeInviteCode(text))}
              placeholder="A1B2C3D4"
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
              returnKeyType="go"
              onSubmitEditing={join}
              accessibilityLabel="Invite code"
              testID="invite-code-input"
            />
            <PressableScale
              activeScale={0.97}
              style={[styles.button, { backgroundColor: code.length === 8 ? theme.primary : theme.border }]}
              onPress={join}
              disabled={isJoining}
              testID="invite-join"
            >
              {isJoining ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Use Code</Text>}
            </PressableScale>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 16,
  },
  card: {
    borderRadius: radius.lg,
    padding: 20,
    gap: 12,
    ...elevation.card,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...type.title3,
  },
  body: {
    ...type.subhead,
    fontWeight: '400',
  },
  codeInput: {
    height: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 4,
    textAlign: 'center',
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: radius.md,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
});
