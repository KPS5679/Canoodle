import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, Stack } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Mail, Lock, KeyRound, Eye, EyeOff, ChevronLeft } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { pinkTheme } from '@/constants/colors';
import PressableScale from '@/components/motion/PressableScale';
import { type, elevation } from '@/constants/design';

const MIN_PASSWORD_LENGTH = 6;

/**
 * Password reset with a one-time code instead of a link: the Supabase
 * "Reset Password" email template includes {{ .Token }}, the user types it
 * here, and verifyOtp() signs them in so updateUser() can set the new
 * password. No deep links, so it works even if the email is opened on
 * another device.
 *
 * Reachable while signed out - see the auth redirect in app/_layout.tsx,
 * which also doesn't bounce this screen to the tabs once verifyOtp() signs
 * the user in halfway through.
 */
export default function ForgotPasswordScreen() {
  const theme = pinkTheme;
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const fail = (title: string, message: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    Alert.alert(title, message);
  };

  const handleSendCode = async () => {
    const trimmed = email.trim();
    if (!trimmed.includes('@')) {
      fail('Email required', 'Enter the email address you signed up with.');
      return;
    }
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed);
      if (error) throw error;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStep('reset');
    } catch (err) {
      console.error('Password reset email failed:', err);
      fail('Couldn\'t send code', 'Please wait a minute and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = async () => {
    if (!/^\d{6,10}$/.test(code.trim())) {
      fail('Code required', 'Enter the code from the email we sent you.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      fail('Password too short', `Use at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      fail('Passwords don\'t match', 'Enter the same new password in both boxes.');
      return;
    }
    setIsLoading(true);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: 'recovery',
      });
      if (verifyError) {
        fail('Code didn\'t work', 'That code is wrong or has expired. Check the email or send a new code.');
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Password updated', 'You\'re signed in with your new password.');
      router.replace('/');
    } catch (err) {
      console.error('Password update failed:', err);
      fail('Couldn\'t update password', 'Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <SafeAreaView style={styles.safeArea}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => (step === 'reset' ? setStep('email') : router.back())}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Back"
          >
            <ChevronLeft color={theme.text} size={22} strokeWidth={2.4} style={{ marginLeft: -2 }} />
          </TouchableOpacity>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.headerContainer}>
                <View style={[styles.iconCircle, { backgroundColor: theme.secondary }]}>
                  <KeyRound color={theme.primary} size={32} strokeWidth={2.2} />
                </View>
                <Text style={[styles.title, { color: theme.text }]}>
                  {step === 'email' ? 'Reset Password' : 'Check Your Email'}
                </Text>
                <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                  {step === 'email'
                    ? 'Enter your email and we\'ll send you a code to reset your password.'
                    : `If ${email.trim()} has an account, we've sent it a code. Enter it below with your new password.`}
                </Text>
              </View>

              <View style={styles.formContainer}>
                {step === 'email' ? (
                  <View style={[styles.inputContainer, { borderColor: 'transparent', backgroundColor: theme.cardBg }]}>
                    <Mail color={theme.textSecondary} size={20} />
                    <TextInput
                      style={[styles.input, { color: theme.text }]}
                      placeholder="Email"
                      placeholderTextColor={theme.textSecondary}
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      testID="reset-email-input"
                    />
                  </View>
                ) : (
                  <>
                    <View style={[styles.inputContainer, { borderColor: 'transparent', backgroundColor: theme.cardBg }]}>
                      <KeyRound color={theme.textSecondary} size={20} />
                      <TextInput
                        style={[styles.input, styles.codeInput, { color: theme.text }]}
                        placeholder="Code"
                        placeholderTextColor={theme.textSecondary}
                        value={code}
                        onChangeText={(text) => setCode(text.replace(/\D/g, ''))}
                        keyboardType="number-pad"
                        textContentType="oneTimeCode"
                        autoComplete="one-time-code"
                        maxLength={10}
                        testID="reset-code-input"
                      />
                    </View>
                    <View style={[styles.inputContainer, { borderColor: 'transparent', backgroundColor: theme.cardBg }]}>
                      <Lock color={theme.textSecondary} size={20} />
                      <TextInput
                        style={[styles.input, { color: theme.text }]}
                        placeholder="New password"
                        placeholderTextColor={theme.textSecondary}
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry={!showPassword}
                        textContentType="newPassword"
                        testID="reset-password-input"
                      />
                      <TouchableOpacity
                        onPress={() => setShowPassword(!showPassword)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff color={theme.textSecondary} size={20} />
                        ) : (
                          <Eye color={theme.textSecondary} size={20} />
                        )}
                      </TouchableOpacity>
                    </View>
                    <View style={[styles.inputContainer, { borderColor: 'transparent', backgroundColor: theme.cardBg }]}>
                      <Lock color={theme.textSecondary} size={20} />
                      <TextInput
                        style={[styles.input, { color: theme.text }]}
                        placeholder="Confirm new password"
                        placeholderTextColor={theme.textSecondary}
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        secureTextEntry={!showPassword}
                        textContentType="newPassword"
                        testID="reset-confirm-input"
                      />
                    </View>
                  </>
                )}

                <PressableScale
                  activeScale={0.97}
                  style={[styles.primaryButton, { backgroundColor: theme.primary }, isLoading && styles.primaryButtonDisabled]}
                  onPress={step === 'email' ? handleSendCode : handleReset}
                  disabled={isLoading}
                  testID="reset-submit"
                >
                  {isLoading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryButtonText}>{step === 'email' ? 'Send Code' : 'Update Password'}</Text>
                  )}
                </PressableScale>

                {step === 'reset' && (
                  <TouchableOpacity onPress={handleSendCode} disabled={isLoading} style={styles.linkButton}>
                    <Text style={[styles.linkText, { color: theme.primary }]}>Send a new code</Text>
                  </TouchableOpacity>
                )}
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  backButton: {
    marginLeft: 16,
    marginTop: 8,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: pinkTheme.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.card,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 60,
  },
  headerContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  iconCircle: {
    width: 84,
    height: 84,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    ...type.largeTitle,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  formContainer: {
    gap: 14,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 56,
    gap: 12,
    ...elevation.card,
  },
  input: {
    flex: 1,
    fontSize: 16,
    height: '100%',
  },
  codeInput: {
    letterSpacing: 4,
    fontWeight: '700',
  },
  primaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 16,
    marginTop: 6,
    ...elevation.accent,
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  linkButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  linkText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
