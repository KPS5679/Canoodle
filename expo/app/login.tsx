import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
  Animated,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Mail, Lock, User, Eye, EyeOff, ArrowRight, Check, MapPin } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { type, elevation } from '@/constants/design';
import { useAuth } from '@/contexts/AuthContext';
import { pinkTheme } from '@/constants/colors';
import PressableScale from '@/components/motion/PressableScale';

type AuthMode = 'login' | 'signup';

const TERMS_OF_SERVICE_URL = 'https://claude.ai/artifact/2jPwJZPjnKCmJARvhzEWQ8';
const PRIVACY_POLICY_URL = 'https://claude.ai/artifact/5NsqYXNSNW7kfQUjYStHuW';

export default function LoginScreen() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const { signInWithEmail, signUpWithEmail, signInWithApple } = useAuth();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'ios') {
      AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
    }
  }, []);

  const handleEmailAuth = async () => {
    if (!email.trim() || !password.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Missing Fields', 'Please enter your email and password.');
      return;
    }

    if (mode === 'signup' && !username.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Missing Fields', 'Please enter a username.');
      return;
    }

    if (mode === 'signup' && !ageConfirmed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Confirm Your Age', 'You must confirm that you are at least 18 years old to create an account.');
      return;
    }

    setIsLoading(true);
    try {
      if (mode === 'login') {
        console.log('Signing in with email:', email);
        await signInWithEmail(email.trim(), password);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        console.log('Email sign in successful');
      } else {
        console.log('Creating account with email:', email);
        await signUpWithEmail(email.trim(), password, username.trim());
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        console.log('Account created successfully');
      }
    } catch (error: unknown) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const supabaseError = error as { message?: string };
      console.log('Auth error:', supabaseError.message);
      let message = 'Something went wrong. Please try again.';
      const raw = (supabaseError.message || '').toLowerCase();
      if (raw.includes('invalid login credentials')) {
        message = 'Invalid email or password.';
      } else if (raw.includes('user already registered')) {
        message = 'An account with this email already exists.';
      } else if (raw.includes('password') && raw.includes('least')) {
        message = 'Password should be at least 6 characters.';
      } else if (raw.includes('email') && raw.includes('invalid')) {
        message = 'Please enter a valid email address.';
      } else if (raw.includes('rate limit') || raw.includes('too many')) {
        message = 'Too many attempts. Please try again later.';
      } else if (supabaseError.message) {
        message = supabaseError.message;
      }
      Alert.alert('Authentication Error', message);
    } finally {
      setIsLoading(false);
    }
  };

  // Sign in with Apple creates an account on first use even from the login
  // tab, so it needs its own age gate: signup mode uses the checkbox (the
  // button is dimmed and does nothing until it's ticked), login mode asks here.
  const handleApplePress = () => {
    if (mode === 'signup') {
      if (!ageConfirmed) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert('Confirm Your Age', 'You must confirm that you are at least 18 years old to create an account.');
        return;
      }
      handleAppleSignIn();
      return;
    }
    Alert.alert(
      'Adults Only',
      'Canoodle is for adults. By continuing, you confirm that you are at least 18 years old.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'I\'m 18 or Older', onPress: handleAppleSignIn },
      ],
    );
  };

  const handleAppleSignIn = async () => {
    setIsLoading(true);
    try {
      const randomBytes = await Crypto.getRandomBytesAsync(32);
      const nonce = Array.from(randomBytes)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      const hashedNonce = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        nonce
      );

      console.log('Starting Apple Sign In');
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });

      const { identityToken } = credential;
      if (!identityToken) {
        throw new Error('No identity token received from Apple');
      }

      await signInWithApple(identityToken, nonce);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      console.log('Apple Sign In successful');
    } catch (error: unknown) {
      const appleError = error as { code?: string; message?: string };
      console.log('Apple Sign In error code:', appleError.code);
      console.log('Apple Sign In error message:', appleError.message);
      console.log('Apple Sign In full error:', JSON.stringify(error, null, 2));
      if (appleError.code === 'ERR_REQUEST_CANCELED' || appleError.code === 'ERR_CANCELED') {
        console.log('Apple Sign In cancelled by user');
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        const displayMsg = appleError.message || 'Apple Sign In failed. Please try again.';
        Alert.alert('Sign In Error', displayMsg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMode = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMode(mode === 'login' ? 'signup' : 'login');
    setPassword('');
    setAgeConfirmed(false);
  };

  const theme = pinkTheme;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <SafeAreaView style={styles.safeArea}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.keyboardView}
          >
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Animated.View
                style={[
                  styles.headerContainer,
                  { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
                ]}
              >
                <LinearGradient
                  colors={['#F25C8B', '#E0356E', '#C21E57']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.iconCircle}
                >
                  <MapPin color="#FFFFFF" size={34} strokeWidth={2.4} fill="rgba(255,255,255,0.2)" />
                </LinearGradient>
                <Text style={[styles.title, { color: theme.text }]}>
                  {mode === 'login' ? 'Welcome Back' : 'Create Account'}
                </Text>
                <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                  {mode === 'login'
                    ? 'Sign in to continue tracking your experiences'
                    : 'Join and start mapping your adventures'}
                </Text>
              </Animated.View>

              <Animated.View
                style={[styles.formContainer, { opacity: fadeAnim }]}
              >
                {mode === 'signup' && (
                  <View style={[styles.inputContainer, { borderColor: 'transparent', backgroundColor: theme.cardBg }]}>
                    <User color={theme.textSecondary} size={20} />
                    <TextInput
                      style={[styles.input, { color: theme.text }]}
                      placeholder="Username"
                      placeholderTextColor={theme.textSecondary}
                      value={username}
                      onChangeText={setUsername}
                      autoCapitalize="none"
                      autoCorrect={false}
                      testID="username-input"
                    />
                  </View>
                )}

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
                    testID="email-input"
                  />
                </View>

                <View style={[styles.inputContainer, { borderColor: 'transparent', backgroundColor: theme.cardBg }]}>
                  <Lock color={theme.textSecondary} size={20} />
                  <TextInput
                    style={[styles.input, { color: theme.text }]}
                    placeholder="Password"
                    placeholderTextColor={theme.textSecondary}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    testID="password-input"
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    {showPassword ? (
                      <EyeOff color={theme.textSecondary} size={20} />
                    ) : (
                      <Eye color={theme.textSecondary} size={20} />
                    )}
                  </TouchableOpacity>
                </View>

                {mode === 'login' && (
                  <TouchableOpacity
                    style={styles.forgotPasswordButton}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push('/forgot-password');
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    testID="forgot-password"
                  >
                    <Text style={[styles.forgotPasswordText, { color: theme.primary }]}>Forgot password?</Text>
                  </TouchableOpacity>
                )}

                {mode === 'signup' && (
                  <TouchableOpacity
                    style={styles.ageCheckboxRow}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setAgeConfirmed((prev) => !prev);
                    }}
                    activeOpacity={0.7}
                    testID="age-confirm-checkbox"
                  >
                    <View
                      style={[
                        styles.checkbox,
                        { borderColor: theme.border },
                        ageConfirmed && { backgroundColor: theme.primary, borderColor: theme.primary },
                      ]}
                    >
                      {ageConfirmed && <Check color="#FFFFFF" size={14} />}
                    </View>
                    <Text style={[styles.ageCheckboxText, { color: theme.text }]}>
                      I confirm that I am at least 18 years old
                    </Text>
                  </TouchableOpacity>
                )}

                <PressableScale
                  activeScale={0.97}
                  style={[
                    styles.primaryButton,
                    { backgroundColor: theme.primary },
                    mode === 'signup' && !ageConfirmed && styles.primaryButtonDisabled,
                  ]}
                  onPress={handleEmailAuth}
                  disabled={isLoading || (mode === 'signup' && !ageConfirmed)}
                  testID="auth-button"
                >
                  {isLoading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.primaryButtonText}>
                        {mode === 'login' ? 'Sign In' : 'Create Account'}
                      </Text>
                      <ArrowRight color="#FFFFFF" size={20} />
                    </>
                  )}
                </PressableScale>

                {mode === 'signup' && (
                  <Text style={[styles.termsText, { color: theme.textSecondary }]}>
                    By creating an account, you agree to our{' '}
                    <Text
                      style={[styles.termsLink, { color: theme.primary }]}
                      onPress={() => Linking.openURL(TERMS_OF_SERVICE_URL)}
                    >
                      Terms of Service
                    </Text>
                    {' '}and{' '}
                    <Text
                      style={[styles.termsLink, { color: theme.primary }]}
                      onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}
                    >
                      Privacy Policy
                    </Text>
                    .
                  </Text>
                )}

                {appleAvailable && Platform.OS === 'ios' && (
                  <>
                    <View style={styles.dividerContainer}>
                      <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
                      <Text style={[styles.dividerText, { color: theme.textSecondary }]}>or</Text>
                      <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
                    </View>

                    <AppleAuthentication.AppleAuthenticationButton
                      buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                      cornerRadius={14}
                      style={[styles.appleButton, mode === 'signup' && !ageConfirmed && styles.primaryButtonDisabled]}
                      onPress={handleApplePress}
                    />
                  </>
                )}

                <TouchableOpacity
                  style={styles.switchContainer}
                  onPress={toggleMode}
                  testID="switch-auth-mode"
                >
                  <Text style={[styles.switchText, { color: theme.textSecondary }]}>
                    {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
                  </Text>
                  <Text style={[styles.switchAction, { color: theme.primary }]}>
                    {mode === 'login' ? 'Sign Up' : 'Sign In'}
                  </Text>
                </TouchableOpacity>
              </Animated.View>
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
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  headerContainer: {
    alignItems: 'center',
    marginBottom: 40,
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
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    paddingHorizontal: 16,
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
  forgotPasswordButton: {
    alignSelf: 'flex-end',
    marginTop: -4,
  },
  forgotPasswordText: {
    fontSize: 14,
    fontWeight: '700' as const,
  },
  ageCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ageCheckboxText: {
    fontSize: 14,
    fontWeight: '600' as const,
    flex: 1,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 14,
    gap: 8,
    marginTop: 6,
    ...elevation.accent,
  },
  primaryButtonDisabled: {
    opacity: 0.5,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700' as const,
  },
  termsText: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: 8,
    marginTop: -2,
  },
  termsLink: {
    fontWeight: '700' as const,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 8,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 14,
    fontWeight: '500' as const,
  },
  appleButton: {
    width: '100%',
    height: 56,
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    paddingVertical: 8,
  },
  switchText: {
    fontSize: 15,
  },
  switchAction: {
    fontSize: 15,
    fontWeight: '700' as const,
  },
});
