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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Mail, Lock, User, Eye, EyeOff, ArrowRight } from 'lucide-react-native';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  OAuthProvider,
  signInWithCredential,
  updateProfile,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { pinkTheme } from '@/constants/colors';

type AuthMode = 'login' | 'signup';

export default function LoginScreen() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);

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

    setIsLoading(true);
    try {
      if (mode === 'login') {
        console.log('Signing in with email:', email);
        await signInWithEmailAndPassword(auth, email.trim(), password);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        console.log('Email sign in successful');
      } else {
        console.log('Creating account with email:', email);
        const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (userCredential.user) {
          await updateProfile(userCredential.user, { displayName: username.trim() });
        }
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        console.log('Account created successfully');
      }
    } catch (error: unknown) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const firebaseError = error as { code?: string; message?: string };
      console.log('Auth error:', firebaseError.code, firebaseError.message);
      let message = 'Something went wrong. Please try again.';
      switch (firebaseError.code) {
        case 'auth/user-not-found':
          message = 'No account found with this email.';
          break;
        case 'auth/wrong-password':
          message = 'Incorrect password.';
          break;
        case 'auth/invalid-credential':
          message = 'Invalid email or password.';
          break;
        case 'auth/email-already-in-use':
          message = 'An account with this email already exists.';
          break;
        case 'auth/weak-password':
          message = 'Password should be at least 6 characters.';
          break;
        case 'auth/invalid-email':
          message = 'Please enter a valid email address.';
          break;
        case 'auth/too-many-requests':
          message = 'Too many attempts. Please try again later.';
          break;
      }
      Alert.alert('Authentication Error', message);
    } finally {
      setIsLoading(false);
    }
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

      const provider = new OAuthProvider('apple.com');
      const oAuthCredential = provider.credential({
        idToken: identityToken,
        rawNonce: nonce,
      });

      const userCredential = await signInWithCredential(auth, oAuthCredential);

      if (credential.fullName && userCredential.user && !userCredential.user.displayName) {
        const displayName = [credential.fullName.givenName, credential.fullName.familyName]
          .filter(Boolean)
          .join(' ');
        if (displayName) {
          await updateProfile(userCredential.user, { displayName });
        }
      }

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
                <View style={[styles.iconCircle, { backgroundColor: theme.secondary }]}>
                  <Text style={styles.iconEmoji}>📍</Text>
                </View>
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
                  <View style={[styles.inputContainer, { borderColor: theme.border, backgroundColor: theme.cardBg }]}>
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

                <View style={[styles.inputContainer, { borderColor: theme.border, backgroundColor: theme.cardBg }]}>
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

                <View style={[styles.inputContainer, { borderColor: theme.border, backgroundColor: theme.cardBg }]}>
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

                <TouchableOpacity
                  style={[styles.primaryButton, { backgroundColor: theme.primary }]}
                  onPress={handleEmailAuth}
                  disabled={isLoading}
                  activeOpacity={0.8}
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
                </TouchableOpacity>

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
                      style={styles.appleButton}
                      onPress={handleAppleSignIn}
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
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  iconEmoji: {
    fontSize: 36,
  },
  title: {
    fontSize: 32,
    fontWeight: '800' as const,
    marginBottom: 10,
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
  },
  input: {
    flex: 1,
    fontSize: 16,
    height: '100%',
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 14,
    gap: 8,
    marginTop: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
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
