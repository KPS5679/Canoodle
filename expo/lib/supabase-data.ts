import { supabase } from '@/lib/supabase';
import type { Pin, Post, Comment, Friend, FriendRequest, ShagAuthenticationRequest, Message, Conversation, GroupConversation, GroupMessage, GroupParticipant } from '@/types';
import type { Json } from '@/src/integrations/supabase/types';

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
  duration: string | null;
  image: string | null;
  is_authenticated: boolean;
  authenticated_by: string | null;
  authenticated_at: string | null;
  // Embedded via pins.authenticated_by -> profiles(id) (the
  // pins_authenticated_by_fkey constraint) - see the .select() calls below.
  // Optional because a plain .insert() response doesn't have it.
  profiles?: { username: string } | null;
}

function rowToPin(row: PinRow): Pin {
  return {
    id: row.id,
    userId: row.user_id,
    latitude: row.latitude,
    longitude: row.longitude,
    rating: row.rating ?? 3,
    description: row.description ?? '',
    locationName: row.location_name ?? '',
    timestamp: row.timestamp ?? Date.now(),
    isSinglePlayer: row.is_single_player ?? false,
    position: row.position ?? 'other',
    duration: row.duration ?? null,
    image: row.image ?? null,
    isAuthenticated: row.is_authenticated ?? false,
    authenticatedBy: row.authenticated_by ?? null,
    authenticatedAt: row.authenticated_at ? new Date(row.authenticated_at).getTime() : null,
    authenticatedByUsername: row.profiles?.username ?? null,
  };
}

/** Fetch all pins belonging to a specific user. */
export async function fetchPinsForUser(userId: string): Promise<Pin[]> {
  const { data, error } = await supabase
    .from('pins')
    .select('*, profiles!pins_authenticated_by_fkey(username)')
    .eq('user_id', userId)
    .order('timestamp', { ascending: false });

  if (error) {
    console.error('Supabase: Error fetching pins for user:', error.message);
    throw error;
  }
  return (data as PinRow[] ?? []).map(rowToPin);
}

/** Fetch all pins belonging to any of the given users (e.g. a friends list). */
export async function fetchPinsForUsers(userIds: string[]): Promise<Pin[]> {
  if (userIds.length === 0) return [];
  const { data, error } = await supabase
    .from('pins')
    .select('*, profiles!pins_authenticated_by_fkey(username)')
    .in('user_id', userIds)
    .order('timestamp', { ascending: false });

  if (error) {
    console.error('Supabase: Error fetching pins for users:', error.message);
    throw error;
  }
  return (data as PinRow[] ?? []).map(rowToPin);
}

// Same rationale as POSTS_FETCH_LIMIT below — cap the global pins view so it
// stays fast as the map fills up with pins from every user.
const PINS_FETCH_LIMIT = 300;

/** Fetch pins from every user (the "global" map filter). */
export async function fetchAllPins(): Promise<Pin[]> {
  const { data, error } = await supabase
    .from('pins')
    .select('*, profiles!pins_authenticated_by_fkey(username)')
    .order('timestamp', { ascending: false })
    .limit(PINS_FETCH_LIMIT);

  if (error) {
    console.error('Supabase: Error fetching all pins:', error.message);
    throw error;
  }
  return (data as PinRow[] ?? []).map(rowToPin);
}

export function newPinId(): string {
  return `pin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Insert a new pin into the database. */
export async function createPin(
  userId: string,
  pin: Omit<Pin, 'id' | 'timestamp' | 'image' | 'userId' | 'isAuthenticated' | 'authenticatedBy' | 'authenticatedAt' | 'authenticatedByUsername'> & { image?: string | null },
  /** Pass a fixed id to make retries safe: if an earlier attempt's insert
   * landed but its response was lost, the retry's duplicate-key error is
   * treated as success instead of creating a second pin. */
  id: string = newPinId(),
): Promise<Pin> {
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
    duration: pin.duration,
    image: pin.image ?? null,
    // A brand-new pin is never pre-authenticated - these three columns
    // default the same way in the database, spelled out here so the local
    // rowToPin({ ...row }) call below type-checks against the full PinRow
    // shape without a second round-trip to fetch what we just inserted.
    is_authenticated: false,
    authenticated_by: null,
    authenticated_at: null,
  };

  const { error } = await supabase.from('pins').insert(row);
  if (error && error.code === '23505') {
    // unique_violation on the primary key: this exact pin already exists.
    return rowToPin({ ...row });
  }
  if (error) {
    console.error('Supabase: Error creating pin:', error.message);
    throw error;
  }

  return rowToPin({ ...row });
}

/** Delete one of the current user's pins and take it back out of their
 * profile counters - see delete_own_pin() in
 * supabase-migration-10-delete-own-pin.sql. */
export async function deleteOwnPin(pinId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_own_pin', { p_pin_id: pinId });
  if (error) {
    console.error('Supabase: Error deleting pin:', error.message);
    throw error;
  }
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

// Cap the feed query so it stays fast as posts accumulate, instead of
// pulling every row in the table on every load. 100 is generous for a
// scrolling social feed; raise this (and add real pagination) if the
// feed needs to go deeper than that.
const POSTS_FETCH_LIMIT = 100;

/** Fetch the most recent posts globally, ordered newest first. */
export async function fetchAllPosts(): Promise<Post[]> {
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .order('timestamp', { ascending: false })
    .limit(POSTS_FETCH_LIMIT);

  if (error) {
    console.error('Supabase: Error fetching posts:', error.message);
    throw error;
  }
  return (data as PostRow[] ?? []).map(rowToPost);
}

/** Fetch every post by one user, newest first (not capped like the feed,
 * so the Experience History page can reach a user's oldest posts). */
export async function fetchPostsForUser(userId: string): Promise<Post[]> {
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .eq('user_id', userId)
    .order('timestamp', { ascending: false });

  if (error) {
    console.error('Supabase: Error fetching posts for user:', error.message);
    throw error;
  }
  return (data as PostRow[] ?? []).map(rowToPost);
}

/** Query key for the signed-in user's own posts - shared with the Personal
 * tab (for its count) and post/[postId] (to open posts older than the
 * feed's 100-post window). Prefixed with 'posts' so every existing
 * invalidateQueries({ queryKey: ['posts'] }) refreshes it too. */
export const myPostsQueryKey = (userId: string | undefined) => ['posts', 'user', userId] as const;

/** Create a new post. */
export async function createPost(
  userId: string,
  username: string,
  profileImage: string | null,
  content: string,
  image: string | null,
  /** Set for the post auto-created from a dropped pin, so deleting the pin
   * deletes the post too (posts.pin_id is on delete cascade). */
  pinId: string | null = null,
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
    pin_id: pinId,
    likes: 0,
    liked_by: [] as string[],
    comments: [],
  };

  const { error } = await supabase.from('posts').insert(row);
  if (error) {
    console.error('Supabase: Error creating post:', error.message);
    throw error;
  }

  return rowToPost({ ...row });
}

/**
 * Toggle like on a post (add or remove the current user from liked_by).
 * Goes through the `toggle_post_like` Postgres function (SECURITY DEFINER)
 * because liking someone else's post means writing to a row you don't own —
 * a plain RLS-protected `.update()` can't allow that safely, but a function
 * that only ever adds/removes *your own* id (via auth.uid(), not a
 * client-supplied value) can. See supabase-migration.sql.
 * Returns the updated post.
 */
export async function togglePostLike(
  postId: string,
  _userId: string,
): Promise<Post | null> {
  const { error: rpcErr } = await supabase.rpc('toggle_post_like', { p_post_id: postId });
  if (rpcErr) {
    console.error('Supabase: Error toggling like:', rpcErr.message);
    throw rpcErr;
  }

  const { data: existing, error: fetchErr } = await supabase
    .from('posts')
    .select('*')
    .eq('id', postId)
    .maybeSingle();

  if (fetchErr) {
    console.error('Supabase: Error fetching post after like:', fetchErr.message);
    throw fetchErr;
  }
  if (!existing) return null;

  return rowToPost(existing as PostRow);
}

/**
 * Add a comment to a post. Goes through the `add_post_comment` Postgres
 * function (SECURITY DEFINER) for the same reason as togglePostLike above —
 * commenting writes to a post you don't own. The function verifies the
 * comment's userId matches the caller's own auth.uid() before appending it.
 * Returns the updated post.
 */
export async function addPostComment(
  postId: string,
  comment: Comment,
): Promise<Post | null> {
  const { error: rpcErr } = await supabase.rpc('add_post_comment', {
    p_post_id: postId,
    p_comment: comment as unknown as Json,
  });
  if (rpcErr) {
    console.error('Supabase: Error adding comment:', rpcErr.message);
    throw rpcErr;
  }

  const { data: existing, error: fetchErr } = await supabase
    .from('posts')
    .select('*')
    .eq('id', postId)
    .maybeSingle();

  if (fetchErr) {
    console.error('Supabase: Error fetching post after comment:', fetchErr.message);
    throw fetchErr;
  }
  if (!existing) return null;

  return rowToPost(existing as PostRow);
}

/* ────────────────────────────  FRIENDSHIPS  ───────────────────────────── */

/** Fetch all friends for a user (both directions). */
export async function fetchFriends(userId: string): Promise<Friend[]> {
  const [direct, reverse] = await Promise.all([
    supabase.from('friendships').select('user_id, friend_id').eq('user_id', userId),
    supabase.from('friendships').select('user_id, friend_id').eq('friend_id', userId),
  ]);

  if (direct.error) {
    console.error('Supabase: Error fetching friends (direct):', direct.error.message);
    throw direct.error;
  }
  if (reverse.error) {
    console.error('Supabase: Error fetching friends (reverse):', reverse.error.message);
    throw reverse.error;
  }

  // Only the id of the *other* party is trustworthy here — the cached
  // friend_username/friend_profile_image columns describe whichever user is
  // stored as friend_id on that row, which for a "reverse" row (where this
  // user is the friend_id) is this user's OWN name, not the other party's.
  // (That mismatch was the cause of friends/messages showing your own name
  // instead of your friend's.) So we just collect ids here and resolve the
  // real, current username/photo from `profiles` below.
  const friendIds = new Set<string>();
  (direct.data ?? []).forEach(row => friendIds.add(row.friend_id));
  (reverse.data ?? []).forEach(row => friendIds.add(row.user_id));
  friendIds.delete(userId);

  if (friendIds.size === 0) return [];

  // The always-visible identity view, not the base table - a Secret Diary
  // friend's row wouldn't come back from the base table at all (their stats
  // are locked even from friends), which would silently drop them from
  // their own friends list. Identity fields aren't affected by privacy_mode.
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles_public')
    .select('id, username, profile_image')
    .in('id', Array.from(friendIds));

  if (profilesError) {
    console.error('Supabase: Error fetching friend profiles:', profilesError.message);
    throw profilesError;
  }

  return (profiles ?? []).map(row => ({
    id: row.id,
    username: row.username ?? '',
    profileImage: row.profile_image ?? null,
  }));
}

/**
 * Remove a friendship (both directions). Goes through the
 * `remove_friendship` Postgres function (SECURITY DEFINER) because deleting
 * the reverse-direction row means deleting a row owned by the *other* user —
 * see supabase-migration.sql. `userId` is kept as a parameter for call-site
 * compatibility but the function always acts as the authenticated caller.
 */
export async function removeFriendship(
  _userId: string,
  friendId: string,
): Promise<void> {
  const { error } = await supabase.rpc('remove_friendship', { p_other_user_id: friendId });
  if (error) {
    console.error('Supabase: Error removing friendship:', error.message);
    throw error;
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

/** Ids of users a friend request is currently pending out to (sent by `userId`, not yet accepted/rejected). */
export async function fetchSentPendingRequestUserIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('friend_requests')
    .select('to_user_id')
    .eq('from_user_id', userId)
    .eq('status', 'pending');

  if (error) {
    console.error('Supabase: Error fetching sent pending requests:', error.message);
    throw error;
  }
  return (data ?? []).map(row => row.to_user_id);
}

/**
 * Accept a friend request — updates its status and creates the friendship
 * row for *both* users in one atomic call via the `accept_friend_request`
 * Postgres function (SECURITY DEFINER). `currentUserId` is kept for
 * call-site compatibility but the function verifies the request belongs to
 * the authenticated caller itself (auth.uid()), not this parameter.
 */
export async function acceptFriendRequestDb(
  requestId: string,
  _currentUserId: string,
): Promise<void> {
  const { error } = await supabase.rpc('accept_friend_request', { p_request_id: requestId });
  if (error) {
    console.error('Supabase: Error accepting friend request:', error.message);
    throw error;
  }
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

/* ──────────────────────────  SHAG AUTHENTICATIONS  ─────────────────────────
 * A request to authenticate one specific pin - the pin owner tags another
 * user as the other party; accepting flips that pin's is_authenticated to
 * true and bumps the owner's authenticated_shags_count (both done inside
 * the accept_shag_authentication() Postgres function, never client-side -
 * see supabase-migration-4-authenticated-shags.sql). Mirrors the friend
 * request functions just above, scoped to a pin instead of a relationship.
 */

interface ShagAuthenticationRow {
  id: string;
  pin_id: string;
  from_user_id: string;
  to_user_id: string;
  status: string;
  timestamp: number;
  // Embedded via Supabase's pin_id -> pins(id) foreign key, and joined
  // against profiles for the tagger's display info - see the .select()
  // calls below. Optional because a plain .insert() response (used by
  // createShagAuthentication, which builds the row itself) doesn't have it.
  pins?: { location_name: string; description: string } | null;
  profiles?: { username: string; profile_image: string | null } | null;
}

function rowToShagAuthentication(row: ShagAuthenticationRow): ShagAuthenticationRequest {
  return {
    id: row.id,
    pinId: row.pin_id,
    fromUserId: row.from_user_id,
    toUserId: row.to_user_id,
    timestamp: row.timestamp ?? Date.now(),
    status: (row.status ?? 'pending') as ShagAuthenticationRequest['status'],
    fromUsername: row.profiles?.username ?? '',
    fromProfileImage: row.profiles?.profile_image ?? null,
    pinLocationName: row.pins?.location_name ?? '',
    pinDescription: row.pins?.description ?? '',
  };
}

/** Tag another user as the other party on a pin you own. */
export async function createShagAuthentication(
  pinId: string,
  fromUserId: string,
  fromUsername: string,
  fromProfileImage: string | null,
  toUserId: string,
  pinLocationName: string,
  pinDescription: string,
): Promise<ShagAuthenticationRequest> {
  const id = `shagauth-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const timestamp = Date.now();

  const row = {
    id,
    pin_id: pinId,
    from_user_id: fromUserId,
    to_user_id: toUserId,
    status: 'pending',
    timestamp,
  };

  const { error } = await supabase.from('shag_authentications').insert(row);
  if (error) {
    console.error('Supabase: Error creating shag authentication:', error.message);
    throw error;
  }

  return rowToShagAuthentication({
    ...row,
    profiles: { username: fromUsername, profile_image: fromProfileImage },
    pins: { location_name: pinLocationName, description: pinDescription },
  });
}

/** Fetch pending shag-authentication requests received by a user, with
 * enough pin/tagger context to render a confirm/reject card. */
export async function fetchPendingShagAuthentications(userId: string): Promise<ShagAuthenticationRequest[]> {
  const { data, error } = await supabase
    .from('shag_authentications')
    .select('*, pins(location_name, description), profiles!shag_authentications_from_user_id_fkey(username, profile_image)')
    .eq('to_user_id', userId)
    .eq('status', 'pending')
    .order('timestamp', { ascending: false });

  if (error) {
    console.error('Supabase: Error fetching pending shag authentications:', error.message);
    throw error;
  }
  return (data as unknown as ShagAuthenticationRow[] ?? []).map(rowToShagAuthentication);
}

/** Ids of pins a shag-authentication tag is currently pending out on (sent
 * by `userId`, not yet accepted/rejected) - used to hide "tag someone" on a
 * pin that already has a tag in flight. */
export async function fetchSentPendingShagAuthenticationPinIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('shag_authentications')
    .select('pin_id')
    .eq('from_user_id', userId)
    .eq('status', 'pending');

  if (error) {
    console.error('Supabase: Error fetching sent pending shag authentications:', error.message);
    throw error;
  }
  return (data ?? []).map(row => row.pin_id);
}

/**
 * Accept a shag-authentication request - flips the pin to authenticated and
 * bumps the owner's tally, atomically, via the accept_shag_authentication
 * Postgres function (SECURITY DEFINER), since both writes touch rows the
 * accepting user doesn't own.
 */
export async function acceptShagAuthenticationDb(requestId: string): Promise<void> {
  const { error } = await supabase.rpc('accept_shag_authentication', { p_request_id: requestId });
  if (error) {
    console.error('Supabase: Error accepting shag authentication:', error.message);
    throw error;
  }
}

/** Reject a shag-authentication request. */
export async function rejectShagAuthenticationDb(requestId: string): Promise<void> {
  const { error } = await supabase
    .from('shag_authentications')
    .update({ status: 'rejected' })
    .eq('id', requestId);
  if (error) {
    console.error('Supabase: Error rejecting shag authentication:', error.message);
    throw error;
  }
}

/**
 * Reports a specific pin or post (as opposed to reportUser in
 * supabase-users.ts, which reports a whole account). The content is hidden
 * from everyone but its owner immediately - see report_content() in
 * supabase-migration-6-content-moderation.sql. There's still no admin
 * review screen, so restoring a wrongly-hidden pin/post today means
 * updating its is_hidden column directly in the Supabase dashboard.
 */
export async function reportContent(
  contentType: 'pin' | 'post',
  contentId: string,
  reason: string,
  details: string = ''
): Promise<void> {
  const { error } = await supabase.rpc('report_content', {
    p_content_type: contentType,
    p_content_id: contentId,
    p_reason: reason,
    p_details: details,
  });
  if (error) {
    console.error('Supabase: Error reporting content:', error.message);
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

/**
 * Fetch the global rankings. Goes through the get_global_rankings function
 * rather than querying `profiles` directly, because "global" specifically
 * means only privacy_mode = 'public' users - a Friends-mode user's stats
 * should never surface here even to their own friends, which a plain RLS
 * read can't express (RLS controls *whether* a row is visible, not *which
 * screen* it's allowed to appear on). The function also excludes anyone
 * you've blocked (or who's blocked you), in either direction.
 */
export async function fetchGlobalRankings(
  isSinglePlayerMode: boolean,
): Promise<RankingUser[]> {
  const { data, error } = await supabase.rpc('get_global_rankings', {
    p_single_player: isSinglePlayerMode,
    p_limit: 50,
  });

  if (error) {
    console.error('Supabase: Error fetching global rankings:', error.message);
    throw error;
  }

  return (data ?? []).map((row: { id: string; username: string; profile_image: string | null; count: number }) => ({
    id: row.id,
    username: row.username ?? '',
    profileImage: row.profile_image ?? null,
    count: row.count ?? 0,
  }));
}

/**
 * Fetch rankings for the current user + their friends. Derives the friend
 * list server-side from `friendships` (rather than trusting a client-
 * supplied id list) and excludes Secret Diary users entirely - "only you
 * can see your pins/stats" means not even a ranking your friends can see.
 * Friends-mode users' stats DO show up here, since this audience (their
 * actual friends) is exactly who Friends mode is meant to allow.
 */
export async function fetchFriendsRankings(
  isSinglePlayerMode: boolean,
): Promise<RankingUser[]> {
  const { data, error } = await supabase.rpc('get_friends_rankings', {
    p_single_player: isSinglePlayerMode,
  });

  if (error) {
    console.error('Supabase: Error fetching friends rankings:', error.message);
    throw error;
  }

  return (data ?? []).map((row: { id: string; username: string; profile_image: string | null; count: number }) => ({
    id: row.id,
    username: row.username ?? '',
    profileImage: row.profile_image ?? null,
    count: row.count ?? 0,
  }));
}

/* ──────────────────────────  GROUP CONVERSATIONS  ──────────────────────── */

interface GroupConversationRow {
  id: string;
  name: string | null;
  created_by: string;
  created_at: string;
}

interface GroupParticipantRow {
  conversation_id: string;
  user_id: string;
  username: string | null;
  profile_image: string | null;
}

interface GroupMessageRow {
  id: string;
  conversation_id: string;
  from_user_id: string;
  content: string;
  timestamp: number;
}

function rowToGroupMessage(row: GroupMessageRow): GroupMessage {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    fromUserId: row.from_user_id,
    content: row.content ?? '',
    timestamp: row.timestamp ?? Date.now(),
  };
}

/**
 * Create a new group conversation and its participant rows (including the
 * creator). `participants` must include the creator themselves.
 */
export async function createGroupConversation(
  createdBy: string,
  participants: GroupParticipant[],
  name?: string | null,
): Promise<string> {
  const id = `group-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const { error: convErr } = await supabase.from('group_conversations').insert({
    id,
    name: name ?? null,
    created_by: createdBy,
  });
  if (convErr) {
    console.error('Supabase: Error creating group conversation:', convErr.message);
    throw convErr;
  }

  const participantRows = participants.map(p => ({
    conversation_id: id,
    user_id: p.id,
    username: p.username,
    profile_image: p.profileImage,
  }));
  const { error: partErr } = await supabase.from('group_conversation_participants').insert(participantRows);
  if (partErr) {
    console.error('Supabase: Error adding group participants:', partErr.message);
    throw partErr;
  }

  return id;
}

/** Fetch every group conversation the given user belongs to, newest first. */
export async function fetchGroupConversationsForUser(userId: string): Promise<GroupConversation[]> {
  const { data: myRows, error: myErr } = await supabase
    .from('group_conversation_participants')
    .select('conversation_id')
    .eq('user_id', userId);

  if (myErr) {
    console.error('Supabase: Error fetching group memberships:', myErr.message);
    throw myErr;
  }

  const conversationIds = (myRows ?? []).map(r => r.conversation_id as string);
  if (conversationIds.length === 0) return [];

  const [convsRes, partsRes, msgsRes, readsRes] = await Promise.all([
    supabase.from('group_conversations').select('*').in('id', conversationIds),
    supabase.from('group_conversation_participants').select('*').in('conversation_id', conversationIds),
    supabase.from('group_messages').select('*').in('conversation_id', conversationIds).order('timestamp', { ascending: false }),
    supabase.from('group_message_reads').select('*').eq('user_id', userId).in('conversation_id', conversationIds),
  ]);

  if (convsRes.error) { console.error('Supabase: Error fetching group conversations:', convsRes.error.message); throw convsRes.error; }
  if (partsRes.error) { console.error('Supabase: Error fetching group participants:', partsRes.error.message); throw partsRes.error; }
  if (msgsRes.error) { console.error('Supabase: Error fetching group messages:', msgsRes.error.message); throw msgsRes.error; }
  if (readsRes.error) { console.error('Supabase: Error fetching group read state:', readsRes.error.message); throw readsRes.error; }

  const participantRows = (partsRes.data as GroupParticipantRow[]) ?? [];
  const messageRows = (msgsRes.data as GroupMessageRow[]) ?? [];
  const readMap = new Map(((readsRes.data ?? []) as { conversation_id: string; last_read_at: number }[])
    .map(r => [r.conversation_id, r.last_read_at]));

  return ((convsRes.data as GroupConversationRow[]) ?? []).map(conv => {
    const participants: GroupParticipant[] = participantRows
      .filter(p => p.conversation_id === conv.id)
      .map(p => ({ id: p.user_id, username: p.username ?? '', profileImage: p.profile_image ?? null }));

    const convMessages = messageRows.filter(m => m.conversation_id === conv.id); // already sorted desc
    const lastMessage = convMessages[0];
    const lastReadAt = readMap.get(conv.id) ?? 0;
    const unreadCount = convMessages.filter(m => m.timestamp > lastReadAt && m.from_user_id !== userId).length;
    const createdAtMs = new Date(conv.created_at).getTime();

    return {
      id: conv.id,
      name: conv.name,
      createdBy: conv.created_by,
      participants,
      lastMessage: lastMessage?.content ?? '',
      timestamp: lastMessage?.timestamp ?? createdAtMs,
      unreadCount,
    };
  }).sort((a, b) => b.timestamp - a.timestamp);
}

/** Fetch all messages in a group conversation, chronologically. */
export async function fetchGroupMessages(conversationId: string): Promise<GroupMessage[]> {
  const { data, error } = await supabase
    .from('group_messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('timestamp', { ascending: true });

  if (error) {
    console.error('Supabase: Error fetching group messages:', error.message);
    throw error;
  }
  return (data as GroupMessageRow[] ?? []).map(rowToGroupMessage);
}

/** Send a message into a group conversation. */
export async function sendGroupMessageDb(
  conversationId: string,
  fromUserId: string,
  content: string,
): Promise<GroupMessage> {
  const id = `gmsg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const timestamp = Date.now();

  const row = {
    id,
    conversation_id: conversationId,
    from_user_id: fromUserId,
    content,
    timestamp,
  };

  const { error } = await supabase.from('group_messages').insert(row);
  if (error) {
    console.error('Supabase: Error sending group message:', error.message);
    throw error;
  }
  return rowToGroupMessage(row);
}

/** Mark a group conversation as read up to now for the given user. */
export async function markGroupConversationAsReadDb(
  conversationId: string,
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from('group_message_reads')
    .upsert(
      { conversation_id: conversationId, user_id: userId, last_read_at: Date.now() },
      { onConflict: 'conversation_id,user_id' },
    );
  if (error) {
    console.error('Supabase: Error marking group conversation as read:', error.message);
    throw error;
  }
}
