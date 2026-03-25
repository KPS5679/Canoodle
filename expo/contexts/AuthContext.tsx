import createContextHook from '@nkzw/create-context-hook';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { onAuthStateChanged, signOut as firebaseSignOut, type User as FirebaseUser } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { trpc } from '@/lib/trpc';
import type { User } from '@/types';

const STORAGE_KEY = 'local_user_profile';

function buildUserFromFirebase(firebaseUser: FirebaseUser): User {
  return {
    id: firebaseUser.uid,
    username: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
    email: firebaseUser.email || '',
    bio: '',
    profileImage: firebaseUser.photoURL,
    shagsCount: 0,
    singlePlayerCount: 0,
    starRatings: { one: 0, two: 0, three: 0, four: 0, five: 0 },
    isPrivate: false,
  };
}

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    console.log('Setting up Firebase auth state listener');
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      console.log('Auth state changed:', fbUser ? fbUser.uid : 'signed out');
      setFirebaseUser(fbUser);
      setIsAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const userQuery = useQuery({
    queryKey: ['localUser', firebaseUser?.uid],
    queryFn: async () => {
      if (!firebaseUser) return null;
      try {
        const stored = await AsyncStorage.getItem(`${STORAGE_KEY}_${firebaseUser.uid}`);
        if (stored) {
          const parsed = JSON.parse(stored) as User;
          console.log('Loaded local user profile:', parsed.username);
          return parsed;
        }
        const newUser = buildUserFromFirebase(firebaseUser);
        console.log('Created new user profile from Firebase:', newUser.username);
        await AsyncStorage.setItem(`${STORAGE_KEY}_${firebaseUser.uid}`, JSON.stringify(newUser));
        return newUser;
      } catch (error) {
        console.error('Error loading local user profile:', error);
        return buildUserFromFirebase(firebaseUser);
      }
    },
    enabled: !!firebaseUser,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const upsertUserMutation = trpc.users.upsert.useMutation();

  useEffect(() => {
    if (userQuery.data) {
      setUser(userQuery.data);
      upsertUserMutation.mutate(userQuery.data, {
        onError: (err) => console.log('Failed to sync user to backend:', err),
      });
    }
  }, [userQuery.data]);

  useEffect(() => {
    if (!firebaseUser) {
      setUser(null);
    }
  }, [firebaseUser]);

  const updateProfileMutation = useMutation({
    mutationFn: async (updates: Partial<User>) => {
      if (!user || !firebaseUser) throw new Error('No user');
      const updated = { ...user, ...updates };
      await AsyncStorage.setItem(`${STORAGE_KEY}_${firebaseUser.uid}`, JSON.stringify(updated));
      return updated;
    },
    onSuccess: (updated) => {
      setUser(updated);
      upsertUserMutation.mutate(updated, {
        onError: (err) => console.log('Failed to sync profile update:', err),
      });
    },
  });

  const updateProfile = useCallback((updates: Partial<User>) => {
    updateProfileMutation.mutate(updates);
  }, [updateProfileMutation]);

  const signOutMutation = useMutation({
    mutationFn: async () => {
      console.log('Signing out');
      await firebaseSignOut(auth);
    },
    onSuccess: () => {
      setUser(null);
      console.log('Sign out successful');
    },
    onError: (err) => {
      console.error('Sign out error:', err);
    },
  });

  const signOut = useCallback(() => {
    signOutMutation.mutate();
  }, [signOutMutation]);

  return {
    user,
    firebaseUser,
    isAuthReady,
    isAuthenticated: !!firebaseUser,
    isLoading: userQuery.isLoading || !isAuthReady,
    updateProfile,
    signOut,
  };
});
