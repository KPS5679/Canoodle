import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect, useCallback } from 'react';
import type { User } from '@/types';
import { getFirebaseAuth } from '@/lib/firebase';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithCredential,
  User as FirebaseUser 
} from 'firebase/auth';
import { createDocument, getDocument } from '@/lib/firestore';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();

interface LoginCredentials {
  email: string;
  password: string;
}

interface SignupCredentials {
  email: string;
  username: string;
  password: string;
}

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const GOOGLE_ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [loginError, setLoginError] = useState<Error | null>(null);
  const [signupError, setSignupError] = useState<Error | null>(null);
  const [googleError, setGoogleError] = useState<Error | null>(null);

  const auth = getFirebaseAuth();

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    iosClientId: GOOGLE_IOS_CLIENT_ID,
    androidClientId: GOOGLE_ANDROID_CLIENT_ID,
  });

  const loadUserData = useCallback(async (firebaseUser: FirebaseUser): Promise<User | null> => {
    try {
      console.log('Loading user data for:', firebaseUser.uid);
      const userData = await getDocument<User>('users', firebaseUser.uid, 5);
      if (userData) {
        console.log('User data loaded:', userData.username);
        return userData;
      }
      console.log('No user data found in Firestore');
      return null;
    } catch (error: any) {
      console.error('Error loading user data:', error.message);
      return null;
    }
  }, []);

  const handleGoogleSignIn = useCallback(async (idToken: string) => {
    setIsGoogleLoading(true);
    setGoogleError(null);
    try {
      console.log('Signing in with Google...');
      const credential = GoogleAuthProvider.credential(idToken);
      const userCredential = await signInWithCredential(auth, credential);
      console.log('Google sign-in successful:', userCredential.user.uid);

      let userData = await loadUserData(userCredential.user);
      
      if (!userData) {
        console.log('Creating new user profile for Google user');
        const newUser: User = {
          id: userCredential.user.uid,
          email: userCredential.user.email || '',
          username: userCredential.user.displayName || userCredential.user.email?.split('@')[0] || 'User',
          bio: '',
          profileImage: userCredential.user.photoURL || null,
          shagsCount: 0,
          singlePlayerCount: 0,
          starRatings: { one: 0, two: 0, three: 0, four: 0, five: 0 },
          isPrivate: false,
        };

        await createDocument('users', userCredential.user.uid, newUser, 5);
        userData = newUser;
        console.log('New Google user profile created');
      }

      setUser(userData);
      setIsAuthenticated(true);
    } catch (error: any) {
      console.error('Google sign-in error:', error);
      const err = new Error(error.message || 'Google sign-in failed');
      setGoogleError(err);
      throw err;
    } finally {
      setIsGoogleLoading(false);
    }
  }, [auth, loadUserData]);

  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      handleGoogleSignIn(id_token);
    }
  }, [response, handleGoogleSignIn]);

  const signInWithGoogle = useCallback(async () => {
    if (!GOOGLE_WEB_CLIENT_ID) {
      const err = new Error('Google Sign-In is not configured. Please set up Google OAuth credentials.');
      setGoogleError(err);
      throw err;
    }
    console.log('Starting Google sign-in flow...');
    await promptAsync();
  }, [promptAsync]);

  useEffect(() => {
    console.log('Setting up auth state listener');
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      console.log('Auth state changed:', firebaseUser?.uid || 'null');
      if (firebaseUser) {
        const userData = await loadUserData(firebaseUser);
        setUser(userData);
        setIsAuthenticated(!!userData);
      } else {
        setUser(null);
        setIsAuthenticated(false);
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [auth, loadUserData]);

  const login = async (credentials: LoginCredentials) => {
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      console.log('Attempting login for:', credentials.email);
      const userCredential = await signInWithEmailAndPassword(
        auth,
        credentials.email,
        credentials.password
      );
      console.log('Login successful:', userCredential.user.uid);
      const userData = await loadUserData(userCredential.user);
      if (!userData) {
        console.error('User data not found after login');
        await signOut(auth);
        throw new Error('Unable to load your profile. Please check your internet connection and try again.');
      }
      setUser(userData);
      setIsAuthenticated(true);
    } catch (error: any) {
      console.error('Login error:', error);
      const errorMessage = error.code === 'auth/invalid-credential' 
        ? 'Invalid email or password'
        : error.code === 'auth/user-not-found'
        ? 'No account found with this email'
        : error.code === 'auth/wrong-password'
        ? 'Incorrect password'
        : error.message || 'Login failed';
      const err = new Error(errorMessage);
      setLoginError(err);
      throw err;
    } finally {
      setIsLoggingIn(false);
    }
  };

  const signup = async (credentials: SignupCredentials) => {
    setIsSigningUp(true);
    setSignupError(null);
    try {
      console.log('Creating account for:', credentials.email);
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        credentials.email,
        credentials.password
      );
      console.log('Account created:', userCredential.user.uid);

      const newUser: User = {
        id: userCredential.user.uid,
        email: credentials.email,
        username: credentials.username,
        bio: '',
        profileImage: null,
        shagsCount: 0,
        singlePlayerCount: 0,
        starRatings: { one: 0, two: 0, three: 0, four: 0, five: 0 },
        isPrivate: false,
      };

      console.log('Saving user data to Firestore');
      try {
        await createDocument('users', userCredential.user.uid, newUser, 5);
        console.log('User data saved successfully');
        
        const verifyData = await getDocument<User>('users', userCredential.user.uid, 3);
        if (!verifyData) {
          throw new Error('Failed to verify user data after creation');
        }
      } catch (firestoreError: any) {
        console.error('Failed to save user data to Firestore:', firestoreError);
        await signOut(auth);
        throw new Error('Unable to create your profile. Please check your internet connection and try again.');
      }
      
      setUser(newUser);
      setIsAuthenticated(true);
    } catch (error: any) {
      console.error('Signup error:', error);
      const errorMessage = error.code === 'auth/email-already-in-use'
        ? 'This email is already registered'
        : error.code === 'auth/weak-password'
        ? 'Password should be at least 6 characters'
        : error.code === 'auth/invalid-email'
        ? 'Invalid email address'
        : error.message || 'Signup failed';
      const err = new Error(errorMessage);
      setSignupError(err);
      throw err;
    } finally {
      setIsSigningUp(false);
    }
  };

  const logout = async () => {
    try {
      console.log('Logging out');
      await signOut(auth);
      setUser(null);
      setIsAuthenticated(false);
      console.log('Logout successful');
    } catch (error) {
      console.error('Logout error:', error);
      throw error;
    }
  };

  return {
    isAuthenticated,
    user,
    isLoading,
    login,
    signup,
    logout,
    signInWithGoogle,
    loginError,
    signupError,
    googleError,
    isLoggingIn,
    isSigningUp,
    isGoogleLoading,
    isGoogleReady: !!request,
  };
});
