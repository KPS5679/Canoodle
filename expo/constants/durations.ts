/**
 * How long a shag lasted, picked from fixed ranges when dropping a pin.
 * Optional - pins.duration is null when the user skips it (and for every
 * pin dropped before this existed). The ids are what's stored in the
 * database, so never rename one; add a new id instead.
 *
 * `minutes` is a rough midpoint used only to estimate an average time.
 */
export const DURATIONS = [
  { id: 'under-1', label: '< 1 min', minutes: 0.5 },
  { id: '1-5', label: '1–5 min', minutes: 3 },
  { id: '5-10', label: '5–10 min', minutes: 7.5 },
  { id: '10-15', label: '10–15 min', minutes: 12.5 },
  { id: '15-20', label: '15–20 min', minutes: 17.5 },
  { id: '20-30', label: '20–30 min', minutes: 25 },
  { id: '30-45', label: '30–45 min', minutes: 37.5 },
  { id: '45-60', label: '45–60 min', minutes: 52.5 },
  { id: '60-plus', label: '60+ min', minutes: 75 },
] as const;

export type DurationId = (typeof DURATIONS)[number]['id'];

export function getDurationLabel(id: string | null | undefined): string | null {
  if (!id) return null;
  return DURATIONS.find((d) => d.id === id)?.label ?? null;
}
