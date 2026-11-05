import { getHighlights } from '@/lib/activity-stats';
import type { Pin } from '@/types';

/**
 * The numbers on the shareable stats card (app/share-stats.tsx). Only
 * aggregates - no positions, partners, descriptions or exact places beyond
 * the user's top-rated city - so the card is safe to post anywhere.
 */
export interface ShareStats {
  pins: number;
  /** Pins a tagged partner confirmed (always 0 for Single Player pins). */
  verified: number;
  places: number;
  cities: number;
  topCity: string | null;
  averageRating: number | null;
  busiestWeekday: string | null;
  favouriteTimeOfDay: string | null;
}

/**
 * The city in a pin's location name. add-pin.tsx builds names as
 * "place, city, region" ("Main St, Durham, NH"), so with three or more parts
 * the city is second to last; with two ("Gràcia, Barcelona") it's the last,
 * unless that's a region code like "NH".
 */
export function cityOf(locationName: string): string {
  const parts = locationName.split(',').map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 3) return parts[parts.length - 2];
  if (parts.length === 2) return /^[A-Z]{2,3}$/.test(parts[1]) ? parts[0] : parts[1];
  return parts[0] ?? '';
}

export function getShareStats(pins: Pin[]): ShareStats {
  const places = new Set(pins.map((pin) => pin.locationName.trim().toLowerCase()));

  const byCity = new Map<string, { name: string; total: number; count: number }>();
  for (const pin of pins) {
    const name = cityOf(pin.locationName);
    if (!name || name === 'Current Location') continue;
    const key = name.toLowerCase();
    const entry = byCity.get(key) ?? { name, total: 0, count: 0 };
    entry.total += pin.rating;
    entry.count += 1;
    byCity.set(key, entry);
  }
  // Best average rating; more visits breaks ties.
  let top: { name: string; average: number; count: number } | null = null;
  for (const { name, total, count } of byCity.values()) {
    const average = total / count;
    if (!top || average > top.average || (average === top.average && count > top.count)) {
      top = { name, average, count };
    }
  }

  const highlights = getHighlights(pins);
  return {
    pins: pins.length,
    verified: pins.filter((pin) => pin.isAuthenticated).length,
    places: places.size,
    cities: byCity.size,
    topCity: top?.name ?? null,
    averageRating: pins.length ? pins.reduce((sum, pin) => sum + pin.rating, 0) / pins.length : null,
    busiestWeekday: highlights.busiestWeekday,
    favouriteTimeOfDay: highlights.favouriteTimeOfDay?.label ?? null,
  };
}
