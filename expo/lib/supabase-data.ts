import { supabase } from '@/lib/supabase';
import { getUserProfile } from '@/lib/supabase-users';
import type { Pin, Post, Comment, Friend, FriendRequest, Message, Conversation } from '@/types';

/* ────────────────────────────────  PINS  ──────────────────────────────── */

interface PinRow {
  id: string;
  user_id: string;
  latitude: number;
  longitude: number;
  rating: number;
  description: string;
  location_name: string;
  timestamp: number;
  is_single_player: boolean;
  position: string;
  image: string | null;
}

function rowToPin(row: PinRow): Pin {
  return {
    id: row.id,
    latitude: row.latitude,
    longitude: row.longitude,
    rating: row.rating ?? 3,
    description: row.description ?? '',
    locationName: row.location_name ?? '',
    timestamp: row.timestamp ?? Date.now(),
    isSinglePlayer: row.is_single_player ?? false,
    position: row.position ?? 'other',
    image: row.image ?? null,
  };
}

/** Fetch all pins belonging to a specific user. */
export async function fetchPinsForUser(userId: string): Promise<Pin[]> {
  const { data, error } = await supabase
    .from('pins')
    .select('*')
    .eq('user_id', userId)
    .order('timestamp', { ascending: false });

  if (error) {
    console.error('Supabase: Error fetching pins for user:', error.message);
    throw error;
  }
  return (data as PinRow[] ?? []).map(rowToPin);
}

/** Insert a new pin into the database. */
export async function createPin(
  userId: string,
  pin: Omit<Pin, 'id' | 'timestamp' | 'image'> & { image?: string | null },
): Promise<Pin> {
  const id = `pin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const timestamp = Date.now();

  const row = {
    id,
    user_id: userId,
    latitude: pin.latitude,
    longitude: pin.longitude,
    rating: pin.rating,
    description: pin.description,
    location_name: pin.locationName,
    timestamp,
    is_single_player: pin.isSinglePlayer,
    position: pin.position,
    image: pin.image ?? null,
  };

  const { error } = await supabase.from('pins').insert(row);
  if (error) {
    console.error('Supabase: Error creating pin:', error.message);
    throw error;
  }

  return rowToPin({ ...row });
}

/* ────────────────────────────────  POSTS  ─────────────────────────────── */

interface PostRow {
  id: string;
  user_id: string;
  username: string;
  profile_image: string | null;
  content: string;
  image: string | null;
  timestamp: number;
  likes: number;
  liked_by: string[];
  comments: unknown;
}

function rowToPost(row: PostRow): Post {
  const comments = Array.isArray(row.comments) ? (row.comments as Comment[]) : [];
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username ?? '',
    profileImage: row.profile_image ?? null,
    content: row.content ?? '',
    image: row.image ?? null,
    timestamp: row.timestamp ?? Date.now(),
    likes: row.likes ?? 0,
    likedBy: row.liked_by ?? [],
    comments,
  };
}

/** Fetch all posts globally, ordered newest first. */
export async function fetchAllPosts(): Promise<Post[]> {
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .order('timestamp', { ascending: false });

  if (error) {
    console.error('Supabase: Error fetching posts:', error.message);
    throw error;
  }
  return (data as PostRow[] ?? []).map(rowToPost);
}

/** Create a new post. */
export async function createPost(
  userId: string,
  username: string,
  profileImage: string | null,
  content: string,
  image: string | null,
): Promise<Post> {
  const id = `post-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const timestamp = Date.now();

  const row = {
    id,
    user_id: userId,
    username,
    profile_image: profileImage,
    content,
    image,
    timestamp,
    likes: 0,
    liked_by: [] as string[],
    comments: [] as Comment[],
  };

  const { error } = await supabase.from('posts').insert(row);
  if (error) {
    console.error('Supabase: Error creating post:', error.message);
    throw error;
  }

  return rowToPost({ ...row });
}

/** Toggle like on a post (add or remove userId from liked_by). Returns the updated post. */
export async function togglePostLike(
  postId: string,
  userId: string,
): Promise<Post | null> {
  const { data: existing, error: fetchErr } = await supabase
    .from('posts')
    .select('*')
    .eq('id', postId)
    .maybeSingle();

  if (fetchErr) {
    console.error('Supabase: Error fetching post for like:', fetchErr.message);
    throw fetchErr;
  }
  if (!existing) return null;

  const row = existing as PostRow;
  const likedBy = row.liked_by ?? [];
  const hasLiked = likedBy.includes(userId);
  const newLikedBy = hasLiked
    ? likedBy.filter(id => id !== userId)
    : [...likedBy, userId];
  const newLikes = hasLiked ? Math.max(0, row.likes - 1) : row.likes + 1;

  const { error } = await supabase
    .from('posts')
    .update({ likes: newLikes, liked_by: newLikedBy })
    .eq('id', postId);

  if (error) {
    console.error('Supabase: Error toggling like:', error.message);
    throw error;
  }

  return rowToPost({ ...row, likes: newLikes, liked_by: newLikedBy });
}

/** Add a comment to a post. Returns the updated post. */
export async function addPostComment(
  postId: string,
  comment: Comment,
): Promise<Post | null> {
  const { data: existing, error: fetchErr } = await supabase
    .from('posts')
    .select('*')
    .eq('id', postId)
    .maybeSingle();

  if (fetchErr) {
    console.error('Supabase: Error fetching post for comment:', fetchErr.message);
    throw fetchErr;
  }
  if (!existing) return null;

  const row = existing as PostRow;
  const comments = Array.isArray(row.comments) ? (row.comments as Comment[]) : [];
  const newComments = [...comments, comment];

  const { error } = await supabase
    .from('posts')
    .update({ comments: newComments as unknown as Record<string, unknown> })
    .eq('id', postId);

  if (error) {
    console.error('Supabase: Error adding comment:', error.message);
    throw error;
  }

  return rowToPost({ ...row, comments: newComments as unknown });
}

/* ────────────────────────────  FRIENDSHIPS  ───────────────────────────── */

interface FriendshipRow {
  id: string;
  user_id: string;
  friend_id: string;
  friend_username: string;
  friend_profile_image: string | null;
}

function rowToFriend(row: FriendshipRow): Friend {
  return {
    id: row.friend_id,
    username: row.friend_username ?? '',
    profileImage: row.friend_profile_image ?? null,
  };
}

/** Fetch all friends for a user (both directions). */
export async function fetchFriends(userId: string): Promise<Friend[]> {
  const [direct, reverse] = await Promise.all([
    supabase.from('friendships').select('*').eq('user_id', userId),
    supabase.from('friendships').select('*').eq('friend_id', userId),
  ]);

  if (direct.error) {
    console.error('Supabase: Error fetching friends (direct):', direct.error.message);
    throw direct.error;
  }
  if (reverse.error) {
    console.error('Supabase: Error fetching friends (reverse):', reverse.error.message);
    throw reverse.error;
  }

  const directFriends = (direct.data as FriendshipRow[] ?? []).map(rowToFriend);

  // Reverse friendships: the user is the "friend" so the "user_id" column is the friend's id
  const reverseFriends: Friend[] = (reverse.data as FriendshipRow[] ?? []).map(row => ({
    id: row.user_id,
    username: row.friend_username ?? '',
    profileImage: row.friend_profile_image ?? null,
  }));

  // Deduplicate by friend id
  const map = new Map<string, Friend>();
  [...directFriends, ...reverseFriends].forEach(f => map.set(f.id, f));
  return Array.from(map.values());
}

/** Add a friendship (both directions for bidirectional lookup). */
export async function addFriendship(
  userId: string,
  friend: Friend,
): Promise<void> {
  const id = `friend-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const reverseId = `friend-rev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const { error: err1 } = await supabase.from('friendships').insert({
    id,
    user_id: userId,
    friend_id: friend.id,
    friend_username: friend.username,
    friend_profile_image: friend.profileImage,
  });
  if (err1) {
    console.error('Supabase: Error adding friendship (direct):', err1.message);
    throw err1;
  }

  // Also fetch the current user's profile to store as the reverse friendship
  const myProfile = await getUserProfile(userId);
  const { error: err2 } = await supabase.from('friendships').insert({
    id: reverseId,
    user_id: friend.id,
    friend_id: userId,
    friend_username: myProfile?.username ?? '',
    friend_profile_image: myProfile?.profileImage ?? null,
  });
  if (err2) {
    console.error('Supabase: Error adding friendship (reverse):', err2.message);
    throw err2;
  }
}

/** Remove a friendship (both directions). */
export async function removeFriendship(
  userId: string,
  friendId: string,
): Promise<void> {
  const { error: err1 } = await supabase
    .from('friendships')
    .delete()
    .eq('user_id', userId)
    .eq('friend_id', friendId);
  if (err1) {
    console.error('Supabase: Error removing friendship (direct):', err1.message);
    throw err1;
  }

  const { error: err2 } = await supabase
    .from('friendships')
    .delete()
    .eq('user_id', friendId)
    .eq('friend_id', userId);
  if (err2) {
    console.error('Supabase: Error removing friendship (reverse):', err2.message);
    throw err2;
  }
}

/* ──────────────────────────  FRIEND REQUESTS  ─────────────────────────── */

interface FriendRequestRow {
  id: string;
  from_user_id: string;
  to_user_id: string;
  from_username: string;
  from_profile_image: string | null;
  status: string;
  timestamp: number;
}

function rowToFriendRequest(row: FriendRequestRow): FriendRequest {
  return {
    id: row.id,
    fromUserId: row.from_user_id,
    fromUsername: row.from_username ?? '',
    fromProfileImage: row.from_profile_image ?? null,
    timestamp: row.timestamp ?? Date.now(),
    status: (row.status ?? 'pending') as FriendRequest['status'],
  };
}

/** Send a friend request. */
export async function sendFriendRequestDb(
  fromUserId: string,
  fromUsername: string,
  fromProfileImage: string | null,
  toUserId: string,
): Promise<FriendRequest> {
  const id = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const timestamp = Date.now();

  const row = {
    id,
    from_user_id: fromUserId,
    to_user_id: toUserId,
    from_username: fromUsername,
    from_profile_image: fromProfileImage,
    status: 'pending',
    timestamp,
  };

  const { error } = await supabase.from('friend_requests').insert(row);
  if (error) {
    console.error('Supabase: Error sending friend request:', error.message);
    throw error;
  }

  return rowToFriendRequest({ ...row });
}

/** Fetch pending friend requests received by a user. */
export async function fetchPendingRequests(userId: string): Promise<FriendRequest[]> {
  const { data, error } = await supabase
    .from('friend_requests')
    .select('*')
    .eq('to_user_id', userId)
    .eq('status', 'pending')
    .order('timestamp', { ascending: false });

  if (error) {
    console.error('Supabase: Error fetching pending requests:', error.message);
    throw error;
  }
  return (data as FriendRequestRow[] ?? []).map(rowToFriendRequest);
}

/** Check if a request has already been sent (to prevent duplicates). */
export async function hasPendingRequest(
  fromUserId: string,
  toUserId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from('friend_requests')
    .select('id')
    .eq('from_user_id', fromUserId)
    .eq('to_user_id', toUserId)
    .eq('status', 'pending')
    .maybeSingle();

  if (error) {
    console.error('Supabase: Error checking pending request:', error.message);
    return false;
  }
  return !!data;
}

/** Accept a friend request — update status and create bidirectional friendship. */
export async function acceptFriendRequestDb(
  requestId: string,
  currentUserId: string,
): Promise<void> {
  // Fetch the request
  const { data: req, error: fetchErr } = await supabase
    .from('friend_requests')
    .select('*')
    .eq('id', requestId)
    .maybeSingle();

  if (fetchErr || !req) {
    throw new Error('Friend request not found');
  }

  const request = req as FriendRequestRow;

  // Update status to accepted
  const { error: updateErr } = await supabase
    .from('friend_requests')
    .update({ status: 'accepted' })
    .eq('id', requestId);
  if (updateErr) throw updateErr;

  // Create bidirectional friendship
  const friend: Friend = {
    id: request.from_user_id,
    username: request.from_username,
    profileImage: request.from_profile_image,
  };
  await addFriendship(currentUserId, friend);
}

/** Reject a friend request. */
export async function rejectFriendRequestDb(requestId: string): Promise<void> {
  const { error } = await supabase
    .from('friend_requests')
    .update({ status: 'rejected' })
    .eq('id', requestId);
  if (error) {
    console.error('Supabase: Error rejecting friend request:', error.message);
    throw error;
  }
}

/* ──────────────────────────────  MESSAGES  ────────────────────────────── */

interface MessageRow {
  id: string;
  from_user_id: string;
  to_user_id: string;
  content: string;
  timestamp: number;
  read: boolean;
}

function rowToMessage(row: MessageRow): Message {
  return {
    id: row.id,
    fromUserId: row.from_user_id,
    toUserId: row.to_user_id,
    content: row.content ?? '',
    timestamp: row.timestamp ?? Date.now(),
    read: row.read ?? false,
  };
}

/** Fetch all messages between two users, ordered chronologically. */
export async function fetchConversation(
  userIdA: string,
  userIdB: string,
): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .or(`and(from_user_id.eq.${userIdA},to_user_id.eq.${userIdB}),and(from_user_id.eq.${userIdB},to_user_id.eq.${userIdA}))`)
    .order('timestamp', { ascending: true });

  if (error) {
    console.error('Supabase: Error fetching conversation:', error.message);
    throw error;
  }
  return (data as MessageRow[] ?? []).map(rowToMessage);
}

/** Send a message. */
export async function sendMessageDb(
  fromUserId: string,
  toUserId: string,
  content: string,
): Promise<Message> {
  const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const timestamp = Date.now();

  const row = {
    id,
    from_user_id: fromUserId,
    to_user_id: toUserId,
    content,
    timestamp,
    read: false,
  };

  const { error } = await supabase.from('messages').insert(row);
  if (error) {
    console.error('Supabase: Error sending message:', error.message);
    throw error;
  }

  return rowToMessage({ ...row });
}

/** Mark all messages from conversationUserId as read. */
export async function markMessagesAsReadDb(
  currentUserId: string,
  conversationUserId: string,
): Promise<void> {
  const { error } = await supabase
    .from('messages')
    .update({ read: true })
    .eq('from_user_id', conversationUserId)
    .eq('to_user_id', currentUserId)
    .eq('read', false);
  if (error) {
    console.error('Supabase: Error marking messages as read:', error.message);
    throw error;
  }
}

/** Fetch all messages involving a user (for building conversations list). */
export async function fetchAllMessagesForUser(userId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .or(`from_user_id.eq.${userId},to_user_id.eq.${userId}`)
    .order('timestamp', { ascending: false });

  if (error) {
    console.error('Supabase: Error fetching all messages:', error.message);
    throw error;
  }
  return (data as MessageRow[] ?? []).map(rowToMessage);
}

/** Build a conversations list from raw messages and friends list. */
export function buildConversations(
  messages: Message[],
  friends: Friend[],
  currentUserId: string,
): Conversation[] {
  const conversationMap = new Map<string, Conversation>();

  messages.forEach(msg => {
    const otherUserId = msg.fromUserId === currentUserId ? msg.toUserId : msg.fromUserId;
    const existing = conversationMap.get(otherUserId);

    if (!existing || msg.timestamp > existing.timestamp) {
      const friend = friends.find(f => f.id === otherUserId);
      if (friend) {
        conversationMap.set(otherUserId, {
          userId: otherUserId,
          username: friend.username,
          profileImage: friend.profileImage,
          lastMessage: msg.content,
          timestamp: msg.timestamp,
          unreadCount: 0,
        });
      }
    }
  });

  const conversations = Array.from(conversationMap.values());
  conversations.forEach(conv => {
    conv.unreadCount = messages.filter(
      msg => msg.fromUserId === conv.userId && msg.toUserId === currentUserId && !msg.read
    ).length;
  });

  return conversations.sort((a, b) => b.timestamp - a.timestamp);
}

/* ──────────────────────────────  RANKINGS  ────────────────────────────── */

export interface RankingUser {
  id: string;
  username: string;
  profileImage: string | null;
  count: number;
}

/** Fetch all profiles sorted by count (global rankings). */
export async function fetchGlobalRankings(
  isSinglePlayerMode: boolean,
): Promise<RankingUser[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, profile_image, shags_count, single_player_count')
    .order(isSinglePlayerMode ? 'single_player_count' : 'shags_count', { ascending: false })
    .limit(50);

  if (error) {
    console.error('Supabase: Error fetching global rankings:', error.message);
    throw error;
  }

  return (data ?? []).map((row: Record<string, unknown>) => ({
    id: row.id as string,
    username: (row.username as string) ?? '',
    profileImage: (row.profile_image as string | null) ?? null,
    count: isSinglePlayerMode
      ? (row.single_player_count as number) ?? 0
      : (row.shags_count as number) ?? 0,
  }));
}

/** Fetch rankings for just the current user + their friends. */
export async function fetchFriendsRankings(
  currentUserId: string,
  friends: Friend[],
  isSinglePlayerMode: boolean,
): Promise<RankingUser[]> {
  const ids = [currentUserId, ...friends.map(f => f.id)];
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, profile_image, shags_count, single_player_count')
    .in('id', ids)
    .order(isSinglePlayerMode ? 'single_player_count' : 'shags_count', { ascending: false });

  if (error) {
    console.error('Supabase: Error fetching friends rankings:', error.message);
    throw error;
  }

  return (data ?? []).map((row: Record<string, unknown>) => ({
    id: row.id as string,
    username: (row.username as string) ?? '',
    profileImage: (row.profile_image as string | null) ?? null,
    count: isSinglePlayerMode
      ? (row.single_player_count as number) ?? 0
      : (row.shags_count as number) ?? 0,
  }));
}
