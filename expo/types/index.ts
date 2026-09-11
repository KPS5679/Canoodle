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
  image: string | null;
}

export type PinScope = 'mine' | 'friends' | 'global';

export interface User {
  id: string;
  username: string;
  email: string;
  bio: string;
  profileImage: string | null;
  shagsCount: number;
  singlePlayerCount: number;
  starRatings: {
    one: number;
    two: number;
    three: number;
    four: number;
    five: number;
  };
  isPrivate: boolean;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  fromUsername: string;
  fromProfileImage: string | null;
  timestamp: number;
  status: 'pending' | 'accepted' | 'rejected';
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
}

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
