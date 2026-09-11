import { supabase } from '@/lib/supabase';
import type { Database } from '@/src/integrations/supabase/types';
import type { User } from '@/types';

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
  star_ratings: { one: number; two: number; three: number; four: number; five: number };
  is_private: boolean;
}

function rowToUser(row: ProfileRow): User {
  return {
    id: row.id,
    username: row.username ?? '',
    email: row.email ?? '',
    bio: row.bio ?? '',
    profileImage: row.profile_image ?? null,
    shagsCount: row.shags_count ?? 0,
    singlePlayerCount: row.single_player_count ?? 0,
    starRatings: row.star_ratings ?? { one: 0, two: 0, three: 0, four: 0, five: 0 },
    isPrivate: row.is_private ?? false,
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
    star_ratings: user.starRatings,
    is_private: user.isPrivate,
  };
}

export async function saveUserProfile(user: User): Promise<void> {
  console.log('Supabase: Saving user profile for UID:', user.id);
  const row = userToRow(user);
  const { error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: row.id,
        username: row.username,
        email: row.email,
        bio: row.bio,
        profile_image: row.profile_image,
        shags_count: row.shags_count,
        single_player_count: row.single_player_count,
        star_ratings: row.star_ratings,
        is_private: row.is_private,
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

export async function getUserProfile(uid: string): Promise<User | null> {
  console.log('Supabase: Fetching user profile for UID:', uid);
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', uid)
    .maybeSingle();

  if (error) {
    console.error('Supabase: Error fetching user profile:', error.message);
    throw error;
  }

  if (!data) {
    console.log('Supabase: No profile found for UID:', uid);
    return null;
  }

  console.log('Supabase: Found profile for UID:', uid, 'username:', data.username);
  return rowToUser(data as unknown as ProfileRow);
}

export async function updateUserProfile(uid: string, updates: Partial<User>): Promise<void> {
  console.log('Supabase: Updating user profile for UID:', uid);
  const updateData: Database['public']['Tables']['profiles']['Update'] = {
    updated_at: new Date().toISOString(),
  };

  if (updates.username !== undefined) updateData.username = updates.username;
  if (updates.email !== undefined) updateData.email = updates.email;
  if (updates.bio !== undefined) updateData.bio = updates.bio;
  if (updates.profileImage !== undefined) updateData.profile_image = updates.profileImage;
  if (updates.shagsCount !== undefined) updateData.shags_count = updates.shagsCount;
  if (updates.singlePlayerCount !== undefined) updateData.single_player_count = updates.singlePlayerCount;
  if (updates.starRatings !== undefined) updateData.star_ratings = updates.starRatings;
  if (updates.isPrivate !== undefined) updateData.is_private = updates.isPrivate;

  const { error } = await supabase.from('profiles').update(updateData).eq('id', uid);
  if (error) {
    console.error('Supabase: Error updating user profile:', error.message);
    throw error;
  }
  console.log('Supabase: User profile updated for UID:', uid);
}

export async function searchUsers(
  queryStr: string,
  excludeIds: string[] = [],
): Promise<Pick<User, 'id' | 'username' | 'profileImage' | 'bio'>[]> {
  console.log('Supabase: Searching users with query:', queryStr);
  const q = queryStr.toLowerCase().trim();
  if (!q) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, profile_image, bio')
    .or(`username.ilike.%${q}%,email.ilike.%${q}%`)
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
