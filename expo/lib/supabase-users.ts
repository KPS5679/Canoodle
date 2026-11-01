import { supabase } from '@/lib/supabase';
import type { Database } from '@/src/integrations/supabase/types';
import type { BlockedUser, PrivacyMode, RelationshipStatus, User } from '@/types';

/**
 * Supabase-backed user profile operations.
 * Replaces the Firestore user profile functions.
 * Profiles are keyed by Firebase Auth UID (stored as text in the `profiles` table).
 */

interface ProfileRow {
  id: string;
  username: string;
  email: string;
  bio: string;
  profile_image: string | null;
  shags_count: number;
  single_player_count: number;
  authenticated_shags_count: number;
  star_ratings: { one: number; two: number; three: number; four: number; five: number };
  privacy_mode: string;
  relationship_status?: string | null;
  is_sample?: boolean;
}

/** The always-visible identity subset (see `profiles_public` in the privacy
 * migration) - used when the full row is locked by privacy_mode/blocking. */
interface PublicProfileRow {
  id: string;
  username: string;
  profile_image: string | null;
  bio: string;
  privacy_mode: string;
  relationship_status: string | null;
  is_sample: boolean;
}

const ZERO_STAR_RATINGS = { one: 0, two: 0, three: 0, four: 0, five: 0 };

function rowToUser(row: ProfileRow): User {
  return {
    id: row.id,
    username: row.username ?? '',
    email: row.email ?? '',
    bio: row.bio ?? '',
    profileImage: row.profile_image ?? null,
    shagsCount: row.shags_count ?? 0,
    singlePlayerCount: row.single_player_count ?? 0,
    authenticatedShagsCount: row.authenticated_shags_count ?? 0,
    starRatings: row.star_ratings ?? ZERO_STAR_RATINGS,
    privacyMode: (row.privacy_mode as PrivacyMode) ?? 'public',
    relationshipStatus: (row.relationship_status as RelationshipStatus | null) ?? null,
    isSample: row.is_sample ?? false,
  };
}

/** Builds the "locked" shape of a User from the public-identity view alone -
 * same idea as the friend-fallback shape this screen already used before:
 * real identity, zeroed-out stats, so the UI's existing privacy checks keep
 * working without needing to know *why* the full row wasn't available. */
function publicRowToUser(row: PublicProfileRow): User {
  return {
    id: row.id,
    username: row.username ?? '',
    email: '',
    bio: row.bio ?? '',
    profileImage: row.profile_image ?? null,
    shagsCount: 0,
    singlePlayerCount: 0,
    authenticatedShagsCount: 0,
    starRatings: ZERO_STAR_RATINGS,
    privacyMode: (row.privacy_mode as PrivacyMode) ?? 'public',
    relationshipStatus: (row.relationship_status as RelationshipStatus | null) ?? null,
    isSample: row.is_sample ?? false,
  };
}

function userToRow(user: User): Omit<ProfileRow, 'id'> & { id: string } {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    bio: user.bio,
    profile_image: user.profileImage,
    shags_count: user.shagsCount,
    single_player_count: user.singlePlayerCount,
    authenticated_shags_count: user.authenticatedShagsCount,
    star_ratings: user.starRatings,
    privacy_mode: user.privacyMode,
  };
}

/** Every profile column the app may read. Email is deliberately absent:
 * the API no longer lets anyone select it (see
 * supabase-migration-11-security-hardening.sql), and the signed-in user's
 * own email comes from their auth session instead. */
const PROFILE_COLUMNS =
  'id, username, bio, profile_image, privacy_mode, is_private, shags_count, single_player_count, authenticated_shags_count, star_ratings, created_at, updated_at, relationship_status, is_sample';

export async function saveUserProfile(user: User): Promise<void> {
  console.log('Supabase: Saving user profile for UID:', user.id);
  const row = userToRow(user);
  const { error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: row.id,
        username: row.username,
        bio: row.bio,
        profile_image: row.profile_image,
        shags_count: row.shags_count,
        single_player_count: row.single_player_count,
        authenticated_shags_count: row.authenticated_shags_count,
        star_ratings: row.star_ratings,
        privacy_mode: row.privacy_mode,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  if (error) {
    console.error('Supabase: Error saving user profile:', error.message);
    throw error;
  }
  console.log('Supabase: User profile saved successfully for UID:', user.id);
}

/**
 * Fetch a user's profile. Tries the full row first (works for yourself,
 * or anyone else whose privacy_mode + friendship lets you see it); if RLS
 * returns nothing - because it's a Friends/Secret Diary profile you're not
 * entitled to the stats for, or because it truly doesn't exist, or because
 * one of you has blocked the other - falls back to the always-visible
 * identity view so a private (but not blocked/nonexistent) profile still
 * renders its shell with stats locked, exactly like the app already showed
 * for a private profile before this was enforced server-side. Returns null
 * only when even the identity view comes back empty (no such user, or a
 * block either direction).
 */
export async function getUserProfile(uid: string): Promise<User | null> {
  console.log('Supabase: Fetching user profile for UID:', uid);
  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', uid)
    .maybeSingle();

  if (error) {
    console.error('Supabase: Error fetching user profile:', error.message);
    throw error;
  }

  if (data) {
    console.log('Supabase: Found full profile for UID:', uid, 'username:', data.username);
    return rowToUser(data as unknown as ProfileRow);
  }

  const { data: pub, error: pubErr } = await supabase
    .from('profiles_public')
    .select('*')
    .eq('id', uid)
    .maybeSingle();

  if (pubErr) {
    console.error('Supabase: Error fetching public profile:', pubErr.message);
    throw pubErr;
  }

  if (!pub) {
    console.log('Supabase: No profile found (or blocked) for UID:', uid);
    return null;
  }

  console.log('Supabase: Found locked (identity-only) profile for UID:', uid);
  return publicRowToUser(pub as unknown as PublicProfileRow);
}

export async function updateUserProfile(uid: string, updates: Partial<User>): Promise<void> {
  console.log('Supabase: Updating user profile for UID:', uid);
  const updateData: Database['public']['Tables']['profiles']['Update'] = {
    updated_at: new Date().toISOString(),
  };

  if (updates.username !== undefined) updateData.username = updates.username;
  if (updates.bio !== undefined) updateData.bio = updates.bio;
  if (updates.profileImage !== undefined) updateData.profile_image = updates.profileImage;
  if (updates.shagsCount !== undefined) updateData.shags_count = updates.shagsCount;
  if (updates.singlePlayerCount !== undefined) updateData.single_player_count = updates.singlePlayerCount;
  // authenticatedShagsCount is intentionally NOT settable here - it's only
  // ever incremented server-side inside accept_shag_authentication(), never
  // by a client read-modify-write (see supabase-data.ts).
  if (updates.starRatings !== undefined) updateData.star_ratings = updates.starRatings;
  if (updates.privacyMode !== undefined) updateData.privacy_mode = updates.privacyMode;

  const { error } = await supabase.from('profiles').update(updateData).eq('id', uid);
  if (error) {
    console.error('Supabase: Error updating user profile:', error.message);
    throw error;
  }
  console.log('Supabase: User profile updated for UID:', uid);
}

/** Searches the always-visible identity view, so privacy_mode never affects
 * whether someone can be found/friended, and a blocked pair never finds
 * each other. Username only - email search was dropped since email isn't
 * part of the identity view (it was never meant to be publicly readable in
 * the first place). */
export async function searchUsers(
  queryStr: string,
  excludeIds: string[] = [],
): Promise<Pick<User, 'id' | 'username' | 'profileImage' | 'bio'>[]> {
  console.log('Supabase: Searching users with query:', queryStr);
  const q = queryStr.toLowerCase().trim();
  if (!q) return [];

  const { data, error } = await supabase
    .from('profiles_public')
    .select('id, username, profile_image, bio')
    .ilike('username', `%${q}%`)
    .limit(20);

  if (error) {
    console.error('Supabase: Error searching users:', error.message);
    throw error;
  }

  if (!data) return [];

  const excludeSet = new Set(excludeIds);
  const results = data
    .filter((row) => !excludeSet.has(row.id))
    .map((row) => ({
      id: row.id,
      username: row.username ?? '',
      profileImage: row.profile_image ?? null,
      bio: row.bio ?? '',
    }));

  console.log('Supabase: Search returned', results.length, 'results');
  return results;
}

/* ─────────────────────────────  BLOCK / REPORT  ────────────────────────── */

/** Block a user: also removes any existing friendship and cancels pending
 * friend requests between the two of you (server-side, see block_user in
 * the privacy migration). */
export async function blockUser(userId: string): Promise<void> {
  const { error } = await supabase.rpc('block_user', { p_user_id: userId });
  if (error) {
    console.error('Supabase: Error blocking user:', error.message);
    throw error;
  }
}

export async function unblockUser(userId: string): Promise<void> {
  const { error } = await supabase.rpc('unblock_user', { p_user_id: userId });
  if (error) {
    console.error('Supabase: Error unblocking user:', error.message);
    throw error;
  }
}

/** Files a report. There's no admin/review screen yet - reports land in the
 * `reports` table and are only readable by the person who filed them, so
 * reviewing them today means querying that table directly in Supabase. */
export async function reportUser(userId: string, reason: string, details: string = ''): Promise<void> {
  const { error } = await supabase.rpc('report_user', { p_user_id: userId, p_reason: reason, p_details: details });
  if (error) {
    console.error('Supabase: Error reporting user:', error.message);
    throw error;
  }
}

export async function fetchBlockedUsers(): Promise<BlockedUser[]> {
  const { data, error } = await supabase.rpc('get_blocked_users');
  if (error) {
    console.error('Supabase: Error fetching blocked users:', error.message);
    throw error;
  }
  return (data ?? []).map((row: { id: string; username: string; profile_image: string | null }) => ({
    id: row.id,
    username: row.username ?? '',
    profileImage: row.profile_image ?? null,
  }));
}
