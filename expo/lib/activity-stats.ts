import type { Pin } from '@/types';
import type { SessionStats } from '@/lib/apple-health';

/**
 * The maths behind the Health & Activity screen: Apple Health-style time
 * ranges (D / W / M / 6M / Y), the buckets each range's chart is split
 * into, and the totals and highlights computed from pins (and, when Apple
 * Health is connected, each pin's Session Stats). Everything here is plain
 * functions over plain data, so it has no React or native dependencies.
 *
 * Weeks start on Sunday, like the iOS calendar in the US.
 */

export type ActivityRange = 'D' | 'W' | 'M' | '6M' | 'Y';

export const ACTIVITY_RANGES: { value: ActivityRange; label: string }[] = [
  { value: 'D', label: 'D' },
  { value: 'W', label: 'W' },
  { value: 'M', label: 'M' },
  { value: '6M', label: '6M' },
  { value: 'Y', label: 'Y' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_MS = 24 * 60 * 60 * 1000;

/* ─────────────────────────────  DATES  ─────────────────────────────── */

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
const startOfWeek = (d: Date) => addDays(startOfDay(d), -d.getDay());
const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const addMonths = (d: Date, months: number) => new Date(d.getFullYear(), d.getMonth() + months, 1);

function formatHour(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** "Oct 12–18, 2026", "Sep 28 – Oct 4, 2026", "Dec 28, 2025 – Jan 3, 2026". */
function formatDayRange(start: Date, endInclusive: Date): string {
  const sameYear = start.getFullYear() === endInclusive.getFullYear();
  const sameMonth = sameYear && start.getMonth() === endInclusive.getMonth();
  if (sameMonth) {
    return `${MONTHS[start.getMonth()]} ${start.getDate()}–${endInclusive.getDate()}, ${start.getFullYear()}`;
  }
  const from = `${MONTHS[start.getMonth()]} ${start.getDate()}${sameYear ? '' : `, ${start.getFullYear()}`}`;
  return `${from} – ${MONTHS[endInclusive.getMonth()]} ${endInclusive.getDate()}, ${endInclusive.getFullYear()}`;
}

/* ─────────────────────────────  PERIODS  ───────────────────────────── */

export interface Period {
  start: Date;
  /** Exclusive. */
  end: Date;
  label: string;
}

/** The period of `range` that contains `anchor` - the day, the week, the
 * calendar month, the six months ending with anchor's month, or the year. */
export function getPeriod(range: ActivityRange, anchor: Date, now: Date = new Date()): Period {
  switch (range) {
    case 'D': {
      const start = startOfDay(anchor);
      const today = startOfDay(now);
      const label = start.getTime() === today.getTime()
        ? 'Today'
        : start.getTime() === addDays(today, -1).getTime()
          ? 'Yesterday'
          : `${WEEKDAYS[start.getDay()]}, ${MONTHS[start.getMonth()]} ${start.getDate()}, ${start.getFullYear()}`;
      return { start, end: addDays(start, 1), label };
    }
    case 'W': {
      const start = startOfWeek(anchor);
      return { start, end: addDays(start, 7), label: formatDayRange(start, addDays(start, 6)) };
    }
    case 'M': {
      const start = startOfMonth(anchor);
      return { start, end: addMonths(start, 1), label: `${MONTHS_LONG[start.getMonth()]} ${start.getFullYear()}` };
    }
    case '6M': {
      const first = addMonths(startOfMonth(anchor), -5);
      const last = startOfMonth(anchor);
      const label = first.getFullYear() === last.getFullYear()
        ? `${MONTHS[first.getMonth()]}–${MONTHS[last.getMonth()]} ${last.getFullYear()}`
        : `${MONTHS[first.getMonth()]} ${first.getFullYear()} – ${MONTHS[last.getMonth()]} ${last.getFullYear()}`;
      // Whole weeks, so the first and last bars aren't partial.
      return { start: startOfWeek(first), end: addMonths(last, 1), label };
    }
    case 'Y': {
      const start = new Date(anchor.getFullYear(), 0, 1);
      return { start, end: new Date(anchor.getFullYear() + 1, 0, 1), label: String(anchor.getFullYear()) };
    }
  }
}

/** Moves the anchor one period back (-1) or forward (+1). */
export function shiftAnchor(range: ActivityRange, anchor: Date, direction: -1 | 1): Date {
  switch (range) {
    case 'D': return addDays(anchor, direction);
    case 'W': return addDays(anchor, 7 * direction);
    case 'M': return addMonths(anchor, direction);
    case '6M': return addMonths(anchor, 6 * direction);
    case 'Y': return new Date(anchor.getFullYear() + direction, 0, 1);
  }
}

/** True when the period after this one would start in the future. */
export function isLatestPeriod(range: ActivityRange, anchor: Date, now: Date = new Date()): boolean {
  return getPeriod(range, shiftAnchor(range, anchor, 1), now).start.getTime() > now.getTime();
}

/* ─────────────────────────────  BUCKETS  ───────────────────────────── */

export interface Bucket {
  start: number;
  /** Exclusive. */
  end: number;
  /** Shown under the chart; null for bars that go unlabelled. */
  axisLabel: string | null;
  /** Shown in the chart header when the bar is selected. */
  title: string;
}

/** The chart's bars: hours for D, days for W and M, weeks for 6M and
 * months for Y. */
export function getBuckets(range: ActivityRange, period: Period): Bucket[] {
  const buckets: Bucket[] = [];
  const { start, end } = period;

  if (range === 'D') {
    for (let hour = 0; hour < 24; hour += 1) {
      const from = new Date(start.getFullYear(), start.getMonth(), start.getDate(), hour);
      buckets.push({
        start: from.getTime(),
        end: new Date(start.getFullYear(), start.getMonth(), start.getDate(), hour + 1).getTime(),
        axisLabel: hour % 6 === 0 ? formatHour(hour) : null,
        title: `${formatHour(hour)} – ${formatHour((hour + 1) % 24)}`,
      });
    }
    return buckets;
  }

  if (range === 'W' || range === 'M') {
    for (let day = start; day < end; day = addDays(day, 1)) {
      const dayOfMonth = day.getDate();
      buckets.push({
        start: day.getTime(),
        end: addDays(day, 1).getTime(),
        axisLabel: range === 'W'
          ? WEEKDAYS[day.getDay()]
          : [1, 8, 15, 22, 29].includes(dayOfMonth) ? String(dayOfMonth) : null,
        title: `${WEEKDAYS[day.getDay()]}, ${MONTHS[day.getMonth()]} ${dayOfMonth}`,
      });
    }
    return buckets;
  }

  if (range === '6M') {
    let lastLabelledMonth = -1;
    for (let week = start; week < end; week = addDays(week, 7)) {
      // Label a week with the month that starts in it.
      const monthStart = [0, 1, 2, 3, 4, 5, 6]
        .map((offset) => addDays(week, offset))
        .find((d) => d.getDate() === 1 && d < end);
      const labelMonth = monthStart ? monthStart.getMonth() : -1;
      const showLabel = monthStart !== undefined && labelMonth !== lastLabelledMonth;
      if (showLabel) lastLabelledMonth = labelMonth;
      buckets.push({
        start: week.getTime(),
        end: addDays(week, 7).getTime(),
        axisLabel: showLabel ? MONTHS[labelMonth] : null,
        title: `Week of ${MONTHS[week.getMonth()]} ${week.getDate()}`,
      });
    }
    return buckets;
  }

  for (let month = 0; month < 12; month += 1) {
    const from = new Date(start.getFullYear(), month, 1);
    buckets.push({
      start: from.getTime(),
      end: new Date(start.getFullYear(), month + 1, 1).getTime(),
      axisLabel: MONTHS[month].charAt(0),
      title: `${MONTHS_LONG[month]} ${start.getFullYear()}`,
    });
  }
  return buckets;
}

const inBucket = (pin: Pin, bucket: { start: number; end: number }) =>
  pin.timestamp >= bucket.start && pin.timestamp < bucket.end;

export function pinsInPeriod(pins: Pin[], period: Period): Pin[] {
  return pins.filter((pin) => inBucket(pin, { start: period.start.getTime(), end: period.end.getTime() }));
}

export function countByBucket(pins: Pin[], buckets: Bucket[]): number[] {
  return buckets.map((bucket) => pins.filter((pin) => inBucket(pin, bucket)).length);
}

/* ───────────────────────────  TIME OF DAY  ─────────────────────────── */

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export const TIMES_OF_DAY: { id: TimeOfDay; label: string; hours: string }[] = [
  { id: 'morning', label: 'Morning', hours: '5 AM – 12 PM' },
  { id: 'afternoon', label: 'Afternoon', hours: '12 – 5 PM' },
  { id: 'evening', label: 'Evening', hours: '5 – 9 PM' },
  { id: 'night', label: 'Night', hours: '9 PM – 5 AM' },
];

export function timeOfDay(timestamp: number): TimeOfDay {
  const hour = new Date(timestamp).getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function countByTimeOfDay(pins: Pin[]): Record<TimeOfDay, number> {
  const counts: Record<TimeOfDay, number> = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  for (const pin of pins) counts[timeOfDay(pin.timestamp)] += 1;
  return counts;
}

/* ─────────────────────────────  GOALS  ─────────────────────────────── */

/** Sessions in the week containing `now`. */
export function sessionsThisWeek(pins: Pin[], now: Date = new Date()): number {
  const start = startOfWeek(now).getTime();
  return pins.filter((pin) => pin.timestamp >= start && pin.timestamp < start + 7 * DAY_MS).length;
}

/**
 * Consecutive weeks with at least `goal` sessions. The current week only
 * counts once it's met - an unfinished week doesn't break the streak.
 */
export function weeklyStreak(pins: Pin[], goal: number, now: Date = new Date()): { current: number; best: number } {
  if (pins.length === 0 || goal < 1) return { current: 0, best: 0 };
  const thisWeek = startOfWeek(now);
  const weekIndex = (timestamp: number) => Math.round((thisWeek.getTime() - startOfWeek(new Date(timestamp)).getTime()) / (7 * DAY_MS));
  const perWeek = new Map<number, number>();
  for (const pin of pins) {
    const index = weekIndex(pin.timestamp);
    if (index >= 0) perWeek.set(index, (perWeek.get(index) ?? 0) + 1);
  }
  const oldest = Math.max(...perWeek.keys());
  const met = (index: number) => (perWeek.get(index) ?? 0) >= goal;

  let current = 0;
  for (let index = met(0) ? 0 : 1; index <= oldest && met(index); index += 1) current += 1;

  let best = 0;
  let run = 0;
  for (let index = oldest; index >= 0; index -= 1) {
    run = met(index) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current, best };
}

/* ───────────────────────────  HIGHLIGHTS  ──────────────────────────── */

export interface Highlights {
  busiestWeekday: string | null;
  favouriteTimeOfDay: (typeof TIMES_OF_DAY)[number] | null;
  /** Sessions per week over the last 12 weeks. */
  weeklyAverage: number;
}

export function getHighlights(pins: Pin[], now: Date = new Date()): Highlights {
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
  for (const pin of pins) weekdayCounts[new Date(pin.timestamp).getDay()] += 1;
  const busiest = weekdayCounts.indexOf(Math.max(...weekdayCounts));

  const timeCounts = countByTimeOfDay(pins);
  const favourite = TIMES_OF_DAY.reduce<(typeof TIMES_OF_DAY)[number] | null>(
    (best, t) => (timeCounts[t.id] > (best ? timeCounts[best.id] : 0) ? t : best),
    null,
  );

  const twelveWeeksAgo = addDays(startOfWeek(now), -77).getTime();
  const recent = pins.filter((pin) => pin.timestamp >= twelveWeeksAgo).length;

  return {
    busiestWeekday: pins.length ? WEEKDAYS_LONG[busiest] : null,
    favouriteTimeOfDay: favourite,
    weeklyAverage: recent / 12,
  };
}

/* ──────────────────────────────  HEALTH  ───────────────────────────── */

export interface HealthSummary {
  /** Sessions that had any Health data. */
  sessionsWithData: number;
  avgHeartRate: number | null;
  peakHeartRate: number | null;
  totalCalories: number;
  avgCaloriesPerSession: number | null;
}

type StatsLookup = (pin: Pin) => SessionStats | null | undefined;

export function summariseHealth(pins: Pin[], statsFor: StatsLookup): HealthSummary {
  let withData = 0;
  let heartRateSum = 0;
  let heartRateCount = 0;
  let peak: number | null = null;
  let calories = 0;
  let calorieSessions = 0;

  for (const pin of pins) {
    const stats = statsFor(pin);
    if (!stats) continue;
    withData += 1;
    if (stats.avgHeartRate !== null) {
      heartRateSum += stats.avgHeartRate;
      heartRateCount += 1;
    }
    if (stats.maxHeartRate !== null) peak = Math.max(peak ?? 0, stats.maxHeartRate);
    if (stats.activeCalories !== null) {
      calories += stats.activeCalories;
      calorieSessions += 1;
    }
  }

  return {
    sessionsWithData: withData,
    avgHeartRate: heartRateCount ? Math.round(heartRateSum / heartRateCount) : null,
    peakHeartRate: peak,
    totalCalories: calories,
    avgCaloriesPerSession: calorieSessions ? Math.round(calories / calorieSessions) : null,
  };
}

export function caloriesByBucket(pins: Pin[], buckets: Bucket[], statsFor: StatsLookup): number[] {
  return buckets.map((bucket) =>
    pins.filter((pin) => inBucket(pin, bucket)).reduce((sum, pin) => sum + (statsFor(pin)?.activeCalories ?? 0), 0),
  );
}

/** Per bucket, the lowest session average and the highest session peak -
 * drawn as a range bar like Apple Health's heart rate chart. */
export function heartRateByBucket(pins: Pin[], buckets: Bucket[], statsFor: StatsLookup): ({ low: number; high: number } | null)[] {
  return buckets.map((bucket) => {
    let low: number | null = null;
    let high: number | null = null;
    for (const pin of pins.filter((p) => inBucket(p, bucket))) {
      const stats = statsFor(pin);
      if (!stats) continue;
      const avg = stats.avgHeartRate ?? stats.maxHeartRate;
      const max = stats.maxHeartRate ?? stats.avgHeartRate;
      if (avg !== null) low = Math.min(low ?? avg, avg);
      if (max !== null) high = Math.max(high ?? max, max);
    }
    return low !== null && high !== null ? { low, high } : null;
  });
}

/**
 * Rough everyday equivalents for a calorie total. Deliberately loose - the
 * point is a feel for the number, not nutrition advice.
 */
export function calorieEquivalents(kcal: number): { label: string; value: string }[] {
  const PIZZA_SLICE_KCAL = 285;
  const BRISK_WALK_KCAL_PER_MIN = 4.5;
  const slices = kcal / PIZZA_SLICE_KCAL;
  const walkMinutes = Math.round(kcal / BRISK_WALK_KCAL_PER_MIN);
  return [
    { label: 'slices of pizza', value: slices < 10 ? slices.toFixed(1).replace(/\.0$/, '') : String(Math.round(slices)) },
    {
      label: 'brisk walking',
      value: walkMinutes >= 60 ? `${Math.floor(walkMinutes / 60)} hr ${walkMinutes % 60} min` : `${walkMinutes} min`,
    },
  ];
}
