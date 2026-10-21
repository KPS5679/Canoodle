import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

/**
 * Whether an account has been through onboarding (privacy mode, Apple
 * Health) on this phone. Shown once per account per device - new accounts
 * straight after sign-up, and existing accounts the first time they open a
 * version of the app that has it.
 *
 * A store rather than plain storage reads so the root layout's redirect
 * sees the onboarding screen mark itself done straight away.
 */

const key = (userId: string) => `onboardingComplete:${userId}`;

type OnboardingState = {
  /** userId -> done. Missing means not loaded yet. */
  status: Record<string, boolean>;
  load: (userId: string) => Promise<void>;
  complete: (userId: string) => Promise<void>;
};

export const useOnboarding = create<OnboardingState>((set) => ({
  status: {},
  load: async (userId) => {
    let done = false;
    try {
      done = (await AsyncStorage.getItem(key(userId))) === 'true';
    } catch {
      // Storage unavailable: treat as done rather than trap the user in
      // onboarding on every launch.
      done = true;
    }
    set((state) => ({ status: { ...state.status, [userId]: done } }));
  },
  complete: async (userId) => {
    set((state) => ({ status: { ...state.status, [userId]: true } }));
    try {
      await AsyncStorage.setItem(key(userId), 'true');
    } catch {
      // Already marked done in memory for this session.
    }
  },
}));
