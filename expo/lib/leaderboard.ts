import { supabase } from '@/lib/supabase';

/** Leaderboards from get_leaderboard() (supabase-migration-17). */
export type Board = 'verified' | 'cities' | 'streak' | 'rating' | 'solo';
export type BoardPeriod = 'week' | 'all';
export type BoardScope = 'global' | 'friends';

export const BOARDS: { id: Board; label: string; emoji: string; unit: (value: number) => string; empty: string }[] = [
  { id: 'verified', label: 'Verified', emoji: '✅', unit: () => 'verified', empty: 'Get a pin verified by your partner to join this board.' },
  { id: 'cities', label: 'Cities', emoji: '🌍', unit: (v) => (v === 1 ? 'city' : 'cities'), empty: 'Drop a pin somewhere new to join this board.' },
  { id: 'streak', label: 'Streak', emoji: '🔥', unit: (v) => (v === 1 ? 'week' : 'weeks'), empty: 'Log a pin this week to start a streak.' },
  { id: 'rating', label: 'Rating', emoji: '⭐', unit: () => 'avg', empty: 'Rate 3 or more pins to join this board.' },
  { id: 'solo', label: 'Solo', emoji: '🎮', unit: (v) => (v === 1 ? 'session' : 'sessions'), empty: 'Log a solo session to join this board.' },
];

export interface LeaderboardRow {
  id: string;
  username: string;
  profileImage: string | null;
  value: number;
  /** Null when the user is at zero (only ever the caller's own row). */
  rank: number | null;
  previousRank: number | null;
  isMe: boolean;
}

export async function fetchLeaderboard(board: Board, period: BoardPeriod, scope: BoardScope): Promise<LeaderboardRow[]> {
  const { data, error } = await supabase.rpc('get_leaderboard', { p_board: board, p_period: period, p_scope: scope });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    username: row.username ?? '',
    profileImage: row.profile_image ?? null,
    value: Number(row.value),
    rank: row.rank ?? null,
    previousRank: row.previous_rank ?? null,
    isMe: row.is_me,
  }));
}

export function formatBoardValue(board: Board, value: number): string {
  return board === 'rating' ? value.toFixed(1) : String(value);
}

/** "↑2", "↓1", "NEW" or null, comparing with the earlier rank. */
export function movement(row: LeaderboardRow): { label: string; direction: 'up' | 'down' | 'new' } | null {
  if (row.rank === null) return null;
  if (row.previousRank === null) return { label: 'NEW', direction: 'new' };
  const change = row.previousRank - row.rank;
  if (change > 0) return { label: `↑${change}`, direction: 'up' };
  if (change < 0) return { label: `↓${-change}`, direction: 'down' };
  return null;
}
