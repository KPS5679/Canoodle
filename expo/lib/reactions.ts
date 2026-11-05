import { supabase } from '@/lib/supabase';
import type { ReactionEmoji } from '@/types';

/** Emoji reactions on feed posts (supabase-migration-17). One per person per post. */
export const REACTIONS: ReactionEmoji[] = ['🔥', '😍', '😂', '👏', '🥵'];

export interface PostReactions {
  /** Emoji -> how many people picked it, most popular first. */
  counts: { emoji: ReactionEmoji; count: number }[];
  mine: ReactionEmoji | null;
}

export async function fetchReactions(postIds: string[], userId: string): Promise<Record<string, PostReactions>> {
  if (postIds.length === 0) return {};
  const { data, error } = await supabase
    .from('post_reactions')
    .select('post_id, user_id, emoji')
    .in('post_id', postIds);
  if (error) throw error;

  const byPost: Record<string, Map<ReactionEmoji, number>> = {};
  const mine: Record<string, ReactionEmoji> = {};
  for (const row of data ?? []) {
    const emoji = row.emoji as ReactionEmoji;
    const counts = (byPost[row.post_id] ??= new Map());
    counts.set(emoji, (counts.get(emoji) ?? 0) + 1);
    if (row.user_id === userId) mine[row.post_id] = emoji;
  }
  const result: Record<string, PostReactions> = {};
  for (const postId of postIds) {
    const counts = [...(byPost[postId]?.entries() ?? [])]
      .map(([emoji, count]) => ({ emoji, count }))
      .sort((a, b) => b.count - a.count);
    result[postId] = { counts, mine: mine[postId] ?? null };
  }
  return result;
}

/** Set (or with null, remove) the user's reaction on a post. */
export async function setReaction(postId: string, userId: string, emoji: ReactionEmoji | null): Promise<void> {
  if (emoji === null) {
    const { error } = await supabase.from('post_reactions').delete().eq('post_id', postId).eq('user_id', userId);
    if (error) throw error;
    return;
  }
  const { error } = await supabase
    .from('post_reactions')
    .upsert({ post_id: postId, user_id: userId, emoji }, { onConflict: 'post_id,user_id' });
  if (error) throw error;
}
