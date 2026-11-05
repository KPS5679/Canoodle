export interface Pin {
  id: string;
  userId: string;
  latitude: number;
  longitude: number;
  rating: number;
  description: string;
  locationName: string;
  timestamp: number;
  isSinglePlayer: boolean;
  position: string;
  /** A range id from constants/durations.ts, or null if not given. */
  duration: string | null;
  image: string | null;
  /**
   * "Authenticated" means the person tagged in this pin (see
   * ShagAuthenticationRequest) confirmed it actually happened. Only ever
   * set true by the accept_shag_authentication() Postgres function - never
   * written directly by the client. Single Player pins can never be
   * authenticated (there's no second person to confirm).
   */
  isAuthenticated: boolean;
  /** The tagged partner's user id, once accepted. Null until then. */
  authenticatedBy: string | null;
  authenticatedAt: number | null;
  /** Denormalized alongside authenticatedBy (joined at fetch time) purely
   * for display - "Authenticated by @username" on the pin's own owner's
   * view. Never shown to anyone else viewing the pin; see index.tsx. */
  authenticatedByUsername: string | null;
}

export type PinScope = 'mine' | 'friends' | 'global';

/**
 * public:  pins and profile stats visible to anyone signed in, included in
 *          the global rankings (today's default behaviour).
 * friends: pins and profile stats visible only to accepted friends;
 *          appears only in the friends ranking, never the global one.
 * secret:  "Secret Diary" - pins and profile stats visible to nobody but
 *          you, not even friends. Never appears in either ranking.
 * Basic identity (username/avatar/bio) is unaffected by any of these - you
 * can still be found, friended and messaged regardless of privacy mode.
 */
export type PrivacyMode = 'public' | 'friends' | 'secret';

export interface User {
  id: string;
  username: string;
  email: string;
  bio: string;
  profileImage: string | null;
  shagsCount: number;
  singlePlayerCount: number;
  /** Count of this user's own pins that a tagged partner has confirmed -
   * see ShagAuthenticationRequest. Only counted for Standard pins. */
  authenticatedShagsCount: number;
  starRatings: {
    one: number;
    two: number;
    three: number;
    four: number;
    five: number;
  };
  privacyMode: PrivacyMode;
  /** Public copy - null when unset or hidden by the user (see
   * supabase-migration-15-profile-details.sql). */
  relationshipStatus: RelationshipStatus | null;
  /** A sample account seeded to show what the app looks like in use. */
  isSample: boolean;
}

export type RelationshipStatus =
  | 'single' | 'dating' | 'in-a-relationship' | 'engaged' | 'married' | 'open' | 'complicated';

export type Gender = 'woman' | 'man' | 'non-binary' | 'other';

/** Private details from onboarding. Only the owner can read them; none of
 * it shows on the profile except relationshipStatus (when shown). */
export interface ProfileDetails {
  /** YYYY-MM-DD */
  birthDate: string;
  /** ISO 3166-1 alpha-2 */
  country: string;
  gender: Gender | null;
  relationshipStatus: RelationshipStatus | null;
  showRelationshipStatus: boolean;
}

export interface BlockedUser {
  id: string;
  username: string;
  profileImage: string | null;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  fromUsername: string;
  fromProfileImage: string | null;
  timestamp: number;
  status: 'pending' | 'accepted' | 'rejected';
}

/**
 * A request to authenticate one specific pin - the pin owner (fromUserId)
 * tags another user (toUserId) as the other party; accepting flips
 * Pin.isAuthenticated to true and bumps the owner's
 * User.authenticatedShagsCount. Scoped to a single pin, not a standing
 * relationship between two accounts (contrast with FriendRequest above).
 */
export interface ShagAuthenticationRequest {
  id: string;
  pinId: string;
  fromUserId: string;
  toUserId: string;
  timestamp: number;
  status: 'pending' | 'accepted' | 'rejected';
  // Denormalized for display in the request-list UI, same reasoning as
  // FriendRequest.fromUsername/fromProfileImage above.
  fromUsername: string;
  fromProfileImage: string | null;
  pinLocationName: string;
  pinDescription: string;
}

export interface Friend {
  id: string;
  username: string;
  profileImage: string | null;
}

export interface Comment {
  id: string;
  userId: string;
  username: string;
  profileImage: string | null;
  content: string;
  timestamp: number;
}

export interface Post {
  id: string;
  userId: string;
  username: string;
  profileImage: string | null;
  content: string;
  image: string | null;
  timestamp: number;
  likes: number;
  likedBy: string[];
  comments: Comment[];
  /** 'milestone' posts are made by the server (supabase-migration-17);
   * 'card' posts share the user's stats card. */
  kind: 'post' | 'milestone' | 'card';
  milestone: PostMilestone | null;
  /** For 'card' posts: a CardSnapshot (components/StatsCard.tsx). */
  card: unknown;
  /** The pin an auto-post came from, when the viewer can see it. */
  pin: { latitude: number; longitude: number; isAuthenticated: boolean } | null;
}

export type PostMilestone =
  | { type: 'cities'; count: number; city: string }
  | { type: 'streak'; count: number };

export type ReactionEmoji = '🔥' | '😍' | '😂' | '👏' | '🥵';

export interface Message {
  id: string;
  fromUserId: string;
  toUserId: string;
  content: string;
  timestamp: number;
  read: boolean;
}

export interface Conversation {
  userId: string;
  username: string;
  profileImage: string | null;
  lastMessage: string;
  timestamp: number;
  unreadCount: number;
}

export interface GroupParticipant {
  id: string;
  username: string;
  profileImage: string | null;
}

export interface GroupConversation {
  id: string;
  name: string | null;
  createdBy: string;
  participants: GroupParticipant[];
  lastMessage: string;
  timestamp: number;
  unreadCount: number;
}

export interface GroupMessage {
  id: string;
  conversationId: string;
  fromUserId: string;
  content: string;
  timestamp: number;
}

export interface OtherUser extends User {
  pins: Pin[];
  isFriend: boolean;
}
