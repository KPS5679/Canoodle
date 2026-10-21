import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Weekly goals on the Health & Activity screen. Kept on the phone, per
 * account and per mode (Standard and Single Player have their own), like
 * the Apple Health setting itself.
 */

export type GoalMode = 'standard' | 'single';

export interface HealthGoals {
  /** Sessions per week. */
  weeklySessions: number;
  /** Active calories per week, from Apple Health. */
  weeklyCalories: number;
}

export const DEFAULT_GOALS: Record<GoalMode, HealthGoals> = {
  standard: { weeklySessions: 3, weeklyCalories: 500 },
  single: { weeklySessions: 2, weeklyCalories: 150 },
};

export const GOAL_LIMITS = {
  weeklySessions: { min: 1, max: 21, step: 1 },
  weeklyCalories: { min: 50, max: 5000, step: 50 },
} as const;

const goalsKey = (userId: string, mode: GoalMode) => `healthGoals:${userId}:${mode}`;

export async function loadGoals(userId: string, mode: GoalMode): Promise<HealthGoals> {
  try {
    const stored = await AsyncStorage.getItem(goalsKey(userId, mode));
    if (stored) return { ...DEFAULT_GOALS[mode], ...(JSON.parse(stored) as Partial<HealthGoals>) };
  } catch {
    // Fall through to the defaults.
  }
  return DEFAULT_GOALS[mode];
}

export async function saveGoals(userId: string, mode: GoalMode, goals: HealthGoals): Promise<void> {
  await AsyncStorage.setItem(goalsKey(userId, mode), JSON.stringify(goals));
}
