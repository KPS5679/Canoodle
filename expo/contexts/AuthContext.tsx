import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Session, User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { saveUserProfile, getUserProfile } from '@/lib/supabase-users';
import { uploadImageIfLocal, deleteOwnMedia } from '@/lib/supabase-storage';
import type { User } from '@/types';

function buildUserFromSupabase(supabaseUser: SupabaseUser): User {
  const metaUsername = (supabaseUser.user_metadata?.username as string | undefined)?.trim();
  return {
    id: supabaseUser.id,
    username: metaUsername || supabaseUser.email?.split('@')[0] || 'User',
    email: supabaseUser.email || '',
    bio: '',
    profileImage: (supabaseUser.user_metadata?.avatar_url as string | undefined) ?? null,
    shagsCount: 0,
    singlePlayerCount: 0,
    authenticatedShagsCount: 0,
    starRatings: { one: 0, two: 0, three: 0, four: 0, five: 0 },
    privacyMode: 'public',
    relationshipStatus: null,
    isSample: false,
  };
}

export const [AuthProvider, useAuth] = createContextHook(() => {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    console.log('Setting up Supabase auth state listener');

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setIsAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      console.log('Auth state changed:', event, newSession?.user?.id ?? 'signed out');
      setSession(newSession);
      setIsAuthReady(true);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const supabaseUser = session?.user ?? null;

  const userQuery = useQuery({
    queryKey: ['supabaseUser', supabaseUser?.id],
    queryFn: async () => {
      if (!supabaseUser) return null;
      try {
        const profile = await getUserProfile(supabaseUser.id);
        if (profile) {
          console.log('Loaded user profile from Supabase:', profile.username);
          // The profiles table no longer exposes email; the session has it.
          return { ...profile, email: supabaseUser.email ?? '' };
        }
        const newUser = buildUserFromSupabase(supabaseUser);
        console.log('No Supabase profile found, creating new one for:', newUser.username);
        await saveUserProfile(newUser);
        return newUser;
      } catch (error) {
        console.error('Error loading Supabase user profile:', error);
        return buildUserFromSupabase(supabaseUser);
      }
    },
    enabled: !!supabaseUser,
    staleTime: 30000,
    gcTime: Infinity,
  });

  useEffect(() => {
    if (userQuery.data) {
      setUser(userQuery.data);
    }
  }, [userQuery.data]);

  useEffect(() => {
    if (!supabaseUser) {
      setUser(null);
    }
  }, [supabaseUser]);

  const updateProfileMutation = useMutation({
    mutationFn: async (updates: Partial<User>) => {
      if (!user || !supabaseUser) throw new Error('No user');
      const uploadedImage = updates.profileImage
        ? await uploadImageIfLocal(updates.profileImage, 'avatars', supabaseUser.id)
        : updates.profileImage;
      const updated = { ...user, ...updates, profileImage: uploadedImage !== undefined ? uploadedImage : user.profileImage };
      await saveUserProfile(updated);
      return updated;
    },
    onSuccess: (updated, updates) => {
      setUser(updated);
      console.log('Profile updated in Supabase successfully');
      // The database copies a new name/photo onto posts, comments and
      // friend lists (supabase-migration-18); reload them so it shows.
      if (updates.username !== undefined || updates.profileImage !== undefined) {
        void queryClient.invalidateQueries({ queryKey: ['posts'] });
        void queryClient.invalidateQueries({ queryKey: ['friends'] });
        void queryClient.invalidateQueries({ queryKey: ['friendRequests'] });
      }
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
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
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

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string, username: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username } },
    });
    if (error) throw error;
  }, []);

  const signInWithApple = useCallback(async (identityToken: string, nonce: string) => {
    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: identityToken,
      nonce,
    });
    if (error) throw error;
  }, []);

  const deleteAccountMutation = useMutation({
    mutationFn: async () => {
      console.log('Deleting account');
      const signedInWithApple = supabaseUser?.identities?.some((identity) => identity.provider === 'apple') ?? false;
      if (signedInWithApple && Platform.OS === 'ios') {
        // Apple requires revoking the user's Apple tokens on account
        // deletion. We only get a fresh authorization code by showing the
        // Apple sheet again; cancelling it cancels the deletion (throws
        // ERR_REQUEST_CANCELED, which the caller treats as a no-op).
        const credential = await AppleAuthentication.signInAsync({ requestedScopes: [] });
        if (credential.authorizationCode) {
          const { error: revokeError } = await supabase.functions.invoke('revoke-apple-token', {
            body: { authorizationCode: credential.authorizationCode },
          });
          // Don't block deletion on Apple's API (or on the function not
          // being deployed yet) - the user's right to delete comes first.
          if (revokeError) console.error('Apple token revocation failed:', revokeError);
        }
      }
      if (supabaseUser) {
        // Photos must go first, while the user still owns them (see
        // deleteOwnMedia). Best-effort, like the Apple revocation above -
        // a storage hiccup shouldn't stop the account itself being deleted.
        try {
          await deleteOwnMedia(supabaseUser.id);
        } catch (mediaErr) {
          console.error('Failed to delete uploaded photos:', mediaErr);
        }
      }
      const { error: rpcError } = await supabase.rpc('delete_own_account');
      if (rpcError) throw rpcError;
      // The auth.users row (and every other trace of this account) is
      // already gone server-side at this point; sign out purely to clear
      // the now-invalid local session/token.
      await supabase.auth.signOut();
    },
    onSuccess: () => {
      setUser(null);
      console.log('Account deleted successfully');
    },
    onError: (err) => {
      console.error('Account deletion error:', err);
    },
  });

  const deleteAccount = useCallback(async () => {
    await deleteAccountMutation.mutateAsync();
  }, [deleteAccountMutation]);

  return useMemo(() => ({
    user,
    supabaseUser,
    isAuthReady,
    isAuthenticated: !!supabaseUser,
    isLoading: userQuery.isLoading || !isAuthReady,
    refetchUser: userQuery.refetch,
    updateProfile,
    signOut,
    signInWithEmail,
    signUpWithEmail,
    signInWithApple,
    deleteAccount,
    isDeletingAccount: deleteAccountMutation.isPending,
  }), [user, supabaseUser, isAuthReady, userQuery.isLoading, userQuery.refetch, updateProfile, signOut, signInWithEmail, signUpWithEmail, signInWithApple, deleteAccount, deleteAccountMutation.isPending]);
});
