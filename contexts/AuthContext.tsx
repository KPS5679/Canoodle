import createContextHook from '@nkzw/create-context-hook';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { trpc } from '@/lib/trpc';
import type { User } from '@/types';

const DEFAULT_USER: User = {
  id: 'local-user',
  username: 'User',
  email: '',
  bio: '',
  profileImage: null,
  shagsCount: 0,
  singlePlayerCount: 0,
  starRatings: { one: 0, two: 0, three: 0, four: 0, five: 0 },
  isPrivate: false,
};

const STORAGE_KEY = 'local_user_profile';

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [user, setUser] = useState<User>(DEFAULT_USER);

  const userQuery = useQuery({
    queryKey: ['localUser'],
    queryFn: async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as User;
          console.log('Loaded local user profile:', parsed.username);
          return parsed;
        }
        console.log('No local user profile found, using default');
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_USER));
        return DEFAULT_USER;
      } catch (error) {
        console.error('Error loading local user profile:', error);
        return DEFAULT_USER;
      }
    },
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

  const updateProfileMutation = useMutation({
    mutationFn: async (updates: Partial<User>) => {
      const updated = { ...user, ...updates };
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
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

  return {
    user,
    isLoading: userQuery.isLoading,
    updateProfile,
  };
});
