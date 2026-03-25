import createContextHook from '@nkzw/create-context-hook';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import type { User, Pin, Friend, Post, FriendRequest, Message, Conversation, Comment } from '@/types';
import { pinkTheme, blueTheme } from '@/constants/colors';
import { useNotifications } from '@/hooks/useNotifications';
import { useAuth } from '@/contexts/AuthContext';
import { trpc } from '@/lib/trpc';

export const [AppProvider, useApp] = createContextHook(() => {
  const { user: authUser, updateProfile: updateAuthProfile, isAuthenticated } = useAuth();
  const [isSinglePlayerMode, setIsSinglePlayerMode] = useState(false);
  const [pins, setPins] = useState<Pin[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  const theme = isSinglePlayerMode ? blueTheme : pinkTheme;

  const {
    expoPushToken,
    sendMessageNotification,
    sendFriendRequestNotification,
    sendFriendAcceptedNotification,
    sendPostLikeNotification,
    sendPostCommentNotification,
  } = useNotifications();

  const pinsQuery = useQuery({
    queryKey: ['pins'],
    queryFn: async () => {
      try {
        const stored = await AsyncStorage.getItem('pins');
        return stored ? JSON.parse(stored) : [];
      } catch (error) {
        console.log('Error parsing pins, resetting:', error);
        await AsyncStorage.removeItem('pins');
        return [];
      }
    },
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const friendsQuery = useQuery({
    queryKey: ['friends'],
    queryFn: async () => {
      try {
        const stored = await AsyncStorage.getItem('friends');
        return stored ? JSON.parse(stored) : [];
      } catch (error) {
        console.log('Error parsing friends, resetting:', error);
        await AsyncStorage.removeItem('friends');
        return [];
      }
    },
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const postsQuery = useQuery({
    queryKey: ['posts'],
    queryFn: async () => {
      try {
        const stored = await AsyncStorage.getItem('posts');
        const posts = stored ? JSON.parse(stored) : [];
        return posts.map((post: Post) => ({
          ...post,
          comments: post.comments || [],
          likedBy: post.likedBy || [],
        }));
      } catch (error) {
        console.log('Error parsing posts, resetting:', error);
        await AsyncStorage.removeItem('posts');
        return [];
      }
    },
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const friendRequestsQuery = useQuery({
    queryKey: ['friendRequests'],
    queryFn: async () => {
      try {
        const stored = await AsyncStorage.getItem('friendRequests');
        return stored ? JSON.parse(stored) : [];
      } catch (error) {
        console.log('Error parsing friendRequests, resetting:', error);
        await AsyncStorage.removeItem('friendRequests');
        return [];
      }
    },
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const messagesQuery = useQuery({
    queryKey: ['messages'],
    queryFn: async () => {
      try {
        const stored = await AsyncStorage.getItem('messages');
        return stored ? JSON.parse(stored) : [];
      } catch (error) {
        console.log('Error parsing messages, resetting:', error);
        await AsyncStorage.removeItem('messages');
        return [];
      }
    },
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const createPinBackend = trpc.pins.create.useMutation();
  const createPostBackend = trpc.posts.create.useMutation();
  const likePostBackend = trpc.posts.like.useMutation();
  const addCommentBackend = trpc.posts.addComment.useMutation();
  const sendRequestBackend = trpc.friends.sendRequest.useMutation();
  const acceptRequestBackend = trpc.friends.acceptRequest.useMutation();
  const rejectRequestBackend = trpc.friends.rejectRequest.useMutation();
  const addFriendBackend = trpc.friends.add.useMutation();
  const removeFriendBackend = trpc.friends.remove.useMutation();
  const sendMessageBackend = trpc.messages.send.useMutation();
  const markReadBackend = trpc.messages.markRead.useMutation();

  useEffect(() => {
    if (pinsQuery.data) {
      setPins(pinsQuery.data);
    }
  }, [pinsQuery.data]);

  useEffect(() => {
    if (friendsQuery.data) {
      setFriends(friendsQuery.data);
    }
  }, [friendsQuery.data]);

  useEffect(() => {
    if (postsQuery.data) {
      setPosts(postsQuery.data);
    }
  }, [postsQuery.data]);

  useEffect(() => {
    if (friendRequestsQuery.data) {
      setFriendRequests(friendRequestsQuery.data);
    }
  }, [friendRequestsQuery.data]);

  useEffect(() => {
    if (messagesQuery.data) {
      setMessages(messagesQuery.data);
    }
  }, [messagesQuery.data]);

  const savePinsMutation = useMutation({
    mutationFn: async (newPins: Pin[]) => {
      await AsyncStorage.setItem('pins', JSON.stringify(newPins));
      return newPins;
    },
  });

  const savePostsMutation = useMutation({
    mutationFn: async (newPosts: Post[]) => {
      await AsyncStorage.setItem('posts', JSON.stringify(newPosts));
      return newPosts;
    },
  });

  const saveFriendsMutation = useMutation({
    mutationFn: async (newFriends: Friend[]) => {
      await AsyncStorage.setItem('friends', JSON.stringify(newFriends));
      return newFriends;
    },
  });

  const saveFriendRequestsMutation = useMutation({
    mutationFn: async (newRequests: FriendRequest[]) => {
      await AsyncStorage.setItem('friendRequests', JSON.stringify(newRequests));
      return newRequests;
    },
  });

  const saveMessagesMutation = useMutation({
    mutationFn: async (newMessages: Message[]) => {
      await AsyncStorage.setItem('messages', JSON.stringify(newMessages));
      return newMessages;
    },
  });

  const addPin = (pin: Omit<Pin, 'id' | 'timestamp' | 'image'> & { image?: string | null }) => {
    const newPin: Pin = {
      ...pin,
      id: 'pin-' + Date.now(),
      timestamp: Date.now(),
      image: pin.image ?? null,
    };
    const updatedPins = [...pins, newPin];
    setPins(updatedPins);
    savePinsMutation.mutate(updatedPins);

    if (authUser) {
      createPinBackend.mutate(
        { ...newPin, userId: authUser.id },
        { onError: (err) => console.log('Failed to sync pin to backend:', err) }
      );

      const updates: Partial<User> = {};
      if (pin.isSinglePlayer) {
        updates.singlePlayerCount = (authUser.singlePlayerCount || 0) + 1;
      } else {
        updates.shagsCount = (authUser.shagsCount || 0) + 1;
      }
      const ratingKey = ['one', 'two', 'three', 'four', 'five'][pin.rating - 1] as keyof User['starRatings'];
      const newStarRatings = { ...authUser.starRatings };
      newStarRatings[ratingKey] = (newStarRatings[ratingKey] || 0) + 1;
      updates.starRatings = newStarRatings;
      updateAuthProfile(updates);
    }
  };

  const addPost = (content: string, image: string | null) => {
    if (!authUser) return;
    const newPost: Post = {
      id: 'post-' + Date.now(),
      userId: authUser.id,
      username: authUser.username,
      profileImage: authUser.profileImage,
      content,
      image,
      timestamp: Date.now(),
      likes: 0,
      likedBy: [],
      comments: [],
    };
    const updatedPosts = [newPost, ...posts];
    setPosts(updatedPosts);
    savePostsMutation.mutate(updatedPosts);

    createPostBackend.mutate(newPost, {
      onError: (err) => console.log('Failed to sync post to backend:', err),
    });
  };

  const likePost = (postId: string) => {
    if (!authUser) return;
    const updatedPosts = posts.map(post => {
      if (post.id === postId) {
        const likedBy = post.likedBy || [];
        const hasLiked = likedBy.includes(authUser.id);
        if (hasLiked) {
          return {
            ...post,
            likes: post.likes - 1,
            likedBy: likedBy.filter(id => id !== authUser.id),
          };
        } else {
          if (post.userId !== authUser.id) {
            sendPostLikeNotification(authUser.username, postId);
          }
          return {
            ...post,
            likes: post.likes + 1,
            likedBy: [...likedBy, authUser.id],
          };
        }
      }
      return post;
    });
    setPosts(updatedPosts);
    savePostsMutation.mutate(updatedPosts);

    likePostBackend.mutate(
      { postId, userId: authUser.id },
      { onError: (err) => console.log('Failed to sync like to backend:', err) }
    );
  };

  const addComment = (postId: string, content: string) => {
    if (!authUser) return;
    const newComment: Comment = {
      id: 'comment-' + Date.now(),
      userId: authUser.id,
      username: authUser.username,
      profileImage: authUser.profileImage,
      content,
      timestamp: Date.now(),
    };
    const updatedPosts = posts.map(post => {
      if (post.id === postId) {
        if (post.userId !== authUser.id) {
          sendPostCommentNotification(authUser.username, postId);
        }
        return {
          ...post,
          comments: [...(post.comments || []), newComment],
        };
      }
      return post;
    });
    setPosts(updatedPosts);
    savePostsMutation.mutate(updatedPosts);

    addCommentBackend.mutate(
      { postId, comment: newComment },
      { onError: (err) => console.log('Failed to sync comment to backend:', err) }
    );
  };

  const updateProfile = (updates: Partial<User>) => {
    if (!authUser) return;
    updateAuthProfile(updates);
  };

  const toggleSinglePlayerMode = () => {
    setIsSinglePlayerMode(!isSinglePlayerMode);
  };

  const sendFriendRequest = (toUserId: string, toUsername: string) => {
    if (!authUser) return;
    const newRequest: FriendRequest = {
      id: 'req-' + Date.now(),
      fromUserId: authUser.id,
      fromUsername: authUser.username,
      fromProfileImage: authUser.profileImage,
      timestamp: Date.now(),
      status: 'pending',
    };
    const updatedRequests = [...friendRequests, newRequest];
    setFriendRequests(updatedRequests);
    saveFriendRequestsMutation.mutate(updatedRequests);
    sendFriendRequestNotification(authUser.username);

    sendRequestBackend.mutate(
      { ...newRequest, toUserId },
      { onError: (err) => console.log('Failed to sync friend request to backend:', err) }
    );
  };

  const acceptFriendRequest = (requestId: string) => {
    const request = friendRequests.find(r => r.id === requestId);
    if (!request || !authUser) return;

    const newFriend: Friend = {
      id: request.fromUserId,
      username: request.fromUsername,
      profileImage: request.fromProfileImage,
    };
    const updatedFriends = [...friends, newFriend];
    setFriends(updatedFriends);
    saveFriendsMutation.mutate(updatedFriends);

    const updatedRequests = friendRequests.filter(r => r.id !== requestId);
    setFriendRequests(updatedRequests);
    saveFriendRequestsMutation.mutate(updatedRequests);
    sendFriendAcceptedNotification(authUser.username);

    acceptRequestBackend.mutate(
      { requestId },
      { onError: (err) => console.log('Failed to sync accept to backend:', err) }
    );
    addFriendBackend.mutate(
      { userId: authUser.id, friend: newFriend },
      { onError: (err) => console.log('Failed to sync friend add to backend:', err) }
    );
  };

  const rejectFriendRequest = (requestId: string) => {
    const updatedRequests = friendRequests.filter(r => r.id !== requestId);
    setFriendRequests(updatedRequests);
    saveFriendRequestsMutation.mutate(updatedRequests);

    rejectRequestBackend.mutate(
      { requestId },
      { onError: (err) => console.log('Failed to sync reject to backend:', err) }
    );
  };

  const removeFriend = (friendId: string) => {
    const updatedFriends = friends.filter(f => f.id !== friendId);
    setFriends(updatedFriends);
    saveFriendsMutation.mutate(updatedFriends);

    if (authUser) {
      removeFriendBackend.mutate(
        { userId: authUser.id, friendId },
        { onError: (err) => console.log('Failed to sync friend removal to backend:', err) }
      );
    }
  };

  const sendMessage = (toUserId: string, content: string) => {
    if (!authUser) return;
    const newMessage: Message = {
      id: 'msg-' + Date.now(),
      fromUserId: authUser.id,
      toUserId,
      content,
      timestamp: Date.now(),
      read: false,
    };
    const updatedMessages = [...messages, newMessage];
    setMessages(updatedMessages);
    saveMessagesMutation.mutate(updatedMessages);
    sendMessageNotification(authUser.username, toUserId);

    sendMessageBackend.mutate(newMessage, {
      onError: (err) => console.log('Failed to sync message to backend:', err),
    });
  };

  const markMessagesAsRead = (conversationUserId: string) => {
    if (!authUser) return;
    const updatedMessages = messages.map(msg =>
      msg.fromUserId === conversationUserId && msg.toUserId === authUser.id && !msg.read
        ? { ...msg, read: true }
        : msg
    );
    setMessages(updatedMessages);
    saveMessagesMutation.mutate(updatedMessages);

    markReadBackend.mutate(
      { userId: authUser.id, conversationUserId },
      { onError: (err) => console.log('Failed to sync read status to backend:', err) }
    );
  };

  const getConversations = (): Conversation[] => {
    if (!authUser) return [];
    const conversationMap = new Map<string, Conversation>();

    messages.forEach(msg => {
      const otherUserId = msg.fromUserId === authUser.id ? msg.toUserId : msg.fromUserId;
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
        msg => msg.fromUserId === conv.userId && msg.toUserId === authUser.id && !msg.read
      ).length;
    });

    return conversations.sort((a, b) => b.timestamp - a.timestamp);
  };

  const getMessagesWithUser = (userId: string): Message[] => {
    if (!authUser) return [];
    return messages
      .filter(msg =>
        (msg.fromUserId === authUser.id && msg.toUserId === userId) ||
        (msg.fromUserId === userId && msg.toUserId === authUser.id)
      )
      .sort((a, b) => a.timestamp - b.timestamp);
  };

  const getUserById = (userId: string): User | null => {
    if (authUser?.id === userId) return authUser;
    return null;
  };

  return {
    theme,
    isSinglePlayerMode,
    toggleSinglePlayerMode,
    currentUser: authUser,
    pins,
    friends,
    posts,
    friendRequests,
    messages,
    expoPushToken,
    addPin,
    addPost,
    likePost,
    addComment,
    updateProfile,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriend,
    sendMessage,
    markMessagesAsRead,
    getConversations,
    getMessagesWithUser,
    getUserById,
    isLoading: pinsQuery.isLoading,
  };
});
