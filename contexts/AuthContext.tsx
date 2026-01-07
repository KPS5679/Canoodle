import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect } from 'react';
import type { User } from '@/types';
import { getFirebaseAuth } from '@/lib/firebase';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  User as FirebaseUser 
} from 'firebase/auth';
import { createDocument, getDocument } from '@/lib/firestore';

interface LoginCredentials {
  email: string;
  password: string;
}

interface SignupCredentials {
  email: string;
  username: string;
  password: string;
}

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const [loginError, setLoginError] = useState<Error | null>(null);
  const [signupError, setSignupError] = useState<Error | null>(null);

  const auth = getFirebaseAuth();

  const loadUserData = async (firebaseUser: FirebaseUser): Promise<User | null> => {
    try {
      console.log('Loading user data for:', firebaseUser.uid);
      const userData = await getDocument<User>('users', firebaseUser.uid);
      if (userData) {
        console.log('User data loaded:', userData.username);
        return userData;
      }
      console.log('No user data found in Firestore');
      return null;
    } catch (error) {
      console.error('Error loading user data:', error);
      return null;
    }
  };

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
  }, [auth]);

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
        throw new Error('User data not found');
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
      await createDocument('users', userCredential.user.uid, newUser);
      console.log('User data saved successfully');
      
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
    loginError,
    signupError,
    isLoggingIn,
    isSigningUp,
  };
});
