import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { findCardTheme, type CardTheme } from '@/constants/card-themes';

/** The user's stats card colour, kept on this phone. */
const storageKey = (userId: string) => `cardTheme:${userId}`;

export function useCardTheme(userId: string | undefined): [CardTheme, (id: string) => void] {
  const queryClient = useQueryClient();
  const queryKey = ['cardTheme', userId];
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      try {
        return await AsyncStorage.getItem(storageKey(userId!));
      } catch (err) {
        console.error('Failed to load card theme:', err);
        return null;
      }
    },
    enabled: !!userId,
    staleTime: Infinity,
  });

  const setTheme = (id: string) => {
    if (!userId) return;
    queryClient.setQueryData(queryKey, id);
    AsyncStorage.setItem(storageKey(userId), id).catch((err) => console.error('Failed to save card theme:', err));
  };

  return [findCardTheme(query.data), setTheme];
}
