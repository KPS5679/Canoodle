import createContextHook from '@nkzw/create-context-hook';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import type { User, Pin, Friend, Post, FriendRequest, Message, Conversation, Comment } from '@/types';
import { pinkTheme, blueTheme } from '@/constants/colors';
import { useNotifications } from '@/hooks/useNotifications';

export const [AppProvider, useApp] = createContextHook(() => {
  const [isSinglePlayerMode, setIsSinglePlayerMode] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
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

  const userQuery = useQuery({
    queryKey: ['currentUser'],
    queryFn: async () => {
      try {
        const stored = await AsyncStorage.getItem('currentUser');
        if (stored) {
          return JSON.parse(stored) as User;
        }
      } catch (error) {
        console.log('Error parsing currentUser, resetting:', error);
        await AsyncStorage.removeItem('currentUser');
      }
      const defaultUser: User = {
        id: 'user-' + Date.now(),
        username: 'Anonymous',
        email: '',
        bio: '',
        profileImage: null,
        shagsCount: 0,
        singlePlayerCount: 0,
        starRatings: { one: 0, two: 0, three: 0, four: 0, five: 0 },
        isPrivate: false,
      };
      await AsyncStorage.setItem('currentUser', JSON.stringify(defaultUser));
      return defaultUser;
    },
    staleTime: Infinity,
    gcTime: Infinity,
  });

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



  useEffect(() => {
    if (userQuery.data) {
      setCurrentUser(userQuery.data);
    }
  }, [userQuery.data]);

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



  const updateUserMutation = useMutation({
    mutationFn: async (user: User) => {
      await AsyncStorage.setItem('currentUser', JSON.stringify(user));
      return user;
    },
  });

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



  const addPin = (pin: Omit<Pin, 'id' | 'timestamp'>) => {
    const newPin: Pin = {
      ...pin,
      id: 'pin-' + Date.now(),
      timestamp: Date.now(),
    };
    const updatedPins = [...pins, newPin];
    savePinsMutation.mutate(updatedPins);
    pinsQuery.refetch();

    if (currentUser) {
      const updatedUser = { ...currentUser };
      if (pin.isSinglePlayer) {
        updatedUser.singlePlayerCount += 1;
      } else {
        updatedUser.shagsCount += 1;
      }
      const ratingKey = ['one', 'two', 'three', 'four', 'five'][pin.rating - 1] as keyof User['starRatings'];
      updatedUser.starRatings[ratingKey] += 1;
      updateUserMutation.mutate(updatedUser);
      userQuery.refetch();
    }
  };

  const addPost = (content: string, image: string | null) => {
    if (!currentUser) return;
    const newPost: Post = {
      id: 'post-' + Date.now(),
      userId: currentUser.id,
      username: currentUser.username,
      profileImage: currentUser.profileImage,
      content,
      image,
      timestamp: Date.now(),
      likes: 0,
      likedBy: [],
      comments: [],
    };
    const updatedPosts = [newPost, ...posts];
    savePostsMutation.mutate(updatedPosts);
    postsQuery.refetch();
  };

  const likePost = (postId: string) => {
    if (!currentUser) return;
    const updatedPosts = posts.map(post => {
      if (post.id === postId) {
        const likedBy = post.likedBy || [];
        const hasLiked = likedBy.includes(currentUser.id);
        if (hasLiked) {
          return {
            ...post,
            likes: post.likes - 1,
            likedBy: likedBy.filter(id => id !== currentUser.id),
          };
        } else {
          if (post.userId !== currentUser.id) {
            sendPostLikeNotification(currentUser.username, postId);
          }
          return {
            ...post,
            likes: post.likes + 1,
            likedBy: [...likedBy, currentUser.id],
          };
        }
      }
      return post;
    });
    savePostsMutation.mutate(updatedPosts);
    postsQuery.refetch();
  };

  const addComment = (postId: string, content: string) => {
    if (!currentUser) return;
    const newComment: Comment = {
      id: 'comment-' + Date.now(),
      userId: currentUser.id,
      username: currentUser.username,
      profileImage: currentUser.profileImage,
      content,
      timestamp: Date.now(),
    };
    const updatedPosts = posts.map(post => {
      if (post.id === postId) {
        if (post.userId !== currentUser.id) {
          sendPostCommentNotification(currentUser.username, postId);
        }
        return {
          ...post,
          comments: [...(post.comments || []), newComment],
        };
      }
      return post;
    });
    savePostsMutation.mutate(updatedPosts);
    postsQuery.refetch();
  };

  const updateProfile = (updates: Partial<User>) => {
    if (!currentUser) return;
    const updatedUser = { ...currentUser, ...updates };
    updateUserMutation.mutate(updatedUser);
    userQuery.refetch();
  };

  const toggleSinglePlayerMode = () => {
    setIsSinglePlayerMode(!isSinglePlayerMode);
  };

  const sendFriendRequest = (toUserId: string, toUsername: string) => {
    if (!currentUser) return;
    const newRequest: FriendRequest = {
      id: 'req-' + Date.now(),
      fromUserId: currentUser.id,
      fromUsername: currentUser.username,
      fromProfileImage: currentUser.profileImage,
      timestamp: Date.now(),
      status: 'pending',
    };
    const updatedRequests = [...friendRequests, newRequest];
    saveFriendRequestsMutation.mutate(updatedRequests);
    friendRequestsQuery.refetch();
    sendFriendRequestNotification(currentUser.username);
  };

  const acceptFriendRequest = (requestId: string) => {
    const request = friendRequests.find(r => r.id === requestId);
    if (!request || !currentUser) return;

    const newFriend: Friend = {
      id: request.fromUserId,
      username: request.fromUsername,
      profileImage: request.fromProfileImage,
    };
    const updatedFriends = [...friends, newFriend];
    saveFriendsMutation.mutate(updatedFriends);
    friendsQuery.refetch();

    const updatedRequests = friendRequests.filter(r => r.id !== requestId);
    saveFriendRequestsMutation.mutate(updatedRequests);
    friendRequestsQuery.refetch();
    sendFriendAcceptedNotification(currentUser.username);
  };

  const rejectFriendRequest = (requestId: string) => {
    const updatedRequests = friendRequests.filter(r => r.id !== requestId);
    saveFriendRequestsMutation.mutate(updatedRequests);
    friendRequestsQuery.refetch();
  };

  const removeFriend = (friendId: string) => {
    const updatedFriends = friends.filter(f => f.id !== friendId);
    saveFriendsMutation.mutate(updatedFriends);
    friendsQuery.refetch();
  };

  const sendMessage = (toUserId: string, content: string) => {
    if (!currentUser) return;
    const newMessage: Message = {
      id: 'msg-' + Date.now(),
      fromUserId: currentUser.id,
      toUserId,
      content,
      timestamp: Date.now(),
      read: false,
    };
    const updatedMessages = [...messages, newMessage];
    saveMessagesMutation.mutate(updatedMessages);
    messagesQuery.refetch();
    sendMessageNotification(currentUser.username, toUserId);
  };

  const markMessagesAsRead = (conversationUserId: string) => {
    if (!currentUser) return;
    const updatedMessages = messages.map(msg => 
      msg.fromUserId === conversationUserId && msg.toUserId === currentUser.id && !msg.read
        ? { ...msg, read: true }
        : msg
    );
    saveMessagesMutation.mutate(updatedMessages);
    messagesQuery.refetch();
  };

  const getConversations = (): Conversation[] => {
    if (!currentUser) return [];
    const conversationMap = new Map<string, Conversation>();

    messages.forEach(msg => {
      const otherUserId = msg.fromUserId === currentUser.id ? msg.toUserId : msg.fromUserId;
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
        msg => msg.fromUserId === conv.userId && msg.toUserId === currentUser.id && !msg.read
      ).length;
    });

    return conversations.sort((a, b) => b.timestamp - a.timestamp);
  };

  const getMessagesWithUser = (userId: string): Message[] => {
    if (!currentUser) return [];
    return messages
      .filter(msg => 
        (msg.fromUserId === currentUser.id && msg.toUserId === userId) ||
        (msg.fromUserId === userId && msg.toUserId === currentUser.id)
      )
      .sort((a, b) => a.timestamp - b.timestamp);
  };



  const getUserById = (userId: string): User | null => {
    if (currentUser?.id === userId) return currentUser;
    return null;
  };

  return {
    theme,
    isSinglePlayerMode,
    toggleSinglePlayerMode,
    currentUser,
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
    isLoading: userQuery.isLoading || pinsQuery.isLoading,
  };
});
