import { supabase } from '@/lib/supabase';
import type { Gender, ProfileDetails, RelationshipStatus } from '@/types';

/**
 * The signed-in user's private profile details (date of birth, country,
 * gender, relationship status). Owner-only in the database - see
 * supabase-migration-15-profile-details.sql. Relationship status is copied
 * to the public profile by a trigger while showRelationshipStatus is on.
 */

export const MIN_AGE = 18;

export const profileDetailsQueryKey = (userId: string | undefined) => ['profileDetails', userId] as const;

interface ProfileDetailsRow {
  birth_date: string;
  country: string;
  gender: string | null;
  relationship_status: string | null;
  show_relationship_status: boolean;
}

/** Null when the user hasn't filled them in yet (onboarding asks). */
export async function fetchProfileDetails(userId: string): Promise<ProfileDetails | null> {
  const { data, error } = await supabase
    .from('profile_details')
    .select('birth_date, country, gender, relationship_status, show_relationship_status')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as ProfileDetailsRow;
  return {
    birthDate: row.birth_date,
    country: row.country,
    gender: (row.gender as Gender | null) ?? null,
    relationshipStatus: (row.relationship_status as RelationshipStatus | null) ?? null,
    showRelationshipStatus: row.show_relationship_status,
  };
}

export async function saveProfileDetails(userId: string, details: ProfileDetails): Promise<void> {
  const { error } = await supabase.from('profile_details').upsert(
    {
      user_id: userId,
      birth_date: details.birthDate,
      country: details.country,
      gender: details.gender,
      relationship_status: details.relationshipStatus,
      show_relationship_status: details.showRelationshipStatus,
    },
    { onConflict: 'user_id' },
  );
  if (error) throw error;
}

/** Local calendar date as YYYY-MM-DD (not toISOString, which is UTC and can
 * land on the wrong day). */
export function toDateString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDateString(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function ageOn(birthDate: Date, today: Date = new Date()): number {
  let age = today.getFullYear() - birthDate.getFullYear();
  const beforeBirthday =
    today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

/** The latest date of birth that is still 18 today. */
export function latestAdultBirthDate(today: Date = new Date()): Date {
  return new Date(today.getFullYear() - MIN_AGE, today.getMonth(), today.getDate());
}
