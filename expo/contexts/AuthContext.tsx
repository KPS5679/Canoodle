import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { onAuthStateChanged, signOut as firebaseSignOut, type User as FirebaseUser } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { saveUserProfile, getUserProfile } from '@/lib/supabase-users';
import type { User } from '@/types';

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
    queryKey: ['supabaseUser', firebaseUser?.uid],
    queryFn: async () => {
      if (!firebaseUser) return null;
      try {
        const profile = await getUserProfile(firebaseUser.uid);
        if (profile) {
          console.log('Loaded user profile from Supabase:', profile.username);
          return profile;
        }
        const newUser = buildUserFromFirebase(firebaseUser);
        console.log('No Supabase profile found, creating new one for:', newUser.username);
        await saveUserProfile(newUser);
        return newUser;
      } catch (error) {
        console.error('Error loading Supabase user profile:', error);
        return buildUserFromFirebase(firebaseUser);
      }
    },
    enabled: !!firebaseUser,
    staleTime: 30000,
    gcTime: Infinity,
  });

  useEffect(() => {
    if (userQuery.data) {
      setUser(userQuery.data);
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
      await saveUserProfile(updated);
      return updated;
    },
    onSuccess: (updated) => {
      setUser(updated);
      console.log('Profile updated in Supabase successfully');
    },
    onError: (err) => {
      console.error('Failed to update profile in Supabase:', err);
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

  return useMemo(() => ({
    user,
    firebaseUser,
    isAuthReady,
    isAuthenticated: !!firebaseUser,
    isLoading: userQuery.isLoading || !isAuthReady,
    updateProfile,
    signOut,
  }), [user, firebaseUser, isAuthReady, userQuery.isLoading, updateProfile, signOut]);
});
