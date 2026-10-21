import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DURATIONS } from '@/constants/durations';
import type { Pin } from '@/types';

/**
 * Apple Health integration. Two things, both iOS-only and opt-in from
 * Settings:
 *
 * 1. Write: each of your own pins is saved to Health as a Sexual Activity
 *    sample - just a start and end time. Location, partner, position,
 *    rating and description never leave Canoodle.
 * 2. Read: heart rate and active energy for the pin's time window, shown as
 *    "Session Stats" on your own pins. Whatever wrote them to Health (Apple
 *    Watch, Whoop, Oura, Garmin...) is fine. These numbers are only ever
 *    read on the phone and shown to you - never uploaded to Supabase, which
 *    keeps us clear of App Store guideline 5.1.3's rules on health data.
 *
 * Each sample carries HKSyncIdentifier = "canoodle-pin-<pin id>", so saving
 * the same pin twice (e.g. the backfill) doesn't create duplicates, and a
 * pin's sample can be found and deleted without keeping our own records.
 */

type HealthKitModule = typeof import('@kingstinct/react-native-healthkit');

const SEXUAL_ACTIVITY = 'HKCategoryTypeIdentifierSexualActivity' as const;
const HEART_RATE = 'HKQuantityTypeIdentifierHeartRate' as const;
const ACTIVE_ENERGY = 'HKQuantityTypeIdentifierActiveEnergyBurned' as const;
const SYNC_ID_KEY = 'HKSyncIdentifier';

/** Used as the session window for Session Stats on pins logged without a
 * duration, so they still get stats. Not used for what's written to Health -
 * without a duration that's saved as a single moment instead. */
const DEFAULT_STATS_WINDOW_MINUTES = 20;

let healthKit: HealthKitModule | null | undefined;

/**
 * The native module only exists in a real (dev or store) build - Expo Go
 * doesn't include it, and importing it there throws. So it's loaded lazily,
 * and every function below quietly does nothing when it's missing.
 */
function getHealthKit(): HealthKitModule | null {
  if (healthKit !== undefined) return healthKit;
  healthKit = null;
  if (Platform.OS !== 'ios' || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return healthKit;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod: HealthKitModule = require('@kingstinct/react-native-healthkit');
    if (mod.isHealthDataAvailable()) healthKit = mod;
  } catch (err) {
    console.warn('Apple Health is unavailable in this build:', err);
  }
  return healthKit;
}

/** True on an iPhone build that can talk to Apple Health. Decides whether
 * Settings shows the Apple Health section at all. */
export function isAppleHealthSupported(): boolean {
  return getHealthKit() !== null;
}

/**
 * Expo Go during development can't read Apple Health, so the Health &
 * Activity screen shows made-up sample numbers there (clearly labelled) to
 * let the design be reviewed. Never true in a real build.
 */
export const isHealthPreview = __DEV__ && Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/* ─────────────────────────────  SETTING  ───────────────────────────── */

// Stored per device (Health is per device) and per account, so a second
// account signed in on the same phone doesn't inherit the choice.
const enabledKey = (userId: string) => `appleHealthEnabled:${userId}`;

export async function isAppleHealthEnabled(userId: string): Promise<boolean> {
  if (!userId || !getHealthKit()) return false;
  try {
    return (await AsyncStorage.getItem(enabledKey(userId))) === 'true';
  } catch {
    return false;
  }
}

export async function setAppleHealthEnabled(userId: string, enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(enabledKey(userId), enabled ? 'true' : 'false');
}

/**
 * Shows Apple's permission sheet (only the first time - after that iOS
 * remembers the answers and changes go through the Health app). Returns
 * false only if the sheet couldn't be shown. Apple deliberately doesn't
 * tell apps whether read access was granted, so a "yes" here doesn't mean
 * stats will appear.
 */
export async function requestAppleHealthAccess(): Promise<boolean> {
  const hk = getHealthKit();
  if (!hk) return false;
  return hk.requestAuthorization({
    toShare: [SEXUAL_ACTIVITY],
    toRead: [HEART_RATE, ACTIVE_ENERGY],
  });
}

/* ─────────────────────────────  TIMING  ────────────────────────────── */

/** A pin's timestamp is when it was logged, which is usually right after,
 * so the session is taken to be the `duration` leading up to it. */
function sessionWindow(pin: Pin, fallbackMinutes: number): { start: Date; end: Date } {
  const minutes = DURATIONS.find((d) => d.id === pin.duration)?.minutes ?? fallbackMinutes;
  return {
    start: new Date(pin.timestamp - minutes * 60_000),
    end: new Date(pin.timestamp),
  };
}

/** The time range Session Stats reads Health data for. */
export function getStatsWindow(pin: Pin): { start: Date; end: Date } {
  return sessionWindow(pin, DEFAULT_STATS_WINDOW_MINUTES);
}

const syncIdFor = (pinId: string) => `canoodle-pin-${pinId}`;

/* ─────────────────────────────  WRITING  ───────────────────────────── */

export async function saveSexualActivityForPin(pin: Pin): Promise<void> {
  const hk = getHealthKit();
  if (!hk) return;
  const { start, end } = sessionWindow(pin, 0);
  await hk.saveCategorySample(SEXUAL_ACTIVITY, hk.CategoryValueNotApplicable.notApplicable, start, end, {
    HKSyncIdentifier: syncIdFor(pin.id),
    HKSyncVersion: 1,
  });
}

export async function deleteSexualActivityForPin(pinId: string): Promise<void> {
  const hk = getHealthKit();
  if (!hk) return;
  await hk.deleteObjects(SEXUAL_ACTIVITY, {
    metadata: { withMetadataKey: SYNC_ID_KEY, value: syncIdFor(pinId) },
  });
}

/** One-off "add my existing pins" - safe to repeat thanks to the sync id.
 * Returns how many pins were saved. */
export async function backfillSexualActivity(pins: Pin[]): Promise<number> {
  let saved = 0;
  for (const pin of pins) {
    try {
      await saveSexualActivityForPin(pin);
      saved += 1;
    } catch (err) {
      console.warn(`Couldn't save pin ${pin.id} to Apple Health:`, err);
    }
  }
  return saved;
}

/* ─────────────────────────────  READING  ───────────────────────────── */

export interface SessionStats {
  avgHeartRate: number | null;
  maxHeartRate: number | null;
  activeCalories: number | null;
}

/** Heart rate and active energy for a pin's session window, or null when
 * Health has nothing for it (no tracker worn, access denied - Apple makes
 * those look identical). */
export async function getSessionStats(pin: Pin): Promise<SessionStats | null> {
  if (isHealthPreview) return sampleSessionStats(pin);
  const hk = getHealthKit();
  if (!hk) return null;
  const { start, end } = getStatsWindow(pin);
  const filter = { date: { startDate: start, endDate: end } };

  const [heartRate, energy] = await Promise.all([
    hk.queryStatisticsForQuantity(HEART_RATE, ['discreteAverage', 'discreteMax'], { filter, unit: 'count/min' }),
    hk.queryStatisticsForQuantity(ACTIVE_ENERGY, ['cumulativeSum'], { filter, unit: 'kcal' }),
  ]);

  const stats: SessionStats = {
    avgHeartRate: heartRate.averageQuantity ? Math.round(heartRate.averageQuantity.quantity) : null,
    maxHeartRate: heartRate.maximumQuantity ? Math.round(heartRate.maximumQuantity.quantity) : null,
    // Under 1 kcal is a rounding artefact, not a real reading.
    activeCalories: energy.sumQuantity && energy.sumQuantity.quantity >= 1 ? Math.round(energy.sumQuantity.quantity) : null,
  };
  if (stats.avgHeartRate === null && stats.maxHeartRate === null && stats.activeCalories === null) return null;
  return stats;
}

/** Believable, stable sample stats for a pin - Expo Go previews only (see
 * isHealthPreview). About one pin in seven gets none, like a night without
 * a tracker. */
function sampleSessionStats(pin: Pin): SessionStats | null {
  let hash = 0;
  for (const char of pin.id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const roll = (n: number) => (hash = (hash * 1103515245 + 12345) >>> 0) % n;
  if (roll(7) === 0) return null;
  const minutes = DURATIONS.find((d) => d.id === pin.duration)?.minutes ?? DEFAULT_STATS_WINDOW_MINUTES;
  const avgHeartRate = 88 + roll(34);
  return {
    avgHeartRate,
    maxHeartRate: avgHeartRate + 14 + roll(30),
    activeCalories: Math.round(Math.min(minutes, 60) * (3 + roll(4)) + roll(25)),
  };
}
